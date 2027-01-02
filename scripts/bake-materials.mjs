// Offline, repeatable WebP bake. No per-pixel lighting pass in gameplay.
// node scripts/bake-materials.mjs
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const data = await page.evaluate(() => {
    const out = document.createElement("canvas");
    out.width = 1536;
    out.height = 1280;
    const c = out.getContext("2d", { alpha: false });
    let seed = 124716;
    const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
    const values = Float32Array.from({ length: 65536 }, random);
    const smooth = (x) => x * x * (3 - 2 * x);
    function noise(x, y, n, m = n) {
      x *= n;
      y *= m;
      const ix = Math.floor(x),
        iy = Math.floor(y),
        u = smooth(x - ix),
        v = smooth(y - iy);
      const a = ((ix % n) + n) % n,
        b = ((iy % m) + m) % m,
        ax = (a + 1) % n,
        by = (b + 1) % m;
      return (
        (values[b * 256 + a] * (1 - u) + values[b * 256 + ax] * u) * (1 - v) +
        (values[by * 256 + a] * (1 - u) + values[by * 256 + ax] * u) * v
      );
    }
    function tile(ox, oy, n, pixel) {
      const image = c.createImageData(n, n);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = (j * n + i) * 4;
          const [r, g, b] = pixel(i / n, j / n);
          image.data[k] = r;
          image.data[k + 1] = g;
          image.data[k + 2] = b;
          image.data[k + 3] = 255;
        }
      c.putImageData(image, ox, oy);
    }
    tile(0, 0, 768, (x, y) => {
      const green =
        noise(x, y, 6) * 46 +
        noise(x, y, 20) * 24 +
        noise(x, y, 55) * 21 +
        random() * 24;
      return [green - 2, green + 33, 13 + green * 0.27];
    });
    c.save();
    c.beginPath();
    c.rect(0, 0, 768, 768);
    c.clip();
    // Grow blades in clumps with lighter sun-facing edges.
    for (let i = 0; i < 48000; i++) {
      const x = random() * 768,
        y = random() * 768,
        l = 2 + random() * 10;
      const bend = l * (0.55 + noise(x / 768, y / 768, 10) - random() * 0.75);
      c.fillStyle = [
        "#222e0cb3",
        "#f4f28080",
        "#bada5a88",
        "#1c411488",
        "#8dba3c8c",
      ][i % 5];
      for (const ox of x < 16 ? [0, 768] : x > 750 ? [0, -768] : [0])
        for (const oy of y < 16 ? [0, 768] : [0]) {
          c.beginPath();
          c.moveTo(x + ox, y + oy);
          c.quadraticCurveTo(
            x + ox + bend * 0.22,
            y + oy - l * 0.8,
            x + ox + bend,
            y + oy - l,
          );
          c.quadraticCurveTo(
            x + ox + 1.6,
            y + oy - l * 0.42,
            x + ox + 1.8,
            y + oy,
          );
          c.fill();
        }
    }
    c.restore();
    const wave = (x, y) =>
      noise(x, y, 6, 17) * 0.54 +
      noise(x, y, 15, 41) * 0.25 +
      noise(x, y, 33, 87) * 0.13 +
      noise(x, y, 50, 164) * 0.08;
    tile(768, 0, 768, (x, y) => {
      const u = x + 0.08 * noise(x, y, 4, 11),
        v = y + 0.058 * noise(x, y, 6, 8);
      const h = wave(u, v),
        slope = wave(u, v + 0.002) - h;
      const edge = Math.min(
        Math.abs(noise(u, v, 10, 20) - 0.5),
        Math.abs(noise(u + 0.41, v + 0.18, 8, 17) - 0.5),
      );
      const caustic =
        (Math.exp(-edge * 100) * 108 + Math.exp(-edge * 27) * 36) *
        (0.25 + noise(x, y, 6, 11));
      const spec = 220 * Math.max(0, Math.min(1, slope * 13)) ** 3;
      const light = caustic + spec + random() * 5;
      return [h * 14 + light, 44 + h * 85 + light, 64 + h * 83 + light * 0.93];
    });
    function rock(x, y) {
      return (
        noise(x, y, 5) * 0.44 +
        noise(x, y, 13) * 0.25 +
        noise(x, y, 27) * 0.15 +
        noise(x, y, 67) * 0.09 +
        noise(x, y, 144) * 0.07
      );
    }
    tile(0, 768, 512, (x, y) => {
      const h = rock(x, y),
        normal = rock(x + 0.002, y + 0.002) - h;
      const value = 32 + 186 * h + normal * 1010 + (random() - 0.5) * 46;
      return [value, value, value];
    });
    tile(512, 768, 512, (x, y) => {
      const shade =
        noise(x, y, 5) * 0.51 +
        noise(x, y, 14) * 0.27 +
        noise(x, y, 43) * 0.17 +
        noise(x, y, 122) * 0.05;
      const l =
        30 + 191 * smooth(Math.max(0, Math.min(1, (shade - 0.36) / 0.29)));
      return [l, l, l];
    });
    tile(1024, 768, 512, (x, y) => {
      const v = y + noise(x, y, 3, 8) * 0.045;
      const grain =
        noise(x, v, 4, 89) * 47 +
        noise(x, v, 12, 210) * 54 +
        noise(x, v, 5, 9) * 45;
      return [63 + grain, 30 + grain * 0.75, 18 + grain * 0.55];
    });
    return out.toDataURL("image/webp", 0.93).split(",")[1];
  });
  await writeFile(
    new URL("../src/environment/materials.webp", import.meta.url),
    Buffer.from(data, "base64"),
  );
} finally {
  await browser.close();
}
