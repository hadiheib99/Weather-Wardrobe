import assert from 'node:assert/strict';
import { test } from 'node:test';
import { outfitQueryBuilder } from '../src/server/outfitQueryBuilder.ts';
import { describeWeather } from '../src/server/weatherCodes.ts';
import { wardrobe } from './wardrobe.ts';
import type { CurrentWeather, Place } from '../src/types.ts';

const berlin: Place = { id: 1, name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405 };
const other: Place = { id: 2, name: 'Berlin', country: 'United States', latitude: 44.47, longitude: -71.18 };
const current: CurrentWeather = {
  temperature_2m: 11, apparent_temperature: 9, precipitation: 0,
  rain: 0, weather_code: 61, wind_speed_10m: 30,
};

function photo(id: number) {
  return {
    pageid: id, title: `File:Outfit ${id}.jpg`,
    imageinfo: [{
      mime: 'image/jpeg', thumburl: `https://upload.wikimedia.org/fixture/${id}.jpg`,
      descriptionurl: `https://commons.wikimedia.org/wiki/File:Outfit_${id}.jpg`,
      extmetadata: {
        Artist: { value: '<a>Photographer &amp; Co.</a>' },
        LicenseShortName: { value: 'CC BY-SA 4.0' },
        LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' },
      },
    }],
  };
}

test('weather rules cover tier boundaries and condition precedence', () => {
  for (const [value, tier] of [[-1, 'freezing'], [0, 'cold'], [10, 'cool'], [18, 'mild'], [26, 'hot']] as const) {
    const dry = { ...current, apparent_temperature: value, weather_code: 0, wind_speed_10m: 0 };
    assert.match(outfitQueryBuilder(dry, 'minimalist').query, new RegExp(`^clear ${tier} minimalist`));
  }
  const rain = outfitQueryBuilder(current, 'formal', '  neutral   colors ');
  assert.equal(rain.query, 'rainy cold business waterproof trench coat neutral colors outfit');
  assert.match(rain.explanation, /wind-resistant/);
  assert.match(outfitQueryBuilder({ ...current, weather_code: 85, rain: 1 }, 'casual').query, /^snowy.*insulated waterproof/);
  assert.match(outfitQueryBuilder({ ...current, apparent_temperature: 18, weather_code: 500 }, 'sporty').query, /^windy.*athleisure lightweight windbreaker/);
  assert.equal(describeWeather(95), 'Thunderstorm');
  assert.equal(describeWeather(500), 'Unknown conditions');
});

