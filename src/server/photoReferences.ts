import type { OutfitPhoto } from '../types.ts';

const files = [
  ["Raincoat.jpg", "https://upload.wikimedia.org/wikipedia/commons/5/5b/Raincoat.jpg", "Hooded yellow raincoat", "B. Kroll", "Public domain", "publicdomain/mark/1.0/"],
  ["Trenchcoat.jpeg", "https://upload.wikimedia.org/wikipedia/commons/b/b6/Trenchcoat.jpeg", "Belted trench coat", "Hephaestos", "CC BY-SA 3.0", "licenses/by-sa/3.0/"],
  ["Burberrys_Trenchcoat.jpg", "https://upload.wikimedia.org/wikipedia/commons/2/2c/Burberrys_Trenchcoat.jpg", "Double-breasted trench coat", "MB-one", "CC BY-SA 2.0", "licenses/by-sa/2.0/"],
  ["Fishtail_Parka.jpg", "https://upload.wikimedia.org/wikipedia/commons/2/2c/Fishtail_Parka.jpg", "Fishtail parka", "TheModGy1964", "Public domain", "publicdomain/mark/1.0/"],
  ["Windjack_-_Windbreaker.jpg", "https://upload.wikimedia.org/wikipedia/commons/6/6d/Windjack_-_Windbreaker.jpg", "Hooded windbreaker", "Ridderspoor", "CC BY-SA 4.0", "licenses/by-sa/4.0/"],
  ["Cardigan,_sweater.JPG", "https://upload.wikimedia.org/wikipedia/commons/c/c1/Cardigan%2C_sweater.JPG", "Button-front cardigan", "Rovdyr", "CC BY 2.5", "licenses/by/2.5/"],
  ["White-tshirt.jpg", "https://upload.wikimedia.org/wikipedia/commons/a/a7/White-tshirt.jpg", "White T-shirt", "Paulinaela", "CC0 1.0", "publicdomain/zero/1.0/"],
  ["Shirt_images.jpg", "https://upload.wikimedia.org/wikipedia/commons/9/9b/Shirt_images.jpg", "Lightweight shirts", "Mohanraj55", "CC0 1.0", "publicdomain/zero/1.0/"],
  ["Printed_shirt.jpg", "https://upload.wikimedia.org/wikipedia/commons/f/ff/Printed_shirt.jpg", "Printed cotton shirt", "DA-AVDY", "CC BY-SA 4.0", "licenses/by-sa/4.0/"],
  ["Ashirtexample.jpg", "https://upload.wikimedia.org/wikipedia/commons/9/90/Ashirtexample.jpg", "Sleeveless shirt", "JLR64", "Public domain", "publicdomain/mark/1.0/"],
] as const;

const references: OutfitPhoto[] = files.map(([file, image, alt, creator, license, licensePath]) => ({
  id: `reference-${file}`,
  image, alt, creator, license,
  provider: 'Wikimedia Commons',
  source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
  licenseUrl: `https://creativecommons.org/${licensePath}`,
}));

const [raincoat, trench, doubleBreasted, parka, windbreaker, cardigan, tee, shirts, printed, sleeveless] = references;
const byGarment: Record<string, OutfitPhoto[]> = {
  'rain jacket': [raincoat, windbreaker, trench, doubleBreasted],
  'trench coat': [trench, doubleBreasted, raincoat, windbreaker],
  'winter coat': [parka, trench, doubleBreasted, cardigan],
  'wool coat': [doubleBreasted, parka, trench, cardigan],
  'light jacket': [windbreaker, trench, cardigan, shirts],
  'windbreaker': [windbreaker, raincoat, trench, cardigan],
  'cardigan': [cardigan, shirts, printed, tee],
  'linen shirt': [shirts, printed, tee, sleeveless],
};

export function photoReferences(garment: string): OutfitPhoto[] {
  return byGarment[garment] ?? [];
}
