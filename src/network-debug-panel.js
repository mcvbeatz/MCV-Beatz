// Explicit developer URL only. Reports contain aggregate metrics only.
export function installNetworkDebug(getClient) {
  if (new URLSearchParams(location.search).get("netdebug") !== "1") return;
  const panel = document.createElement("aside"),
    stats = document.createElement("div"),
    save = document.createElement("button");
  panel.id = "network-debug";
  panel.style.cssText =
    "position:fixed;top:6px;left:6px;z-index:10000;pointer-events:none;margin:0;padding:7px;background:#092a2bea;color:#f4d894;border:1px solid #c8a75b;border-radius:6px;font:11px/1.4 monospace;max-width:calc(100vw - 26px);white-space:pre-wrap";
  save.textContent = "Export JSON";
  save.style.cssText =
    "pointer-events:auto;color:inherit;padding:3px;background:#153e39;border:1px solid #c8a75b;font:inherit";
  save.onclick = () => {
    const report = getClient()?.diagnostics?.report();
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "fusion-network.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  panel.append(stats, save);
  document.body.append(panel);
  const update = () => {
    const c = getClient();
    save.hidden = !c?.state;
    if (!c?.state) {
      stats.textContent = "Network diagnostics · not connected";
      return;
    }
    const d = c.diagnostics.report(),
      p = c.prediction;
    const ms = (key, stat = "mean") =>
      d.timings[key]?.[stat]?.toFixed(1) ?? "—";
    const reasons = Object.entries(d.fallbackSeconds)
      .map(([key, s]) => key + " " + s.toFixed(1) + "s")
      .join(" · ");
    stats.textContent = [
      `Prediction ${p.enabled ? "ON" : "OFF"} · ${d.renderFps.toFixed(0)} FPS · RTT ${ms("roundTripMs")} ms`,
      `Frame p50/95/99 ${["p50", "p95", "p99"].map((x) => ms("frameMs", x)).join("/")} ms`,
      `Snapshots ${d.snapshotsPerSecond.toFixed(1)}/s · max gap ${ms("snapshotIntervalMs", "max")} ms`,
      `Jitter ${ms("arrivalJitterMs")} · buffer ${ms("bufferMs")} ms · empty ${d.counters.bufferEmptyFrames || 0}`,
      `Receive ${ms("receiveMs")} · tick ${ms("serverTickMs")} ms`,
      `Input → draw ${ms("inputToDrawMs")} ms · error ${ms("predictionError")} units`,
      `Corrections ${d.correctionsPerSecond.toFixed(1)}/s · queued ${p.history.length} · resyncs ${d.resyncs}`,
      `Fallback ${reasons || "none"}`,
      d.heapBytes ? `JS heap ${(d.heapBytes / 1048576).toFixed(1)} MiB` : "",
    ]
      .filter(Boolean)
      .join("\n");
  };
  update();
  let timer = setInterval(update, 500);
  addEventListener("pagehide", () => clearInterval(timer));
  addEventListener("pageshow", (e) => {
    if (e.persisted) timer = setInterval(update, 500);
  });
}
