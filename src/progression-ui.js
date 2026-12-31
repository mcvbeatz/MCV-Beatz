import { mountElementalCustomizer } from "./elemental-customizer.js";
import { regionLabel } from "./elemental-colors.js";
import { FIRE_COSMETICS_ENABLED } from "./fire-cosmetic-release.js";
import { FIRE_SLOTS, FIRE_COLOR_SLOTS, FIRE_REGION_LABELS } from "./fire-cosmetics.js";
import { mountAccountMenu } from "./account-menu.js";
import { mountFriends } from "./friends.js";
import { formDiscovered, lockedFormMarkup } from "./fusion-discovery.js";
import { progressionNotice } from "./progression-status.js";
import { defaultElement } from "./player-preferences.js";
import {
  SESSION_COLUMNS,
  SESSION_BESTS,
  sessionRows,
} from "./session-results.js";
import { icon } from "./icons.js";
import { enableOrientedScroll } from "./orientation.js";
import { FORMS, ORIGINS, mastery, MAX_XP } from "./progression.js";
import {
  ACHIEVEMENTS,
  achievementProgress,
  cosmeticCatalog,
  COSMETIC_GROUPS,
} from "./rewards.js";
import { STAT_LABELS, RECORDS, formatStat } from "./records.js";
import { MODES, PLAY_MODES, TEAM_MODES } from "./mode-catalog.js";
import { nameOf } from "./combat.js";
import { portraitMarkup, paintPortraits, CHARACTERS } from "./characters.js";
export const escapeHTML = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const esc = escapeHTML;
const dateLabel = (date) => new Date(date).toLocaleDateString();
const meter = (value, max, label) =>
  `<progress value="${value}" max="${max || 1}" aria-label="${esc(label)}"></progress>`;
const statsMarkup = (stats) =>
  `<dl class="progress-stats">${Object.entries(STAT_LABELS)
    .map(
      ([key, label]) =>
        `<div><dt>${label}</dt><dd>${formatStat(key, stats?.[key] || 0)}</dd></div>`,
    )
    .join(
      "",
    )}<div><dt>K/D ratio</dt><dd>${((stats?.kills || 0) / Math.max(1, stats?.deaths || 0)).toFixed(2)}</dd></div></dl>`;
