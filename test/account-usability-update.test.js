import test from 'node:test';
import assert from 'node:assert/strict';
import { createViewportTracker } from '../src/viewport.js';

for (const preference of ['portrait', 'landscape', 'auto']) {
  test(`${preference}: keyboard resize and blur keep pre-keyboard axes`, () => {
    const measure = createViewportTracker();
    const base = { width: 390, height: 844, preference, orientationKey: 0 };
    const initial = measure(base);
    measure({ ...base, editing: true });
    // iOS can resize only visualViewport first, then report a smaller innerHeight.
    const visualOnly = measure({ ...base, editing: true, visual: { width: 390, height: 280, scale: 1 } });
    assert.equal(visualOnly.angle, initial.angle);
    assert.equal(visualOnly.landscape, initial.landscape);
    for (const height of [500, 300, 240]) {
      const v = measure({ ...base, height, editing: true, visual: { width: 390, height, scale: 1, offsetTop: 30 } });
      assert.equal(v.angle, initial.angle);
      assert.equal(v.landscape, initial.landscape);
      assert.equal(v.height, initial.angle ? 390 : height);
      assert.equal(v.width, initial.angle ? height : 390);
      assert.ok(Number.isFinite(v.top));
    }
    // Presence updates / blur happen before the keyboard closing animation ends.
    assert.equal(measure({ ...base, height: 300 }).angle, initial.angle);
    assert.deepEqual(measure(base), initial);
    // Actual device rotation still takes effect after the keyboard closes.
    const turned = measure({ width: 844, height: 390, preference, orientationKey: 90 });
    assert.equal(turned.angle, preference === 'portrait' ? -90 : 0);
    assert.equal(turned.landscape, preference !== 'portrait');
  });
}
test('physical rotation during editing is not mistaken for a keyboard resize', () => {
  const measure = createViewportTracker();
  measure({ width: 390, height: 844, preference: 'auto', orientationKey: 0 });
  measure({ width: 390, height: 300, preference: 'auto', orientationKey: 0, editing: true });
  const turned = measure({ width: 844, height: 220, preference: 'auto', orientationKey: 90, editing: true });
  assert.equal(turned.angle, 0);assert.equal(turned.landscape, true);
});
test('browser bars, delayed visual rotation, and pinch zoom retain existing behavior outside editing', () => {
  const measure = createViewportTracker();
  measure({ width: 390, height: 844 });
  assert.equal(measure({ width: 390, height: 760 }).height, 760);
  assert.equal(measure({ width: 390, height: 760, visual: { width: 844, height: 390, scale: 1 } }).landscape, true);
  assert.equal(measure({ width: 390, height: 844, visual: { width: 195, height: 422, scale: 2 } }).width, 390);
});
