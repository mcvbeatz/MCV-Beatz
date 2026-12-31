// All coordinates are world units. Reuse the renderer's baked map so nested
// Heatwaves never sample each other, the fighters or the HUD.
const TAU = 2 * Math.PI;
const reducedMotion = globalThis.matchMedia?.(
  "(prefers-reduced-motion: reduce)",
);

function refractFloor(c, floor, map, x, y, r, time, strength) {
  const sx = floor.width / (map?.width || 1024);
  const sy = floor.height / (map?.height || 680);
  const { a, d, e, f } = c.getTransform();
  const top = Math.max(-r, -f / d - y);
  const bottom = Math.min(r, (c.canvas.height - f) / d - y);
  const step = Math.max(3 / d, r / 60);
  c.save();
  // Two rising wave frequencies shift and stretch narrow bands. Taper the
  // displacement at the boundary so the floor blends back into place.
  for (let v = top; v < bottom; v += step) {
    const falloff = 1 - (v / r) ** 2;
    const half = r * Math.sqrt(falloff);
    if (
      half < 1 ||
      (x + half) * a + e < 0 ||
      (x - half) * a + e > c.canvas.width
    )
      continue;
    const phase = v * 0.071 + time * 5;
    const ripple = Math.sin(phase) + 0.48 * Math.sin(v * 0.18 + time * 8);
    const dx = 3.6 * ripple * falloff;
    const stretch = 2.2 * Math.cos(phase * 0.72) * falloff;
    const dy = 1.8 * Math.cos(v * 0.05 + time * 4) * falloff;
    const h = Math.min(step, bottom - v);
    c.globalAlpha = strength * 0.78 * Math.min(1, falloff * 4);
    c.drawImage(
      floor,
      (x - half + dx - stretch) * sx,
      (y + v + dy) * sy,
      (half + stretch) * 2 * sx,
      h * sy,
      x - half,
      y + v,
      half * 2,
      h,
    );
  }
  c.restore();
}

export function drawHeatwave(c, field, time, floor, map) {
  const { x, y, r } = field;
  const { a, d, e, f } = c.getTransform();
  if (
    (x + r) * a + e < 0 ||
    (x - r) * a + e > c.canvas.width ||
    (y + r) * d + f < 0 ||
    (y - r) * d + f > c.canvas.height
  )
    return;
  const still = reducedMotion?.matches;
  const t = still ? 0 : time;
  const strength =
    c.globalAlpha * Math.min(1, Math.max(0, (field.life ?? 1) * 4));
  if (floor && !still) refractFloor(c, floor, map, x, y, r, t, strength);

  c.save();
  c.translate(x, y);
  c.globalAlpha = strength;
  const warmth = c.createRadialGradient(0, 0, 0, 0, 0, r);
  warmth.addColorStop(0, "#ff9a3826");
  warmth.addColorStop(0.65, "#ff75232e");
  warmth.addColorStop(0.91, "#ffad5529");
  warmth.addColorStop(1, "#ff9b3400");
  c.fillStyle = warmth;
  c.fillRect(-r, -r, 2 * r, 2 * r);

  // Translucent, tapering convection currents also read over plain floors.
  c.fillStyle = "#ffda92";
  for (let i = 0; i < 54; i++) {
    const phase = i * 2.4;
    const age = (t * (0.42 + (i % 4) * 0.07) + i * 0.618) % 1;
    const radius = r * Math.sqrt((i + 0.5) / 54);
    const px = Math.cos(phase) * radius;
    const py = Math.sin(phase) * radius;
    const lift = Math.min(1, (Math.sqrt(r * r - px * px) - Math.abs(py)) / 68);
    const base = py + (48 - 64 * age) * lift;
    const height = 52 * lift;
    const sway = Math.sin(phase + age * 6) * 13;
    const width = 5 + 4 * Math.cos(phase + t);
    c.globalAlpha = strength * Math.sin(age * Math.PI) * 0.24;
    c.beginPath();
    c.moveTo(px, base);
    c.bezierCurveTo(
      px - sway,
      base - height * 0.4,
      px + sway,
      base - height * 0.6,
      px,
      base - height,
    );
    c.bezierCurveTo(
      px + sway + width,
      base - height * 0.6,
      px - sway + width,
      base - height * 0.4,
      px,
      base,
    );
    c.fill();
  }
  c.restore();
}

// Render in the victim's local space, with the same visibility as their sprite.
export function drawContactBurn(c, time, scale, feet) {
  const t = reducedMotion?.matches ? 0 : time;
  c.save();
  c.translate(0, feet);
  c.scale(scale, scale);
  const glow = c.createRadialGradient(0, -9, 1, 0, -9, 29);
  glow.addColorStop(0, "#ffae39a6");
  glow.addColorStop(0.55, "#ff4f1755");
  glow.addColorStop(1, "#ec350000");
  c.fillStyle = glow;
  c.fillRect(-30, -39, 60, 60);
  const fire = c.createLinearGradient(0, 1, 0, -31);
  fire.addColorStop(0, "#ff650044");
  fire.addColorStop(0.19, "#fff6a9");
  fire.addColorStop(0.4, "#ffad19");
  fire.addColorStop(0.72, "#ff4a09de");
  fire.addColorStop(1, "#ed2d001a");
  for (let i = -3; i <= 3; i++) {
    const phase = t * (10 + i * 0.52) + 2.7 * i;
    const height =
      12 + Math.abs(i) * 4.5 + 5 * Math.sin(phase) + 3 * Math.cos(phase * 1.7);
    const bend = 5 * Math.sin(phase * 0.7);
    const side = i * 5.8 + Math.sin(phase);
    c.save();
    c.translate(side, -Math.abs(i) * 0.6 + Math.cos(phase) * 1.8);
    c.scale(i % 2 ? -1 : 1, 1);
    c.fillStyle = fire;
    c.beginPath();
    c.moveTo(-5, 0);
    c.bezierCurveTo(-9, -10, bend + 2, -height * 0.52, bend - 3, -height);
    c.bezierCurveTo(
      bend + 7,
      -height * 0.63,
      2,
      -height * 0.52,
      5,
      -height * 0.68,
    );
    c.quadraticCurveTo(9, -4, 2, 0);
    c.quadraticCurveTo(-2, 2, -5, 0);
    c.fill();
    c.fillStyle = "#fffbc3bd";
    c.beginPath();
    c.moveTo(-3, -2);
    c.quadraticCurveTo(-3, -7, bend * 0.7, -height * 0.55);
    c.quadraticCurveTo(5, -4, 1, -2);
    c.fill();
    c.restore();
  }
  const opacity = c.globalAlpha;
  c.fillStyle = "#ffcb58";
  for (let i = 0; i < 10; i++) {
    const age = (t * 1.4 + i * 0.37) % 1;
    c.globalAlpha = opacity * (1 - age);
    c.beginPath();
    c.ellipse(
      20 * Math.sin(i * 2.4) + 3 * Math.sin(t * 7 + i),
      -10 - age * 37,
      0.95,
      2,
      0.4 * Math.sin(i),
      0,
      TAU,
    );
    c.fill();
  }
  c.restore();
}
