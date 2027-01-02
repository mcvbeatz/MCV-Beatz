import { bevel, material, pool, rosette, seeded, shaft } from "./materials.js";
const tau = Math.PI * 2;
export const lamps = [
  [375, 235],
  [600, 130],
  [920, 130],
  [1200, 195],
  [1400, 320],
  [1580, 400],
  [1875, 480],
  [1970, 680],
  [1875, 880],
  [1580, 965],
  [1400, 1040],
  [1200, 1160],
  [920, 1230],
  [600, 1230],
  [375, 1125],
  [170, 480],
  [170, 880],
];
function medallion(c, x, y, r) {
  c.save();
  c.translate(x, y);
  const brass = c.createLinearGradient(-r, -r, r, r);
  ["#885230", "#f9d797", "#956435", "#d0a765", "#644c36"].forEach((col, i) =>
    brass.addColorStop(i / 4, col),
  );
  for (const inset of [5, 12, 45, 50, 63]) {
    const arc = new Path2D();
    arc.arc(0, 0, r - inset, 0, tau);
    bevel(c, arc, inset === 5 ? 8 : 3, "#0b1322bb", brass);
  }
  const n = r > 300 ? 64 : 32;
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n);
    c.save();
    c.translate(0, 28 - r);
    c.strokeStyle = "#be975eaa";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-22, -5);
    c.quadraticCurveTo(0, 17, 22, -5);
    c.stroke();
    if (i % 4 === 0) rosette(c, 0, 0, 15, "#bf8f47");
    else {
      c.fillStyle = brass;
      c.fillRect(-1.5, -1.5, 3, 3);
    }
    c.restore();
  }
  const inner = r * 0.36;
  for (const radius of [inner, inner + 8, inner * 0.66]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, tau);
    c.strokeStyle = "#dbb97783";
    c.lineWidth = 1.5;
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    c.strokeStyle = "#f8da8d66";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-inner * 0.26, -inner * 0.95);
    c.lineTo(0, -inner * 1.2);
    c.lineTo(inner * 0.26, -inner * 0.95);
    c.stroke();
    rosette(c, 0, -inner, 7, "#b3d1d8aa");
  }
  rosette(c, 0, 0, inner * 0.96, "#aa874c7a");
  c.restore();
}
export function paintTower(c, map, path) {
  const rand = seeded(790);
  // The bridge and two circular chambers share a continuous clipped floor.
  c.save();
  path(c, map);
  c.clip();
  c.fillStyle = "#244057";
  c.fillRect(0, 0, map.width, map.height);
  for (let y = 80; y < 1300; y += 68) {
    for (let x = 120 + (y % 136 === 80 ? 0 : 61); x < 1980; x += 122) {
      const tint = Math.floor(rand() * 15);
      c.fillStyle = `rgb(${31 + tint} ${59 + tint} ${79 + tint})`;
      c.fillRect(x + 1, y + 1, 121, 67);
      c.strokeStyle = "#071623aa";
      c.strokeRect(x + 0.5, y + 0.5, 122, 68);
      c.fillStyle = "#9dccd839";
      c.fillRect(x + 1, y + 1, 120, 1.5);
      c.fillRect(x + 1, y + 1, 1, 66);
    }
  }
  material(c, "stone", 0.87, 0.82, 0, 0, map.width, map.height, "overlay");
  pool(c, 686, 530, 690, 630, "#50a9c15b");
  pool(c, 1660, 631, 221, 227, "#8c8cfa58");
  for (const circle of map.shapes.slice(0, 2))
    medallion(c, circle.x, circle.y, circle.r);
  for (const y of [599, 758]) {
    const p = new Path2D();
    p.moveTo(1240, y);
    p.lineTo(1480, y);
    bevel(c, p, 5, "#141c28", "#eaaf55");
    for (let x = 1290; x < 1470; x += 48) rosette(c, x, y, 8, "#edbc74");
  }
  for (const [width, color] of [
    [94, "#04061927"],
    [51, "#0a112840"],
    [24, "#0c162768"],
  ]) {
    path(c, map);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  shaft(c, 280, 140, 155, 800, -0.52, "#bcf4ff35");
  shaft(c, 665, 98, 90, 690, -0.52, "#d4edff23");
  shaft(c, 1440, 380, 118, 480, -0.5, "#bebeff36");
  c.restore();
  c.save();
  path(c, map);
  c.strokeStyle = "#130f1b";
  c.lineWidth = 10;
  c.stroke();
  c.strokeStyle = "#af793b";
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = "#ffda8a";
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  sconces(c);
  for (const [x, y] of lamps) {
    pool(c, x, y, 145, 156, "#ff87213e");
    pool(c, x, y, 56, 74, "#ffad39ad");
    rosette(c, x, y, 31, "#b7692450");
  }
}

// Reflected lanterns sit just inside the two platform rims.
export const glints = lamps.map(([x, y]) => {
  const cx = x > 1450 ? 1680 : 760,
    cy = 680;
  const k = (cx === 760 ? 486 : 211) / Math.hypot(x - cx, y - cy);
  return [cx + (x - cx) * k, cy + (y - cy) * k];
});
function sconces(c) {
  for (const [x, y] of lamps) {
    c.save();
    c.translate(x, y);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      for (const w of [8, 3, 1]) {
        c.strokeStyle = w === 8 ? "#0e101b" : w === 3 ? "#a77032" : "#ffde8d";
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(-37, 83);
        c.bezierCurveTo(-36, 36, 0, 56, 0, 14);
        c.stroke();
      }
      c.restore();
    }
    rosette(c, 0, 0, 46, "#3a291f76");
    c.restore();
  }
}
