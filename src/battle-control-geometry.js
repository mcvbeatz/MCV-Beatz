// CSS-pixel layout only: no combat values or movement calculations live here.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const box = (x, y, width, height) => ({ x, y, width, height });
export function battleControlGeometry({
  width: w,
  height: h,
  portrait,
  count,
  forms = 1,
  safe = {},
}) {
  const left = 32 + (safe.left || 0),
    right = 24 + (safe.right || 0);
  const bottom = 34 + (safe.bottom || 0),
    gap = 8;
  const size = Math.round(
    portrait ? clamp(w * 0.22, 80, 106) : clamp(h * 0.29, 84, 112),
  );
  const abilitySize = Math.round(
    portrait ? clamp(w * 0.205, 80, 88) : clamp(h * 0.23, 80, 88),
  );
  const joy = box(left, h - bottom - size, size, size);
  const strike = box(w - right - size, joy.y, size, size);
  const centerLeft = joy.x + size + gap,
    centerWidth = strike.x - gap - centerLeft;
  const hudHeight = portrait ? 112 : forms > 1 ? 110 : 66;
  const columns = Math.max(
    1,
    Math.min(
      count || 1,
      portrait
        ? 2
        : Math.max(
            2,
            Math.floor(
              (centerWidth + gap) / (count > 4 ? 72 : count === 4 ? 76 : 96),
            ),
          ),
    ),
  );
  const rows = Math.ceil(count / columns);
  const cardHeight = portrait ? 80 : count > 2 && h >= 325 ? 72 : 68;
  const cardWidth = Math.min(
    portrait ? 110 : 182,
    (centerWidth - gap * (columns - 1)) / columns,
  );
  const originX =
    centerLeft +
    (centerWidth - (cardWidth * columns + gap * (columns - 1))) / 2;
  const top = h - bottom - rows * cardHeight - Math.max(0, rows - 1) * gap;
  const standard = Array.from({ length: count }, (_, i) =>
    box(
      originX + (i % columns) * (cardWidth + gap),
      top + Math.floor(i / columns) * (cardHeight + gap),
      cardWidth,
      cardHeight,
    ),
  );
  const b = abilitySize,
    above = strike.y - gap - b;
  const slots = [
    box(w - right - b, above, b, b),
    box(w - right - 2 * b - gap, above, b, b),
    box(strike.x - b - gap, strike.y + size - b, b, b),
    box(w - right - 3 * b - 2 * gap, above, b, b),
    box(strike.x - 2 * b - 2 * gap, strike.y + size - b, b, b),
  ];
  // Dense mode controls remain directly accessible in a rectangular middle grid.
  const proposed = slots.slice(0, count);
  const crowded = proposed.some(
    (r) =>
      (!portrait && r.y < hudHeight + 4) ||
      (r.x < joy.x + joy.width + gap &&
        r.x + r.width > joy.x &&
        r.y + r.height > joy.y - gap),
  );
  const cluster = count <= 5 && !crowded ? proposed : standard;
  const controlsTop = Math.min(
    joy.y,
    ...standard.map((r) => r.y),
    ...cluster.map((r) => r.y),
  );
  const band = h - controlsTop + 12;
  const canvas = portrait
    ? box(0, hudHeight, w, Math.max(1, h - hudHeight - band))
    : box(0, 0, w, h);
  // Landscape art fills the screen as in the reference. A shared protected focus
  // rectangle keeps the camera target above controls, for BOTH ability layouts.
  const focusBottom = Math.min(joy.y, ...standard.map((r) => r.y)) - 12;
  // Leave head/nameplate room below form tabs, without changing camera scale.
  const focusTop =
    hudHeight +
    Math.min(32, Math.max(0, Math.floor((focusBottom - hudHeight) / 2)));
  const focus = portrait
    ? box(0, 0, w, canvas.height)
    : box(
        left + size + 12,
        focusTop,
        Math.max(
          1,
          Math.min(
            strike.x,
            ...(cluster === standard ? [] : cluster.map((r) => r.x)),
          ) -
            (left + size + 12),
        ),
        Math.max(1, focusBottom - focusTop),
      );
  const minimap = {
    top: portrait ? 10 : 70,
    maxHeight: portrait ? 78 : Math.max(28, Math.min(72, controlsTop - 82)),
    right: 12 + (safe.right || 0),
  };
  return {
    joy,
    strike,
    standard,
    cluster,
    canvas,
    focus,
    minimap,
    band,
    hudHeight,
    dense: count > 5 || crowded,
  };
}