test('city choice, weather, image fallback, and recoverable errors', async t => {
  let geocodeResults = [berlin, other];
  let mode = 'fallback';
  let searches = 0;
  t.mock.method(globalThis, 'fetch', async (url: URL, options: RequestInit) => {
    if (url.hostname === 'geocoding-api.open-meteo.com') {
      assert.equal(url.searchParams.get('count'), '5');
      return Response.json({ results: geocodeResults });
    }
    if (url.hostname === 'api.open-meteo.com') {
      assert.equal(url.searchParams.get('latitude'), '52.52');
      assert.equal(url.searchParams.get('current'), Object.keys(current).join(','));
      return Response.json({ current });
    }
    searches++;
    if (url.hostname === 'api.pexels.com') {
      assert.equal(new Headers(options.headers).get('Authorization'), 'fixture');
      assert.equal(url.searchParams.get('per_page'), '4');
      const search = url.searchParams.get('query');
      assert.ok(search === 'casual trench coat' || search === 'trench coat');
      if (search === 'trench coat') return new Response(null, { status: 429 });
      return Response.json({ photos: [{
        id: 42, photographer: 'Example', alt: 'Trench coat',
        url: 'https://www.pexels.com/photo/42/',
        src: { medium: 'https://images.pexels.com/photos/42/example.jpg' },
      }] });
    }
    assert.equal(url.hostname, 'commons.wikimedia.org');
    assert.equal(new Headers(options.headers).has('Authorization'), false);
    assert.equal(url.searchParams.get('gsrnamespace'), '6');
    assert.equal(url.searchParams.get('prop'), 'imageinfo');
    assert.equal(url.searchParams.get('gsrsearch'), 'trench coat filetype:bitmap');
    if (mode === 'rate') return Response.json({ error: { code: 'maxlag' } });
    if (mode === 'empty') return Response.json({ batchcomplete: true });
    return Response.json({ query: { pages: [photo(1), photo(2), photo(3), photo(4)] } });
  });

  await assert.rejects(wardrobe(new URLSearchParams()), { code: 'invalid_city' });
  const query = new URLSearchParams({ city: 'Berlin' });
  assert.deepEqual((await wardrobe(query)).kind, 'choose_city');
  query.set('place', '1');
  const result = await wardrobe(query);
  assert.equal(result.kind, 'result');
  assert.equal(result.condition, 'Slight rain');
  assert.deepEqual(result.photos.map(item => item.id), ['1', '2', '3', '4']);
  assert.equal(result.usedFallback, true);
  assert.equal(result.photos[0].creator, "Photographer & Co.");
  assert.match(result.photos[0].licenseUrl, /creativecommons/);
  assert.match(result.photos[0].image, /upload.wikimedia/);
  assert.equal(searches, 1);

  const keyed = await wardrobe(query, 'fixture');
  assert.equal(keyed.kind, 'result');
  assert.equal(keyed.pexelsEnabled, true);
  assert.equal(keyed.photos[0].provider, 'Pexels');
  assert.equal(keyed.photos[1].provider, 'Wikimedia Commons');
  assert.equal(keyed.photos.length, 4);

  mode = 'rate';
  const limited = await wardrobe(query, 'fixture');
  assert.equal(limited.kind, 'result');
  assert.equal(limited.imageError?.code, 'rate_limited');
  assert.equal(limited.photos.length, 4);
  assert.equal(limited.referenceCount, 3);

  mode = 'empty';
  const empty = await wardrobe(query);
  assert.equal(empty.kind, 'result');
  assert.equal(empty.photos.length, 4);
  assert.equal(empty.referenceCount, 4);
  assert.ok(empty.photos.every(item => item.provider === 'Wikimedia Commons'
    && item.image.startsWith('https://upload.wikimedia.org/')
    && item.licenseUrl.startsWith('https://creativecommons.org/')));
  assert.equal(empty.usedFallback, true);

  geocodeResults = [];
  await assert.rejects(wardrobe(query), { code: 'city_not_found' });
});

test('HTTP handler serves UI assets and returns structured validation errors', async () => {
  const { handleRequest } = await import('../src/server/index.ts');
  async function request(path: string, method = 'GET') {
    const headers = new Map<string, string>();
    let code = 0;
    let body = '';
    const response = {
      setHeader(name: string, value: string) { headers.set(name, value); },
      writeHead(status: number, fields: Record<string, string>) {
        code = status;
        for (const [name, value] of Object.entries(fields)) headers.set(name, value);
      },
      end(content: string | Buffer) { body = String(content); },
    };
    await handleRequest({ method, url: path } as Parameters<typeof handleRequest>[0],
      response as unknown as Parameters<typeof handleRequest>[1]);
    return { code, body, headers };
  }
  const page = await request('/');
  assert.equal(page.code, 200);
  assert.match(page.body, /<title>Weather Wardrobe<\/title>/);
  assert.ok(page.headers.has('Content-Security-Policy'));
  assert.equal((await request('/app.js')).code, 200);
  assert.equal((await request('/styles.css')).code, 200);
  assert.equal((await request('/.env')).code, 404);
  const invalid = await request('/api/wardrobe?city=%20');
  assert.equal(invalid.code, 400);
  assert.equal(JSON.parse(invalid.body).code, 'invalid_city');
  assert.equal((await request('/api/wardrobe', 'POST')).code, 405);
});
