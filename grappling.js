"use strict";
// Signs identify the controlling corner. The two forms of control are exclusive.
const matNames = ["Garde fermée", "Demi-garde", "Montée", "Contrôle latéral"];
const starts = [
  "Debout",
  "Clinch au grillage",
  "Dos au grillage",
  "Garde · dessus",
  "Demi-garde · dessus",
  "Montée · dessus",
  "Montée · dessous",
  "Défendre une prise",
  "Contrôle latéral · dessus",
  "Contrôle latéral · dessous",
  "Triangle · garde dessous",
  "Défendre un triangle",
];
let practiceStart = 0;
function grapplingState(f) {
  return {
    clinch: f.clinch || 0,
    level: f.level || 0,
    posture: !!f.posture,
    grip: f.grip ? { ...f.grip } : null,
    lock: f.lock ? { ...f.lock } : null,
  };
}
function practice(f, index) {
  if (!index) return;
  f.clinch = f.ground = f.level = 0;
  f.grip = f.lock = f.previous = null;
  f.posture = false;
  f.spin = f.cameraSpin = 0;
  f.practice = index;
  f.lessonUntil = f.ttl = f.go = 0;
  f.drill = 0;
  f.seriesUntil = f.practiceAt = 0;
  f.gtime = 0;
  f.idle = 0;
  f.shake = 0;
  f.queueTime = 0;
  f.protect = 0;
  f.tape = [];
  f.cameraCut = true;
  f.practiceLock = index === 7 || index === 11;
  for (const p of [f.a, f.b]) {
    p.x = -p.s * 0.33;
    p.z = 0;
    p.guard = false;
    p.stun =
      p.chain =
      p.hurt =
      p.winded =
      p.recover =
      p.slipUntil =
      p.counterUntil =
        0;
    p.steps = p.stride = p.shuffle = p.walk = p.side = 0;
    p.action = p.impact = null;
    p.hp = p.energy = 100;
    resetDamage(p);
  }
  if (index <= 2) {
    f.clinch = index === 1 ? 1 : -1;
    f.a.x = f.clinch === 1 ? matLimit - 0.58 : -matLimit;
    f.b.x = f.a.x + 0.58;
  } else {
    f.ground = index >= 6 ? -1 : 1;
    f.level = Math.min(2, index - 3);
    if (index >= 8) {
      f.level = index <= 9 ? 3 : 0;
      f.ground = index === 8 || index === 11 ? 1 : -1;
    }
    if (f.practiceLock) f.b.chain = 2;
  }
}
function resetPractice() {
  if (mode !== 2 || F?.phase !== "pause" || !F.practice) return;
  practice(F, F.practice);
  F.prev = "intro";
  F.delay = 1.1;
  F.freeze = 0;
  resume();
}
function nearFence(f) {
  const q = f.clinch === 1 ? f.b : f.a;
  return !!f.clinch && fenceGap(q) < 0.12;
}
function canClinch(f, p) {
  const q = p === f.a ? f.b : f.a;
  return (
    !f.ground &&
    !f.clinch &&
    spacing(f) <= 1.05 &&
    (fenceGap(q) < 0.42 || p.guard || (p === f.a && held.has(" ")))
  );
}
function grappleLabel(f) {
  if (f.lock) return f.lock.name;
  if (f.clinch) return nearFence(f) ? "Grillage" : "Clinch";
  return matNames[f.level || 0];
}
function changeHold(f, ground, level, clinch, technique = null) {
  const state = (p) => ({ ...p, action: p.action && { ...p.action } });
  f.previous = {
    ...grapplingState(f),
    ground: f.ground,
    a: state(f.a),
    b: state(f.b),
    at: f.elapsed,
    technique,
  };
  f.practiceLock = false;
  f.ground = ground;
  f.level = level;
  f.clinch = clinch;
  f.grip = f.lock = null;
  f.posture = false;
  f.idle = f.gtime = f.queueTime = f.protect = 0;
  f.brain = 0.56;
  for (const p of [f.a, f.b]) {
    p.action = null;
    p.guard = false;
    p.stride = p.shuffle = p.chain = p.counterUntil = 0;
  }
  if (clinch) setDistance(f, 0.58, f.spin);
  if (ground) {
    // Leave room between the bottom fighter's head and the padded wall.
    setDistance(f, 0.66, f.spin);
    const bottom = ground === 1 ? f.b : f.a;
    const inset = Math.max(0, 0.21 - fenceGap(bottom));
    if (inset) {
      for (const fighter of [f.a, f.b])
        moveAlong(fighter, f.spin, -ground * inset);
      setDistance(f, 0.66, f.spin);
    }
  }
}
function tieUp(f, p) {
  const q = p === f.a ? f.b : f.a;
  if (spacing(f) > 1.05 || p.energy < 10) {
    if (p === f.a)
      cue(spacing(f) > 1.05 ? "Avance au contact" : "Récupère ton souffle");
    return false;
  }
  if (q.guard && q.energy >= 12) {
    q.energy -= 6;
    p.energy -= 6;
    p.stun = 0.26;
    cue("Clinch repoussé");
    return true;
  }
  p.energy -= 10;
  p.clinches++;
  p.recover = 0.5;
  const travel = spacing(f) - 0.58;
  changeHold(f, 0, 0, p.s);
  drivePair(f, p, travel * 0.5);
  cue(
    p === f.a ? "Clinch · Avance vers la cage" : "Clinch adverse · Dégage-toi",
    1.3,
  );
  return true;
}
// Position numbers are saved in replay frames. The lateral branch (3)
// connects half guard and mount without changing their original indices.
const matLocks = ["Triangle", "Kimura", "Étranglement bras-tête", "Americana"];
function triangleReady(f, p) {
  return f.ground === -p.s && !f.level && p.chain >= 2;
}
function holdKeys(f, p) {
  if (f.lock)
    return {
      " ": "—",
      e: "—",
      j: "J / A",
      k: "K / B",
      l: "L / X",
      i: "I / Y",
      u: "—",
      o: "—",
    };
  const top = (f.ground || f.clinch) === p.s;
  const labels = f.clinch
    ? {
        " ": "Garde",
        j: "Court",
        k: "Genou",
        o: "Corps",
        i: top ? "Contrôle" : "Retourne",
        l: top ? "Pousse" : "Repousse",
        u: top ? "Projette" : "Inverse",
        e: "Sortir",
      }
    : {
        " ": "Garde",
        j: "Direct",
        k: "Marteau",
        o: "Côtes",
        i: top ? (f.posture ? "Presse" : "Redresse") : "Pont",
        l: top
          ? f.level === 2
            ? "Maintien"
            : "Passe"
          : f.level
            ? "Récupère"
            : "Debout",
        u: top
          ? !f.level
            ? "Passe"
            : f.level === 1
              ? "Kimura"
              : "Étrangle"
          : "Inverse",
        e: top || !f.level ? "Debout" : "Récupère",
      };
  if (!f.clinch) {
    if (top && f.level === 1 && f.posture) labels.l = "Latéral";
    if (f.level === 3) {
      labels.l = top ? "Montée" : "Récupère";
      labels.u = top ? "Americana" : "Inverse";
    }
    if (triangleReady(f, p)) labels.i = "Triangle";
  }
  if (f.grip && f.grip.side !== p.s) labels.e = "Bloque";
  if (!f.clinch && !top && f.level === 2 && !f.posture) labels.u = "Pont";
  return labels;
}
function attempt(f, p, kind, name, cost, span) {
  if (p.energy < cost) {
    if (p === f.a) cue("Récupère ton souffle");
    return false;
  }
  p.guard = false;
  p.energy -= cost;
  p.recover = 0.62;
  f.grip = {
    kind,
    name,
    side: p.s,
    at: f.elapsed,
    span,
    deny:
      mode !== 2 &&
      p === f.a &&
      Math.random() <
        clamp(
          0.16 +
            data.diff * 0.14 +
            (f.b.p.s[3] - p.p.s[3]) * 0.004 +
            (f.b.energy - p.energy) * 0.0015 -
            (f.posture && f.ground === -1 ? 0.25 : 0),
          0.05,
          0.73,
        ),
  };
  f.idle = 0;
  return true;
}
function stopMove(f, p) {
  const m = f.grip;
  if (!m || m.side === p.s || p.energy < 7 || p.action || p.stun > 0)
    return false;
  const age = (f.elapsed - m.at) / m.span;
  if (age < 0.16 || age > 1) return false;
  p.energy -= 7;
  p.recover = 0.35;
  p.denials++;
  const other = p === f.a ? f.b : f.a;
  other.stun = 0.38;
  f.grip = null;
  f.queueTime = 0;
  f.brain = 0.5;
  cue("Transition bloquée", 0.85);
  return true;
}
function grappleInput(f, k, p) {
  if (f.grip) {
    if (f.grip.side === p.s) return false;
    if (k === "e") return stopMove(f, p);
    if (k !== "j" && k !== "k" && k !== "o") return false;
  }
  const top = (f.ground || f.clinch) === p.s;
  if (k === "j" || k === "k" || k === "o") {
    const heavy = k === "k",
      body = k === "o",
      tie = !!f.clinch;
    const cost = heavy ? 13 : body ? 9 : 6;
    if (p.energy < cost) {
      if (p === f.a) cue("Récupère ton souffle");
      return false;
    }
    const name = body
      ? "Frappe au corps"
      : tie
        ? heavy
          ? "Genou"
          : "Crochet court"
        : heavy
          ? "Coup de marteau"
          : "Direct au sol";
    const power = tie
      ? top
        ? 1
        : 0.72
      : top
        ? (0.76 + 0.16 * (f.level === 3 ? 1.5 : f.level)) *
          (f.posture ? 1.32 : 1)
        : 0.86;
    p.energy -= cost;
    p.guard = false;
    p.shots++;
    p.recover = 0.48;
    p.action = {
      k,
      t: 0,
      h: heavy ? 0.264 : 0.157,
      d: heavy ? 0.568 : 0.365,
      range: 1.6,
      dmg: (heavy ? 10 : body ? 5 : 6) * power,
      stat: tie ? 2 : 3,
      name,
      grapple: true,
      aim: f.spin,
      done: false,
    };
    f.idle = 0;
    return true;
  }
  if (f.clinch) {
    if (k === "e")
      return attempt(f, p, "rise", "Sortie du clinch", top ? 4 : 9, 0.67);
    if (k === "l")
      return attempt(
        f,
        p,
        top ? "drive" : "rise",
        top ? "Poussée" : "Dégagement",
        8,
        0.64,
      );
    if (!top && (k === "u" || k === "i"))
      return attempt(f, p, "turn", "Retournement", 13, 0.83);
    if (k === "i") return attempt(f, p, "pin", "Contrôle des bras", 6, 0.56);
    if (k === "u")
      return attempt(
        f,
        p,
        "throw",
        "Projection",
        15,
        nearFence(f) ? 0.59 : 0.86,
      );
  }
  if (k === "i" && triangleReady(f, p))
    return attempt(f, p, "submit", matLocks[0], 18, 0.86);
  if (k === "i" || (!top && k === "u" && f.level === 2 && !f.posture))
    return attempt(
      f,
      p,
      top ? "posture" : "bridge",
      top ? (f.posture ? "Pression" : "Redressement") : "Pont",
      6,
      0.54,
    );
  if (k === "e" || (!top && k === "l")) {
    if (!top && f.level > 0)
      return attempt(f, p, "recover", "Reprise de garde", 8, 0.73);
    return attempt(f, p, "rise", "Retour debout", 8, 0.72);
  }
  if (k === "u" && !top) {
    return attempt(
      f,
      p,
      "reverse",
      "Renversement",
      16,
      f.posture ? 0.63 : 0.91,
    );
  }
  if (top && (k === "l" || (!f.level && k === "u"))) {
    if (f.level === 2) return attempt(f, p, "pin", "Maintien", 6, 0.57);
    const next = f.level === 0 ? 1 : f.level === 1 && f.posture ? 3 : 2;
    const ok = attempt(
      f,
      p,
      "pass",
      next === 3
        ? "Passage latéral"
        : next === 2
          ? "Passage en montée"
          : "Passage en demi-garde",
      10,
      0.71,
    );
    if (ok) f.grip.next = next;
    return ok;
  }
  if (k === "u" && top) {
    if (p.chain < 2) {
      if (p === f.a) cue("Place deux frappes nettes");
      return false;
    }
    return attempt(f, p, "submit", matLocks[f.level], 18, 0.82);
  }
  return false;
}
function advanceHold(f) {
  const m = f.grip,
    p = m.side === 1 ? f.a : f.b,
    q = p === f.a ? f.b : f.a;
  f.grip = null;
  f.idle = 0;
  f.brain = 0.55;
  f.queueTime = 0;
  switch (m.kind) {
    case "pass": {
      const hits = p.chain;
      changeHold(f, p.s, m.next, 0);
      p.chain = hits;
      p.passes++;
      p.score += 2;
      break;
    }
    case "recover":
      changeHold(f, -p.s, f.level === 3 ? 1 : f.level - 1, 0);
      p.escapes++;
      p.score += 1;
      break;
    case "bridge":
      if (f.level > 0) changeHold(f, -p.s, f.level === 3 ? 1 : f.level - 1, 0);
      else f.posture = false;
      q.stun = 0.58;
      q.chain = 0;
      p.escapes++;
      break;
    case "reverse":
      changeHold(f, p.s, 0, 0);
      p.reversals++;
      p.score += 3;
      break;
    case "rise":
      rise();
      p.escapes++;
      return;
    case "turn":
      changeHold(f, 0, 0, p.s);
      p.reversals++;
      p.score++;
      break;
    case "throw": {
      const pinned = nearFence(f);
      changeHold(f, p.s, pinned ? 1 : 0, 0, pinned ? "sweep" : "lift");
      p.downs++;
      p[pinned ? "sweeps" : "lifts"]++;
      p.score += 5;
      break;
    }
    case "drive":
      drivePair(f, p, 0.92);
      q.stun = 0.27;
      break;
    case "posture":
      f.posture = !f.posture;
      break;
    case "pin":
      q.energy = Math.max(0, q.energy - 13);
      q.stun = 0.44;
      q.recover = 0.75;
      f.posture = false;
      break;
    case "submit":
      startLock(f, p);
      return;
  }
  cue(m.name, 0.76);
}
function drivePair(f, p, meters) {
  const q = p === f.a ? f.b : f.a;
  const before = fenceGap(q);
  for (const who of [p, q]) moveAlong(who, f.spin, meters * p.s);
  setDistance(f, 0.58, f.spin);
  if (before >= 0.12 && nearFence(f)) {
    p.score += 1;
    f.shake = 0.04;
    cue("Pression au grillage");
  }
}
const lockKeys = ["j", "k", "l", "i"];
function startLock(f, p) {
  const q = p === f.a ? f.b : f.a;
  p.action = q.action = null;
  p.guard = q.guard = false;
  f.queueTime = 0;
  f.grip = null;
  const deck = lockKeys.slice();
  let required = [];
  for (let i = 0; i < 3; i++)
    required.push(deck.splice(Math.floor(Math.random() * deck.length), 1)[0]);
  const skill = (f.a.p.s[3] - f.b.p.s[3]) * 0.003;
  f.lock = {
    side: p.s,
    name: matLocks[f.level],
    at: f.elapsed,
    beat: 0,
    score: 0,
    required,
    span:
      mode === 2
        ? 1.72
        : clamp(
            1.35 - data.diff * 0.19 + skill + (f.a.energy - f.b.energy) * 0.002,
            0.77,
            1.58,
          ),
  };
  p.attempts++;
  f.posture = false;
  f.idle = 0;
}
function lockBeat(f, k) {
  const m = f.lock;
  if (!m || f.phase !== "live") return;
  if (k && (!lockKeys.includes(k) || f.elapsed - m.at < 0.105)) return;
  const correct = k === m.required[m.beat];
  if (correct) m.score++;
  m.resisted = correct === (m.side === -1);
  m.beat++;
  m.at = f.elapsed;
  f.freeze = 0.028;
  if (m.beat < 3) return;
  const attacker = m.side === 1 ? f.a : f.b,
    defender = m.side === 1 ? f.b : f.a;
  const won = m.score >= 2,
    finished = (attacker === f.a) === won;
  f.queueTime = 0;
  attacker.chain = 0;
  if (finished && mode !== 2) {
    f.finishName = m.name;
    return endFight(attacker === f.a, "Soumission");
  }
  if (!finished) {
    defender.denials++;
    defender.score += 2;
  }
  if (mode === 2) {
    f.lesson = won
      ? finished
        ? "Soumission réussie"
        : "Prise défendue"
      : "Prise perdue · Réessaie";
    f.lessonUntil = f.elapsed + 2;
  }
  if (finished || f.practice === 7 || f.practice === 11) {
    rise();
  } else {
    // When the bottom fighter loses a triangle, the defender stays on top.
    changeHold(f, f.ground, f.level === 3 ? 1 : Math.max(0, f.level - 1), 0);
    attacker.stun = 0.62;
  }
  cue(mode === 2 ? f.lesson : "Prise défendue", 1);
}
function holdBot(f, dt) {
  const p = f.b;
  p.walk = p.side = 0;
  if (p.energy <= 3 || p.stun > 0) p.guard = false;
  if (mode === 2) {
    p.guard = false;
    if (
      f.practiceLock &&
      (f.practice === 11
        ? f.ground === 1 && f.level === 0
        : f.ground === -1 && f.level === 2) &&
      !f.lock &&
      !f.grip &&
      f.gtime > 1.3
    ) {
      f.practiceLock = false;
      startLock(f, p);
    }
    return;
  }
  if (f.grip || f.lock || p.action || p.stun > 0 || f.brain > 0) return;
  const top = (f.clinch || f.ground) === -1;
  f.brain = 0.49 + Math.random() * 0.43 - data.diff * 0.074;
  p.guard = false;
  if (
    p.energy < 14 ||
    Math.random() <
      (f.a.action && f.a.action.t >= [0.24, 0.16, 0.105][data.diff]
        ? 0.44
        : 0.12)
  ) {
    p.guard = p.energy > 3;
    return;
  }
  const style = p.p.style,
    wrestler = style === 2,
    submission = style === 3;
  let k;
  if (f.clinch) {
    if (top)
      k = pick(
        wrestler || submission
          ? ["u", "u", "l", "k"]
          : style === 1
            ? ["k", "k", "o", "i"]
            : ["j", "k", "e", "o"],
      );
    else
      k = pick(
        wrestler || submission ? ["u", "u", "j", "e"] : ["e", "e", "j", "k"],
      );
  } else if (top) {
    if (
      p.chain >= 2 &&
      f.level &&
      p.energy >= 18 &&
      (submission || Math.random() < (wrestler ? 0.45 : 0.24))
    )
      k = "u";
    else if (
      f.level === 1 &&
      (wrestler || submission) &&
      (f.posture || Math.random() < 0.35)
    )
      k = f.posture ? "l" : "i";
    else if (!f.level)
      k = pick(
        submission || wrestler ? ["l", "l", "l", "j"] : ["l", "j", "k", "i"],
      );
    else if (submission) k = pick(["j", "j", "k", "o"]);
    else
      k = pick(["k", "j", f.level < 2 ? "l" : "k", "o", f.posture ? "k" : "i"]);
  } else if (triangleReady(f, p) && p.energy >= 18) k = "i";
  else if (submission && !f.level && Math.random() < 0.63) k = "j";
  else
    k = pick(
      submission || wrestler
        ? ["l", "i", "j", "u", "u"]
        : ["l", "l", "i", "e", "j"],
    );
  go(k, p);
}
function holdStep(f, dt) {
  f.gtime = (f.gtime || 0) + dt;
  f.idle = (f.idle || 0) + dt;
  const controller = (f.clinch || f.ground) === 1 ? f.a : f.b;
  controller.controlTime += dt;
  if (f.grip) {
    const m = f.grip,
      progress = (f.elapsed - m.at) / m.span;
    if (m.deny && progress >= 0.68 && stopMove(f, f.b)) return;
    if (progress >= 1) advanceHold(f);
  } else if (
    f.clinch &&
    !controller.action &&
    controller.stun <= 0 &&
    controller.energy > 1
  ) {
    const amount =
      controller === f.a ? Math.max(0, controller.walk) : mode === 2 ? 0 : 0.66;
    if (amount > 0 && !nearFence(f)) {
      drivePair(f, controller, amount * dt * 1.35);
      controller.energy = Math.max(0, controller.energy - amount * dt * 4);
      controller.recover = 0.25;
      f.idle = 0;
    }
  }
  if (f.idle > 12 && !f.lock && !f.grip && mode !== 2) {
    rise();
    cue("Inactivité · Séparation");
  }
}
// The same eight buttons keep their inputs on keyboard, gamepad and touch.
function grappleHUD(f) {
  const active =
      !!(f.ground || f.clinch) && !["out", "result"].includes(f.phase),
    m = f.lock || f.grip;
  if (f.lock) ring.classList.add("subFight");
  else ring.classList.remove("subFight");
  const defending = m?.side === -1,
    dominant = (f.clinch || f.ground) === 1;
  const panel = $("#grappling");
  panel.hidden = !active;
  $(".radar").hidden = active;
  const buttons = active ? holdKeys(f, f.a) : null;
  const highlight = f.lock
    ? f.lock.required[f.lock.beat]
    : defending
      ? "e"
      : null;
  for (let i = 2; i < controls.length; i++) {
    const [k, n] = controls[i],
      el = $(".k" + i);
    const valid = !f.lock || lockKeys.includes(k);
    let name = active ? buttons[k] : n;
    if (!active && k === "u")
      name = canClinch(f, f.a)
        ? "Clinch"
        : spacing(f) <= 1.02
          ? "Balayage"
          : "Double leg";

    const label = $(".k" + i + " span");
    if (label.textContent !== name) label.textContent = name;
    el.disabled = !valid;
    if (k === highlight) el.classList.add("targetKey");
    else el.classList.remove("targetKey");
  }
  $("#cue").textContent = active
    ? !m && f.ttl > 0
      ? f.msg
      : ""
    : f.lessonUntil > f.elapsed
      ? f.lesson
      : mode === 2
        ? drillHint(f)
        : f.ttl > 0
          ? f.msg
          : spacing(f) > 1.72
            ? "Hors de portée"
            : "";
  if (!active) return;
  const progress = m ? clamp((f.elapsed - m.at) / m.span, 0, 1) : 0;
  let role = dominant
    ? f.clinch
      ? "Contrôle"
      : "Dessus"
    : f.clinch
      ? "Sous pression"
      : "Dessous";
  let hint = f.clinch
    ? dominant
      ? nearFence(f)
        ? "Genou ou projection"
        : "Avance pour le plaquer"
      : "Inverse ou sors du clinch"
    : !dominant
      ? f.level
        ? "Pont ou reprise de garde"
        : triangleReady(f, f.a)
          ? "I / Y · Triangle"
          : "Triangle · Frappes nettes " + f.a.chain + "/2"
      : f.level === 0
        ? "Passe en demi-garde"
        : f.level === 1 && f.posture
          ? "L · Latéral / " +
            (f.a.chain >= 2 ? "U · Kimura" : "Frappes " + f.a.chain + "/2")
          : f.a.chain >= 2
            ? matLocks[f.level] + " disponible"
            : f.level === 1
              ? "I puis L · Latéral / L · Montée"
              : "Frappes nettes · " + f.a.chain + "/2";
  let fill = f.clinch
    ? nearFence(f)
      ? 1
      : 0.36
    : [0.25, 0.5, 1, 0.75][f.level || 0];
  let title = grappleLabel(f);
  if (f.lock) {
    role = defending ? "Défends" : "Soumets";
    if (m.beat && f.elapsed - m.at < 0.36)
      role = m.resisted === defending ? "✓ Juste" : "Raté";
    const k = lockKeys.indexOf(highlight);
    const button = ["J / A", "K / B", "L / X", "I / Y"][k];
    hint =
      k < 0
        ? "Terminé"
        : "Touche " +
          button +
          "   ·   " +
          f.lock.score +
          "/2 réussies   ·   " +
          (f.lock.beat + 1) +
          "/3";
    fill = 1 - progress;
  } else if (f.grip) {
    title = f.grip.name;
    role = defending ? "Danger" : "En cours";
    hint = defending ? "Bloque avec E / LT" : "Transition en cours";
    fill = progress;
  } else if (f.posture) role = dominant ? "Redressé" : "Attention";
  panel.style.setProperty(
    "--holdColor",
    defending || !dominant ? "#ffae68" : "#caff04",
  );
  $("#holdName").textContent = title;
  $("#holdRole").textContent = role;
  $("#holdHint").textContent = hint;
  $("#holdProgress").style.transform = "scaleX(" + fill + ")";
}
