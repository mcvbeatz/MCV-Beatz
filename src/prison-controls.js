// Presentation only: existing combat code still decides whether an escape works.
export function prisonEscapeControl(name) {
  return /^(strike|speed burst|teleport)$/i.test(String(name).trim());
}

export function updatePrisonControls(controls, trapped) {
  for (const [button, name] of controls) {
    if (!button) continue;
    button.classList.toggle("prison-escape", Boolean(
      trapped && !button.hidden && !button.disabled && prisonEscapeControl(name),
    ));
  }
}
