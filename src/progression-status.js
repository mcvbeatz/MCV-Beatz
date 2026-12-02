// UI visibility follows state, never matching human-readable success strings.
export function progressionNotice(store) {
  const cloud = store.syncState,
    device = store.deviceState;
  const retrySync =
    !!store.userId &&
    !store.readOnly &&
    ["pending", "unavailable", "error"].includes(cloud);
  const retryDevice = device === "error" && !store.readOnly;
  let message = "";
  if (device === "error")
    message =
      cloud === "synced"
        ? "Cloud progress is saved, but this device’s backup could not be saved. Retry device save."
        : "Device storage is unavailable. Keep this page open; progress is not safely backed up here.";
  else if (store.deviceWarning) message = store.deviceWarning;
  if (cloud !== "synced" && store.userId && !store.readOnly)
    message +=
      (message ? " " : "") +
      (cloud === "syncing"
        ? "Syncing account progress…"
        : device === "error"
          ? "Cloud progress is not synchronized yet. Retry sync when connected."
          : "Progress is saved on this device but not yet synchronized to your account. Retry sync when connected.");
  return { message, retrySync, retryDevice };
}
