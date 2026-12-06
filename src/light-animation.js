// Approved sheet order: front / right / back, then stand / run / hurt /
// strike / throw, four left-to-right keys per row. Presentation only.
export const LIGHT_FRAME_COUNT = 61;
const phase = (elapsed, duration) =>
  Math.min(3, Math.max(0, Math.floor((elapsed / duration) * 4)));

export function lightAnimationFrame(a, pose, time = 0) {
  if (a.victory) return 60;
  let row = 0;
  let key = Math.floor(Math.max(0, time) * 4) % 4;
  if (pose.reacting) {
    row = 2;
    key = phase(0.24 - a.hitReact, 0.24);
  } else if (pose.progress >= 0 || a.clash > 0) {
    row = 3;
    key = a.clash > 0 ? 2 : phase(pose.progress, 1);
  } else if (pose.casting) {
    row = 4;
    key = phase(0.32 - a.castTime, 0.32);
  } else if (pose.groundedMoving || pose.dashing || pose.flyingMoving) {
    row = 1;
    // Same distance-driven stride period as the existing renderer. Never
    // permute the approved run row or introduce a per-frame scale/bob.
    key = Math.floor(pose.gaitFrame / 2);
  }
  return pose.facing * 20 + row * 4 + key;
}
