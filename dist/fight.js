"use strict";
let F = null,
  held = new Set(),
  gameKeys = new Set(),
  last = 0,
  raf = 0;
const attacks = {
  o: ["Crochet au foie", 0.49, 0.21, 1.16, 8, 12, 0],
  e: ["Esquive", 0.44, 0.16, 0, 0, 10, 0],
  j: ["Jab", 0.32, 0.128, 1.3, 6, 6, 0],
  k: ["Crochet", 0.54, 0.236, 1.18, 13, 14, 0],
  l: ["Low kick", 0.54, 0.245, 1.54, 8.5, 12, 1],
  i: ["High kick", 0.81, 0.386, 1.64, 18, 23, 1],
  u: ["Lutte", 0.74, 0.34, 1.26, 3, 18, 2],
};
const controls = [
  ["left", "Recul", "←"],
  ["right", "Avance", "→"],
  [" ", "Garde", "␣"],
  ["j", "Jab", "J"],
  ["k", "Crochet", "K"],
  ["l", "Low kick", "L"],
  ["i", "High kick", "I"],
  ["u", "Lutte", "U"],
  ["o", "Foie", "O"],
  ["e", "Esquive", "E"],
];
const drillKeys = "jkolieu";
// Floor coordinates are in metres. The eight half-planes leave room for feet
// inside the padded fence. The heading is continuous across the ±π seam.
const cageNormals = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * Math.PI) / 4),
  Math.sin((i * Math.PI) / 4),
]);
const matLimit = 3.48;
function fenceGap(p) {
  let limit = matLimit;
  for (const [x, z] of cageNormals)
    limit = Math.min(limit, matLimit - x * p.x - z * p.z);
  return limit;
}
function clipToMat(p) {
  for (const [x, z] of cageNormals) {
    const outside = x * p.x + z * p.z - matLimit;
    if (outside > 0) {
      p.x -= x * outside;
      p.z -= z * outside;
    }
  }
}
function spacing(f) {
  return Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z);
}
function faceAngle(f) {
  return Math.atan2(f.b.z - f.a.z, f.b.x - f.a.x);
}
function shortestAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function moveAlong(p, angle, forward, side = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  p.x += forward * c - side * s;
  p.z += forward * s + side * c;
}
function setDistance(f, distance, angle) {
  const { a, b } = f;
  const halfX = (Math.cos(angle) * distance) / 2,
    halfZ = (Math.sin(angle) * distance) / 2;
  let x = (a.x + b.x) / 2,
    z = (a.z + b.z) / 2;
  // Move the pair together, preserving their separation on the mat.
  for (let pass = 0; pass < 3; pass++)
    for (const [nx, nz] of cageNormals) {
      const over =
        x * nx + z * nz + Math.abs(nx * halfX + nz * halfZ) - matLimit;
      if (over > 0) {
        x -= nx * over;
        z -= nz * over;
      }
    }
  a.x = x - halfX;
  a.z = z - halfZ;
  b.x = x + halfX;
  b.z = z + halfZ;
}
function settle(f, dt) {
  clipToMat(f.a);
  clipToMat(f.b);
  const d = spacing(f),
    angle = d < 0.0001 ? f.spin : faceAngle(f);
  if (f.clinch) setDistance(f, 0.58, angle);
  else if (f.ground || d < 0.76) setDistance(f, f.ground ? 0.66 : 0.76, angle);
  f.spin += shortestAngle(angle - f.spin);
  const lag = clamp(f.spin - (f.cameraSpin ?? 0), -0.38, 0.38);
  f.cameraSpin = f.spin - lag * Math.exp(-dt * 5.2);
}
function axes(x, y, dead = 0) {
  const r = Math.hypot(x, y);
  if (r <= dead) return { x: 0, y: 0 };
  const magnitude = Math.min(1, (r - dead) / (1 - dead));
  return { x: (x * magnitude) / r, y: (y * magnitude) / r };
}
function direction(f) {
  return axes(
    +held.has("right") -
      +held.has("left") +
      (f.touch?.x || 0) +
      (f.pad?.x || 0),
    +held.has("down") - +held.has("up") + (f.touch?.y || 0) + (f.pad?.y || 0),
  );
}
// Shorter lateral steps keep the feet from crossing.
function stepCadence(p) {
  return (
    8.6 +
    (4.8 * Math.abs(p.shuffle)) /
      Math.max(0.45, Math.hypot(p.stride, p.shuffle))
  );
}
function stepFeet(f, p, dt) {
  const active =
    !f.ground &&
    !f.clinch &&
    !p.action &&
    p.stun <= 0 &&
    !(f.previous && f.elapsed - f.previous.at < 0.34);
  const axis = active ? axes(p.walk, p.side) : { x: 0, y: 0 };
  const rate = 1 - Math.exp(-dt * (active ? 18 : 32));
  p.stride += (axis.x - p.stride) * rate;
  p.shuffle += (axis.y - p.shuffle) * rate;
  if (!active) return;
  const speed = (p.guard ? 0.79 : 1.55) * (1 - p.legs);
  const forward = p.stride * speed,
    side = p.shuffle * speed * 0.92;
  return { forward: forward * p.s, side };
}
// Integrate the relative velocity as a circular arc. Adding tangent vectors
// directly makes two circling fighters drift farther apart every frame.
function movePair(f, dt) {
  const { a, b } = f;
  const va = stepFeet(f, a, dt),
    vb = stepFeet(f, b, dt);
  if (!va && !vb) return;
  const d = spacing(f),
    turn = (((vb?.side || 0) - (va?.side || 0)) * dt) / Math.max(0.76, d);
  const midAngle = f.spin + turn / 2;
  const chord = turn === 0 ? 1 : Math.sin(turn / 2) / (turn / 2);
  const ax = a.x,
    az = a.z,
    bx = b.x,
    bz = b.z;
  for (const [p, v] of [
    [a, va],
    [b, vb],
  ]) {
    if (!v) continue;
    moveAlong(p, midAngle, v.forward * dt, v.side * dt * chord);
  }
  // Measure foot travel after resolving body contact and cage constraints.
  settle(f, 0);
  for (const [p, v, x, z] of [
    [a, va, ax, az],
    [b, vb, bx, bz],
  ]) {
    if (!v) continue;
    const travel = Math.hypot(p.x - x, p.z - z);
    p.steps += travel * stepCadence(p);
    p.travel += travel;
    if (travel < dt * 0.04) {
      p.stride *= 0.75;
      p.shuffle *= 0.75;
    }
  }
}
// Pointer events drive attacks. Discard Safari's synthetic taps only on
// those controls, never on a menu button, the pause button or replay UI.
function zoomedIn() {
  return (window.visualViewport?.scale ?? 1) > 1.02;
}
let wasZoomed = false;
function syncTouchZoom(force = false) {
  const zoom = zoomedIn();
  document.documentElement.classList?.toggle("zoomed", zoom);
  if (
    zoom &&
    (!wasZoomed || force === true) &&
    F &&
    ["live", "intro", "exam"].includes(F.phase)
  )
    pauseFight();
  wasZoomed = zoom;
  const hint = document.getElementById?.("zoomHint");
  if (hint) hint.hidden = !zoom;
}
window.visualViewport?.addEventListener("resize", syncTouchZoom);
window.addEventListener("pageshow", syncTouchZoom);
function suppressControlTap(e) {
  if (e.cancelable && !zoomedIn()) e.preventDefault();
}
function bindFightTouches(panel) {
  panel.addEventListener("touchstart", suppressControlTap, { passive: false });
  panel.addEventListener("touchend", suppressControlTap, { passive: false });
  panel.addEventListener("dblclick", suppressControlTap);
}
function bindAttackButtons(buttons) {
  for (const b of buttons) {
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(b.dataset.key);
    };
    b.onlostpointercapture =
      b.onpointercancel =
      b.onpointerup =
        () => release(b.dataset.key);
  }
}
function bindStick(f) {
  const el = $("#stick");
  let pointer = null;
  function steer(e) {
    if (pointer !== e.pointerId) return;
    const r = el.getBoundingClientRect();
    f.touch = axes(
      (e.clientX - r.left - r.width / 2) / (r.width * 0.36),
      (e.clientY - r.top - r.height / 2) / (r.height * 0.36),
      0.09,
    );
  }
  el.onpointerdown = (e) => {
    if (pointer !== null || !["intro", "live"].includes(f.phase)) return;
    e.preventDefault();
    pointer = e.pointerId;
    el.setPointerCapture(pointer);
    steer(e);
  };
  el.onpointermove = steer;
  el.onpointerup =
    el.onlostpointercapture =
    el.onpointercancel =
      (e) => {
        if (e.pointerId !== pointer) return;
        pointer = null;
        f.touch = null;
      };
}
function clearMotion(f) {
  held.clear();
  // Keep the Menu button latched until the controller reports a release.
  for (const k of gameKeys) if (k !== "pause") gameKeys.delete(k);
  f.touch = null;
  f.pad = null;
  document
    .querySelectorAll(".down")
    .forEach((el) => el.classList.remove("down"));
}
function positionHUD(f) {
  const d = spacing(f),
    v = direction(f);
  $("#thumb").style.transform =
    "translate(" + v.x * 72 + "%," + v.y * 72 + "%)";
  $("#stick").style.opacity = f.ground ? "0.32" : "1";
  for (const id of ["a", "b"]) {
    const p = f[id],
      mark = $("#dot" + id);
    mark.style.left = 50 + p.x * 11.4 + "%";
    mark.style.top = 50 + p.z * 11.4 + "%";
  }
  const bearing = $("#radarArrow");
  bearing.style.left = 50 + (f.a.x + f.b.x) * 5.7 + "%";
  bearing.style.top = 50 + (f.a.z + f.b.z) * 5.7 + "%";
  bearing.style.transform = "translate(-50%,-50%) rotate(" + f.spin + "rad)";
  const backed = !f.ground && fenceGap(f.a) < 0.24;
  $("#range").textContent = f.ground
    ? "Au sol"
    : backed
      ? "Grillage"
      : d.toFixed(1).replace(".", ",") + " m";
  $("#range").style.color = backed ? "#ffab69" : "white";
  $("#reach").textContent = f.ground
    ? f.ground === 1
      ? "Dessus"
      : "Dessous"
    : d <= 1.02
      ? "Contact"
      : d <= 1.3
        ? "Poings"
        : d <= 1.64
          ? "Pieds"
          : "À distance";
}