export function profileMarkup(
  state,
  username = "Guest",
  element = null,
  large = false,
  showItems = true,
) {
  const catalog = cosmeticCatalog();
  const items = Object.entries(state.equipped).filter(([slot]) => FIRE_COSMETICS_ENABLED || !FIRE_SLOTS.includes(slot))
    .map(([slot, id]) => catalog.find((c) => c.id === id && c.slot === slot))
    .filter((c) => c && !c.hidden);
  element ||= items.find((c) => c.element)?.element || "light";
  const aura = items.find((c) => c.slot === "aura"),
    attack = items.find((c) => c.slot === "attack");
  const portrait = portraitMarkup(element)
    .replace(
      'width="96" height="96"',
      large ? 'width="256" height="256"' : 'width="96" height="96"',
    )
    .replace(
      "<canvas ",
      `<canvas data-material-colors="${esc(JSON.stringify(state.equipped))}" data-cosmetic-preview="true" ${FIRE_SLOTS.map(slot => `data-${slot}="${esc(state.equipped[slot] || "")}"`).join(" ")} data-aura="${aura?.tone || ""}" data-attack="${attack?.id || ""}" `,
    );
  return `<div class="progress-profile"><div class="profile-portrait">${portrait}</div><div><strong>${esc(username)}</strong>${showItems ? `<small>${items.map((c) => esc(c.name)).join(" · ") || "Original appearance"}</small>` : ""}</div></div>`;
}
export function mountProgression(
  root,
  store,
  {
    section = "records",
    user = null,
    onAuth,
    onSync,
    onEquip,
    onTab,
    onDefault,
    onSignOut,
    onSwitchAccount,
    friends,
  } = {},
) {
  let tab = section,
    selected = null,
    preview = null,
    cosmeticGroup = null,
    materialElement = null,
    mode = "overall",
    filter = "all",
    category = "All";
  const state = () => store.state;
  function render() {
    const s = state(),
      notice = progressionNotice(store);
    const username = user?.user_metadata?.username || "Guest";
    const favorite = defaultElement(user);
    const card = (c) => cosmeticCard(c, s, username, favorite, preview);
    root.innerHTML = `<div class="screen-intro"><span class="eyebrow">YOUR ELEMENTAL JOURNEY</span><h1>My Account</h1></div><section class="account-identity" aria-label="Account profile">${profileMarkup(s, username, favorite, false, !user)}<div class="account-profile-actions"><p>Current Favorite Elemental: <strong>${esc(nameOf(favorite))}</strong></p><button data-favorite>Favorite Elemental</button><button data-auth>${user ? "Manage account" : "Sign in / Register"}</button></div></section><nav class="progress-tabs" aria-label="Account sections">${[
      ["records", "Stats"],
      ["mastery", "Elemental Mastery"],
      ["achievements", "Achievements"],
      ["cosmetics", "Cosmetics"],
      ["friends", "Friends"],
    ]
      .map(
        ([id, label]) =>
          `<button data-tab="${id}" aria-current="${tab === id ? "page" : "false"}">${label}</button>`,
      )
      .join(
        "",
      )}</nav>${notice.message ? `<p class="progress-storage" role="status">${esc(notice.message)}</p>` : ""}<div class="progress-toolbar">${notice.retryDevice ? "<button data-save>Retry device save</button>" : ""}${notice.retrySync ? "<button data-sync>Retry sync</button>" : ""}</div><section class="progress-content"></section>`;
    for (const button of root.querySelectorAll("[data-tab]"))
      button.onclick = () => {
        tab = button.dataset.tab;
        onTab?.(tab);
        selected = null;
        render();
        const section = root.querySelector(".progress-content");
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
        section.scrollIntoView({
          block: "start",
          inline: "nearest",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      };
    root.querySelector("[data-auth]").onclick = onAuth;
    root.querySelector("[data-favorite]").onclick = onDefault;
    const saveButton = root.querySelector("[data-save]");
    if (saveButton)
      saveButton.onclick = () => {
        if (store.persist())
          store.status = store.userId
            ? "Progress saved on this device for this account."
            : "Guest matches do not save stats or progression.";
        render();
      };
    const sync = root.querySelector("[data-sync]");
    if (sync)
      sync.onclick = async () => {
        sync.disabled = true;
        await onSync?.();
        render();
      };
    const body = root.querySelector(".progress-content");
    if (tab === "mastery") {
      const list = selected ? [selected] : FORMS;
      body.innerHTML = `<h2>${selected ? esc(nameOf(selected)) + " Mastery" : "Elemental Mastery"}</h2>${selected ? "<button data-all>← All elementals</button>" : "<p>Origins and fusions progress independently. Select an elemental to inspect its rewards.</p>"}<div class="progress-grid mastery-grid">${list
        .map((e) => {
          if (!formDiscovered(s, e))
            return lockedFormMarkup(CHARACTERS.indexOf(e), true);
          const m = mastery(s.mastery[e]);
          return `<button class="progress-card mastery-card" data-element="${e}">${portraitMarkup(e)}<strong>${esc(nameOf(e))}</strong><span>Level ${m.level} / 20</span>${meter(m.progress, 1, nameOf(e) + " mastery")}<small>${m.next ? `${m.current} / ${m.next} XP to next level` : "ELEMENTAL MASTER"} · ${m.xp} total XP</small></button>`;
        })
        .join("")}</div>${
        selected
          ? `<h3>Mastery rewards</h3><div class="progress-grid cosmetics-grid">${cosmeticCatalog()
              .filter((c) => !c.hidden && c.element === selected && (FIRE_COSMETICS_ENABLED || !FIRE_SLOTS.includes(c.slot)))
              .map(card)
              .join("")}</div>`
          : ""
      }`;
      for (const b of body.querySelectorAll("[data-element]"))
        b.onclick = () => {
          if (!formDiscovered(s, b.dataset.element)) return;
          selected = b.dataset.element;
          render();
        };
      if (selected)
        body.querySelector("[data-all]").onclick = () => {
          selected = null;
          render();
        };
    } else if (tab === "friends") {
      mountFriends(body, friends);
    } else if (tab === "records") {
      mountPersonalStats(body, s);
    } else if (tab === "achievements") {
      body.innerHTML = `<h2>Achievements</h2><div class="progress-toolbar"><label>Status<select data-filter>${[
        ["all", "All"],
        ["completed", "Completed"],
        ["progress", "In Progress"],
        ["locked", "Locked"],
      ]
        .map(
          ([v, t]) =>
            `<option value="${v}" ${v === filter ? "selected" : ""}>${t}</option>`,
        )
        .join(
          "",
        )}</select></label><label>Category<select data-category>${["All", ...new Set(ACHIEVEMENTS.map((a) => a.category))].map((v) => `<option ${v === category ? "selected" : ""}>${v}</option>`).join("")}</select></label></div><div class="progress-grid">${ACHIEVEMENTS.filter(
        (a) => {
          const p = achievementProgress(a, s),
            done = !!s.achievements[a.id];
          return (
            (category === "All" || a.category === category) &&
            (filter === "all" ||
              (filter === "completed" && done) ||
              (filter === "progress" && !done && p > 0) ||
              (filter === "locked" && !done && p === 0))
          );
        },
      )
        .map((a) => {
          const p = achievementProgress(a, s),
            done = !!s.achievements[a.id];
          return `<article class="progress-card ${done ? "unlocked" : ""}"><small>${a.category} · ${done ? "COMPLETED" : p ? "IN PROGRESS" : "LOCKED"}</small><h3>${a.symbol} ${a.name}</h3><p>${a.description}</p>${meter(p, a.goal, a.name)}<small>${Math.floor(p)} / ${a.goal}${done ? " · " + esc(dateLabel(s.achievements[a.id])) : ""}</small><p class="reward-label">${
            cosmeticCatalog()
              .filter((c) => c.id === a.reward || c.achievement === a.id)
              .map((c) => "Reward: " + esc(c.name))
              .join(" · ") || "Achievement recorded permanently"
          }</p></article>`;
        })
        .join("")}</div>`;
      body.querySelector("[data-filter]").onchange = (e) => {
        filter = e.target.value;
        render();
      };
      body.querySelector("[data-category]").onchange = (e) => {
        category = e.target.value;
        render();
      };
    } else {
      const groups = COSMETIC_GROUPS;
      const isColor = c => c.slot.startsWith("c:") || FIRE_COLOR_SLOTS.includes(c.slot);
      const catalog = cosmeticCatalog().filter(
        (c) => !c.hidden && (FIRE_COSMETICS_ENABLED || !FIRE_SLOTS.includes(c.slot)) && (!c.element || formDiscovered(s, c.element)),
      );
      const selectedCosmetic = catalog.find((c) => c.id === preview);
      const categories = `<div class="cosmetic-groups">${groups
        .map(([slot, label, glyph]) => {
          const items = catalog.filter((c) => slot === "materials" ? isColor(c) : c.slot === slot);
          return `<button class="progress-card" data-cosmetic-group="${slot}">${icon(glyph)}<strong>${label}</strong><small>${items.length ? items.filter((c) => s.unlocks[c.id]).length + " / " + items.length + " unlocked" : "Awaiting isolated artwork masks"}</small></button>`;
        })
        .join(
          "",
        )}<button class="progress-card" data-cosmetic-group="all">All cosmetics</button></div>`;
      body.innerHTML = `<h2>Cosmetics${cosmeticGroup ? " · " + (groups.find((g) => g[0] === cosmeticGroup)?.[1] || "All") : ""}</h2>${cosmeticGroup ? "<button data-cosmetic-categories>← Cosmetic groups</button>" : categories}<p>Preview a reward to compare it with your current look. Cosmetic rewards never change gameplay.</p><div data-elemental-customizer></div>${selectedCosmetic ? `<section class="cosmetic-detail" aria-label="Selected cosmetic preview"><h3>Previewing · ${esc(selectedCosmetic.name)}</h3><p>${cosmeticLocation(selectedCosmetic)}</p><div class="cosmetic-comparison"><div><h4>Previewing</h4>${cosmeticPreview(selectedCosmetic, s, username, favorite, true)}</div><div><h4>Currently equipped</h4>${profileMarkup(s, username, selectedCosmetic.element || favorite, true)}</div></div>${cosmeticAction(selectedCosmetic, s)}<button data-close-preview>Close preview</button></section>` : ""}${
        cosmeticGroup
          ? `${catalog.some((c) => cosmeticGroup === "materials" ? isColor(c) : cosmeticGroup === "all" || c.slot === cosmeticGroup) ? "" : "<p>Unavailable: this artwork needs verified, isolated color masks across every animation frame. No whole-character tint is applied.</p>"}<div class="progress-grid cosmetics-grid">${catalog
              .filter(
                (c) => !isColor(c) && (cosmeticGroup === "all" || c.slot === cosmeticGroup),
              )
              .map(card)
              .join("")}</div>`
          : ""
      }`;
      if (["materials", "all"].includes(cosmeticGroup)) mountElementalCustomizer(body.querySelector("[data-elemental-customizer]"),store,(e)=>{materialElement=e;onEquip?.();render();},materialElement);
      body.querySelectorAll("[data-cosmetic-group]").forEach(
        (b) =>
          (b.onclick = () => {
            cosmeticGroup = b.dataset.cosmeticGroup;
            preview = null;
            render();
          }),
      );
      body
        .querySelector("[data-cosmetic-categories]")
        ?.addEventListener("click", () => {
          cosmeticGroup = preview = null;
          render();
        });
      body
        .querySelector("[data-close-preview]")
        ?.addEventListener("click", () => {
          preview = null;
          render();
        });
    }
    for (const b of body.querySelectorAll("[data-preview]"))
      b.onclick = () => {
        preview = b.dataset.preview;
        const item = cosmeticCatalog().find(c => c.id === preview);
        if (item && (item.slot.startsWith("c:") || FIRE_COLOR_SLOTS.includes(item.slot))) {
          cosmeticGroup = "materials";
          materialElement = item.element;
        } else cosmeticGroup = item?.slot || "all";
        tab = "cosmetics";
        onTab?.(tab);
        render();
        root
          .querySelector(".cosmetic-detail")
          ?.scrollIntoView({ block: "nearest" });
      };
    for (const b of body.querySelectorAll("[data-equip]"))
      b.onclick = () => {
        store.equip(b.dataset.equip);
        onEquip?.();
        render();
      };
    const profileName = root.querySelector(
      ".progress-profile > div:last-child > strong",
    );
    if (profileName && user && onSignOut && onSwitchAccount)
      mountAccountMenu(profileName, { onSignOut, onSwitchAccount });
    paintPortraits(root);
  }
  render();
  return { refresh: render };
}
export function cosmeticLocation(c) {
  if(c.slot.startsWith("c:")) return `${nameOf(c.element)} · ${regionLabel(c.slot)}. Uses the same material mask in previews, lobbies and battle.`;
  if (FIRE_COLOR_SLOTS.includes(c.slot)) return `Fire · ${FIRE_REGION_LABELS[c.slot]}. Changes this color throughout the original artwork, including its edges and embedded magic.`;
  return c.slot === "aura"
    ? "The same ground halo surrounds your character in battles, lobbies and previews."
    : "Recolors the live melee weapon trail. Character artwork and embedded gold magic stay unchanged.";
}
function cosmeticPreview(c, s, username, favorite, combined = false) {
  const markup = profileMarkup(
    { ...s, equipped: { ...(combined ? s.equipped : {}), [c.slot]: c.id } },
    username,
    c.element || favorite,
    combined,
  );
  // Fire has no held weapon at rest. Show its real embedded magic frame.
  return c.slot === "weapon" && c.element === "fire"
    ? markup.replace('data-view="0"', 'data-view="3"') : markup;
}
function cosmeticAction(c, s) {
  const owned = !!s.unlocks[c.id],
    equipped = s.equipped[c.slot] === c.id;
  return `<p class="cosmetic-state">${equipped ? "Equipped" : owned ? "Unlocked" : "Locked"}</p><button data-equip="${c.id}" ${owned ? "" : "disabled"} aria-pressed="${equipped}">${equipped ? "Unequip" : owned ? "Equip" : "Locked"}</button>`;
}
function cosmeticCard(c, s, username, favorite, preview) {
  const owned = !!s.unlocks[c.id];
  return `<article class="progress-card cosmetic-card ${owned ? "unlocked" : "locked"} tone-${c.tone}" data-cosmetic="${c.id}" data-slot="${c.slot}"><div class="cosmetic-card-preview">${cosmeticPreview(c, s, username, favorite)}</div><h3>${esc(c.name)}</h3><small>${esc(c.source)}</small><p>${cosmeticLocation(c)}</p>${cosmeticAction(c, s)}<button data-preview="${c.id}" aria-pressed="${preview === c.id}">${preview === c.id ? "Previewing" : "Preview"}</button></article>`;
}
export function renderMatchReport(
  root,
  report,
  state,
  {
    onRecords,
    onChangeMode,
    onNext,
    onStage,
    username = "Guest",
    review = false,
  } = {},
) {
  const m = report.match;
  if (m.practice || !SESSION_COLUMNS[m.mode]) {
    root.replaceChildren();
    return;
  }
  let stage = 0,
    animation = null,
    honorsSeen = review;
  const titles = [
    "Match scoreboard",
    "Elemental Mastery",
    "Personal bests & achievements",
  ];
  const personal = state.modes[m.mode];
  function render() {
    if (animation) cancelAnimationFrame(animation);
    root.dataset.stage = String(stage);
    const heading = `<div class="report-step">${stage + 1} / 3 · ${titles[stage]}</div>`;
    let content = "";
    if (stage === 0) {
      const grouped = TEAM_MODES.includes(m.mode) && m.mode !== "zombies";
      const localTeam = sessionRows(m).find((r) => r.isPlayer)?.team;
      const rows = [...sessionRows(m)].sort((a, b) =>
          grouped
            ? Number(b.team === localTeam) - Number(a.team === localTeam) ||
              a.team - b.team
            : 0,
        ),
        columns = SESSION_COLUMNS[m.mode];
      content = `<section aria-label="Match scoreboard"><h3>${esc(MODES[m.mode]?.name || m.mode)} · ${formatStat("playtime", m.duration)}</h3><div class="scoreboard-scroll" tabindex="0" aria-label="All players’ match statistics"><table class="session-scoreboard"><thead><tr><th scope="col">Player</th>${columns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows
        .map(
          (row, i) =>
            `${grouped && (!i || row.team !== rows[i - 1].team) ? `${i ? `<tr class="team-gap" aria-hidden="true"><td colspan="${columns.length + 1}"></td></tr>` : ""}<tr class="team-heading ${(m.mode === "gridiron" ? row.team === 0 : row.team === localTeam) ? "ally-team" : "enemy-team"}"><th colspan="${columns.length + 1}" scope="colgroup">${m.mode === "gridiron" ? (row.team === 0 ? "Jade" : "Ember") + (row.team === localTeam ? " · Your team" : " · Opposing team") : row.team === localTeam ? "Your team" : "Opposing team"}${["gridiron", "ctf", "tdm", "war", "rush"].includes(m.mode) && m.scores?.[row.team] != null ? ` · ${m.scores[row.team]}` : ""}</th></tr>` : ""}<tr class="player-result ${row.isPlayer ? "your-result" : grouped ? ((m.mode === "gridiron" ? row.team === 0 : row.team === localTeam) ? "ally-player" : "enemy-player") : ""}"><th scope="row"><div class="scoreboard-player">${portraitMarkup(row.element)}<span>${esc(row.isPlayer ? username + " · You" : row.name)}<small>${esc(nameOf(row.element))}</small></span></div></th>${columns
              .map(([key]) => {
                let value =
                  key === "fastestLap" && !row[key]
                    ? "—"
                    : formatStat(key, row[key] || 0);
                if (m.mode === "dungeon")
                  value = `${row[key] || 0} / ${m.dungeonTotals?.[key === "bosses" ? "bosses" : "monsters"] ?? "—"}`;
                return `<td>${value}</td>`;
              })
              .join("")}</tr>`,
        )
        .join("")}</tbody></table></div></section>`;
    } else if (stage === 1) {
      content = report.xp
        ? `<section class="mastery-results"><h3>+${report.xp.total} Mastery XP</h3><div class="report-mastery">${Object.entries(
            report.xp.forms,
          )
            .filter(([, xp]) => xp > 0)
            .map(([e, xp]) => {
              const level = report.mastery[e],
                change = report.levels.find((l) => l.element === e);
              return `<article class="xp-result">${portraitMarkup(e)}<div><strong>${esc(nameOf(e))} <span>+${xp} XP</span></strong><small>${change ? `LEVEL UP ${change.from} → ${change.to}` : `Level ${level.level}`}</small><progress data-xp-target="${level.progress}" value="0" max="1" aria-label="${esc(nameOf(e))} mastery"></progress><small>${level.next ? `${level.current} / ${level.next} XP` : "ELEMENTAL MASTER"}</small></div></article>`;
            })
            .join("")}</div></section>`
        : `<p>${esc(report.rewardReason || "Progression is unavailable for this save.")}</p>`;
    } else {
      const labels = {
        kills: "Most eliminations in one match",
        ...Object.fromEntries(
          Object.entries(RECORDS[m.mode] || {}).map(([k, [label]]) => [
            k,
            label,
          ]),
        ),
        ...Object.fromEntries(
          Object.entries(SESSION_BESTS[m.mode] || {}).map(([k, [label]]) => [
            k,
            label,
          ]),
        ),
      };
      const bests = Object.entries(personal?.bests || {}).filter(
        ([key]) =>
          labels[key] &&
          !(key === "kills" && ["dungeon", "boss"].includes(m.mode)),
      );
      const applicable = ACHIEVEMENTS.filter((a) =>
        report.achievements?.includes(a.id),
      );
      content = `<section class="report-honors"><div class="results-trophy" role="img" aria-label="Gold trophy">${icon("trophy")}</div><h3>Your personal bests · ${esc(MODES[m.mode]?.name || m.mode)}</h3>${bests.length ? `<div class="personal-best-grid">${bests.map(([key, best]) => `<article><span>${labels[key]}</span><strong>${formatStat(key, best.value)}</strong>${report.records?.some((r) => r.key === key) ? '<b class="new-best">NEW PERSONAL BEST</b>' : ""}<small>${esc(dateLabel(best.date))}</small></article>`).join("")}</div>` : "<p>No personal record set yet for this mode.</p>"}${
        applicable.length
          ? `<h3>Achievements unlocked</h3><div class="report-unlocks" ${honorsSeen ? 'style="animation:none"' : 'role="status"'}>${applicable
              .map(
                (a) =>
                  `<article><strong>${a.symbol} ${a.name}</strong><p>${a.description}</p><small>${
                    cosmeticCatalog()
                      .filter(
                        (c) => c.id === a.reward || c.achievement === a.id,
                      )
                      .map((c) => esc(c.name))
                      .join(" · ") || "Achievement recorded"
                  }</small></article>`,
              )
              .join("")}</div>`
          : ""
      }${
        report.rewards?.some((id) => cosmeticCatalog().some((c) => c.id === id))
          ? `<h3>Cosmetics unlocked</h3>${report.rewards
              .filter((id) => cosmeticCatalog().some((c) => c.id === id))
              .map(
                (id) =>
                  `<p>${esc(cosmeticCatalog().find((c) => c.id === id)?.name)}</p>`,
              )
              .join("")}`
          : ""
      }</section>`;
    }
    root.innerHTML =
      heading +
      content +
      `<div class="report-actions">${stage > 0 ? "<button data-previous>← Back</button>" : ""}${stage < 2 ? '<button class="report-next" data-next>Next →</button>' : "<button data-records>My Stats</button><button data-change>Change Mode</button>"}</div>`;
    root.querySelector("[data-next]")?.addEventListener("click", () => {
      onNext?.();
      stage++;
      render();
    });
    root.querySelector("[data-previous]")?.addEventListener("click", () => {
      onNext?.("cancel");
      stage--;
      render();
    });
    root.querySelector("[data-records]")?.addEventListener("click", onRecords);
    root
      .querySelector("[data-change]")
      ?.addEventListener("click", onChangeMode);
    if (stage === 2) honorsSeen = true;
    paintPortraits(root);
    const scroll = root.querySelector(".scoreboard-scroll");
    if (scroll) enableOrientedScroll(scroll, "x");
    onStage?.(stage);
    if (stage === 1) {
      const bars = [...root.querySelectorAll("[data-xp-target]")];
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let start;
      const animate = (now) => {
        if (!root.isConnected || root.dataset.stage !== "1") return;
        start ??= now;
        const progress = reduced ? 1 : Math.min(1, (now - start) / 950);
        for (const bar of bars)
          bar.value = Number(bar.dataset.xpTarget) * (1 - (1 - progress) ** 3);
        if (progress < 1) animation = requestAnimationFrame(animate);
      };
      animation = requestAnimationFrame(animate);
    }
  }
  render();
  return {
    advanceTo(next) {
      if (next > stage && next <= 2) {
        stage = next;
        render();
      }
    },
    get stage() {
      return stage;
    },
  };
}

export function mountPersonalStats(root, s, mode = "overall") {
  root.innerHTML = `<h2>Personal Stats</h2><label class="progress-select">Game mode<select data-mode><option value="overall">Overall performance</option>${PLAY_MODES.map((m) => `<option value="${m}" ${m === mode ? "selected" : ""}>${esc(MODES[m].name)}</option>`).join("")}</select></label>`;
  if (mode === "overall") root.innerHTML += statsMarkup(s.totals);
  else {
    const d = s.modes[mode];
    root.innerHTML +=
      statsMarkup(d?.stats) +
      `<h3>Mode accomplishments</h3><dl class="progress-stats">${Object.entries(
        { ...RECORDS[mode], ...SESSION_BESTS[mode] },
      )
        .map(
          ([k, [label, kind]]) =>
            `<div><dt>${label}</dt><dd>${kind === "sum" ? formatStat(k, d?.objectives[k] || 0) : d?.bests[k] ? formatStat(k, d.bests[k].value) : "—"}</dd>${d?.bests[k] ? `<small>${esc(dateLabel(d.bests[k].date))}</small>` : ""}</div>`,
        )
        .join(
          "",
        )}${["dungeon", "boss"].includes(mode) ? "" : `<div><dt>Most eliminations in one match</dt><dd>${d?.bests.kills?.value || 0}</dd>${d?.bests.kills ? `<small>${esc(dateLabel(d.bests.kills.date))}</small>` : ""}</div>`}</dl>${mode === "war" ? `<h3>Victories by chosen army</h3><dl class="progress-stats">${ORIGINS.map((e) => `<div><dt>${nameOf(e)}</dt><dd>${d?.armies[e] || 0}</dd></div>`).join("")}</dl>` : ""}<p>Stats count only completed Play matches. Damage excludes absorbed hits and overkill. Team objective wins and your personal objective actions are recorded separately.</p>`;
  }
  root.querySelector("[data-mode]").onchange = (e) => {
    mode = e.target.value;
    mountPersonalStats(root, s, mode);
  };
}
