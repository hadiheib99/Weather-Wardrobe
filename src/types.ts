export type Style = 'casual' | 'formal' | 'streetwear' | 'sporty' | 'minimalist';

export interface Place {
  id: number;
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface CurrentWeather {
  temperature_2m: number;
  apparent_temperature: number;
  precipitation: number;
  rain: number;
  weather_code: number;
  wind_speed_10m: number;
}

export interface OutfitPhoto {
  id: string;
  image: string;
  alt: string;
  provider: 'Wikimedia Commons' | 'Pexels';
  creator: string;
  source: string;
  license: string;
  licenseUrl: string;
}
