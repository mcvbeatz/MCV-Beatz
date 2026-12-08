// Shared geometry for battle, lobby and previews. Coordinates are world units.
export const COSMETIC_COLORS = {
  gold: "#ffd16d",
  ice: "#87eaff",
  emerald: "#7be6a9",
  violet: "#c9a0ff",
  rose: "#ff8fa8",
  silver: "#d8e9ef",
};
export function drawCosmeticAura(c, tone, x = 0, y = 0, alpha = 1) {
  if (!tone) return;
  c.save();
  c.globalAlpha *= alpha * 0.55;
  c.strokeStyle = COSMETIC_COLORS[tone] || COSMETIC_COLORS.gold;
  c.shadowColor = c.strokeStyle;
  c.shadowBlur = 9;
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(x, y + 6, 29, 12, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}
export function cosmeticTone(id) {
  if (!id) return null;
  if (id === "achievement:zombies") return "ice";
  if (id === "achievement:final") return "emerald";
  if (id === "visible:fusion") return "violet";
  if (id === "visible:ten") return "rose";
  if (id === "visible:five") return "emerald";
  if (id === "visible:light:5") return "ice";
  if (id === "visible:light:10") return "violet";
  if (id.startsWith("visible:early:")) return "silver";
  if (id === "achievement:night" || /^mastery:[\w-]+:15$/.test(id))
    return "gold";
  return null;
}
