import test from "node:test";
import assert from "node:assert/strict";
import { prisonEscapeControl, updatePrisonControls } from "../src/prison-controls.js";

test("Stone Prison cues only the existing escape controls", () => {
  for (const name of ["Strike", "Speed burst", "Teleport"]) assert.equal(prisonEscapeControl(name), true);
  for (const name of ["Healing", "Stone prison", "Tailwind", "Pass", "Telekinesis"]) assert.equal(prisonEscapeControl(name), false);
});
test("escape cue clears on freedom, hidden form changes and unavailable actions", () => {
  const classes = new Set();
  const button = { hidden: false, disabled: false, classList: { toggle(c, on) { on ? classes.add(c) : classes.delete(c); } } };
  const update = (name, trapped=true) => updatePrisonControls([[button, name]], trapped);
  update("Strike"); assert.ok(classes.has("prison-escape"));
  update("Strike", false); assert.equal(classes.size, 0);
  update("Teleport"); button.disabled = true; update("Teleport"); assert.equal(classes.size, 0);
  button.disabled = false; update("Speed burst"); button.hidden = true; update("Speed burst"); assert.equal(classes.size, 0);
  button.hidden = false; update("Speed burst"); update("Healing"); assert.equal(classes.size, 0);
});
