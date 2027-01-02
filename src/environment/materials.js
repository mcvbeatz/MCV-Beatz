// Single immutable texture atlas, with at most five lazily extracted repeat tiles.
const atlas = typeof Image !== "undefined" ? new Image() : null;
const tiles = new Map();
const regions = {
  grass: [0, 0, 768],
  water: [768, 0, 768],
  stone: [0, 768, 512],
  canopy: [512, 768, 512],
  wood: [1024, 768, 512],
};
export let loaded = false;
if (atlas) atlas.src = new URL("./materials.webp", import.meta.url).href;
export const materialsReady = atlas
  ?.decode?.()
  .then(() => {
    loaded = true;
  })
  .catch(() => {});
export function pattern(c, key, scale = 1) {
  if (!loaded) return null;
  let tile = tiles.get(key);
  if (!tile) {
    const [x, y, n] = regions[key];
    tile = document.createElement("canvas");
    tile.width = tile.height = n;
    tile.getContext("2d").drawImage(atlas, x, y, n, n, 0, 0, n, n);
    tiles.set(key, tile);
  }
  const paint = c.createPattern(tile, "repeat");
  paint.setTransform(new DOMMatrix().scale(scale));
  return paint;
}
export function material(
  c,
  key,
  alpha,
  scale,
  x,
  y,
  w,
  h,
  blend = "soft-light",
) {
  const paint = pattern(c, key, scale);
  if (!paint) return;
  c.save();
  c.globalAlpha *= alpha;
  c.globalCompositeOperation = blend;
  c.fillStyle = paint;
  c.fillRect(x, y, w, h);
  c.restore();
}
export function seeded(seed) {
  return () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function pool(c, x, y, w, h, rgb) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgb);
  g.addColorStop(1, rgb.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export function shaft(c, x, y, w, h, angle, color) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  for (const [u, v] of [
    [-0.42, -0.26],
    [-0.22, 0.07],
    [0.1, 0.18],
    [0.36, 0.4],
  ]) {
    c.beginPath();
    c.moveTo(u * w, 0);
    c.lineTo(v * w, 0);
    c.lineTo(v * w * 2.7, h);
    c.lineTo(u * w * 2.7, h);
    c.fill();
  }
  c.restore();
}
export function bevel(c, path, width, dark, light) {
  c.save();
  c.lineWidth = width;
  c.strokeStyle = dark;
  c.stroke(path);
  c.translate(-0.8, -1.2);
  c.lineWidth = width * 0.5;
  c.strokeStyle = light;
  c.stroke(path);
  c.restore();
}
export function rosette(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  const star = new Path2D();
  for (let i = 0; i < 16; i++) {
    const radius = i % 2 ? 0.24 : i % 4 ? 0.64 : 1;
    star.lineTo(
      Math.cos((i * Math.PI) / 8) * radius * r,
      Math.sin((i * Math.PI) / 8) * radius * r,
    );
  }
  star.closePath();
  c.fillStyle = color;
  c.fill(star);
  c.lineWidth = 0.9;
  c.strokeStyle = "#ffe0a799";
  c.stroke(star);
  c.fillStyle = "#302634";
  c.beginPath();
  c.arc(0, 0, r * 0.105, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
