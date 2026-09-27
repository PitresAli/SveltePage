import sharp from 'sharp';
import path from 'node:path';

const sourceDirectory = path.resolve('static/images/earth');
const maps = [
  ['2k_earth_daymap.jpg', '1k_earth_daymap.webp', 78],
  ['2k_earth_nightmap.jpg', '1k_earth_nightmap.webp', 78],
  ['2k_earth_clouds.jpg', '1k_earth_clouds.webp', 80],
  ['2k_earth_normal_map.jpg', '1k_earth_normal_map.webp', 76],
  ['2k_earth_specular_map.jpg', '1k_earth_specular_map.webp', 76],
  ['4k_earth_daymap.jpg', '4k_earth_daymap.webp', 88, 4096],
  ['4k_earth_nightmap.jpg', '4k_earth_nightmap.webp', 88, 4096],
  ['4k_earth_clouds.jpg', '4k_earth_clouds.webp', 78, 4096]
];

for (const [source, output, quality, width = 1024] of maps) {
  await sharp(path.join(sourceDirectory, source))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 6 })
    .toFile(path.join(sourceDirectory, output));
}
