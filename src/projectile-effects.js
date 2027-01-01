// The renderer has already translated to the shot and rotated +X along
// its velocity. The wake grows with actual travel and restarts at portals.
const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const TAU = Math.PI * 2;

function glow(c, radius, color, edge) {
  const light = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, edge);
  c.fillStyle = light;
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
}

// Stable phases let the sparks and spray travel without storing particles.
function spray(c, t, length, water) {
  for (let i = 0; i < (water ? 22 : 13); i++) {
    const age = (i * 0.618 + t * (1.65 + 0.35 * Math.cos(i))) % 1;
    const side = i % 2 ? 1 : -1;
    const size = (water ? 2.9 : 1.9) * (1 - age * 0.68);
    const x = 6 - length * age;
    const y =
      side * (12 + Math.sin(3.9 * i) * 7 + age * (14 + 11 * Math.sin(i))) +
      Math.sin(i + t * 8) * 3;
    c.globalAlpha = Math.sin(age * Math.PI);
    c.beginPath();
    c.ellipse(x, y, size * (1.8 + Math.cos(i)), size, -side * 0.22, 0, TAU);
    c.fillStyle = water
      ? i % 3
        ? "#c7faff"
        : "#49cfff"
      : i % 3
        ? "#ffe369"
        : "#ff7026";
    c.fill();
    if (water && size > 1.5) {
      c.fillStyle = "#ffffff";
      c.fillRect(x, y - size * 0.7, size, 0.85);
    }
  }
}

export function drawFireball(c, p, time) {
  const t = reduced?.matches ? 0 : time;
  const scale = p.r / 20;
  const length = 18 + Math.min(82, (p.trail || 0) / scale);
  c.save();
  c.scale(scale, scale);
  glow(c, 43, "#ff9b15cc", "#ff440000");
  const flame = c.createLinearGradient(-length, 0, 20, 0);
  flame.addColorStop(0, "#f6330200");
  flame.addColorStop(0.38, "#ff4204cc");
  flame.addColorStop(0.84, "#ff7d0b");
  flame.addColorStop(1, "#ff3508");
  // Nested, independently flickering tongues stream back from the hot core.
  for (let i = 0; i < 3; i++) {
    const phase = t * 15 + i * 2.1;
    const tip = length * (1 - i * 0.24) * (0.92 + 0.08 * Math.sin(phase));
    const curl = 9 * Math.sin(phase * 0.73);
    const bend = 6 * Math.sin(phase + 1);
    c.save();
    c.scale(1 - i * 0.2, (1 - i * 0.29) * (0.97 + 0.045 * Math.cos(phase)));
    c.beginPath();
    c.moveTo(0, -20);
    c.bezierCurveTo(-tip * 0.3, -19, -tip * 0.32, -9, -tip * 0.76, -18 + curl);
    c.quadraticCurveTo(-tip * 0.52, -4 + bend, -tip * 0.32, -7);
    c.bezierCurveTo(-tip * 0.52, 0, -tip * 0.76, -13 + bend, -tip, curl);
    c.bezierCurveTo(
      -tip * 0.83,
      2 + curl,
      -tip * 0.61,
      13,
      -tip * 0.35,
      8 + bend,
    );
    c.quadraticCurveTo(-tip * 0.49, 17, -tip * 0.65, 17 + curl);
    c.bezierCurveTo(-tip * 0.31, 15 + bend, -tip * 0.36, 21, 0, 20);
    c.bezierCurveTo(26, 19, 28, -18, 0, -20);
    c.fillStyle = i === 0 ? flame : i === 1 ? "#ffcc28" : "#fffdb3";
    c.fill();
    c.restore();
  }
  glow(c, 18, "#fffffa", "#fff25300");
  spray(c, t, length, false);
  c.restore();
}

export function drawWaterBurst(c, p, time) {
  const t = reduced?.matches ? 0 : time;
  const length = 17 + Math.min(106, p.trail || 0);
  const wobble = Math.sin(t * 15) * 3;
  c.save();
  const scale = p.r / 18;
  c.scale(scale, scale);
  glow(c, 30, "#67f4ffbc", "#68eaff00");
  const water = c.createLinearGradient(0, -19, 0, 20);
  water.addColorStop(0, "#eeffff");
  water.addColorStop(0.2, "#62eaff");
  water.addColorStop(0.55, "#088ff0de");
  water.addColorStop(0.8, "#075fbfe5");
  water.addColorStop(1, "#63eaff");
  c.beginPath();
  c.moveTo(-length, wobble);
  c.bezierCurveTo(-length * 0.54, -6 + wobble, -length * 0.3, -19, 0, -18);
  c.bezierCurveTo(10, -20, 14, -11, 15, -6);
  c.bezierCurveTo(24, 0, 14, 19, 0, 17);
  c.bezierCurveTo(
    -length * 0.31,
    22 + wobble,
    -length * 0.45,
    3,
    -length,
    wobble,
  );
  c.fillStyle = water;
  c.fill();
  c.strokeStyle = "#b1faffbb";
  c.lineWidth = 1.4;
  c.stroke();
  // Twisting translucent streams and a breaking white crest.
  c.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const phase = i * 2.4 + t * 9;
    const y = 13 * Math.sin(phase);
    const x = -length * (0.48 + 0.45 * Math.sin(i * 3.6 + 0.8));
    c.beginPath();
    c.moveTo(x, y * 0.7 + wobble);
    c.bezierCurveTo(x * 0.57, y - 11 * Math.cos(phase), -22, y + 5, 5, y * 0.6);
    c.strokeStyle = i % 3 ? "#b7feffad" : "#5edaff8c";
    c.lineWidth = 1 + 1.9 * Math.sin(phase) ** 2;
    c.stroke();
  }
  c.fillStyle = "#e8ffff";
  for (let i = 0; i < 21; i++) {
    const a = -1.91 + i * 0.19;
    const r = 15 + 2.5 * Math.sin(i * 4 + t * 16);
    c.beginPath();
    c.ellipse(
      Math.cos(a) * r,
      Math.sin(a) * r,
      1.9 + Math.sin(t * 12 + i),
      3.3,
      a,
      0,
      TAU,
    );
    c.fill();
  }
  spray(c, t, length, true);
  c.restore();
}
