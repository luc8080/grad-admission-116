// Rasterise the logo into the PNG icons the web manifest and iOS need (run after editing public/icon.svg).
import sharp from 'sharp';
const art = () => `<path d="M17.5 24h2.5M28.5 24h2.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/><circle cx="11" cy="24" r="4.5" fill="#fff"/><circle cx="24" cy="24" r="3.7" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="37" cy="24" r="5.5" fill="#e8384f"/>`;
for (const n of [192, 512]) await sharp('public/icon.svg', { density: 600 }).resize(n, n).png().toFile(`public/icon-${n}.png`);
// full-bleed tiles: maskable keeps the art inside the 80% safe zone; apple-touch is masked by iOS
const full = (pad) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${48 + 2 * pad} ${48 + 2 * pad}"><rect x="${-pad}" y="${-pad}" width="${48 + 2 * pad}" height="${48 + 2 * pad}" fill="#1f2024"/>${art()}</svg>`);
await sharp(full(8), { density: 600 }).resize(512, 512).png().toFile('public/icon-maskable-512.png');
await sharp(full(4), { density: 600 }).resize(180, 180).png().toFile('public/apple-touch-icon.png');
console.log('ok');
