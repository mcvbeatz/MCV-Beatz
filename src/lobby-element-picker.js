import { BASE_FORMS } from "./player-preferences.js";
import { ELEMENTS } from "./combat.js";
import {
  portraitMarkup,
  paintPortraits,
  applyPortraitCosmetics,
} from "./characters.js";
import { renderSetupProfile } from "./setup-profile.js";
import { enableOrientedScroll } from "./orientation.js";

export function closeLobbyElementPicker(root) {
  root.elementPicker?.close();
  root.elementPicker?.remove();
  root.elementPicker = null;
}
export function showLobbyElementPicker(root, mode, member, onSelect) {
  if (member.elementLocked) return closeLobbyElementPicker(root);
  // A profile snapshot can arrive after close() but before the close event
  // clears the tab. Keep that dialog's ownership until cleanup finishes.
  if (root.elementPicker) return;
  let selected = member.element;
  const dialog = document.createElement("dialog");
  dialog.className = "lobby-element-dialog";
  dialog.setAttribute("aria-labelledby", "lobby-element-title");
  dialog.innerHTML = `<header><div><small>BATTLE SETUP</small><h2 id="lobby-element-title">Choose your elemental</h2></div><button data-close aria-label="Close elemental selection">×</button></header><div class="lobby-element-content"><nav class="lobby-element-carousel" aria-label="Elementals">${BASE_FORMS.map((e) => `<button data-choice="${e}" aria-pressed="${e === selected}">${portraitMarkup(e)}<strong>${ELEMENTS[e].name}</strong></button>`).join("")}</nav><section class="element-profile"></section></div><footer><button data-cancel>Cancel</button><button data-confirm></button></footer>`;
  document.getElementById("orientation-root").append(dialog);
  root.elementPicker = dialog;
  const render = () => {
    renderSetupProfile(
      dialog.querySelector(".element-profile"),
      selected,
      ELEMENTS[selected],
      mode,
      "lobby-",
    );
    dialog
      .querySelectorAll("[data-choice]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.choice === selected)),
      );
    applyPortraitCosmetics(dialog, member.cosmetics);
    dialog.querySelector("[data-confirm]").textContent =
      `Use ${ELEMENTS[selected].name}`;
  };
  dialog.querySelectorAll("[data-choice]").forEach(
    (b) =>
      (b.onclick = () => {
        selected = b.dataset.choice;
        render();
      }),
  );
  dialog.querySelector("[data-confirm]").onclick = () => {
    onSelect(selected);
    dialog.close();
  };
  for (const selector of ["[data-close]", "[data-cancel]"])
    dialog.querySelector(selector).onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (root.elementPicker !== dialog) return;
    delete root.dataset.tab;
    root.elementPicker = null;
    dialog.remove();
    const control = document.querySelector("[data-lobby-tab=elemental]");
    control?.setAttribute("aria-expanded", "false");
    if (control && !control.disabled) control.focus();
  });
  render();
  paintPortraits(dialog);
  enableOrientedScroll(dialog.querySelector(".lobby-element-content"));
  enableOrientedScroll(dialog.querySelector(".lobby-element-carousel"), "x");
  dialog.showModal();
}
