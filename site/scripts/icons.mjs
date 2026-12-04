// Rasterise public/icon.svg into the PNG sizes the web manifest needs.
import sharp from 'sharp';
for (const n of [192, 512]) await sharp('public/icon.svg').resize(n, n).png().toFile(`public/icon-${n}.png`);
console.log('icons written');
