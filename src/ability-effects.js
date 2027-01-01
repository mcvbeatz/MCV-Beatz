import { PORTAL_SLIDE_SECONDS } from "./portals.js";

const TAU = Math.PI * 2;
const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const clamp = (n) => Math.min(1, Math.max(0, n));

// Map a fighter's center into the portal, never across the distance between
// portals. The camera, collision coordinates and inputs use the real position.
export function portalPose(a, time) {
  const slide = a.portalSlide;
  if (!slide || a.removed || reduced?.matches) return null;
  const t = clamp((time - slide.at) / PORTAL_SLIDE_SECONDS);
  if (t >= 1 || slide.exiting === !!(a.transit || a.dimension)) return null;
  const visible = slide.exiting ? 1 - (1 - t) ** 2 : 1 - t * t;
  const strength = slide.exiting ? 1 - visible : visible;
  return {
    x: a.x + (slide.x - a.x) * strength,
    y: a.y + (slide.y - a.y) * strength + (1 - visible) * 18,
    scale: 0.12 + visible * 0.88,
    alpha: Math.min(1, visible * 2.5),
  };
}

export function drawReflectBeam(c, e) {
  const dx = e.toX - e.x,
    dy = e.toY - e.y;
  const length = Math.hypot(dx, dy);
  const progress = 1 - e.life / e.max;
  const head = length * (reduced?.matches ? 1 : Math.min(1, progress * 3.2));
  const tail = length * clamp((progress - 0.34) / 0.66) ** 2;
  c.save();
  c.translate(e.x, e.y - 29);
  c.rotate(Math.atan2(dy, dx));
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(tail, 0);
  c.lineTo(head, 0);
  for (const [width, color] of [
    [18, "#688cff35"],
    [10, "#73ddff80"],
    [5, "#b9ffff"],
    [2, "#ffffff"],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  // Iridescent filaments converge on a bright moving glint.
  for (const side of [-1, 1]) {
    c.strokeStyle = side > 0 ? "#ffdc98" : "#efbbff";
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(tail, 0);
    c.bezierCurveTo(
      tail + (head - tail) * 0.3,
      side * 19,
      head - (head - tail) * 0.25,
      -side * 18,
      head,
      0,
    );
    c.stroke();
  }
  c.translate(head, 0);
  c.rotate(-0.4);
  c.fillStyle = "#f4ffff";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 4 : 17;
    c.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r);
  }
  c.fill();
  c.restore();
}

export function drawSpringFlash(c, r, age) {
  if (age >= 0.62 || reduced?.matches) return;
  const p = clamp(age / 0.62);
  c.save();
  c.globalAlpha *= (1 - p) ** 2;
  const flash = c.createRadialGradient(0, 0, 0, 0, 0, r);
  flash.addColorStop(0, "#ffffff");
  flash.addColorStop(0.4, "#d9fff1ef");
  flash.addColorStop(1, "#50ffce00");
  c.fillStyle = flash;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.strokeStyle = "#faffff";
  c.lineWidth = 4 * (1 - p) + 0.6;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.stroke();
  c.fillStyle = "#f5fffe";
  for (let i = 0; i < 20; i++) {
    const angle = i * 2.4;
    const reach = r * (0.55 + 0.42 * Math.sin(i * 7) ** 2);
    c.beginPath();
    c.ellipse(
      Math.cos(angle) * reach,
      Math.sin(angle) * reach,
      3 + 5 * (1 - p),
      1.55,
      angle,
      0,
      TAU,
    );
    c.fill();
  }
  c.restore();
}

export function drawSteam(c, h) {
  const t = 1 - h.life / h.max;
  c.save();
  c.translate(h.x, h.y);
  for (let i = 0; i < 18; i++) {
    const age = (t - (i % 6) * 0.056) / 0.65;
    if (age <= 0 || age >= 1) continue;
    const a = i * 2.4;
    const reach = h.r * (0.22 + (0.62 * ((i * 7) % 13)) / 13);
    const lift = reduced?.matches ? 0.35 : age;
    const x = Math.cos(a) * reach + Math.sin(a + lift * 5) * 9;
    const y = Math.sin(a) * reach * 0.62 - 74 * lift;
    const r = 12 + 25 * lift;
    const smoke = c.createRadialGradient(x, y, 0, x, y, r);
    smoke.addColorStop(0, "#f9ffffc0");
    smoke.addColorStop(0.56, "#c4d6da78");
    smoke.addColorStop(1, "#b6ced300");
    c.globalAlpha = Math.sin(Math.PI * age);
    c.fillStyle = smoke;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.restore();
}
