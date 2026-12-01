import { photoReferences } from './photoReferences.ts';
import type { OutfitPhoto, Style } from '../types.ts';
import { outfitQueryBuilder, styles } from './outfitQueryBuilder.ts';
import { geocode, getWeather, searchPhotos, searchPexels, ServiceError } from './providers.ts';
import { describeWeather } from './weatherCodes.ts';

export async function wardrobe(params: URLSearchParams, pexelsKey?: string) {
  const city = (params.get('city') ?? '').replace(/\s+/g, ' ').trim();
  const style = params.get('style') ?? 'casual';
  const nuance = (params.get('nuance') ?? '').trim();
  const placeId = params.get('place');
  if (city.length < 2 || city.length > 100) {
    throw new ServiceError('invalid_city', 'Enter a city name between 2 and 100 characters.', 400);
  }
  if (!Object.hasOwn(styles, style) || nuance.length > 80 || (placeId !== null && !/^\d+$/.test(placeId))) {
    throw new ServiceError('invalid_input', 'Choose a listed style and keep notes to 80 characters.', 400);
  }
  const places = await geocode(city);
  if (!places.length) {
    throw new ServiceError('city_not_found', `No city matched “${city}”. Check the spelling and try again.`, 404);
  }
  const normalized = city.toLowerCase();
  const exact = places.filter(place => place.name.toLowerCase() === normalized);
  const candidates = exact.length === 1 ? exact : exact.length > 1 ? exact : places;
  const place = placeId === null ? (candidates.length === 1 ? candidates[0] : undefined)
    : candidates.find(candidate => String(candidate.id) === placeId);
  if (!place) return { kind: 'choose_city', places: candidates } as const;

  const weather = await getWeather(place);
  const recommendation = outfitQueryBuilder(weather, style as Style, nuance);
  const key = pexelsKey?.trim();
  const result = { kind: 'result', place, weather, condition: describeWeather(weather.weather_code),
    recommendation, pexelsEnabled: Boolean(key) } as const;
  const photos = new Map<string, OutfitPhoto>();
  let usedFallback = false;
  let imageError: { code: string; message: string } | undefined;
  async function collect(search: () => Promise<OutfitPhoto[]>) {
    try {
      for (const photo of await search()) {
        if (!photos.has(photo.id)) photos.set(photo.id, photo);
      }
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;
      imageError ??= { code: error.code, message: error.message };
    }
  }

  if (key) {
    await collect(() => searchPexels(recommendation.photoQuery, key));
    if (photos.size < 4 && recommendation.photoQuery !== recommendation.fallbackQuery && !imageError) {
      usedFallback = true;
      await collect(() => searchPexels(recommendation.fallbackQuery, key));
    }
  }
  if (photos.size < 4) {
    usedFallback = true;
    await collect(() => searchPhotos(recommendation.fallbackQuery));
  }
  const gallery = [...photos.values()].slice(0, 4);
  let referenceCount = 0;
  if (gallery.length < 4) {
    const seenFiles = new Set(gallery.map(photo => (new URL(photo.image).pathname.split('/').at(-1) ?? '')
      .replace(/^\d+px-/, '')));
    for (const photo of photoReferences(recommendation.fallbackQuery)) {
      const file = (new URL(photo.image).pathname.split('/').at(-1) ?? '');
      if (seenFiles.has(file)) continue;
      gallery.push(photo);
      referenceCount++;
      if (gallery.length === 4) break;
    }
  }
  return { ...result, photos: gallery, usedFallback, referenceCount, imageError };
}