function combatant(p, s) {
  return {
    p,
    landing: null,
    s,
    x: -s * 0.91,
    z: 0,
    side: 0,
    shuffle: 0,
    stride: 0,
    travel: 0,
    pivots: 0,
    hp: 100,
    energy: 100,
    guard: false,
    action: null,
    stun: 0,
    recover: 0,
    walk: 0,
    steps: 0,
    hurt: 0,
    impact: null,
    score: 0,
    hits: 0,
    shots: 0,
    downs: 0,

    legs: 0,
    leftEye: 0,
    rightEye: 0,
    leftCut: 0,
    rightCut: 0,
    examined: 0,
    reviewAt: null,
    sweat: 0,
    headDamage: 0,
    bodyDamage: 0,
    legDamage: 0,
    sweeps: 0,
    lifts: 0,
    carry: 0,
    chain: 0,
    clinches: 0,
    passes: 0,
    escapes: 0,
    reversals: 0,
    denials: 0,
    attempts: 0,
    controlTime: 0,
    groundHits: 0,
    counters: 0,
    slips: 0,
    bodyHits: 0,
    counterUntil: 0,
    winded: 0,
    slipUntil: 0,
  };
}
function beginShow(f) {
  if (mode === 2 || data.showtime === 2) return;
  const short =
    data.showtime === 1 ||
    (data.showtime == null &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  f.walkout = { time: short ? 7 : 0 };
  ring.classList.add("entrance");
  advanceShow(f, 0);
}
function forte(p) {
  const best = Math.max(...p.s);
  return stats[p.s.indexOf(best)] + " · " + best;
}
function showPanel(f, side) {
  const p = side === 1 ? f.a.p : f.b.p;
  const label = (p) =>
    flag(p.c) + " " + esc(country(p.c)) + " · " + styles[p.style];
  const corner = (p) =>
    `<section>${pic(p.i)}<strong>${esc(p.n)}</strong><small>${label(p)}</small><span class="bestSkill">Atout · ${forte(p)}</span></section>`;
  const rows = stats
    .map((n, i) => {
      const a = f.a.p.s[i],
        b = f.b.p.s[i];
      return `<div class="versusRow" style="--row:${i}"><b class="${a > b ? "ahead" : ""}" style="--score:${a}%">${a}</b>${n}<b class="${b > a ? "ahead" : ""}" style="--score:${b}%">${b}</b></div>`;
    })
    .join("");
  const past = mode === 3 && data.career?.life?.records?.[f.b.p.i];
  const series = past && past.wins + past.losses ? seriesName(past) : "";
  const title =
    mode === 3 && data.career.contract?.title
      ? data.career.belts.includes(data.career.contract.o)
        ? "Défense du titre"
        : "Ceinture en jeu"
      : mode === 1
        ? "Tournoi"
        : series || "Face-à-face";
  const panel = side
    ? `<div class="lowerThird"><small>${side === 1 ? "01 / Ton coin" : "02 / Adversaire"} · ${cats[weight]}</small><strong>${esc(p.n)}</strong>${label(p)}<div class="walkStat"><span>Atout</span> ${forte(p)}</div></div>`
    : `<div class="weighIn">${corner(f.a.p)}<div class="comparison"><strong>${title}</strong><small>${series ? "Duels " + past.wins + " – " + past.losses : cats[weight]} · ${f.rounds} × ${f.time} s</small>${rows}</div>${corner(f.b.p)}</div>`;
  return `<div class="broadcast ${side ? "arrival" : "matchup"}" style="--corner:${side === -1 ? "var(--b)" : "var(--l)"}"><div class="venue"><b>BP</b><span class="signal">DIRECT</span> ${esc(f.o.n)} &nbsp; / &nbsp; ${esc(f.o.v)} · ${esc((f.spec || arenaTheme(f.o)).name)}</div>${panel}<div class="showSteps"><span class="${side === 1 ? "on" : ""}">Ton coin</span><span class="${side === -1 ? "on" : ""}">Adversaire</span><span class="${!side ? "on" : ""}">Duel</span></div><button class="skipShow" onclick="finishShow(F)">Passer  »</button><div class="showProgress"></div></div>`;
}
function advanceShow(f, dt) {
  const w = f.walkout,
    t = (w.time += dt);
  if (t >= 11.5) return finishShow(f);
  const side = t < 3.5 ? 1 : t < 7 ? -1 : 0;
  if (side !== w.side) {
    w.side = side;
    hud.querySelector(".broadcast")?.remove();
    hud.insertAdjacentHTML("beforeend", showPanel(f, side));
    w.line = hud.querySelector(".showProgress");
  }
  w.progress = side ? (t - (side === 1 ? 0 : 3.5)) / 3.5 : (t - 7) / 4.5;
  w.line.style.transform = "scaleX(" + w.progress + ")";
  for (const p of [f.a, f.b])
    p.x =
      -p.s *
      (0.91 + (side === p.s ? 3.79 * Math.max(0, 1 - w.progress / 0.8) : 0));
  if (data.sound)
    samples.crowd.volume = side
      ? 0.44 + 0.49 * Math.sin(Math.PI * w.progress)
      : 0.58;
}
function finishShow(f) {
  if (!f?.walkout || f.phase !== "intro") return;
  f.walkout = null;
  f.a.x = -0.91;
  f.b.x = 0.91;
  hud.querySelector(".broadcast")?.remove();
  ring.classList.remove("entrance");
  clearMotion(f);
  samples.crowd.volume = 0.58;
}
function startFight(a, b, o, rounds) {
  if (portraitMode()) return;
  if (!window.buildArena)
    return pop("Chargement", "<p>La 3D démarre. Réessaie dans un instant.</p>");
  modal.close();
  let f = (F = {
    a: combatant(a, 1),
    b: combatant(b, -1),
    o,
    spec: arenaTheme(o, mode === 3 && !!data.career?.contract?.title),
    roar: 0,
    rounds,
    r: 1,
    time: data.round,
    phase: "intro",
    elapsed: 0,
    delay: 1.55,
    brain: 0,
    ground: 0,
    level: 0,
    clinch: 0,
    posture: false,
    lock: null,
    grip: null,
    gtime: 0,
    idle: 0,
    shake: 0,
    freeze: 0,
    msg: "",
    ttl: 0,
    drill: 0,
    spin: 0,
    cameraSpin: 0,
    go: 0,

    tape: [],
  });
  if (mode === 2) practice(f, practiceStart);
  if (mode === 3) {
    applyWear(f.a, data.career);
    f.task = objective(f.b.p);
  }
  ring.hidden = false;
  menu.hidden = true;
  document.body.style.overflow = "hidden";
  clearMotion(f);
  mix();
  hud.innerHTML =
    '<aside id="examPanel" role="status"><small id="examClock"></small><h3>Médecin de cage</h3><strong id="examName"></strong><p id="examInjury"></p><b id="examVerdict"></b></aside><div class="topHud">' +
    meter(a, "a") +
    '<div class="mid timer"><b id="timer"></b><div class="meta" id="round"></div></div>' +
    meter(b, "b") +
    '</div><div class="brandline">' +
    o.n.toUpperCase() +
    " &nbsp; / &nbsp; " +
    o.v.toUpperCase() +
    "</div>" +
    (f.task ? '<div class="goal" id="goal"></div>' : "") +
    '<div id="call"></div><div id="cue"></div><div id="grappling" hidden><div class="holdTitle"><span id="holdRole"></span><strong id="holdName"></strong></div><div class="holdTrack"><i id="holdProgress"></i></div><div id="holdHint"></div></div>' +
    '<div class="radar"><div class="minimat"><div id="radarArrow"></div><i id="dota"></i><i id="dotb"></i></div><div><b id="range"></b><span id="reach"></span></div></div>' +
    '<div class="control"><div id="stick" role="group" aria-label="Déplacements à 360 degrés"><span>▲</span><span>▼</span><span>◀</span><span>▶</span><i id="thumb"></i></div>' +
    controls
      .map(([k, n, t], j) =>
        j < 2
          ? ""
          : '<button data-key="' +
            k +
            '" class="key k' +
            j +
            '"><kbd>' +
            t +
            "</kbd><span>" +
            n +
            "</span></button>",
      )
      .join("") +
    '</div><div class="pause">' +
    icon("pause", "Pause", "pauseFight()") +
    '</div><div id="flash"></div><div class="reel"><div class="filmbar"><span id="filmLabel">Ralenti</span><input aria-label="Position dans le ralenti" id="filmTime" type="range" min="0" max="1000" oninput="scrubReplay(this.value/1000)"></div><div class="filmButtons"><button id="filmPlay" onclick="toggleReplay()">Pause</button><button id="filmSpeed" onclick="speedReplay()">× 0,5</button><button id="filmHit" onclick="seekImpact()">Impact</button><button id="filmZoom" onclick="zoomReplay()">Zoom</button><button id="filmExit" onclick="stopReplay()">Retour</button></div></div>';
  bindFightTouches($("#hud .control"));
  bindStick(f);
  bindAttackButtons(document.querySelectorAll(".key"));
  beginShow(f);
  try {
    f.arena = buildArena(f);
  } catch (err) {
    console.error(err);
    f.arena = flatArena(f);
  }
  last = performance.now();
  raf = requestAnimationFrame(loop);
  syncTouchZoom(true);
}
function meter(p, id) {
  return (
    '<div class="meter ' +
    id +
    '">' +
    pic(p.i) +
    '<div class="grow"><div class="between"><b>' +
    esc(p.n) +
    "</b><small>" +
    (id === "a" ? "TOI" : "IA") +
    '</small></div><div class="hp"><i id="hp' +
    id +
    '"></i></div><div class="en"><i id="en' +
    id +
    '"></i></div><div class="zones">' +
    damageKeys
      .map(
        (k, i) =>
          "<span>" + zoneNames[i] + '<i id="' + k + id + '"></i></span>',
      )
      .join("") +
    "</div></div></div>"
  );
}
function applyWear(p, c) {
  if (!c?.wear) return;
  const { key, load } = c.wear;
  p[key] = load;
  p.carry = load;
  if (key === "legDamage") p.legs = load * 0.006;
}
// Fictional game balance. Keep injury fields scalar so replay frames stay independent.
function eyeLoad(p, r) {
  return (r > 0 ? p.rightEye : p.leftEye) || 0;
}
function facialHit(p, k, amount) {
  const side = k === "j" ? -1 : 1;
  const key = side > 0 ? "rightEye" : "leftEye";
  p[key] = Math.min(100, p[key] + amount);
  if (amount >= 9) p[side > 0 ? "rightCut" : "leftCut"] += 1;
}
function examDue(p) {
  const worst = Math.max(p.leftEye, p.rightEye);
  const stop = worst >= 76 || (worst >= 58 && p.headDamage >= 88);
  if (stop) return 2;
  return worst >= 45 && !p.examined ? 1 : 0;
}
function injuryNote(p) {
  const side = p.rightEye >= p.leftEye ? 1 : -1;
  const severity = eyeLoad(p, side);
  if (severity < 12) return "";
  const cut = (side > 0 ? p.rightCut : p.leftCut) >= 2;
  return (
    (side > 0 ? "Œil droit" : "Œil gauche") +
    (severity >= 45 ? " très gonflé" : severity >= 24 ? " gonflé" : " marqué") +
    (cut ? " · Arcade ouverte" : "")
  );
}
function ringsideReport(f) {
  const rows = [f.a, f.b]
    .filter((p) => p?.p && injuryNote(p))
    .map(
      (p) =>
        "<div><b>" +
        esc(p.p.n) +
        "</b> · " +
        injuryNote(p) +
        (p.examined
          ? p.examined === 2
            ? " · Arrêt médical"
            : " · Examen effectué"
          : "") +
        "</div>",
    );
  return rows.length
    ? '<div class="injuryReport">' + rows.join("") + "</div>"
    : "";
}
function startExam(f, p) {
  const check = examDue(p);
  if (!check || mode === 2 || f.phase !== "live" || f.lock || p.hp <= 0)
    return false;
  const side = p.rightEye >= p.leftEye ? 1 : -1;
  f.exam = { s: p.s, side, stop: check === 2, t: 0 };
  f.phase = "exam";
  p.reviewAt = null;
  f.queueTime = f.freeze = f.shake = f.protect = 0;
  if (f.scout) f.scout.combo = "";
  clearMotion(f);
  for (const actor of [f.a, f.b]) {
    actor.guard = false;
    actor.action = null;
    actor.stride = actor.shuffle = actor.walk = actor.side = 0;
  }
  f.grip = null;
  ring.classList.add("examining");
  $("#examName").textContent = p.p.n;
  $("#examInjury").textContent = injuryNote(p);
  $("#examVerdict").textContent = "Examen en cours…";
  $("#examClock").textContent = "Round " + f.r + " · Chrono arrêté";
  return true;
}
function examine(f, dt) {
  const e = f.exam;
  e.t += dt;
  if (e.t >= 1.45)
    $("#examVerdict").textContent = e.stop
      ? "Arrêt médical · TKO"
      : "Reprise autorisée";
  if (e.t < 3.4) return;
  f.exam = null;
  ring.classList.remove("examining");
  f.cameraCut = true;
  clearMotion(f);
  (e.s === 1 ? f.a : f.b).examined = e.stop ? 2 : 1;
  if (e.stop) {
    f.finishName = "TKO · Arrêt médical";
    endFight(e.s === -1, "TKO");
  } else {
    f.phase = "intro";
    f.restart = true;
    f.delay = 1.2;
    f.brain = 0.36;
    f.ttl = 0;
  }
}
function resetDamage(p) {
  p.reviewAt = null;
  p.leftEye = p.rightEye = p.leftCut = p.rightCut = p.examined = p.sweat = 0;
  p.headDamage = p.bodyDamage = p.legDamage = p.legs = 0;
}
function markHit(p, zone, amount) {
  p[zone] = Math.min(100, p[zone] + amount);
  if (zone === "legDamage") p.legs = Math.min(0.48, p.legDamage * 0.006);
}
function cue(txt, life = 0.78) {
  F.msg = txt;
  F.ttl = life;
}
function release(k) {
  if (!held.delete(k)) return;
  document.querySelector('[data-key="' + k + '"]')?.classList.remove("down");
}
function press(k) {
  if (F?.walkout) return;
  if (!F || (F.phase !== "live" && F.phase !== "intro")) return;
  held.add(k);
  document.querySelector('[data-key="' + k + '"]')?.classList.add("down");
  if (F.lock) {
    lockBeat(F, k);
    return;
  }
  if (attacks[k]) {
    F.queue = k;
    F.queueTime = 0.32;
  }
}
function key(e) {
  return (
    {
      arrowleft: "left",
      arrowright: "right",
      arrowup: "up",
      arrowdown: "down",
      q: "left",
      a: "left",
      d: "right",
      z: "up",
      w: "up",
      s: "down",
    }[e.key.toLowerCase()] || e.key.toLowerCase()
  );
}
window.addEventListener("keydown", (e) => {
  if (portraitMode() || !F || modal.open) return;
  if (F.phase === "replay") {
    if (!e.repeat && e.key === "Escape") stopReplay();
    if (e.key === " ") {
      e.preventDefault();
      if (!e.repeat) toggleReplay();
    }
    return;
  }
  if (e.key === "Escape" || e.key === "p") {
    e.preventDefault();
    if (!e.repeat) pauseFight();
    return;
  }
  if (F.walkout && [" ", "Enter"].includes(e.key)) {
    e.preventDefault();
    if (!e.repeat) finishShow(F);
    return;
  }
  let k = key(e);
  if (k === "up" || k === "down" || controls.some((c) => c[0] === k)) {
    e.preventDefault();
    if (!e.repeat) press(k);
  }
});
window.addEventListener("keyup", (e) => {
  if (F) release(key(e));
});
window.addEventListener("blur", () => {
  if (F) pauseFight();
});
document.addEventListener("visibilitychange", () => {
  if (F && document.hidden) pauseFight();
});
modal.addEventListener("cancel", (e) => {
  if (F) {
    e.preventDefault();
    if (F.phase === "pause") resume();
  }
});
function pad() {
  const p = Array.from(navigator.getGamepads?.() || []).find(Boolean);
  if (!p) {
    F.pad = null;
    for (const k of gameKeys) release(k);
    gameKeys.clear();
    return;
  }
  F.pad = axes(p.axes[0] || 0, p.axes[1] || 0, 0.19);
  [
    "j",
    "k",
    "l",
    "i",
    " ",
    "u",
    "e",
    "o",
    "",
    "pause",
    "",
    "",
    "up",
    "down",
    "left",
    "right",
  ].forEach((k, i) => {
    if (!k) return;
    let on = p.buttons[i]?.pressed;
    if (on && !gameKeys.has(k)) {
      gameKeys.add(k);
      if (k === "pause") {
        if (F.phase === "pause") resume();
        else pauseFight();
      } else if (F.walkout && i === 0) {
        finishShow(F);
        gameKeys.add(k);
      } else press(k);
    } else if (!on && gameKeys.delete(k)) release(k);
  });
}
function go(k, p) {
  let f = F;
  if (
    f.lock ||
    p.action ||
    p.stun > 0 ||
    (f.previous &&
      f.elapsed - f.previous.at < (f.previous.technique ? 0.48 : 0.31))
  )
    return false;
  let [name, d, h, range, dmg, cost, stat] = attacks[k];
  if (f.ground || f.clinch) return grappleInput(f, k, p);
  if (k === "u" && canClinch(f, p)) return tieUp(f, p);
  let technique = null;
  if (!f.ground && k === "u") {
    technique = spacing(f) <= 1.02 ? "sweep" : "lift";
    if (technique === "sweep") {
      name = "Balayage";
      cost = 15;
      d = 0.69;
      h = 0.26;
      range = 1.09;
      dmg = 3;
    } else {
      name = "Double leg";
      cost = 20;
      d = 0.92;
      range = 1.26;
      dmg = 6;
    }
  }
  if (p.energy < cost) {
    if (p === f.a) cue("Récupère ton souffle");
    return false;
  }
  p.guard = false;
  if (k !== "e" && k !== "u") p.shots++;
  p.energy -= cost;
  p.recover = 0.56;
  p.action = {
    k,
    t: 0,
    d,
    h,
    range,
    dmg,
    stat,
    name,
    technique,
    aim: faceAngle(f),
    done: k === "e",
    riposte: !f.ground && k !== "e" && k !== "u" && p.counterUntil > f.elapsed,
  };
  p.counterUntil = 0;
  return true;
}
function position(f, next, technique = null) {
  if (f.ground === next && !f.clinch && !f.lock && !f.grip) return;
  changeHold(f, next, 0, 0, technique);
}
function rise() {
  position(F, 0);
  F.a.chain = F.b.chain = 0;
  F.a.action = F.b.action = null;
  setDistance(F, 1.4, F.spin);
  cue("Retour debout");
}
function hit(p, q, m) {
  let f = F,
    ground = f.ground,
    top = p.s === ground;
  if (!ground && spacing(f) > m.range) {
    if (p === f.a) cue("Hors de portée · Avance", 0.48);
    return;
  }
  if (!ground && !f.clinch && m.k !== "e") {
    const offset = Math.abs(Math.sin(faceAngle(f) - m.aim)) * spacing(f);
    const width =
      m.k === "u"
        ? 0.33
        : m.k === "j"
          ? 0.155
          : m.k === "o"
            ? 0.23
            : m.k === "l"
              ? 0.51
              : 0.365;
    if (offset > width) {
      q.pivots++;
      q.counterUntil = f.elapsed + 0.52;
      if (q === f.b) f.brain = 0.1;
      cue(q === f.a ? "Pas de côté · Contre !" : "Il sort de l’axe", 0.58);
      return;
    }
  }
  if (
    !ground &&
    "jki".includes(m.k) &&
    q.action?.k === "e" &&
    q.action.t <= 0.315
  ) {
    q.slips++;
    q.slipUntil = f.elapsed + 0.17;
    q.counterUntil = f.elapsed + 0.69;
    q.action = null;
    cue(q === f.a ? "Esquive · Contre !" : "Il esquive", 0.69);
    if (mode === 2 && q === f.a) advanceDrill(f, "e");
    if (q === f.b) f.brain = 0.08;
    return;
  }
  let body = m.k === "o" || !!(f.clinch && m.k === "k"),
    blocked = !body && q.guard && q.energy > 3,
    skill = p.p.s[m.stat] - q.p.s[m.stat];
  if (m.k === "u") {
    if (ground || f.clinch) return;
    if (blocked && q.energy > 22 && Math.random() < 0.78 - skill * 0.006) {
      q.energy -= 16;
      p.stun = 0.38;
      cue("Lutte bloquée");
      return;
    }
    position(f, p.s, m.technique);
    blocked = false;
    p[m.technique === "sweep" ? "sweeps" : "lifts"]++;
    p.downs++;
    p.score += 5;
    cue(m.name, 0.76);
  }
  let low = m.k === "l",
    counter =
      m.riposte || (q.action && q.action.k !== "e" && q.action.t < q.action.h),
    amount =
      m.dmg *
      (1 + skill * 0.008) *
      (blocked ? (low ? 0.82 : 0.13) : 1) *
      (ground && !top ? 0.52 : 1) *
      (m.riposte ? 1.4 : counter ? 1.18 : 1) *
      (!blocked && !body && !low && m.k !== "u"
        ? 1 + q.headDamage * 0.002
        : 1) *
      (p === f.a ? 1 : [0.76, 0.94, 1.07][data.diff]) *
      (0.9 + weight * 0.03);
  if (blocked) {
    q.energy = Math.max(0, q.energy - m.dmg * 1.1);
    if (q.energy < 4) q.stun = 0.5;
  }
  if (!blocked || low) {
    const zone = low
      ? "legDamage"
      : body || m.k === "u"
        ? "bodyDamage"
        : "headDamage";
    markHit(q, zone, amount);
    if (zone === "headDamage") {
      facialHit(q, m.k, amount);
      if (mode !== 2 && examDue(q) && q.reviewAt == null)
        q.reviewAt = f.elapsed + 0.29;
    }
    if (m.k !== "u") p.hits++;
    if (counter && m.k !== "u") p.counters++;
    if (body) {
      p.bodyHits++;
      q.energy = Math.max(0, q.energy - (m.grapple ? 8 : 17));
      q.recover = 1.1;
      q.winded = 0.36;
      if (q.energy < 4) q.stun = 0.48;
    }
    if (ground && m.k !== "u") {
      p.groundHits++;
      if (top || !f.level) p.chain++;
    }
    if (m.grapple && f.grip?.side === q.s && amount >= 7) {
      f.grip = null;
      p.denials++;
      m.interrupted = true;
    }
    q.hurt = 0.22;
    q.stun = Math.max(q.stun, low ? 0.09 : m.k === "j" ? 0.11 : 0.23);
    if (!ground && counter && amount > 9) q.action = null;
  }
  if (m.k !== "u") {
    const guarded = blocked && !low;
    // Resolve the impulse in the strike's original plane. A late sidestep
    // changes the contact angle, not the aim after the fact.
    const free = !ground && !f.clinch && !guarded;
    const glancing = free ? Math.sin((m.aim ?? f.spin) - faceAngle(f)) : 0;
    const sweep =
      m.k === "j" ? 0 : low ? 0.49 : body ? 0.25 : m.k === "i" ? 0.39 : 0.35;
    const impulse = free
      ? Math.min(0.235, amount * 0.009) * (low ? 0.48 : body ? 0.7 : 1)
      : 0;
    q.impact = {
      at: f.elapsed,
      k: m.k,
      name: m.name,
      zone: guarded ? "guard" : low ? "leg" : body ? "body" : "head",
      strength: guarded ? 0.35 : clamp(amount / 14, 0.28, 1.35),
      angle: f.spin,
      push: impulse,
      lateral: impulse * clamp(sweep + glancing, -0.6, 0.65),
      counter: !!counter,
      x: q.x,
      z: q.z,
      ground,
    };
  }
  p.score += amount;
  if (mode !== 2 || q !== f.a) q.hp = Math.max(0, q.hp - amount);
  const absorbed = blocked && !low;
  const force = clamp(amount / 17, 0, 1);
  if (!absorbed)
    f.roar = Math.min(
      1,
      (f.roar || 0) * 0.55 + force * (body || low ? 0.34 : 0.62),
    );
  f.shake = absorbed ? 0.009 : (low ? 0.039 : body ? 0.048 : 0.072) * force;
  f.freeze = absorbed ? 0.012 : 0.012 + 0.05 * force + (counter ? 0.012 : 0);
  audio(
    m.dmg >= 10 ? "whack" : "jab",
    blocked ? 0.42 : 1,
    0.84 + Math.random() * 0.32,
  );
  if (m.k !== "u")
    cue(
      m.interrupted
        ? "Transition interrompue"
        : blocked && !low
          ? "Garde"
          : m.riposte
            ? "Contre parfait !"
            : body
              ? m.grapple
                ? m.name + " · Cardio en baisse"
                : "Foie · Cardio en baisse"
              : counter
                ? "Contre !"
                : m.name,
      0.48,
    );
  if (mode === 2 && p === f.a) {
    if (!ground && !m.grapple && (m.k !== "u" || f.ground === p.s))
      advanceDrill(f, m.k);
    if (q.hp <= 10) {
      q.impact = null;
      q.hp = 100;
      resetDamage(q);
      rise();
    }
  }
  if (q.hp <= 0 && mode !== 2) endFight(p === f.a, ground ? "TKO" : "KO");
}
function advanceDrill(f, k) {
  if (k !== drillKeys[f.drill]) return;
  f.drill = (f.drill + 1) % drillKeys.length;
  f.practiceAt = f.elapsed + 1.3;
  if (!f.drill) {
    f.seriesUntil = f.elapsed + 2;
    cue("Série validée !", 2);
  }
}
function bot(f, dt) {
  let b = f.b,
    a = f.a,
    d = spacing(f),
    level = data.diff;
  f.brain -= dt;
  f.protect = (f.protect || 0) - dt;
  if (f.ground || f.clinch) {
    if (f.scout) f.scout.combo = "";
    return holdBot(f, dt);
  }
  if (mode === 2) {
    b.side = 0;
    b.walk = 0;
    b.guard = false;
    if (
      !f.ground &&
      drillKeys[f.drill] === "e" &&
      f.elapsed >= f.practiceAt &&
      !b.action &&
      d < 1.6
    ) {
      b.energy = 100;
      if (go("i", b)) f.practiceAt = f.elapsed + 2.25;
    }
    return;
  }
  standBot(f, dt, d, level);
}
// Distances in metres. Strings are short combinations, not guaranteed hits.
// Each next strike goes through the normal range, recovery and stamina checks.
const fightPlans = [
  {
    range: 1.04,
    strings: ["jjk", "jok", "jk", "oj", "kj", "jkl"],
    clinch: 0.04,
    tip: "Le boxeur enchaîne à mi-distance. Sors de l’axe après son jab.",
  },
  {
    range: 1.34,
    strings: ["li", "jl", "lj", "il", "lo", "ji"],
    clinch: 0.42,
    tip: "Le spécialiste du muay-thaï cherche la distance de kick. Entre après sa frappe puis ressors du clinch.",
  },
  {
    range: 0.91,
    strings: ["ju", "u", "lu", "ju", "koj", "u"],
    clinch: 0.55,
    tip: "Le lutteur veut te coller à la cage. Garde le centre et prépare ta défense de projection.",
  },
  {
    range: 1.01,
    strings: ["ou", "ju", "u", "jlu", "lo", "ku"],
    clinch: 0.32,
    tip: "Le spécialiste du sol cherche la soumission. Empêche le passage de garde et relève-toi.",
  },
  {
    range: 1.17,
    strings: ["jk", "lj", "ju", "oi", "jl", "lok"],
    clinch: 0.19,
    tip: "L’adversaire alterne pieds, poings et lutte. Change de distance après chaque échange.",
  },
];
function planFor(b) {
  return fightPlans[b.p.style] || fightPlans[4];
}
function readFight(f, dt) {
  const m = (f.scout ??= {
    recent: [],
    cover: 0,
    combo: "",
    rest: false,
    feintAt: 1,
    seen: null,
  });
  const a = f.a;
  m.cover += (Number(a.guard) - m.cover) * (1 - Math.exp(-dt / 2.5));
  // Only recognise an attack once it has visibly developed, never a queued input.
  const move = a.action;
  if (
    move &&
    !move.grapple &&
    move !== m.seen &&
    move.t >= Math.min(0.11, move.h)
  ) {
    m.seen = move;
    m.recent.push(move.k);
    if (m.recent.length > 8) m.recent.shift();
    const count = (key) => m.recent.filter((x) => x === key).length;
    m.pattern = m.recent.find(
      (k) => count(k) >= Math.max(3, Math.ceil(m.recent.length * 0.5)),
    );
  }
  if (f.b.energy < 23) m.rest = true;
  else if (f.b.energy >= 49) m.rest = false;
  return m;
}
function tacticalHint(f) {
  const b = f.b,
    m = f.scout;
  if (mode === 2 || !b?.p) return "";
  let text = planFor(b).tip;
  if (m?.cover > 0.52)
    text =
      "Tu restes longtemps en garde haute. Attention au foie et aux jambes.";
  else if (m?.pattern) {
    const hint = {
      e: "L’adversaire peut viser le corps pendant ton esquive.",
      u: "Prépare ta lutte derrière un jab.",
      o: "Remonte à la tête après une frappe au corps.",
      l: "Varie la hauteur de tes kicks.",
    };
    text =
      "Tu répètes le même geste (« " +
      attacks[m.pattern][0] +
      " »). " +
      (hint[m.pattern] || "Marque une pause, puis vise le corps.");
  }
  return (
    "<p><em>Conseil du coin · " +
    styles[b.p.style] +
    "</em><br>" +
    text +
    "</p>"
  );
}
function chooseString(f, m, d, random = Math.random) {
  const plan = planFor(f.b);
  const ready = (str) =>
    attacks[str[0]][3] >= d - 0.025 && attacks[str[0]][5] <= f.b.energy;
  let options = plan.strings.filter(ready);
  if (random() < [0.32, 0.61, 0.83][data.diff]) {
    let response =
      m.cover > 0.52 || m.pattern === "e"
        ? ["oj", "lo", "ol"]
        : m.pattern === "u"
          ? ["lj", "ij"]
          : m.pattern === "l" || m.pattern === "o"
            ? ["jk", "ji"]
            : m.pattern
              ? ["lj", "ju", "oj"]
              : [];
    response = response.filter(ready);
    if (response.length) options = response;
  }
  if (!options.length && d <= 1.53 && plan.range >= 1.15) options = ["lj"];
  return options[Math.floor(random() * options.length)] || "";
}
function startFeint(f, m) {
  const b = f.b;
  if (b.energy < 38 || b.action || b.stun > 0 || f.elapsed < m.feintAt)
    return false;
  b.action = {
    k: "j",
    feint: true,
    t: 0,
    h: 0.115,
    d: 0.285,
    aim: f.spin,
    done: true,
  };
  b.energy -= 3;
  b.recover = 0.35;
  b.guard = false;
  m.feintAt = f.elapsed + 3.4;
  f.brain = 0.32;
  return true;
}
function standBot(f, dt, d, level) {
  const { a, b } = f,
    plan = planFor(b),
    m = readFight(f, dt);
  const crowded = fenceGap(b) < 0.38;
  const tooFar = d > plan.range + 0.09;
  if (b.stun > 0 || m.rest || d > 1.65) m.combo = "";
  if (f.brain <= 0 && !b.action && b.stun <= 0) {
    const turn = Math.random();
    b.side = turn < 0.26 + level * 0.1 ? pick([-0.76, 0.76]) : 0;
    f.brain = (0.49 + Math.random() * 0.42) * [1.32, 1, 0.79][level];
    f.protect = 0;
    const incoming = a.action;
    const threat =
      incoming &&
      !incoming.done &&
      incoming.t >= [0.24, 0.16, 0.105][level] &&
      d <= incoming.range + 0.1;
    const predictsHead = m.pattern && "jki".includes(m.pattern);
    if (m.rest) {
      f.protect = 0.24;
      b.side = pick([-0.6, 0.6]);
    } else if (b.counterUntil > f.elapsed && d <= 1.3) {
      m.combo = "";
      go(d <= 1.18 && b.energy > 30 ? "k" : "j", b);
    } else if (threat && Math.random() < 0.38 + level * 0.16) {
      m.combo = "";
      if ("jki".includes(incoming.k) && Math.random() < 0.48) go("e", b);
      else if ("lo".includes(incoming.k)) {
        b.side = pick([-1, 1]);
        m.evadeUntil = f.elapsed + 0.29;
      } else f.protect = 0.38;
    } else if (
      !m.combo &&
      d < 1.46 &&
      Math.random() < (predictsHead ? 0.36 : m.pattern === "u" ? 0.3 : 0.12)
    ) {
      f.protect = 0.26 + Math.random() * 0.21;
    } else if (
      !m.combo &&
      d <= 1.04 &&
      m.cover < 0.45 &&
      Math.random() < plan.clinch * (fenceGap(a) < 0.42 ? 1.5 : 1)
    ) {
      tieUp(f, b);
    } else {
      const continuing = !!m.combo;
      let seq = m.combo || chooseString(f, m, d);
      m.combo = "";
      if (
        !continuing &&
        seq &&
        d < 1.35 &&
        Math.random() < 0.08 + 0.06 * level &&
        startFeint(f, m)
      ) {
        m.combo = seq[0] === "j" ? "o" : seq[0];
      } else if (seq && d <= attacks[seq[0]][3] + 0.025 && go(seq[0], b)) {
        if (
          b.action &&
          !f.ground &&
          !f.clinch &&
          seq.length > 1 &&
          b.energy >= attacks[seq[1]][5] + 12 &&
          Math.random() < [0.26, 0.57, 0.81][level]
        ) {
          m.combo = seq.slice(1);
          f.brain = b.action.d + [0.18, 0.095, 0.045][level];
        }
      } else f.brain = 0.16;
    }
  }
  if (f.clinch || f.ground) return;
  b.guard = f.protect > 0 && !b.action && b.stun <= 0 && b.energy > 3;
  const retreat = m.rest || m.evadeUntil > f.elapsed;
  b.walk = retreat
    ? d < 1.92
      ? -1
      : 0
    : tooFar
      ? 1
      : d < plan.range - 0.15
        ? -0.65
        : 0;
  if (crowded) {
    const toward = b.x * Math.sin(f.spin) - b.z * Math.cos(f.spin);
    b.side = toward >= 0 ? 1 : -1;
    b.walk = Math.max(0.35, b.walk);
  }
}
// Distribute the recoil over the following 130 ms. At contact the target
// is still under the glove. Apply each increment once, even on a knockout.
function recoil(f, dt) {
  if (f.ground || f.clinch) return;
  for (const p of [f.a, f.b]) {
    const h = p.impact;
    if (!h?.push || h.ground) continue;
    const age = f.elapsed - h.at;
    if (age < 0 || age >= 0.13) continue;
    const delta =
      (1 - age / 0.13) ** 2 - Math.max(0, 1 - (age + dt) / 0.13) ** 2;
    moveAlong(
      p,
      h.angle,
      -p.s * h.push * delta,
      -p.s * (h.lateral || 0) * delta,
    );
    clipToMat(p);
  }
}
function tick(f, dt) {
  if (f.phase === "exam") return examine(f, dt);
  if (f.phase === "live" && mode !== 2 && !f.lock && !f.grip && f.time > dt) {
    for (const p of [f.a, f.b])
      if (p.reviewAt != null && f.elapsed >= p.reviewAt && startExam(f, p))
        return;
  }
  if (f.walkout) {
    if (f.phase === "intro") advanceShow(f, dt);
    return;
  }
  f.roar = (f.roar || 0) * Math.exp(-dt * 1.25);
  if (f.phase === "live" || f.phase === "out") recoil(f, dt);
  const prev = f.previous;
  if (
    prev?.technique &&
    f.elapsed - prev.at < 0.44 &&
    f.elapsed + dt - prev.at >= 0.44
  ) {
    f.roar = 1;
    f.shake = prev.technique === "lift" ? 0.075 : 0.046;
    f.freeze = 0.045;
    audio("whack", 0.9, 0.68);
  }
  f.elapsed += dt;
  f.ttl -= dt;
  f.shake *= Math.exp(-dt * 17);
  if (f.phase === "intro") {
    f.delay -= dt;
    if (f.delay <= 0) {
      f.phase = "live";
      f.go = 0.45;
      audio("gong", 0.8);
      if (f.restart) {
        f.restart = false;
        cue("Reprise !", 0.65);
      } else if (!f.practice) cue("Avance pour entrer à portée", 1.5);
    }
    return;
  }
  if (f.phase === "out") {
    const stop = f.w ? f.b : f.a;
    const landing = stop.landing;
    const before = f.delay;
    f.delay -= dt;
    if (
      landing &&
      before > 1.55 - landing.duration &&
      f.delay <= 1.55 - landing.duration
    ) {
      f.roar = 0.86;
      f.shake = landing.wall ? 0.022 : 0.052;
      audio("whack", landing.wall ? 0.29 : 0.48, 0.59);
    }
    for (const p of [f.a, f.b]) {
      p.hurt = Math.max(0, p.hurt - dt);
      p.winded = Math.max(0, p.winded - dt);
      if (p.action) {
        p.action.t += dt * 0.85;
        if (p.action.t >= p.action.d) p.action = null;
      }
    }
    if (f.delay <= 0) result();
    return;
  }
  if (f.phase !== "live") return;
  f.go -= dt;
  f.time -= dt;
  if (mode !== 2 && f.time <= 0) return bell();
  let { a, b } = f;
  for (const p of [a, b])
    p.sweat = Math.min(
      1,
      p.sweat +
        dt * (0.009 + 0.024 * (1 - p.energy / 100) + (p.action ? 0.015 : 0)),
    );
  if (f.lock) {
    if (f.elapsed - f.lock.at >= f.lock.span) lockBeat(f, null);
    return;
  }
  const input = direction(f);
  a.walk = input.x;
  a.side = input.y;
  a.guard =
    f.grip?.side !== 1 &&
    held.has(" ") &&
    !a.action &&
    a.stun <= 0 &&
    a.energy > 3;
  if (f.queueTime > 0 && go(f.queue, a)) f.queueTime = 0;
  f.queueTime -= dt;
  bot(f, dt);
  if (f.ground || f.clinch) holdStep(f, dt);
  if (f.lock) return;
  movePair(f, dt);
  for (let p of [a, b]) {
    p.hurt = Math.max(0, p.hurt - dt);
    p.winded = Math.max(0, p.winded - dt);
    p.stun -= dt;
    p.recover -= dt;
    let q = p === a ? b : a;
    if (p.recover <= 0 && !p.action)
      p.energy = clamp(
        p.energy +
          dt *
            (10 + p.p.s[4] * 0.16) *
            (p.guard ? 0.23 : 1) *
            (1 - p.bodyDamage * 0.004),
        0,
        100,
      );

    let m = p.action;
    if (m) {
      m.t += dt;
      if (
        !f.ground &&
        !f.clinch &&
        m.k !== "e" &&
        !m.feint &&
        m.t < m.h &&
        spacing(f) > 0.86
      )
        moveAlong(p, m.aim, p.s * dt * (m.k === "u" ? 1.5 : 0.6));
      if (m.t >= m.h && !m.done) {
        m.done = true;
        hit(p, q, m);
        if (f.phase !== "live") return;
      }
      if (m.t >= m.d) p.action = null;
    }
  }
  settle(f, dt);
}
// Local game rules. Only completed rounds count. Cumulative counters are
// sampled at the bell so no strike or second of control counts twice.
const panelWeights = [
  [1.12, 0.16, 0.45, 0.65, 0.025],
  [0.97, 0.34, 0.21, 1.35, 0.13],
  [1, 0.82, 0.16, 0.45, 0.04],
];
function cornerTotals(p) {
  return [
    p.hits,
    p.counters,
    p.downs + p.reversals + p.passes + 2 * p.attempts,
    p.controlTime,
  ];
}
function judgeRound(f) {
  const card = (f.card ??= { rounds: [], limit: f.rounds });
  const round = [f.a, f.b].map((p, i) => {
    const totals = cornerTotals(p);
    const delta = totals.map((v, j) => v - (f.roundBase?.[i]?.[j] ?? 0));
    return [p.score, ...delta];
  });
  f.roundBase = [cornerTotals(f.a), cornerTotals(f.b)];
  const margin = round[0].map((v, i) => v - round[1][i]);
  const scores = panelWeights.map((weights) => {
    const lead = weights.reduce(
      (sum, w, i) =>
        sum + w * (i === 4 ? clamp(margin[i], -25, 25) : margin[i]),
      0,
    );
    if (Math.abs(lead) < 0.24) return [10, 10];
    const loser = Math.abs(lead) >= 46 && Math.abs(margin[0]) >= 36 ? 8 : 9;
    return lead > 0 ? [10, loser] : [loser, 10];
  });
  card.rounds.push({ scores, stats: round.map((row) => row.map(Math.round)) });
  return scores;
}
function judgeTotals(card) {
  return panelWeights.map((_, j) =>
    [0, 1].map((i) => card.rounds.reduce((sum, r) => sum + r.scores[j][i], 0)),
  );
}
function votesFor(scores) {
  const a = scores.filter(([x, y]) => x > y).length;
  const b = scores.filter(([x, y]) => y > x).length;
  const count = Math.max(a, b);
  return {
    a,
    b,
    winner: count < 2 ? 0 : a > b ? 1 : -1,
    label:
      count < 2
        ? "Égalité"
        : count === 3
          ? "Décision unanime"
          : a + b === 3
            ? "Décision partagée"
            : "Décision majoritaire",
  };
}
function scoreSheet(card, expanded = false) {
  if (!card?.rounds?.length) return "";
  const totals = judgeTotals(card);
  const cell = ([x, y]) =>
    '<td class="' +
    (x > y ? "forA" : y > x ? "forB" : "") +
    '">' +
    Number(x) +
    " – " +
    Number(y) +
    "</td>";
  const row = (name, scores) =>
    '<tr><th scope="row">' +
    name +
    "</th>" +
    scores.map(cell).join("") +
    "</tr>";
  return (
    '<details class="scoreSheet" ' +
    (expanded ? "open" : "") +
    '><summary>Cartes des juges</summary><div class="scoreKey"><b>Toi</b> / <b>IA</b> · Rounds terminés</div><table><thead><tr><th>Round</th><th>Juge 1</th><th>Juge 2</th><th>Juge 3</th></tr></thead><tbody>' +
    card.rounds
      .map((r, i) =>
        row(
          i < card.limit ? "R" + (i + 1) : "Prol. " + (i + 1 - card.limit),
          r.scores,
        ),
      )
      .join("") +
    "</tbody><tfoot>" +
    row("Total", totals) +
    "</tfoot></table>" +
    "<small>Chaque juge donne la priorité aux actions efficaces. Le premier valorise les impacts et les contres, le deuxième la lutte et le troisième le volume de frappes.</small>" +
    card.rounds
      .map(
        (r, i) =>
          "<details><summary>" +
          (i < card.limit
            ? "Round " + (i + 1)
            : "Prolongation " + (i + 1 - card.limit)) +
          " · Détail des échanges</summary>" +
          [
            "Points d’action",
            "Frappes réussies",
            "Contres",
            "Actions de lutte¹",
            "Contrôle (s)",
          ]
            .map(
              (n, j) =>
                '<div class="between"><b>' +
                Number(r.stats[0][j]) +
                "</b><small>" +
                n +
                "</small><b>" +
                Number(r.stats[1][j]) +
                "</b></div>",
            )
            .join("") +
          "<small>¹ Projections, passages et renversements. Une tentative de soumission compte double.</small></details>",
      )
      .join("") +
    "</details>"
  );
}
function bell() {
  let f = F;
  if (f.phase !== "live") return;
  f.lock = null;
  f.grip = null;
  const scores = judgeRound(f);
  const round = votesFor(scores);
  if (f.r === f.rounds) {
    const decision = votesFor(judgeTotals(f.card));
    if (decision.winner) {
      f.finishName = decision.label + (f.overtime ? " · Prolongation" : "");
      return endFight(decision.winner === 1, "Décision");
    }
    f.overtime = true;
    f.rounds++;
  }
  audio("gong");
  f.phase = "break";
  f.corner = 0;
  pop(
    f.overtime ? "Égalité · Prolongation" : "Fin du round " + f.r,
    "<h3>" +
      round.a +
      " – " +
      round.b +
      " voix</h3><p>" +
      (f.overtime
        ? "Aucun camp n’a deux voix au total. Reprise supplémentaire de 30 secondes."
        : round.winner === 0
          ? "Les juges ne départagent pas les deux coins sur cette reprise."
          : round.winner < 0
            ? "La majorité donne la reprise à ton adversaire."
            : "Tu remportes la reprise.") +
      "</p>" +
      scoreSheet(f.card) +
      tacticalHint(f) +
      cornerPanel(f) +
      act(f.overtime ? "Prolongation · 30 s" : "Round suivant", "nextRound()") +
      "<details><summary>Statistiques du combat</summary>" +
      summary() +
      "</details>",
    "nextRound()",
  );
}
function cornerPanel(f) {
  return (
    damageReport(f.a, f.b) +
    ringsideReport(f) +
    '<h3>Dans ton coin</h3><div class="corner">' +
    ["Santé", "Visage", "Corps", "Jambes"]
      .map((label, i) =>
        btn(
          label,
          "focusCorner(" + i + ")",
          "meta",
          'aria-pressed="' + (i === 0) + '"',
        ),
      )
      .join("") +
    '</div><small id="cornerText">' +
    cornerText[0] +
    "</small>"
  );
}
const cornerText = [
  "Récupère 15 points de santé.",
  "Récupère 9 points de santé et réduis les dégâts à la tête de 20 points. Le coin soigne aussi les arcades.",
  "Récupère 9 points de santé et réduis les dégâts au corps de 20 points.",
  "Récupère 9 points de santé et réduis les dégâts aux jambes de 20 points.",
];
function focusCorner(i) {
  if (F?.phase !== "break") return;
  F.corner = i;
  document
    .querySelectorAll(".corner button")
    .forEach((el, j) => el.setAttribute("aria-pressed", j === i));
  $("#cornerText").textContent = cornerText[i];
}
function nextRound() {
  if (F?.phase !== "break") return;
  modal.close();
  let f = F;
  rise();
  f.previous = null;
  f.spin = f.cameraSpin = 0;
  if (f.tape) f.tape.length = 0;
  if (f.scout) {
    f.scout.combo = "";
    f.scout.seen = null;
    f.scout.cover *= 0.55;
    f.scout.rest = false;
    f.scout.evadeUntil = 0;
  }
  f.protect = 0;
  f.brain = 0.25;
  f.r++;
  f.time = f.overtime ? 30 : data.round;
  f.phase = "intro";
  f.restart = false;
  f.delay = 1.2;
  f.queueTime = 0;
  clearMotion(F);
  for (let p of [f.a, f.b]) {
    p.score = 0;
    p.energy = 100;
    p.recover = 0;
    p.sweat *= 0.38;
    const choice = p === f.a ? f.corner : p.examined ? 1 : 0;
    if (choice === 1) {
      const scale = Math.max(0, 1 - 20 / Math.max(1, p.headDamage));
      p.leftEye *= scale;
      p.rightEye *= scale;
      p.leftCut = p.rightCut = 0;
    }
    p.hp = Math.min(100, p.hp + (choice ? 9 : 15));
    if (choice) {
      const key = damageKeys[choice - 1];
      p[key] = Math.max(0, p[key] - 20);
      if (choice === 3) p.legs = Math.min(0.48, p.legDamage * 0.006);
    }
    p.x = -p.s * 0.91;
    p.z = p.steps = p.shuffle = p.stride = p.side = p.walk = 0;
    p.guard = false;
    p.reviewAt = examDue(p) ? f.elapsed + 1.2 : null;
    p.impact = null;
    p.slipUntil = p.winded = p.counterUntil = p.hurt = p.stun = 0;
  }
}
function endFight(win, method) {
  let f = F;
  f.phase = "out";
  f.w = win;
  f.method = method;
  f.delay = 1.55;
  const winner = win ? f.a : f.b,
    loser = win ? f.b : f.a;
  if (method === "KO" && !f.ground) {
    const h = loser.impact;
    const zone = h?.zone ?? "head";
    const back = { x: loser.x, z: loser.z };
    moveAlong(back, f.spin, -loser.s * (1.17 + (h?.push || 0)));
    const wall = fenceGap(back) < -0.4 || fenceGap(loser) < 0.22;
    const power = clamp(
      (h?.strength ?? 0.8) + (h?.counter ? 0.12 : 0),
      0.28,
      1.35,
    );
    const sweep =
      zone === "head" ? (h?.k === "i" ? 1 : h?.k === "k" ? 0.73 : 0.14) : 0;
    loser.landing = {
      power,
      sweep,
      zone,
      wall,
      duration: wall
        ? 0.69
        : zone === "body"
          ? 0.81
          : zone === "leg"
            ? 0.61
            : 0.7 - 0.105 * power - 0.06 * sweep,
      drift: h?.push
        ? clamp(
            (h.k === "j" ? -0.11 : 0.09) + (0.53 * (h.lateral || 0)) / h.push,
            -0.39,
            0.39,
          )
        : 0.25,
    };
  }
  loser.action = null;
  f.grip = null;
  if (method === "Décision") winner.action = null;
  winner.walk = loser.walk = 0;
  winner.shuffle = loser.shuffle = winner.stride = loser.stride = 0;
  f.extra = finish(win, method, f);
  audio("gong");
  samples.crowd.volume = 1;
}
function summary() {
  let f = F;
  return (
    '<div class="between"><em>' +
    esc(f.a.p.n) +
    "</em><b>" +
    esc(f.b.p.n) +
    "</b></div>" +
    [
      ["hits", "Frappes réussies"],
      ["bodyHits", "Frappes au corps"],
      ["clinches", "Clinchs engagés"],
      ["passes", "Passages de garde"],
      ["reversals", "Renversements"],
      ["denials", "Défenses réussies"],
      ["groundHits", "Frappes au sol"],
      ["controlTime", "Contrôle (s)"],
      ["attempts", "Tentatives de soumission"],
      ["slips", "Esquives réussies"],
      ["pivots", "Sorties d’axe"],
      ["travel", "Distance parcourue (m)"],
      ["counters", "Contres"],
      ["sweeps", "Balayages"],
      ["lifts", "Doubles legs"],
      ["hp", "Santé"],
    ]
      .map(
        ([k, t]) =>
          '<div class="between"><b>' +
          Math.round(f.a[k]) +
          "</b><small>" +
          t +
          "</small><b>" +
          Math.round(f.b[k]) +
          "</b></div>",
      )
      .join("")
  );
}
function result() {
  let f = F;
  f.phase = "result";
  let dest =
    mode === 3
      ? "career()"
      : mode === 1 && data.tour
        ? "bracket()"
        : "setup(mode)";
  pop(
    f.w ? "Victoire" : "Défaite",
    `<div class="winnerStrip" style="--corner:${f.w ? "var(--l)" : "var(--b)"}">${pic((f.w ? f.a : f.b).p.i)}<div><small>Vainqueur · ${esc(f.o?.n || "BREAKPOINT")}</small><strong>${esc((f.w ? f.a : f.b).p.n)}</strong></div></div>` +
      '<em class="tag">' +
      (f.finishName || f.method) +
      " · Round " +
      f.r +
      "</em>" +
      scoreSheet(f.card, f.method === "Décision") +
      damageReport(f.a, f.b) +
      ringsideReport(f) +
      "<details><summary>Statistiques du combat</summary>" +
      summary() +
      "</details>" +
      "<p>" +
      f.extra +
      "</p>" +
      act(
        mode === 3 ? "Retour au camp" : mode === 1 ? "Tournoi" : "Revanche",
        mode === 0 ? "leave();launch()" : "leave();" + dest,
      ) +
      (f.tape?.length > 1
        ? act(
            (f.w ? f.b : f.a).landing
              ? "Revoir le KO · Auto"
              : "Revoir le final × 0,5",
            "startReplay()",
            "alt",
          )
        : "") +
      act("Accueil", "leave();home()", "alt"),
    "leave();" + dest,
  );
}
// Render samples only. Replaying never runs the simulation or writes career data.
function frame(f) {
  const snapshot = (p) => ({ ...p, action: p.action && { ...p.action } });
  const { elapsed, ground, previous, time, delay, msg, ttl, shake } = f;
  return {
    elapsed,
    ground,
    ...grapplingState(f),
    previous,
    time,
    delay,
    msg,
    ttl,
    shake,
    roar: f.roar || 0,
    a: snapshot(f.a),
    b: snapshot(f.b),
    visualPhase: f.phase,
    spin: f.spin,
    cameraSpin: f.cameraSpin,
  };
}
function restoreFrame(f, sample) {
  const { a, b, ...scene } = sample;
  Object.assign(f, scene, grapplingState(sample));
  // Renderer closures retain the two fighter objects.
  Object.assign(f.a, a);
  Object.assign(f.b, b);
}
function record(f) {
  if (!f.tape || !["live", "out"].includes(f.phase)) return;
  const last = f.tape[f.tape.length - 1];
  if (
    last &&
    f.elapsed - last.elapsed < 0.015 &&
    last.visualPhase === f.phase &&
    last.a.impact === f.a.impact &&
    last.b.impact === f.b.impact
  )
    return;
  f.tape.push(frame(f));
  while (f.tape[0].elapsed < f.elapsed - 4.25) f.tape.shift();
}
// Timing stays tied to the recorded strike, even when scrubbing backwards.
function koTiming(f) {
  const t = f.playhead - f.koAt;
  const ramp = (x) => {
    const u = clamp(x, 0, 1);
    return u * u * (3 - 2 * u);
  };
  const falling = ramp((t - 0.05) / 0.21);
  const landed = ramp((t - f.koDuration + 0.09) / 0.18);
  return {
    speed:
      0.85 -
      0.65 * ramp((t + 0.32) / 0.25) +
      0.27 * falling -
      0.2 * landed +
      0.53 * ramp((t - f.koDuration - 0.1) / 0.32),
    focus: ramp((t + 0.6) / 0.55),
    follow: ramp((t + 0.06) / 0.43),
    arc: ramp((t + 0.42) / (f.koDuration + 0.68)),
  };
}
function startReplay() {
  const f = F;
  if (
    !f ||
    !(f.phase === "result" || (f.phase === "pause" && mode === 2)) ||
    !(f.tape?.length > 1)
  )
    return;
  modal.close();
  clearMotion(f);
  f.saved = frame(f);
  f.phase = "replay";
  f.cursor = 0;
  f.playhead = f.tape[0].elapsed;
  const finishFrame = f.tape.find((x) => x.visualPhase === "out");
  const landing = finishFrame && (f.w ? finishFrame.b : finishFrame.a).landing;
  f.koAt = landing ? finishFrame.elapsed - (1.55 - finishFrame.delay) : null;
  f.koDuration = landing?.duration;
  f.autoKO = !!landing;
  f.filmSpeed = 0.5;
  f.filmPaused = false;
  f.closeUp = false;
  f.cameraCut = true;
  f.contacts = [];
  let lastHit = -Infinity;
  for (const sample of f.tape) {
    for (const p of [sample.a, sample.b]) {
      if (p.impact && p.impact.at > lastHit && p.impact.at >= f.playhead) {
        f.contacts.push(p.impact);
        lastHit = p.impact.at;
      }
    }
  }
  f.contactIndex = f.contacts.length;
  $("#filmHit").disabled = !f.contacts.length;
  $("#filmExit").textContent =
    f.saved.visualPhase === "pause" ? "Retour" : "Résultat";
  $("#filmZoom").textContent = "Zoom";
  $("#filmSpeed").textContent = f.autoKO ? "Auto" : "× 0,5";
  ring.classList.add("replaying");
  last = performance.now();
  playFrame(f, 0);
}
function toggleReplay() {
  const f = F;
  if (f?.phase !== "replay") return;
  f.filmPaused = !f.filmPaused;
  if (!f.filmPaused && f.progress >= 1) scrubReplay(0, false);
  $("#filmPlay").textContent = f.filmPaused ? "Lire" : "Pause";
}
function speedReplay() {
  const f = F;
  if (f?.phase !== "replay") return;
  if (f.autoKO) f.autoKO = false;
  else if (f.filmSpeed === 1) {
    f.autoKO = f.koAt != null;
    f.filmSpeed = 0.5;
  } else f.filmSpeed = f.filmSpeed === 0.5 ? 0.25 : 1;
  f.cameraCut = true;
  $("#filmSpeed").textContent = f.autoKO
    ? "Auto"
    : "× " + String(f.filmSpeed).replace(".", ",");
}
function zoomReplay() {
  const f = F;
  if (f?.phase !== "replay") return;
  f.closeUp = !f.closeUp;
  f.cameraCut = true;
  $("#filmZoom").textContent = f.closeUp ? "Large" : "Zoom";
  playFrame(f, 0);
}
function seekImpact() {
  const f = F;
  if (f?.phase !== "replay" || !f.contacts.length) return;
  f.contactIndex = (f.contactIndex + f.contacts.length - 1) % f.contacts.length;
  const h = f.contacts[f.contactIndex];
  const start = f.tape[0].elapsed,
    end = f.tape.at(-1).elapsed;
  scrubReplay((h.at + 0.045 - start) / (end - start));
}
function scrubReplay(value, pause = true) {
  const f = F;
  if (f?.phase !== "replay") return;
  f.filmPaused = pause;
  f.cameraCut = true;
  const start = f.tape[0].elapsed;
  f.playhead = start + clamp(value, 0, 1) * (f.tape.at(-1).elapsed - start);
  f.cursor = 0;
  playFrame(f, 0);
}
function playFrame(f, dt) {
  if (f.filmPaused && dt > 0) return;
  f.playhead += dt * (f.autoKO ? koTiming(f).speed : f.filmSpeed);
  const frames = f.tape,
    end = frames.at(-1).elapsed;
  if (f.playhead >= end && !f.filmPaused) return stopReplay();
  while (frames[f.cursor + 1]?.elapsed <= f.playhead) f.cursor++;
  restoreFrame(f, frames[f.cursor]);
  // Resolve the fall between recorded samples without touching the tape.
  if (f.koAt != null && f.visualPhase === "out") {
    f.elapsed = f.playhead;
    f.delay = Math.max(0, 1.55 - (f.playhead - f.koAt));
  }
  f.progress = clamp(
    (f.playhead - frames[0].elapsed) / (end - frames[0].elapsed),
    0,
    1,
  );
  $("#filmTime").value = Math.round(f.progress * 1000);
  $("#filmPlay").textContent = f.filmPaused ? "Lire" : "Pause";
  const recent = [f.a.impact, f.b.impact]
    .filter((h) => h && f.elapsed - h.at < 0.39)
    .sort((a, b) => b.at - a.at)[0];
  $("#filmLabel").textContent = recent
    ? recent.zone === "guard"
      ? "Garde"
      : recent.name || attacks[recent.k][0]
    : f.lock?.name || (f.ground || f.clinch ? grappleLabel(f) : "Ralenti");
  if (f.visualPhase === "out" && f.method === "KO") {
    const down = f.w ? f.b : f.a;
    if (down.landing)
      $("#filmLabel").textContent = down.landing.wall
        ? "KO · Cage"
        : down.landing.zone === "body"
          ? "KO · Corps"
          : down.landing.zone === "leg"
            ? "KO · Jambe"
            : "KO · Tête";
  } else if (recent?.counter && recent.zone !== "guard")
    $("#filmLabel").textContent = "Contre · " + $("#filmLabel").textContent;
  f.arena.draw();
  drawHUD(f);
}
function stopReplay() {
  const f = F;
  if (f?.phase !== "replay") return;
  const exit = f.saved.visualPhase;
  restoreFrame(f, f.saved);
  f.saved = null;
  f.autoKO = false;
  f.phase = exit;
  f.cameraCut = true;
  ring.classList.remove("replaying");
  if (exit === "pause") pauseMenu();
  else result();
  f.arena.draw();
  drawHUD(f);
}
function pauseFight() {
  if (F?.phase === "replay") return stopReplay();
  if (!F || !["live", "intro", "exam"].includes(F.phase)) return;
  F.prev = F.phase;
  F.phase = "pause";
  clearMotion(F);
  F.queueTime = 0;
  pauseMenu();
}
function pauseMenu() {
  pop(
    "Pause",
    '<p id="zoomHint" ' +
      (zoomedIn() ? "" : "hidden") +
      "><em>Rapproche deux doigts sur l’écran pour dézoomer, puis reprends le combat.</em></p>" +
      "<p>" +
      F.o.n +
      " · " +
      F.o.v +
      "</p>" +
      act("Reprendre", "resume()") +
      ringsideReport(F) +
      tacticalHint(F) +
      (mode === 2 && F.practice
        ? act("Recommencer l’exercice", "resetPractice()", "alt")
        : "") +
      (mode === 2 && F.tape?.length > 1
        ? act("Revoir les échanges", "startReplay()", "alt")
        : "") +
      act("Commandes", "help('pauseMenu()')", "alt") +
      act(
        mode === 2 ? "Fin du sparring" : "Quitter le combat",
        "leave();home()",
        "alt",
      ),
    "resume()",
  );
}
function resume() {
  if (portraitMode()) return;
  modal.close();
  F.phase = F.prev;
  last = performance.now();
  clearMotion(F);
}
function leave() {
  ring.classList.remove("examining");
  ring.classList.remove("entrance");
  cancelAnimationFrame(raf);
  modal.close();
  F.arena.dispose();
  F = null;
  view.innerHTML = hud.innerHTML = "";
  ring.hidden = true;
  menu.hidden = false;
  document.body.style.overflow = "";
  mix();
}
function loop(now) {
  if (!F) return;
  if (portraitMode()) {
    last = now;
    raf = requestAnimationFrame(loop);
    return;
  }
  let f = F;
  let dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  try {
    pad();
  } catch {}
  if (f.phase === "replay") playFrame(f, dt);
  else if (["live", "intro", "out", "exam"].includes(f.phase)) {
    if (f.freeze > 0) f.freeze -= dt;
    else
      while (dt > 0) {
        let sub = Math.min(dt, 0.016);
        tick(f, sub);
        if (!f.walkout) record(f);
        if (f.phase === "result" || f.phase === "break" || f.freeze > 0) break;
        dt -= sub;
      }
    f.arena.draw();
    drawHUD(f);
  }
  raf = requestAnimationFrame(loop);
}
function drillHint(f) {
  if (f.seriesUntil > f.elapsed) return "Série validée !";
  let key = drillKeys[f.drill],
    label = key === "u" ? "Lutte · Balayage ou double leg" : attacks[key][0];
  if (key === "e")
    label =
      spacing(f) >= 1.6
        ? "Approche pour esquiver"
        : f.b.action?.k === "i" && !f.b.action.done
          ? "Esquive maintenant !"
          : "Prépare ton esquive";
  return "Série " + (1 + f.drill) + "/" + drillKeys.length + " · " + label;
}
function arenaEnergy(f) {
  if (f.walkout) return 0.68;
  if ((f.phase === "replay" ? f.visualPhase : f.phase) === "out") return 1;
  return Math.min(
    1,
    Math.max(
      f.roar || 0,
      f.lock || f.grip ? 0.76 : 0,
      f.time <= 10 && mode !== 2 ? 0.42 : 0,
    ) + (f.spec?.title ? 0.12 : 0),
  );
}
function drawHUD(f) {
  if (f.walkout || f.exam) return;
  if (data.sound && f.phase === "live")
    samples.crowd.volume = Math.min(
      1,
      0.26 + 0.05 * (f.spec?.tier || 2) + 0.49 * arenaEnergy(f),
    );
  positionHUD(f);
  let n = Math.max(0, Math.ceil(f.time));
  $("#timer").textContent =
    mode === 2
      ? "∞"
      : Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  $("#round").textContent =
    mode === 2
      ? "LIBRE"
      : f.overtime
        ? "PROL. " + (f.r - f.card.limit)
        : "R " + f.r + " / " + f.rounds;
  for (let id of ["a", "b"]) {
    let p = f[id];
    $("#hp" + id).style.width = p.hp + "%";
    $("#en" + id).style.width = p.energy + "%";
    for (const k of damageKeys) $("#" + k + id).style.width = p[k] + "%";
  }
  if (f.task) {
    const { title, key, count } = f.task;
    const goal = $("#goal");
    goal.textContent =
      f.a[key] >= count
        ? "✓ Prime acquise"
        : title + " · " + f.a[key] + "/" + count;
  }
  $("#call").textContent =
    f.phase === "intro"
      ? mode === 2
        ? "SPARRING"
        : f.restart
          ? "REPRISE"
          : f.overtime
            ? "PROLONGATION"
            : "ROUND " + f.r
      : f.phase === "out" || f.phase === "result"
        ? f.finishName === "TKO · Arrêt médical"
          ? "ARRÊT MÉDICAL"
          : f.method
        : f.go > 0
          ? "FIGHT !"
          : "";
  $("#flash").style.opacity = f.a.hurt * 2;
  grappleHUD(f);
}

// Use a second top-layer dialog so an existing menu, break or result
// keeps its content and focus while the device is being turned.
function updateOrientation() {
  const gate = document.getElementById("rotate");
  if (portraitMode()) {
    if (F && ["intro", "live", "exam"].includes(F.phase)) pauseFight();
    if (F?.phase === "replay") {
      F.filmPaused = true;
      $("#filmPlay").textContent = "Lire";
    }
    if (!gate.open) gate.showModal();
  } else {
    if (gate.open) gate.close();
    last = performance.now();
  }
  mix();
}
if (verticalScreen) {
  document
    .getElementById("rotate")
    .addEventListener("cancel", (e) => e.preventDefault());
  if (verticalScreen.addEventListener)
    verticalScreen.addEventListener("change", updateOrientation);
  else verticalScreen.addListener(updateOrientation);
  window.addEventListener("pageshow", updateOrientation);
  if (appDisplay()) requestLandscape();
  updateOrientation();
}
