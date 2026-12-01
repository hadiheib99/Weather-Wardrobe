import type { CurrentWeather, OutfitPhoto, Place } from '../types.ts';

export class ServiceError extends Error {
  constructor(publicCode: string, message: string, status = 502) {
    super(message);
    this.code = publicCode;
    this.status = status;
  }
  code: string;
  status: number;
}

export const currentFields = [
  'temperature_2m', 'apparent_temperature', 'precipitation', 'rain', 'weather_code', 'wind_speed_10m',
] as const satisfies readonly (keyof CurrentWeather)[];

function endpoint(base: string, params: Record<string, string>) {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url;
}

async function fetchJson(url: URL, source: string, headers?: HeadersInit): Promise<unknown> {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(7000), redirect: 'error' });
    if (response.status === 429) {
      throw new ServiceError('rate_limited', `${source} is at its request limit. Please try again later.`, 503);
    }
    if (source === 'Pexels' && [401, 403].includes(response.status)) {
      throw new ServiceError('pexels_auth', 'Pexels rejected the access key. Check PEXELS_API_KEY and restart the server.', 503);
    }
    if (!response.ok) throw new Error('Unexpected upstream status');
    return await response.json();
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw new ServiceError('upstream_unavailable', `Could not reach ${source} or read its response. Please try again.`);
  }
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}
function invalid(source: string): never {
  throw new ServiceError('invalid_upstream_response', `${source} returned incomplete data. Please try again.`);
}

export async function geocode(city: string): Promise<Place[]> {
  const body = object(await fetchJson(endpoint('https://geocoding-api.open-meteo.com/v1/search', {
    name: city, count: '5', language: 'en', format: 'json',
  }), 'Open-Meteo geocoding'));
  if (body.results === undefined) return [];
  if (!Array.isArray(body.results)) invalid('Open-Meteo geocoding');
  return body.results.map((row: unknown) => {
    const { id, name, latitude, longitude, country, admin1 } = object(row);
    if (typeof id !== 'number' || typeof name !== 'string' ||
        typeof latitude !== 'number' || typeof longitude !== 'number' ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude)) invalid('Open-Meteo geocoding');
    return { id, name, latitude, longitude, country: typeof country === 'string' ? country : undefined,
      admin1: typeof admin1 === 'string' ? admin1 : undefined };
  });
}

export async function getWeather(place: Place): Promise<CurrentWeather> {
  const body = object(await fetchJson(endpoint('https://api.open-meteo.com/v1/forecast', {
    latitude: String(place.latitude), longitude: String(place.longitude), current: currentFields.join(','),
    temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
  }), 'Open-Meteo forecast'));
  const current = object(body.current);
  if (!currentFields.every(field => typeof current[field] === 'number' && Number.isFinite(current[field]))) {
    invalid('Open-Meteo forecast');
  }
  return current as unknown as CurrentWeather;
}

function httpsUrl(value: unknown, host: string) {
  if (typeof value !== 'string') return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === host) return url;
  } catch {
    return;
  }
}

const PHOTO_SOURCE = 'Wikimedia Commons';

export async function searchPhotos(query: string): Promise<OutfitPhoto[]> {
  const body = object(await fetchJson(endpoint('https://commons.wikimedia.org/w/api.php', {
    action: 'query', format: 'json', formatversion: '2', generator: 'search',
    gsrnamespace: '6', gsrlimit: '12', gsrsearch: `${query} filetype:bitmap`,
    prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '480',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', maxlag: '5',
  }), PHOTO_SOURCE, { 'User-Agent': 'WeatherWardrobe/1.0 (outfit photo search)' }));
  if (body.error) {
    const code = object(body.error).code;
    if (code === 'ratelimited' || code === 'maxlag') {
      throw new ServiceError('rate_limited', 'Wikimedia Commons is temporarily busy. Please try again later.', 503);
    }
    invalid(PHOTO_SOURCE);
  }
  const pages = object(body.query).pages;
  if (pages === undefined) return [];
  if (!Array.isArray(pages)) invalid(PHOTO_SOURCE);
  const ranked = pages.map(object).sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0));
  return ranked.flatMap(({ pageid, title, imageinfo }) => {
    const info = object(Array.isArray(imageinfo) ? imageinfo[0] : undefined);
    if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') return [];
    const image = httpsUrl(info.thumburl ?? info.url, 'upload.wikimedia.org');
    const source = httpsUrl(info.descriptionurl, 'commons.wikimedia.org');
    const metadata = object(info.extmetadata);
    const artist = object(metadata.Artist).value;
    const license = object(metadata.LicenseShortName).value;
    const licenseUrl = object(metadata.LicenseUrl).value;
    const licenseLink = typeof licenseUrl === 'string'
      ? httpsUrl(licenseUrl.replace(/^http:/, 'https:'), 'creativecommons.org') : undefined;
    if (typeof pageid !== 'number' || typeof title !== 'string' || !image || !source ||
        typeof artist !== 'string' || typeof license !== 'string' || !licenseLink ||
        !/^\/(?:licenses\/by(?:-sa)?\/|publicdomain\/(?:zero|mark)\/)/.test(licenseLink.pathname)) return [];
    const creator = artist.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();
    if (!creator) return [];
    return [{ id: String(pageid), image: image.href, alt: title.replace(/^File:|\.[^.]+$/g, '').replaceAll('_', ' '),
      creator, source: source.href, provider: PHOTO_SOURCE, license, licenseUrl: licenseLink.href }];
  });
}

export async function searchPexels(query: string, key: string): Promise<OutfitPhoto[]> {
  const body = object(await fetchJson(endpoint('https://api.pexels.com/v1/search', {
    query, per_page: '4', orientation: 'portrait',
  }), 'Pexels', { Authorization: key }));
  if (!Array.isArray(body.photos)) invalid('Pexels');
  return body.photos.flatMap((row: unknown) => {
    const { id, alt, url, photographer, src } = object(row);
    const image = httpsUrl(object(src).medium, 'images.pexels.com');
    const source = httpsUrl(url, 'www.pexels.com');
    if (typeof id !== 'number' || typeof photographer !== 'string' || !image || !source) return [];
    return [{ id: `pexels-${id}`, image: image.href,
      alt: typeof alt === 'string' && alt.trim() ? alt : 'Outfit inspiration',
      creator: photographer, source: source.href, provider: 'Pexels',
      license: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/' }];
  });
}
