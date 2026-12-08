import { ELEMENTS } from "./combat.js";
const origins = new Set(Object.keys(ELEMENTS));
export function formDiscovered(state, form) {
  return origins.has(form) || !!state?.discoveries?.includes(form);
}
export function canPracticeForm(state, mode, form) {
  return !["fused", "fused3"].includes(mode) || formDiscovered(state, form);
}
// No form names, asset URLs, descriptions or data-element attributes leak here.
export function lockedFormMarkup(index, mastery = false) {
  return `<button class="${mastery ? "progress-card mastery-card" : "element-option"} mystery-form" disabled aria-label="Undiscovered fusion"><canvas class="character-portrait" data-mystery="${Number.isInteger(index) ? index : -1}" width="96" height="96" aria-hidden="true"></canvas><strong>???</strong><small>Undiscovered</small></button>`;
}
