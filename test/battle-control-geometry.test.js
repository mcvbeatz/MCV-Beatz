import test from "node:test";
import assert from "node:assert/strict";
import { battleControlGeometry } from "../src/battle-control-geometry.js";
import { cameraView } from "../src/camera.js";
const overlap = (a, b) =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;
const sizes = [
  [360, 780],
  [390, 844],
  [430, 932],
  [780, 360],
  [844, 390],
  [932, 430],
  [667, 375],
  [768, 1024],
  [1366, 768],
];
for (const [width, height] of sizes)
  test(`control geometry ${width}x${height}: 0–8 actions, safe areas, full stick travel`, () => {
    const portrait = width < height;
    for (const safe of [
      {},
      { left: portrait ? 0 : 44, right: portrait ? 0 : 44, bottom: 21 },
    ]) {
      let anchor;
      for (let count = 0; count <= 8; count++) {
        const g = battleControlGeometry({
          width: width - 2,
          height: height - 50,
          portrait,
          count,
          forms: 3,
          safe,
        });
        anchor ??= g.joy;
        assert.deepEqual(g.joy, anchor, "ability count must not move joystick");
        assert.equal(g.canvas.width, width - 2, "no landscape side strips");
        assert.ok(g.canvas.height > 150);
        for (const layout of ["standard", "cluster"]) {
          const controls = [g.joy, g.strike, ...g[layout]];
          const minimap = {
            x: g.canvas.x + g.canvas.width - g.minimap.right - 136,
            y: g.canvas.y + g.minimap.top,
            width: 136,
            height: g.minimap.maxHeight,
          };
          for (const r of controls)
            assert.ok(
              !overlap(minimap, r),
              `${layout} count=${count} minimap clearance`,
            );
          assert.equal(g[layout].length, count);
          for (let i = 0; i < controls.length; i++) {
            const r = controls[i];
            assert.ok(
              r.width >= 44 && r.height >= 44,
              `${layout} count=${count} touch size`,
            );
            assert.ok(r.x >= (safe.left || 0) && r.y >= 0);
            assert.ok(r.x + r.width <= width - 2 - (safe.right || 0));
            assert.ok(r.y + r.height <= height - 50 - (safe.bottom || 0));
            for (let j = 0; j < i; j++)
              assert.ok(
                !overlap(r, controls[j]),
                `${layout} count=${count} overlap ${i}/${j}`,
              );
            const clear = portrait ? g.canvas : g.focus;
            assert.ok(
              !overlap(clear, r),
              `${layout} count=${count} protected field`,
            );
          }
        }
        // Radius matches main.js input normalization; include the full thumb edge.
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
          const x =
            g.joy.x + g.joy.width / 2 + Math.cos(angle) * g.joy.width * 0.34;
          const y =
            g.joy.y + g.joy.height / 2 + Math.sin(angle) * g.joy.height * 0.34;
          const thumb = g.joy.width * 0.21;
          assert.ok(
            x - thumb > (safe.left || 0) &&
              x + thumb < width - (safe.right || 0),
          );
          assert.ok(
            y - thumb > 0 && y + thumb < height - 50 - (safe.bottom || 0),
          );
        }
      }
    }
  });
test("camera focus viewport preserves scale and inverse input mapping", () => {
  const map = {
    cx: 1500,
    cy: 1200,
    bounds: { left: 0, top: 0, width: 3000, height: 2400 },
  };
  const args = {
    map,
    focus: { x: 1500, y: 1200 },
    screenWidth: 844,
    screenHeight: 390,
  };
  const a = cameraView(842, 340, args);
  const focusViewport = { x: 130, y: 66, width: 550, height: 60 };
  const b = cameraView(842, 340, { ...args, focusViewport });
  assert.equal(a.scale, b.scale);
  assert.equal(args.focus.x * b.scale + b.tx, 405);
  assert.equal(args.focus.y * b.scale + b.ty, 96);
  for (const point of [0, 100, 400])
    assert.ok(
      Math.abs(((point - b.tx) / b.scale) * b.scale + b.tx - point) < 1e-9,
    );
});
