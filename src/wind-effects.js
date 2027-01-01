// Procedural particles use simulation time and stable phases. No particle
// list, synchronized random numbers or additional network updates.
const TAU = Math.PI * 2;
const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

function dust(c) {
  const color = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  color.addColorStop(0, "#eed8afaa");
  color.addColorStop(0.5, "#c8ac8366");
  color.addColorStop(1, "#9d806300");
  return color;
}
function puff(c, gradient, x, y, size, opacity) {
  c.save();
  c.translate(x, y);
  c.scale(size, size * 0.78);
  c.globalAlpha *= opacity;
  c.fillStyle = gradient;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function drawSonicBoom(c, wave, time) {
  const t = reduced?.matches ? 0 : time;
  const { radius: r, halfAngle: half } = wave;
  if (r <= 0) return;
  const width = Math.min(r, 65);
  const haze = c.createRadialGradient(0, 0, r - width, 0, 0, r);
  haze.addColorStop(0, "#9ddbd300");
  haze.addColorStop(0.68, "#99e4e027");
  haze.addColorStop(0.94, "#cfffff6b");
  haze.addColorStop(1, "#ffffffbc");
  c.save();
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, r, -half, half);
  c.closePath();
  c.fillStyle = haze;
  c.fill();
  c.clip();
  const cloud = dust(c);
  const count = Math.min(32, Math.ceil(r / 8));
  for (let i = 0; i < count; i++) {
    const angle = (((i * 0.618) % 1) - 0.5) * half * 2;
    const age = (t * 2.9 + i * 0.31) % 1;
    const d = r - width * (0.1 + age * 0.88);
    puff(
      c,
      cloud,
      Math.cos(angle) * d,
      Math.sin(angle) * d,
      9 + age * 17,
      Math.sin(age * Math.PI) * 0.98,
    );
  }
  // Dust and grit picked up by the leading edge.
  c.fillStyle = "#866947ac";
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const a = Math.sin(2.4 * i + t * 0.56) * half * 0.96;
    const d = Math.max(0, r - width * ((i * 0.52 + t * 1.5) % 1));
    const x = Math.cos(a) * d,
      y = Math.sin(a) * d;
    c.moveTo(x, y);
    c.ellipse(x, y, 1.65, 0.8, a + t * 4, 0, TAU);
  }
  c.fill();
  // Radial slipstreams curl into the wake behind the pressure front.
  for (let i = 0; i < 24; i++) {
    const age = (t * 2.4 + i * 0.381) % 1;
    const angle = half * ((i + 0.5) / 12 - 1);
    const reach = r - width * age * 0.68;
    const length = width * (0.38 + 0.35 * Math.sin(i) ** 2);
    const drift = Math.sin(angle * 6 + t * 5) * length * 0.13;
    c.save();
    c.rotate(angle);
    c.translate(reach, 0);
    c.globalAlpha *= Math.sin(age * Math.PI) * 0.8;
    c.fillStyle = i % 4 ? "#ebfffb" : "#fff2cb";
    c.beginPath();
    c.moveTo(-length, drift);
    c.quadraticCurveTo(-length * 0.3, -drift, 0, 0);
    c.quadraticCurveTo(-length * 0.37, -drift + 4, -length, drift);
    c.fill();
    c.restore();
  }
  c.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const a = i === 0 ? -half : Math.sin(i * 4 + t * 2) * half * 0.8;
    c.beginPath();
    c.arc(
      0,
      0,
      Math.max(0, r - 1 - width * (i % 4) * 0.09),
      a,
      i === 0 ? half : a + 0.2 + 0.15 * Math.cos(i),
    );
    c.strokeStyle = i === 0 ? "#f6ffffff" : "#d4fffa72";
    c.lineWidth = i === 0 ? 2.5 : 1.4;
    c.stroke();
  }
  c.restore();
}

export function drawTornado(c, p, time) {
  const t = reduced?.matches ? 0 : time;
  c.save();
  const cloud = dust(c);
  c.fillStyle = "#3b392f45";
  c.beginPath();
  c.ellipse(0, 12, p.r, 11, 0, 0, TAU);
  c.fill();
  // A bending vortex with a shaded core, thin translucent edges and an
  // open mouth. Dust spirals up from ground level and disperses at the rim.
  const axis = (h) => Math.sin(t * 6 + h * 5) * (3 + 4 * h);
  const radius = (h) => 6 + p.r * h ** 1.65;
  const funnel = c.createLinearGradient(-p.r, -40, p.r, -40);
  funnel.addColorStop(0, "#cbebe950");
  funnel.addColorStop(0.25, "#e6ffffaa");
  funnel.addColorStop(0.56, "#62757cbd");
  funnel.addColorStop(0.8, "#b7caccaa");
  funnel.addColorStop(1, "#f3ffff55");
  c.beginPath();
  for (let i = 0; i <= 20; i++) {
    const h = i / 20;
    c.lineTo(axis(h) - radius(h), 10 - 83 * h);
  }
  c.quadraticCurveTo(axis(1), -94, axis(1) + radius(1), -73);
  for (let i = 20; i >= 0; i--) {
    const h = i / 20;
    c.lineTo(axis(h) + radius(h), 10 - 83 * h);
  }
  c.fillStyle = funnel;
  c.fill();
  c.beginPath();
  c.ellipse(axis(1), -73, radius(1), 10, -0.04, 0, TAU);
  c.fillStyle = "#465e68b0";
  c.fill();
  c.strokeStyle = "#d7f9f7bb";
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 30; i++) {
    const h = (i * 0.618 + t * 0.65) % 1;
    const turn = i * 2.4 + t * 9;
    const reach = radius(h) + 25 * (1 - h) ** 5 + 6 * Math.sin(i) ** 2;
    const x = axis(h) + Math.cos(turn) * reach;
    const y = 10 - 83 * h + Math.sin(turn) * reach * 0.31;
    puff(
      c,
      cloud,
      x,
      y,
      14 + 11 * Math.sin(i) ** 2,
      (1 - h ** 3) * (Math.sin(turn) > 0 ? 0.94 : 0.48),
    );
    if (i % 2) {
      c.fillStyle = i % 3 ? "#826e53" : "#ffe2ac";
      c.beginPath();
      c.ellipse(x, y, 2.3, 1, Math.sin(turn), 0, TAU);
      c.fill();
    }
  }
  // Rising tapered wind ribbons, visibly faster around the narrow base.
  for (let i = 0; i < 19; i++) {
    const h = (i / 19 + t * 0.36) % 1;
    const r = radius(h) + 3 + Math.cos(i * 3.4) * 5,
      a = i * 2.4 + t * 9 + 4 * Math.sin(h * 2.2);
    const x = axis(h),
      y = 10 - 83 * h;
    c.globalAlpha = Math.min(1, h * 12, (1 - h) * 12);
    c.fillStyle = i % 3 ? "#ebfffe74" : "#ffffffbc";
    c.beginPath();
    for (let j = 0; j <= 20; j++) {
      const u = j / 20,
        angle = a + u * 3.8;
      c.lineTo(x + Math.cos(angle) * r, y + r * 0.23 * Math.sin(angle) - u * 7);
    }
    for (let j = 20; j >= 0; j--) {
      const u = j / 20,
        angle = a + u * 3.8;
      c.lineTo(
        x + Math.cos(angle) * r,
        y +
          r * 0.23 * Math.sin(angle) -
          u * 7 +
          Math.sin(u * Math.PI) * (2.2 + 1.6 * Math.cos(i)),
      );
    }
    c.fill();
  }
  c.restore();
}
