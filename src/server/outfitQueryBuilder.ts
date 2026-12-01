import type { CurrentWeather, Style } from '../types.ts';
import { snowCodes, wetCodes } from './weatherCodes.ts';

export const styles = {
  casual: 'casual',
  formal: 'business',
  streetwear: 'streetwear',
  sporty: 'athleisure',
  minimalist: 'minimalist',
} satisfies Record<Style, string>;

const tiers = [
  { below: 0, name: 'freezing', garment: 'insulated coat', reason: 'An insulated coat helps retain warmth.' },
  { below: 10, name: 'cold', garment: 'wool coat', reason: 'A warm coat and layers suit the cold air.' },
  { below: 18, name: 'cool', garment: 'light jacket', reason: 'A light jacket adds a removable layer.' },
  { below: 26, name: 'mild', garment: 'lightweight layers', reason: 'Light layers offer flexibility in mild conditions.' },
  { below: Infinity, name: 'hot', garment: 'breathable linen', reason: 'Breathable fabrics suit the heat.' },
];

export function outfitQueryBuilder(weather: CurrentWeather, style: Style, nuance = '') {
  const tier = tiers.find(({ below }) => weather.apparent_temperature < below)!;
  const snowy = snowCodes.has(weather.weather_code);
  const wet = wetCodes.has(weather.weather_code) || weather.rain > 0 || weather.precipitation > 0;
  const windy = weather.wind_speed_10m >= 30;
  const condition = snowy ? 'snowy' : wet ? 'rainy' : windy ? 'windy' : weather.weather_code <= 1 && weather.weather_code >= 0 ? 'clear' : '';
  let garment = tier.garment;
  let reason = tier.reason;
  if (snowy || (wet && weather.apparent_temperature < 0)) {
    garment = 'insulated waterproof coat';
    reason = 'An insulated waterproof coat helps keep out moisture and retain warmth.';
  } else if (wet) {
    garment = weather.apparent_temperature < 18 ? 'waterproof trench coat' : 'lightweight rain jacket';
    reason = 'A waterproof outer layer helps keep you dry.';
  } else if (windy && weather.apparent_temperature >= 10) {
    garment = 'lightweight windbreaker';
    reason = 'A windbreaker helps cut the wind.';
  }
  const garmentSearch = ({
    'insulated waterproof coat': 'winter coat',
    'insulated coat': 'winter coat',
    'lightweight layers': 'cardigan',
    'breathable linen': 'linen shirt',
  } as Record<string, string>)[garment] ?? garment.replace(/^(?:lightweight|waterproof) /, '');
  const cleanNuance = nuance.replace(/\s+/g, ' ').trim();
  return {
    query: [condition, tier.name, styles[style], garment, cleanNuance, 'outfit'].filter(Boolean).join(' '),
    photoQuery: [styles[style], garmentSearch, cleanNuance].filter(Boolean).join(' '),
    fallbackQuery: garmentSearch,
    explanation: [`It feels ${tier.name} at ${weather.apparent_temperature} °C.`, reason,
      windy && !reason.includes('wind') ? 'Look for a wind-resistant outer layer.' : '',
      `The search also uses your ${styles[style]} preference.`].filter(Boolean).join(' '),
  };
}
