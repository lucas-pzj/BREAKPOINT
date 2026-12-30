"use strict";
// Coordinates in metres. X points toward the opponent, Y is up.
function transition(f) {
  if (!f.previous) return 1;
  const r = clamp(
    (f.elapsed - f.previous.at) / (f.previous.technique ? 0.48 : 0.42),
    0,
    1,
  );
  return r * r * (3 - 2 * r);
}
// Compute the skeleton on the pair's attack axis. Transform each joint
// once to mat coordinates so facing, throws and replays share the same basis.
function pose(f, p, local = false) {
  const angle = f.spin,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const x = (f.a.x + f.b.x) / 2,
    z = (f.a.z + f.b.z) / 2;
  const aligned = (q) => ({ ...q, x: (q.x - x) * c + (q.z - z) * s });
  const prev = f.previous;
  const pair = {
    ...f,
    a: aligned(f.a),
    b: aligned(f.b),
    previous: prev ? { ...prev, a: aligned(prev.a), b: aligned(prev.b) } : null,
  };
  const result = localPose(pair, p === f.a ? pair.a : pair.b);
  if (local) return result;
  const world = (v) => {
    const dx = v.x,
      dz = v.z;
    v.x = x + dx * c - dz * s;
    v.z = z + dx * s + dz * c;
  };
  for (const key of ["head", "neck", "chest", "hip"]) world(result[key]);
  for (const leg of result.legs)
    for (const k of ["foot", "thigh", "knee"]) world(leg[k]);
  for (const arm of result.arms)
    for (const k of ["shoulder", "hand", "elbow"]) world(arm[k]);
  return result;
}
function localPose(f, p) {
  const target = stance(f, p),
    blend = transition(f);
  if (blend === 1) return target;
  const prev = f.previous;
  const from = stance(
    {
      ...grapplingState(prev),
      ground: prev.ground,
      elapsed: prev.at,
      spin: f.spin,
      phase: "live",
      a: prev.a,
      b: prev.b,
    },
    p === f.a ? prev.a : prev.b,
  );
  const mix = (a, b, keys) => {
    for (const key of keys) a[key].lerp(b[key], 1 - blend);
  };
  mix(target, from, ["hip", "chest", "neck", "head"]);
  for (let i = 0; i < 2; i++) {
    mix(target.legs[i], from.legs[i], ["thigh", "knee", "foot"]);
    mix(target.arms[i], from.arms[i], ["shoulder", "elbow", "hand"]);
  }
  for (const key of ["twist", "tilt", "pelvis", "toe", "pivot", "turn"])
    target[key] += (from[key] - target[key]) * (1 - blend);
  if (prev.technique) projectPose(f, p, target, from, blend);
  return target;
}
// The support leg stays planted during a sweep. A double leg carries both feet
// through the air. Use the same sampled clock for live action and replay.
function projectPose(f, p, target, from, blend) {
  const lifted = f.previous.technique === "lift",
    top = p.s === f.ground;
  const arc = Math.sin(Math.PI * blend);
  const height = top ? (lifted ? 0.235 : 0.065) : lifted ? 0.46 : 0.035;
  const shift = top ? 0.08 : 0.16;
  const curve = (a, h = height, side = shift) => {
    a.y += h * arc;
    a.z += p.s * arc * side;
  };
  const chain = (base, joint, end, length, normal) => {
    const dir = end.clone().sub(base);
    const d = dir.length();
    if (d < 1e-5) return;
    dir.normalize();
    const axis = joint.clone().sub(base);
    axis.addScaledVector(dir, -axis.dot(dir));
    if (axis.lengthSq() < 0.0001) {
      axis.copy(normal);
      axis.addScaledVector(dir, -axis.dot(dir));
    }
    const prior = joint.clone();
    joint
      .copy(base)
      .lerp(end, 0.5)
      .addScaledVector(
        axis.normalize(),
        Math.sqrt(Math.max(0, length * length - (d * d) / 4)),
      )
      .lerp(prior, 1 - arc);
  };
  // Preserve the spine as the trunk turns through ninety degrees.
  const length =
    from.chest.distanceTo(from.hip) * (1 - blend) + (top ? 0.53 : 0.52) * blend;
  const spine = target.chest.clone().sub(target.hip);
  const adjust = spine.clone().setLength(length).sub(spine).multiplyScalar(arc);
  curve(target.hip);
  for (const v of [target.head, target.chest, target.neck]) {
    v.add(adjust);
    curve(v);
  }
  target.twist += arc * (lifted ? 0.14 : 0.62);
  for (const leg of target.legs) {
    curve(leg.thigh);
    curve(leg.knee, height, shift + leg.r * 0.08);
    if (!top) {
      curve(leg.foot, lifted ? 0.57 : leg.r === 1 ? 0.34 : 0.09, leg.r * 0.22);
      leg.foot.x += arc * p.s * (lifted ? 0.17 : leg.r === 1 ? 0.36 : -0.1);
    } else if (!lifted && leg.r === -1) {
      leg.foot.x += arc * p.s * 0.65;
      leg.foot.y += arc * 0.09;
    }
    chain(
      leg.thigh,
      leg.knee,
      leg.foot,
      0.449,
      new THREE.Vector3(p.s, 0, leg.r * 0.4),
    );
  }
  for (const arm of target.arms) {
    arm.shoulder.add(adjust);
    curve(arm.shoulder);
    curve(arm.elbow);
    curve(arm.hand, top && lifted ? 0.16 : height, shift + arm.r * 0.075);
    if (!top) arm.hand.z += arc * arm.r * 0.25;
    chain(
      arm.shoulder,
      arm.elbow,
      arm.hand,
      0.35,
      new THREE.Vector3(0, -1, arm.r * 0.65),
    );
  }
}
// A short load, accelerating extension, then a slower return to guard.
// The peak uses the damage clock, including the sampled frame just after contact.
function strikeMotion(u) {
  if (!u) return { drive: 0, load: 0, chamber: 0, rotate: 0 };
  const progress = clamp(u.t / u.h, 0, 1);
  const recovery = clamp((u.t - u.h - 0.017) / (u.d - u.h - 0.017), 0, 1);
  const kick = u.k === "i" || u.k === "l",
    early = u.k === "j" ? 0.1 : kick ? 0.29 : 0.23;
  const x = clamp((progress - early) / (1 - early), 0, 1);
  const smooth = (v) => v * v * (3 - 2 * v);
  const drive = smooth(x) * (1 - smooth(recovery)) * (u.feint ? 0.39 : 1);
  // The supporting foot and pelvis turn before the shin extends.
  const rotate = smooth(clamp(progress * 1.35, 0, 1)) * (1 - smooth(recovery));
  const chamber = kick
    ? Math.max(0, rotate - drive) + 0.52 * Math.sin(Math.PI * recovery)
    : 0;
  return {
    drive,
    rotate,
    chamber,
    load: Math.sin(Math.PI * Math.min(1, progress / (early + 0.38))),
  };
}
// One foot stays on the mat while the other recovers. Phase is measured
// from distance travelled, so slowing down also slows the step.
function footCycle(phase, cadence) {
  const u = (((phase / Math.PI + 0.5) % 2) + 2) % 2;
  const swing = u < 1;
  const travel = swing ? 2 * u * u * (3 - 2 * u) - u - 0.5 : 1.5 - u;
  return {
    offset: (travel * Math.PI) / cadence,
    lift: swing ? Math.sin(Math.PI * u) ** 2 : 0,
  };
}
function reaction(f, p) {
  const h = p.impact,
    age = h ? f.elapsed - h.at : 1;
  const duration = h?.zone === "guard" ? 0.16 : h?.k === "j" ? 0.23 : 0.36;
  const time = age / duration;
  const wave =
    time >= 0 && time < 1
      ? Math.sin(Math.PI * Math.min(1, time / 0.4)) * 0.48 +
        Math.sin(Math.PI * Math.sqrt(time)) * 0.66
      : 0;
  const force = wave * (h?.strength || 0);
  const face = h?.zone === "head" ? force : 0;
  const leg = h?.zone === "leg" ? force : 0;
  const ribs = h?.zone === "body" ? force : 0;
  const guard = h?.zone === "guard" ? force : 0;
  // A glancing impact can turn the jaw in either direction. The trunk
  // follows the head a few frames later, then the rear leg catches the weight.
  const skew = h?.push ? clamp((h.lateral || 0) / h.push, -0.65, 0.65) : 0;
  const turn =
    face *
    clamp(
      (h?.k === "j" ? -0.14 : h?.k === "i" ? 0.31 : 0.21) + skew * 0.68,
      -0.65,
      0.68,
    );
  const lag = clamp((age - 0.035) / 0.31, 0, 1);
  const follow =
    h?.zone === "head" && !h.ground
      ? Math.sin(Math.PI * lag) ** 2 * h.strength
      : 0;
  const brace =
    h && age >= 0 && age < 0.46 && h.push
      ? Math.sin((Math.PI * age) / 0.46) ** 2 * h.strength
      : 0;
  return { face, leg, ribs, guard, turn, force, brace, follow };
}
function expression(f, p) {
  const t = f.walkout?.time ?? f.elapsed,
    id = p.p.i,
    r = reaction(f, p);
  const tired = clamp(1 - p.energy / 70, 0, 1);
  const breath = (1 + Math.sin(t * (5.2 + 2 * tired) + id)) * 0.5;
  const punch =
    p.action && !["e", "u"].includes(p.action.k)
      ? strikeMotion(p.action).drive
      : 0;
  const blink = Math.max(
    0,
    1 - Math.abs(((t + id * 0.937) % 3.56) - 2.4) / 0.073,
  );
  const pain = clamp(
    r.face * 1.6 + r.ribs + r.leg * 0.36 + r.guard * 0.46,
    0,
    1,
  );
  return {
    eye: Math.max(
      0.055,
      1 - Math.max(p.hp <= 0 ? 1 : 0, blink, pain) - punch * 0.3,
    ),
    brow: clamp(pain + punch * 0.73 + p.guard * 0.3, 0, 1),
    mouth: clamp(
      0.09 +
        0.14 * breath +
        tired * (0.2 + 0.34 * breath) +
        pain * 0.78 +
        punch * 0.52,
      0,
      1,
    ),
  };
}
function stance(f, p) {
  const T = THREE,
    V = (x, y, z) => new T.Vector3(x, y, z),
    s = p.s,
    t = f.walkout?.time ?? f.elapsed,
    u = p.action,
    k = u?.k,
    phase = u ? (u.t < u.h ? u.t / u.h : 1 - (u.t - u.h) / (u.d - u.h)) : 0,
    motion = strikeMotion(u),
    R = reaction(f, p),
    technique = k === "e" || k === "u",
    A = technique ? Math.sin(clamp(phase, 0, 1) * 1.57) : motion.drive,
    load = !technique && !f.ground ? motion.load : 0,
    kick = k === "l" || k === "i",
    jab = k === "j" ? A : 0,
    hook = k === "k" || k === "o" ? A : 0,
    body = k === "o" ? A : 0,
    slip = k === "e" ? A : Math.max(0, (p.slipUntil - t) / 0.17),
    crumple = R.ribs,
    distance = f.b.x - f.a.x,
    shot = k === "u" ? A : 0,
    hit = R.face,
    high = k === "i",
    walk = p.stride * (1 - p.legs * 0.6),
    lateral = p.shuffle * s * (1 - p.legs * 0.5),
    pace = Math.hypot(walk, lateral),
    tired =
      !f.ground && !f.clinch && !f.studio && !f.walkout
        ? clamp((48 - p.energy) / 42, 0, 1) * (1 - A) * (1 - Number(p.guard))
        : 0,
    limp = p.legs * Math.max(0, Math.sin(p.steps)) * pace,
    bounce = pace * (0.014 + 0.021 * Math.cos(p.steps * 2)),
    roll = Math.sin(p.steps) * 0.065 * pace,
    yaw = u && !f.ground ? shortestAngle(u.aim - f.spin) * A : 0,
    breath = (0.017 + 0.013 * tired) * Math.sin(t * 5 + s) - bounce,
    guard = +p.guard,
    // Reconstruct weight shifts from the clock without changing combat state.
    style = p.p.style,
    atRest = f.studio && !f.demo && f.phase === "live",
    standing = !(
      atRest ||
      f.walkout ||
      f.exam ||
      f.clinch ||
      f.ground ||
      (f.phase === "replay"
        ? f.visualPhase === "out"
        : ["out", "result"].includes(f.phase))
    ),
    idle = standing
      ? (1 - A) * (1 - guard) * clamp(1 - pace * 0.78 - R.force, 0, 1)
      : 0,
    rhythm = t * (style === 0 ? 5.8 : style === 1 ? 4.7 : 3.9) + p.p.i * 1.73,
    sway = Math.sin(rhythm) * idle,
    rollBack = Math.cos(rhythm * 0.5) * idle,
    pivotLead =
      standing && (jab || hook || kick) && !u?.feint ? motion.rotate - A : 0,
    shift =
      (style === 2 ? 0.045 : style === 1 ? -0.036 : 0) * idle +
      0.025 * sway -
      0.087 * jab * clamp((1.31 - distance) / 0.25, 0, 1) +
      0.135 * (jab + hook) -
      0.058 * load -
      0.13 * R.guard -
      0.22 * slip +
      0.16 * crumple +
      0.28 * shot -
      0.064 * hit -
      0.068 * R.follow -
      0.105 * (kick ? A : 0),
    bend =
      (style === 2 ? 0.081 : style === 3 ? 0.042 : style === 0 ? 0.025 : 0) *
        idle +
      (style === 0 ? 0.023 : 0.012) * sway +
      (u?.technique === "sweep" ? 0.13 : 0.32) * shot +
      limp * 0.12 +
      0.055 * tired +
      0.062 * R.follow +
      0.06 * guard +
      0.23 * slip +
      0.135 * body +
      0.16 * crumple +
      0.085 * R.leg +
      0.045 * load;
  let hip = V(
      0.022 * sway +
        0.028 * walk -
        0.044 * R.follow +
        0.05 * (jab + hook) +
        (kick ? (high ? 0.33 : 0.105) * A : 0) -
        0.07 * R.leg,
      0.88 + breath - 0.5 * bend + (kick && high ? 0.105 * A : 0),
      0.032 * lateral - 0.042 * Math.cos(p.steps) * pace + 0.06 * R.leg,
    ),
    chest = V(
      0.07 + shift + 0.055 * walk,
      1.395 + breath - bend,
      (style === 0 ? 0.046 : 0.022) * rollBack +
        0.04 * hook +
        0.18 * slip +
        0.11 * lateral +
        roll +
        0.095 * R.turn,
    ),
    neck = chest.clone().add(V(0.048, 0.1, 0)),
    head = neck
      .clone()
      .add(
        V(0.015 - 0.064 * hit, 0.11 - 0.028 * crumple, 0.015 + 0.135 * R.turn),
      ),
    twist =
      0.43 +
      0.064 * sway +
      (style === 0 ? 0.15 : style === 1 ? -0.17 : style === 2 ? -0.11 : 0) *
        idle +
      (k === "j" ? 0.19 : kick ? 0 : -0.56) * pivotLead +
      (k === "j" ? -0.21 : 0.34) * load -
      0.4 * R.turn +
      0.42 * jab -
      1.22 * hook -
      0.36 * guard -
      0.97 * (kick ? motion.rotate : 0) +
      roll +
      0.17 * lateral +
      yaw;
  let legs = [],
    arms = [],
    out =
      f.phase === "replay"
        ? f.visualPhase === "out"
        : f.phase === "out" || f.phase === "result",
    loser = out && f.w !== (p === f.a),
    landing = loser && !f.ground ? p.landing : null,
    fall = landing ? clamp((1.55 - f.delay) / landing.duration, 0, 1) : 0,
    down = f.ground === -s,
    top = f.ground === s;
  // Coordinates use each fighter's forward axis. On the ground their roots
  // are 66 cm apart, so a grip on the other fighter maps to 0.66 - x.
  const level = f.level || 0,
    dominant = f.clinch === s,
    m = f.grip,
    move = m ? Math.sin(Math.PI * clamp((t - m.at) / m.span, 0, 1)) : 0,
    effort = m?.side === s ? move : 0,
    bridge = m?.kind === "bridge" || m?.kind === "reverse" ? move : 0,
    pin = f.lock ? 1 : 0,
    kimura = pin && level === 1,
    lateralHold = level === 3,
    triangle = pin && level === 0,
    // Each defended prompt creates a brief frame against the attacker.
    brace = f.lock?.resisted
      ? Math.sin(Math.PI * clamp((t - f.lock.at) / 0.39, 0, 1))
      : 0,
    hipEscape = m?.kind === "recover" ? move : 0,
    pressDown = clamp(0.58 * (hook + jab) + 0.88 * pin + 0.46 * effort, 0, 1),
    lift = f.posture ? 1 : 0,
    throwKnee = f.clinch && k === "k" ? A : 0;
  if (f.clinch) {
    const moving = dominant ? 0.065 : 0;
    const drive = m?.kind === "throw" ? effort : 0;
    hip = V(
      0.025 + 0.045 * effort,
      0.835 + breath - 0.09 * drive - 0.03 * throwKnee,
      0,
    );
    chest = V(
      0.083 + moving + 0.042 * effort - 0.057 * hit,
      1.335 + breath - 0.24 * drive - 0.085 * crumple,
      0.043,
    );
    neck = chest.clone().add(V(0.05, 0.085, 0.045));
    head = neck.clone().add(V(0.04 - 0.04 * hit, 0.102, 0.049));
    twist = 0.12 + 0.17 * jab - 0.25 * throwKnee - 0.22 * body + 0.23 * effort;
  } else if (down) {
    hip = V(0.165, 0.15 + 0.115 * bridge, 0.035 * move);
    chest = V(-0.334, 0.159 + 0.025 * crumple + 0.025 * bridge, 0);
    head = V(-0.546 - 0.036 * hit, 0.158 + 0.018 * guard, 0.09 * R.turn);
    neck = V(-0.438, 0.145, 0);
    twist = 0.17 * effort + 0.34 * hipEscape;
    hip.z -= 0.16 * hipEscape;
    hip.y += 0.084 * hipEscape;
    if (triangle) hip.y += 0.116 - 0.035 * brace;
    else if (pin) chest.y += 0.067 * brace;
  } else if (top) {
    const x = [0.3, 0.455, 0.635, 0.83][level];
    hip = V(
      x - 0.05 * move,
      0.397 + 0.075 * lift + 0.07 * bridge,
      level === 1 ? 0.065 : 0,
    );
    const reach = x + (1.02 - x) * 0.51 - 0.094 * lift + 0.126 * pressDown;
    const rise = Math.sqrt(Math.max(0.019, 0.53 ** 2 - (reach - x) ** 2));
    chest = V(
      reach,
      hip.y + rise + breath - 0.09 * pressDown - 0.15 * pin,
      0.035 + 0.09 * move + (pin ? (kimura ? 0.13 : -0.17) : 0),
    );
    neck = chest.clone().add(V(0.072, 0.067, 0));
    head = neck.clone().add(V(0.077 - 0.045 * hit, 0.066, 0));
    twist = 0.08 + 0.46 * jab - 0.51 * hook + 0.19 * effort;
    if (lateralHold) {
      hip.set(0.837, 0.33 + 0.07 * bridge, 0.479 - 0.135 * move);
      chest.set(0.977, 0.424 + 0.174 * lift + breath - 0.052 * pin, -0.018);
      neck = chest.clone().add(V(0.038, 0.044, -0.086));
      head = neck.clone().add(V(0.041, 0.045, -0.081));
      twist = 1.28 + 0.31 * jab - 0.37 * hook;
    }
    if (triangle) {
      chest.set(0.729, 0.473 + 0.115 * brace, 0.036);
      neck = chest.clone().add(V(0.076, 0.009, 0));
      head = neck.clone().add(V(0.095, 0.012, 0.014));
    }
  }
  const arriving = f.walkout?.side === s || f.entrancePreview != null,
    progress = arriving ? (f.entrancePreview ?? f.walkout.progress) : 0,
    entrance = p.p.look?.entrance ?? (f.studio || p.s === 1 ? 0 : p.p.i % 4);
  const gait = Math.min(progress / 0.8, 1) * 6 * Math.PI,
    stride = clamp((0.81 - progress) * 12, 0, 1);
  const salute = Math.sin(Math.PI * clamp((progress - 0.58) / 0.46, 0, 1)) ** 2;
  if (arriving) {
    hip.set(
      0,
      0.866 - 0.036 * Math.cos(gait) ** 2 * stride,
      0.023 * Math.sin(gait),
    );
    chest = hip.clone().add(V(0.043, 0.525, 0.01 * Math.sin(gait)));
    neck = chest.clone().add(V(0.027, 0.077, 0));
    head = neck.clone().add(V(0.045, 0.093, 0));
    twist =
      -0.17 * Math.sin(gait) +
      (entrance === 1 ? 0.36 : entrance === 3 ? 0.24 : 0) * salute;
    if (entrance === 3) head.y -= 0.036 * salute;
  }

  if (atRest && !arriving) twist = 0;
  function joint(a, b, len, axis) {
    let delta = b.clone().sub(a),
      L = delta.length();
    delta.normalize();
    let dir = axis.clone().addScaledVector(delta, -axis.dot(delta)).normalize();
    return a
      .clone()
      .lerp(b, 0.5)
      .addScaledVector(
        dir,
        Math.sqrt(Math.max(0.001, len * len - L * L * 0.25)),
      );
  }
  for (let r of [1, -1]) {
    let front = r === 1,
      near = front ? jab : hook,
      phaseFoot = p.steps + (front ? 0 : Math.PI),
      cycle = footCycle(phaseFoot, stepCadence(p)),
      step =
        cycle.offset / Math.max(0.45, Math.hypot(p.stride, p.shuffle * 0.92)),
      lift = cycle.lift,
      foot = V(
        r * 0.304 + step * walk,
        0.065 + lift * pace * (0.082 - 0.022 * tired),
        r * 0.176 + step * lateral * 0.92,
      ),
      thigh = hip.clone().add(V(0.04 * r, 0, r * 0.105)),
      knee;
    if (front && !f.ground) {
      foot.y += 0.078 * R.leg;
      foot.x -= 0.075 * R.leg;
      foot.z += 0.104 * R.leg;
      foot.x += 0.078 * jab;
    }
    if (kick && !front) {
      foot.lerp(
        V(
          clamp(distance - (high ? 0.28 : 0.31), 0.45, high ? 1.165 : 1.19),
          high ? 1.55 : 0.55,
          0.06,
        ),
        A,
      );
      foot.y +=
        Math.sin(A * Math.PI) * (high ? 0.07 : 0.16) +
        (high ? 0.37 : 0.27) * motion.chamber;
      foot.x -= 0.19 * motion.chamber;
      foot.z -= Math.sin(A * 3.14) * 0.34 + 0.12 * load;
    }
    if (!f.ground && !f.clinch) {
      if (front && kick) foot.y += 0.038 * motion.rotate;
      if (!front) {
        foot.y += 0.071 * hook + 0.079 * R.brace;
        foot.x += 0.105 * hook - 0.2 * R.brace;
        foot.z -= 0.075 * R.brace;
      }
    }
    if (yaw && kick && !front) foot.applyAxisAngle(V(0, 1, 0), -yaw);
    if (arriving)
      foot.set(
        r * (0.267 * Math.sin(gait) * stride + 0.14 * (1 - stride)),
        0.065 + 0.107 * stride * Math.max(0, r * Math.cos(gait)),
        r * 0.124,
      );
    // Keep the planted ankle in reach when the stride opens up.
    if (!kick && !arriving && !f.ground && !f.clinch && pace > 0.01) {
      const gap = thigh.distanceTo(foot);
      if (gap > 0.894) thigh.y -= gap - 0.894;
    }
    knee = joint(thigh, foot, 0.449, V(1, 0.22, r * 0.21 + 0.4 * lateral));
    if (kick && !front) {
      // Open the hip. Keep the low kick on the outside of the lead thigh.
      const target = thigh.clone().lerp(foot, 0.51);
      target.z -= high ? 0.055 : 0.155;
      target.y += high ? 0.018 : 0.08;
      knee.lerp(target, A);
      knee.z -= 0.21 * motion.chamber;
      knee.y += 0.17 * motion.chamber;
    }
    let shoulder = chest
        .clone()
        .add(
          V(r * 0.207 * Math.sin(twist), -0.007, r * 0.207 * Math.cos(twist)),
        ),
      hand = V(front ? 0.46 : 0.23, front ? 1.43 : 1.515, r * 0.166);
    if (standing) {
      // The striking shoulder rises to the chin. The lead glove probes while
      // the rear hand stays high, with a different resting guard per style.
      shoulder.y += near * (front ? 0.049 : 0.035) - 0.022 * body;
      shoulder.x += 0.018 * near;
      hand.y +=
        (style === 0
          ? 0.035
          : style === 1
            ? 0.076
            : style === 2
              ? -0.106
              : style === 3
                ? -0.054
                : 0) * idle;
      hand.y += 0.015 * rollBack * r;
      hand.x += front
        ? (style === 1 ? 0.05 : style === 0 ? -0.029 : 0) * idle + 0.046 * sway
        : 0.016 * rollBack;
      hand.z += r * (style === 2 ? 0.044 : style === 0 ? -0.032 : 0) * idle;
    }
    hand.y += breath + 0.02 * Math.sin(t * 6 + r) + r * roll * 0.6;
    hand.z += 0.093 * lateral + roll;
    hand.y -= tired * (front ? 0.165 : 0.105);
    hand.x -= 0.055 * R.follow;
    hand.z += r * 0.075 * R.follow;
    hand.lerp(
      V(0.246 - 0.115 * R.guard, 1.615 + 0.06 * R.guard, r * 0.09),
      guard,
    );
    if ((front && k === "j") || (!front && (k === "k" || k === "o"))) {
      hand.x -= 0.061 * load;
      hand.z += r * 0.067 * load;
      hand.y -= 0.07 * load;
    }
    hand.lerp(V(0.04, 1.32, 0.17 + r * 0.14), slip);
    hand.lerp(
      V(
        clamp(distance - (body ? 0.24 : 0.298), 0.41, 1.035),
        1.59 - 0.035 * hook - 0.434 * body,
        r * (0.018 + 0.063 * body),
      ),
      near,
    );
    const arc = Math.sin(near * Math.PI);
    hand.z += r * arc * (front ? 0.019 : 0.226);
    if (!f.ground && !f.clinch) {
      if (!front) hand.y += arc * (body ? -0.146 : 0.077);
      // The free glove covers the temple as the striking shoulder comes through.
      hand.lerp(V(0.302, 1.57, 0.108 * r), front ? hook : jab);
      if (!front && hook)
        hand.z +=
          0.085 * Math.sin(Math.PI * clamp((u.t - u.h) / (u.d - u.h), 0, 1));
    }
    hand.lerp(
      V(
        Math.min(0.9, distance - 0.09),
        u?.technique === "sweep" ? 1.14 : 0.75,
        r * 0.19,
      ),
      shot,
    );
    hand.lerp(V(0.03, 1.21, r * 0.31), hit * 0.85);
    if (crumple) hand.lerp(V(0.34, 1.1, r * 0.16), Math.min(1, crumple));
    if (kick)
      hand.lerp(V(front ? 0.18 : -0.57, front ? 1.42 : 1.02, r * 0.23), A);
    if (yaw && (near || shot)) hand.applyAxisAngle(V(0, 1, 0), -yaw);
    if (f.clinch) {
      foot = V(r * 0.184 + (dominant ? -0.11 : 0.03), 0.065, r * 0.205);
      if (!front) foot.lerp(V(-0.04, 0.65, -0.092), throwKnee);
      knee = joint(thigh, foot, 0.447, V(1, 0.22, r * 0.36));
      if (!front) knee.lerp(V(0.34, 1.044, -0.018), throwKnee);
      hand = V(dominant ? 0.52 : 0.411, front ? 1.433 : 1.248, r * 0.19);
      hand.lerp(V(0.225, 1.5, r * 0.123), guard);
      if (front) hand.lerp(V(0.292, 1.491, -0.06), jab);
      if (!front) hand.lerp(V(0.353, 1.12, -0.08), body);
      hand.y -= effort * (m?.kind === "throw" ? 0.62 : 0.17);
    }
    if (top) {
      const cross = level === 1 && front;
      const spread = level === 2 || cross ? 0.275 : 0.165;
      knee = V(hip.x + 0.153, 0.109 + 0.05 * effort, r * spread);
      foot = V(hip.x - 0.234, 0.071, r * (spread + 0.055));
      if (
        m?.kind === "pass" &&
        ((level === 0 && front) || (level === 1 && !front))
      ) {
        knee.z += r * move * 0.19;
        knee.y += move * 0.17;
        foot.z += r * move * 0.16;
      }
      hand = V(0.982, 0.24, r * 0.271);
      hand.lerp(
        V(chest.x + 0.17, chest.y + 0.148, r * 0.185),
        Math.max(guard, lift),
      );
      if ((front && k === "j") || (!front && (k === "k" || k === "o"))) {
        hand.y += motion.load * (front ? 0.48 : 0.64);
        hand.x -= 0.28 * motion.load;
      }
      hand.lerp(V(body ? 0.805 : 1.165, body ? 0.324 : 0.316, r * 0.05), near);
      if (lateralHold) {
        thigh.copy(hip).add(V(r * 0.104, 0, r * 0.028));
        knee.set(0.816 + r * 0.29, 0.097, 0.285 + 0.116 * move);
        foot.set(0.789 + r * 0.337, 0.069, 0.691);
        hand.lerp(
          V(front ? 1.26 : 0.724, 0.193, -0.243),
          1 - Math.max(near, guard, lift),
        );
      }
      if (pin && lateralHold)
        hand = V(front ? 1.332 : 1.027, 0.223 + 0.091 * brace, -0.322);
      else if (triangle)
        hand = V(
          front ? 0.684 : 0.759,
          0.397 + 0.135 * brace,
          front ? 0.26 : -0.173,
        );
      else if (pin)
        hand = kimura
          ? V(front ? 0.93 : 0.822, 0.303, front ? 0.36 : 0.27)
          : V(1.134, front ? 0.138 : 0.28, front ? -0.097 : 0.073);
    }
    if (down) {
      const trapped = level === 0 || (level === 1 && !front);
      knee = V(0.408, 0.49, r * 0.246);
      foot = V(0.76, 0.067, r * 0.212);
      if (trapped) {
        knee = V(0.086, 0.46, r * 0.297);
        foot = V(0.462, 0.536 + r * 0.04, -r * 0.037);
      }
      if (level === 1) {
        knee = V(0.3, front ? 0.351 : 0.465, front ? 0.31 : 0.022);
        foot = V(0.649, front ? 0.19 : 0.27, front ? 0.071 : 0.28);
      }
      if (bridge) knee.z += r * 0.09 * bridge;
      hand = V(-0.136, 0.562, r * 0.174);
      hand.lerp(V(-0.484, 0.336, r * 0.104), guard);
      hand.lerp(V(-0.226, body ? 0.576 : 0.812, r * 0.078), near);
      if (hipEscape) {
        knee.x -= 0.23 * hipEscape;
        knee.z -= 0.112 * hipEscape;
        hand.x -= 0.16 * hipEscape;
      }
      if (triangle) {
        knee = V(front ? -0.201 : -0.109, front ? 0.512 : 0.548, r * 0.231);
        foot = V(front ? -0.167 : -0.243, front ? 0.678 : 0.608, -r * 0.102);
        hand = V(-0.247, 0.624 - 0.072 * brace, r * 0.137);
      } else if (pin && lateralHold) {
        hand = front
          ? V(-0.672, 0.213 + 0.091 * brace, 0.322)
          : V(-0.341, 0.443 + 0.057 * brace, -0.245);
      } else if (pin) {
        if (kimura && !front) hand = V(-0.257, 0.302, -0.362);
        else if (!kimura && front) hand = V(-0.601, 0.272, -0.068);
        else hand = V(-0.428, 0.423 + 0.05 * Math.sin(t * 19), r * 0.158);
      }
    }
    if (atRest && !arriving) {
      shoulder.y -= 0.036;
      shoulder.z *= 0.94;
      hand.set(0.17, 0.796, r * 0.302);
    }
    if (out && !loser && !f.ground) {
      const progress = clamp((1.36 - f.delay) / 0.88, 0, 1);
      const blend = progress * progress * (3 - 2 * progress);
      const pump = Math.sin(progress * Math.PI * 3) * 0.06;
      const style = p.p.look?.victory || 0;
      const target =
        style === 1
          ? front
            ? V(0.14, 2.025 + pump, 0.31)
            : V(0.22, 0.96, -0.29)
          : style === 2
            ? front
              ? V(0.285, 1.345 + 0.03 * Math.sin(progress * 12), -0.096)
              : V(0.16, 0.88, -0.32)
            : style === 4
              ? front
                ? V(0.079, 1.63, 0.163)
                : V(0.105, 1.79, -0.56)
              : style === 5
                ? V(0.35 + 0.053 * r, 1.5 + 0.05 * r, -0.143 * r)
                : style === 6
                  ? V(0.318, 1.46 + 0.47 * progress, r * 0.082)
                  : style === 3
                    ? V(0.15, 1.58 + pump, r * 0.822)
                    : V(0.08, 2.04, r * 0.39);
      hand.lerp(target, blend);
    }
    if (arriving) {
      hand.set(
        0.147 - 0.22 * r * Math.sin(gait) * stride,
        0.87 + 0.06 * Math.sin(gait) ** 2,
        r * 0.292,
      );
      hand.lerp(
        entrance === 1
          ? V(front ? 0.375 : 0.248, 1.56 + 0.04 * r, 0.133 * r)
          : entrance === 2
            ? V(0.138, 1.51, 0.809 * r)
            : entrance === 3
              ? front
                ? V(0.264, 1.323, -0.069)
                : V(0.176, 0.907, -0.277)
              : front || p.p.style === 4
                ? V(0.155, 1.98, 0.342 * r)
                : V(0.29, 1.33, 0.105 * r),
        salute,
      );
    }
    let elbow = joint(
      shoulder,
      hand,
      0.35 - (standing && front ? 0.029 * jab : 0),
      V(
        -0.36 + 0.24 * jab,
        -1 + (!front ? hook * 0.93 : 0),
        r * (0.45 + hook - 0.26 * jab),
      ),
    );
    if (down && kimura && !front) elbow = V(-0.473, 0.165, -0.401);
    if (top && pin && level === 2 && front) elbow = V(1.226, 0.154, 0.174);
    if (down && pin && lateralHold && front)
      elbow = V(-0.355, 0.159 + 0.097 * brace, 0.404);
    if (pin && !triangle && !lateralHold && down && (kimura ? front : !front))
      hand.y += 0.115 * brace;
    legs.push({
      thigh,
      knee,
      foot,
      r,
      pitch: arriving || f.ground || f.clinch || kick ? 0 : -0.23 * pace * lift,
    });
    arms.push({ shoulder, elbow, hand, r });
  }
  // Pose from the recorded clock, including when seeking backwards in a replay.
  // Hips land first, then the shoulders and finally the trailing gloves.
  if (landing && fall > 0) {
    const { wall, zone, drift, power = 0.8, sweep = 0 } = landing;
    const spinOut = sweep * power * (wall ? 0.32 : 1);
    const curve = (x) => {
      x = clamp(x, 0, 1);
      return x * x * (3 - 2 * x);
    };
    const fold = zone === "body",
      buckle = zone === "leg";
    const side = drift < 0 ? -1 : 1;
    const curl = fold && !wall ? curve((fall - 0.42) / 0.58) : 0;
    const lean =
      (fold ? 1.12 : buckle ? 0.42 : 0.1 + spinOut * 0.38) *
      side *
      curve((fall - 0.37) / 0.63);
    // A kick carries the shoulders sideways before the pelvis drops.
    const recoil = Math.sin(Math.PI * curve(fall / 0.62));
    const sink = curve(
        Math.pow(
          fall / (buckle ? 0.69 : wall ? 0.91 : 0.82),
          1 + 0.31 * spinOut,
        ),
      ),
      settle = curve((fall - 0.22) / 0.78);
    const rebound = clamp((1.55 - f.delay - landing.duration) / 0.2, 0, 1);
    const bounce =
      (fold ? 0.012 : 0.021 + power * 0.012) *
      Math.sin(Math.PI * rebound) *
      (1 - rebound * 0.45) *
      (wall ? 0.4 : 1);
    const slide = wall ? 0.065 * Math.sin(Math.PI * curve(fall / 0.75)) : 0;
    const bow = Math.sin(Math.PI * fall);
    const angle =
      (wall ? 0.36 : 1.56) * settle +
      0.21 * spinOut * recoil -
      0.07 * curl -
      (fold ? 0.84 : buckle ? 0.31 : 0.04) * bow;
    const base = V(
      (wall ? -0.12 : fold ? -0.24 : -0.39) * sink,
      0.133 + bounce * 0.2 + slide,
      drift * sink * 0.52 + side * 0.095 * spinOut * sink,
    );
    hip.lerp(base, sink);
    const spine = V(
      -Math.sin(angle),
      Math.cos(angle),
      drift * bow +
        0.42 * side * curl +
        side * spinOut * (0.22 * recoil + 0.24 * settle),
    ).normalize();
    chest.lerp(hip.clone().addScaledVector(spine, 0.53), curve(fall * 4));
    chest.y += bounce;
    neck.lerp(chest.clone().addScaledVector(spine, 0.109), curve(fall * 4));
    head.lerp(neck.clone().addScaledVector(spine, 0.108), curve(fall * 4));
    head.y = Math.max(0.126, head.y + bounce);
    head.z += side * (0.045 * curl + 0.048 * spinOut * recoil);
    // Secondary movement after contact decays before the result screen.
    const after = clamp((1.55 - f.delay - landing.duration) / 0.37, 0, 1);
    const release = Math.sin(2 * Math.PI * after) * (1 - after) ** 2 * power;
    head.z += side * 0.023 * release;
    const rollAxis = V(
      Math.cos(angle) * Math.sin(lean),
      Math.sin(angle) * Math.sin(lean),
      Math.cos(lean),
    );
    twist = twist * (1 - settle) + lean;
    for (const { thigh, knee, foot, r } of legs) {
      const blend = curve(fall * 3);
      thigh.lerp(hip.clone().addScaledVector(rollAxis, r * 0.098), blend);
      foot.lerp(
        V(
          base.x +
            (fold
              ? 0.39 + r * 0.08
              : buckle
                ? r === 1
                  ? 0.36
                  : 0.74
                : r === 1
                  ? 0.79
                  : 0.61),
          0.077,
          base.z + r * 0.218 - side * 0.13 * curl,
        ),
        curve((fall - (r === 1 ? 0.16 : 0)) / 0.84),
      );
      foot.y += 0.094 * bow * (r === 1 ? 0.4 : 1);
      if (r === -side)
        foot.y +=
          0.135 * spinOut * Math.sin(Math.PI * curve((fall - 0.29) / 0.71));
      foot.y +=
        (buckle && r === 1 ? 0.14 : 0.042) *
        Math.sin(Math.PI * curve((fall - 0.48) / 0.52));
      foot.y += bounce * (r === 1 ? 1.4 : 0.3);
      knee.lerp(
        joint(
          thigh,
          foot,
          0.448,
          V(0.68, 1, fold ? -side * 1.7 : r * (buckle ? 1.32 : 0.49)),
        ),
        blend,
      );
    }
    for (const { shoulder, elbow, hand, r } of arms) {
      shoulder.lerp(
        chest.clone().addScaledVector(rollAxis, 0.197 * r),
        curve(fall * 4),
      );
      shoulder.y = Math.max(0.086, shoulder.y);
      const reach = wall
        ? V(0.204, 0.091, r * 0.403)
        : V(base.x - 0.165, 0.099, r * 0.59 + base.z);
      if (fold)
        reach.set(
          base.x - 0.06,
          wall ? 0.29 : 0.24,
          base.z - side * 0.13 + r * 0.154,
        );
      if (!wall && !fold) {
        reach.x += r * side * 0.17 * spinOut;
        reach.z += side * 0.07 * spinOut;
      }
      const lag = r === side ? 0.135 : 0.035;
      hand.lerp(reach, curve((fall - lag) / (1 - lag)));
      hand.y += bounce * (r === side ? 1.7 : 0.6);
      hand.y += Math.max(0, release) * 0.047 * (r === side ? 1 : 0.4);
      hand.z += r * 0.16 * spinOut * bow;
      const axis = hand.clone().sub(shoulder);
      if (axis.length() > 0.68) hand.copy(shoulder).add(axis.setLength(0.68));
      elbow.lerp(
        joint(shoulder, hand, 0.35, V(0.42, -0.57, r * 0.75)),
        curve(fall * 3),
      );
      elbow.y = Math.max(0.078, elbow.y);
    }
  }
  const points = [
    hip,
    chest,
    neck,
    head,
    ...legs.flatMap((l) => [l.thigh, l.knee, l.foot]),
    ...arms.flatMap((l) => [l.shoulder, l.elbow, l.hand]),
  ];
  for (let a of points) {
    a.x = p.x + a.x * s;
    a.z *= s;
  }
  const tilt = down
    ? 1.4
    : top
      ? -0.94 - 0.29 * pin
      : fall * (landing?.wall ? 0.49 : 1.55) -
        0.14 +
        hit * 0.32 -
        0.34 * crumple -
        0.28 * slip -
        0.083 * jab -
        0.049 * hook;
  return {
    hip,
    chest,
    neck,
    head,
    legs,
    arms,
    twist,
    turn:
      lateralHold && top
        ? 1.18
        : arriving
          ? 0.28 * Math.sin(progress * 6)
          : R.turn +
            (landing?.drift || 0) * fall * (landing?.zone === "body" ? 3 : 1),
    pivot: kick ? motion.rotate : 0,
    toe: kick ? (high ? 0.37 : -0.4) * A - 0.32 * motion.chamber : 0,
    pelvis: standing
      ? 0.041 * sway +
        0.16 * jab -
        0.53 * hook -
        (kick ? 0.56 * motion.rotate : 0) +
        pivotLead * (k === "j" ? 0.16 : kick ? 0 : -0.53)
      : 0,
    fall,
    down,
    top,
    s,
    tilt: arriving
      ? -0.06 +
        (entrance === 3 ? -0.285 : entrance === 1 ? -0.076 : 0.19) * salute
      : atRest
        ? -0.018
        : tilt,
  };
}
const skinColors = [
  0xc17b50, 0x75412b, 0xd19361, 0xe3a67e, 0xc88961, 0x9f613d, 0x754331,
  0xdd9c76, 0xb77246, 0xd39571, 0xbb744b, 0x643423, 0xdc9871, 0x84472d,
  0xe3ab7e, 0xe8a984,
];
// Fixed, tileable surface maps. Red holds height and green holds roughness.
// Generated once per arena, independent of the random stream used for fights.
function fightSurface(T, repeats, weave) {
  const size = 128, bytes = new Uint8Array(size * size * 4);
  let seed = 420;
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = seed / 4294967296 - 0.5;
      const thread = weave ? Math.sin(Math.PI * x / 2) * Math.cos(Math.PI * y / 2) : 0;
      bytes[i] = 128 + 95 * grain + 49 * thread;
      bytes[i+1] = 215 + 52 * grain - 12 * thread;
      bytes[i+2] = 255;
      bytes[i+3] = 255;
    }
  }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeats, repeats);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// One small equirectangular light probe, filtered by Three for different finishes.
// Only the lighting is reflected. No extra scene/camera render per frame.
function fightProbe(T, spec) {
  const w = 256, h = 128, bytes = new Uint8Array(w*h*4);
  const a = new T.Color(spec.accent), b = new T.Color(spec.secondary);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i+=4) {
      const row = y/h, col = x%32;
      const lamp = row > .66 && row < .72 && col > 4 && col < 27;
      const strip = row > .485 && row < .514;
      const c = x%64 < 32 ? a : b;
      const room = row < .43 ? 46 : 10;
      bytes[i] = lamp ? 255 : strip ? 230*c.r : room;
      bytes[i+1] = lamp ? 251 : strip ? 230*c.g : room+2;
      bytes[i+2] = lamp ? 247 : strip ? 230*c.b : room+7;
      bytes[i+3] = 255;
    }
  }
  const probe = new T.DataTexture(bytes, w, h);
  probe.mapping = T.EquirectangularReflectionMapping;
  probe.magFilter = probe.minFilter = T.LinearFilter;
  probe.needsUpdate = true;
  return probe;
}
function buildArena(f, mount = view, sharedRenderer = null) {
  const preview = !!f.studio;
  const T = THREE,
    renderer = sharedRenderer || makeRenderer(f),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.05, 60);
  mount.replaceChildren(renderer.domElement);
  const spec = f.spec || arenaTheme(f.o),
    audience = !preview && stands(f, mount, renderer.domElement, spec);
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    Y = vec(0, 1, 0),
    axis = vec(),
    mats = [],
    textures = [];
  const mat = (color, spec = 0x1b1716, shine = 28) =>
      new T.MeshPhongMaterial({
        color,
        specular: spec,
        shininess: shine,
        side: T.DoubleSide,
      }),
    basic = (color, extra = {}) => new T.MeshBasicMaterial({ color, ...extra }),
    ballGeo = new T.SphereGeometry(1, 18, 14),
    boxGeo = new T.BoxGeometry(1, 1, 1),
    planeGeo = new T.PlaneGeometry(1, 1);
  function mesh(parent, g, m, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
    let o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    parent.add(o);
    return o;
  }
  const ball = (parent, m, ...a) => mesh(parent, ballGeo, m, ...a),
    box = (parent, m, ...a) => mesh(parent, boxGeo, m, ...a);
  function group(parent) {
    let o = new T.Group();
    parent.add(o);
    return o;
  }
  function path(profile, sides = 22, focus = 0) {
    let v = [],
      tri = [],
      uv = [];
    profile.forEach(([y, x, z = x, dx = 0], j) => {
      for (let i = 0; i <= sides; i++) {
        let a = (2 * Math.PI * i) / sides;
        // Allocate more of the facial mesh to the eyes, mouth and nose.
        a -= focus * Math.sin(a);
        v.push(x * Math.cos(a) + dx, y, z * Math.sin(a));
        uv.push(i / sides, j / (profile.length - 1));
        if (j && i) {
          let l = j * (sides + 1) + i;
          tri.push(l - sides - 2, l - 1, l, l - sides - 2, l, l - sides - 1);
        }
      }
    });
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(tri);
    g.computeVertexNormals();
    return g;
  }
  function part(parent, m, p) {
    return mesh(parent, path(p), m);
  }
  function link(o, a, b) {
    o.position.copy(a);
    axis.subVectors(b, a);
    o.scale.y = axis.length();
    o.quaternion.setFromUnitVectors(Y, axis.normalize());
  }
  function tex(w, h, paint) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
    let t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities?.getMaxAnisotropy() || 1);
    textures.push(t);
    return t;
  }
  const rich = renderer.isWebGLRenderer && data.quality > 0;
  let grain, weave, rig, haze, glow;
  if (renderer.isWebGLRenderer) {
    renderer.toneMapping = rich ? T.ACESFilmicToneMapping : T.NoToneMapping;
    renderer.toneMappingExposure = rich ? 1.06 : 1;
  }
  if (rich) {
    grain = fightSurface(T, 2, false);
    weave = fightSurface(T, 14, true);
    scene.environment = fightProbe(T, spec);
    textures.push(grain, weave, scene.environment);
  }
  const finish = (color, roughness, map, bumpScale, envMapIntensity) =>
    new T.MeshStandardMaterial({
      color, roughness, roughnessMap: map, envMapIntensity,
      bumpMap: bumpScale ? map : null, bumpScale, side: T.DoubleSide,
    });
  if (rich && !preview) {
    rig = group(scene);
    // Eight banks share three draws. Halos and tapered light shafts use
    // additive alpha falloff instead of full-screen passes on mobile.
    const halo = tex(128, 128, g => {
      const r = g.createRadialGradient(64,64,0,64,64,64);
      r.addColorStop(0,"#ffffffed");
      r.addColorStop(.21,"#ffffff70");
      r.addColorStop(.52,"#ffffff23");
      r.addColorStop(1,"#ffffff00");
      g.fillStyle=r;
      g.fillRect(0,0,128,128);
    });
    const shaft = tex(64,128,g => {
      for(let y=0;y<128;y++){
        const t=y/128, radius=5+27*t;
        const r=g.createLinearGradient(32-radius,0,32+radius,0);
        r.addColorStop(0,"#ffffff00");
        r.addColorStop(.5,"#ffffff");
        r.addColorStop(1,"#ffffff00");
        g.fillStyle=r;
        g.globalAlpha=(1-t)**1.4;
        g.fillRect(0,y,64,1);
      }
    });
    const lightMap = map => basic(0xffffff,{
      map, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      toneMapped:false, side:T.FrontSide,
    });
    const perBank = data.quality === 2 ? 18 : 10;
    const lamps = new T.InstancedMesh(boxGeo, basic(0xffffff,{toneMapped:false}), 8*perBank);
    glow = new T.InstancedMesh(planeGeo, lightMap(halo),8);
    haze = new T.InstancedMesh(planeGeo, lightMap(shaft),16);
    lamps.name="LED"; glow.name="Bloom"; haze.name="Beams";
    rig.add(lamps,glow,haze);
    const anchor=new T.Object3D(), item=new T.Object3D();
    anchor.add(item);
    const place=(batch,id,x,y,z,w,h,d,c,tilt=0)=>{
      item.position.set(x,y,z);
      item.scale.set(w,h,d);
      item.rotation.z=tilt;
      item.updateWorldMatrix(true,false);
      batch.setMatrixAt(id,item.matrixWorld);
      batch.setColorAt(id,c);
    };
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      anchor.rotation.y=a;
      anchor.position.set(-6.3*Math.sin(a),2.43,-6.3*Math.cos(a));
      const c = new T.Color(i%2 ? spec.accent : spec.secondary);
      const white = c.clone().lerp(new T.Color(0xffffff),.76);
      for(let j=0;j<perBank;j++){
        place(lamps,i*perBank+j,((j>>1)-(perBank/2-1)/2)*.24,
          .092*(j%2),0,.19,.055,.035,j%2?white:c);
      }
      place(glow,i,0,.05,.04,3.8,1.22,1,c);
      for(let j=0;j<2;j++){
        const dir=2*j-1;
        place(haze,i*2+j,dir*.87,-1.07,.08,1.76,2.4,1,j?white:c,dir*.32);
      }
    }
  }
  const ink = mat(0x141519),
    white = basic(0xe4e5e6);
  const walls = [];
  if (!preview) {
    const ground = tex(1536, 1536, (g, w, h) => {
      let r = g.createRadialGradient(768, 768, 150, 768, 768, 840);
      r.addColorStop(0, "#e1e3e4");
      r.addColorStop(1, spec.edge);
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60000; i++) {
        g.fillStyle = "rgba(20,25,30," + Math.random() * 0.065 + ")";
        g.fillRect(rand(w), rand(h), 3, 2);
      }
      g.translate(768, 768);
      arenaEmblem(g, spec, 1);
      g.textAlign = "center";
      g.fillStyle = "#24282b";
      g.save();
      g.transform(1, 0, -0.17, 1, 0, 0);
      g.font = "150px OS";
      g.fillText("BREAKPOINT", 0, 55, 820);
      g.restore();
      g.font = "44px OS";
      g.fillText("C V G    /    M M A", 0, 134);
      g.strokeStyle = "#282c30";
      g.lineWidth = 7;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        let a = ((i + 0.5) * Math.PI) / 4;
        g.lineTo(655 * Math.cos(a), 655 * Math.sin(a));
      }
      g.closePath();
      g.stroke();
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = "#202326";
        g.font = "68px BC";
        g.fillText(f.o.n.toUpperCase(), 0, 510, 550);
        g.fillStyle = i % 2 ? spec.secondary : spec.accent;
        g.fillRect(-170, 530, 340, 9);
      }
    });
    const floor = mesh(
      scene,
      new T.CircleGeometry(4.4, 8, Math.PI / 8),
      rich ? Object.assign(finish(0xd6d8de,.88,weave,.0018,.31),{map:ground}) : basic(0xffffff, { map: ground }),
    );
    floor.rotation.x = -Math.PI / 2;
    const fence = tex(64, 64, (g) => {
      g.strokeStyle = "#15171c";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(64, 64);
      g.moveTo(0, 64);
      g.lineTo(64, 0);
      g.stroke();
    });
    fence.wrapS = fence.wrapT = T.RepeatWrapping;
    fence.repeat.set(28, 16);
    const net = basic(0xffffff, {
        map: fence,
        transparent: true,
        opacity: 0.66,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      postMat = basic(0xffffff, {
        map: tex(1024, 64, (g) => {
          g.fillStyle = spec.rail;
          g.fillRect(0, 0, 1024, 64);
          g.fillStyle = "#efefef";
          g.font = "42px BC";
          g.textAlign = "center";
          g.fillText(f.o.n.toUpperCase(), 512, 47, 780);
          g.fillStyle = spec.secondary;
          g.fillText("///", 68, 46);
          g.fillText("///", 956, 46);
        }),
      });
    const padding = rich ? finish(spec.rail,.58,grain,.002,1.35) : basic(spec.rail),
      strip = basic(spec.accent);
    for (let i = 0; i < 8; i++) {
      let a = (Math.PI * i) / 4,
        w = group(scene);
      walls.push(w);
      w.rotation.y = a;
      w.position.set(-Math.sin(a) * 4.06, 0, -Math.cos(a) * 4.06);
      mesh(w, planeGeo, net, 0, 1, 0, 3.38, 1.93);
      box(w, ink, 0, 1.97, 0, 3.42, 0.106, 0.114);
      mesh(w, planeGeo, postMat, 0, 1.971, 0.059, 3.38, 0.107);
      box(w, strip, 0, 0.15, 0, 3.42, 0.022, 0.12);
      box(w, padding, 0, 0.07, 0, 3.42, 0.14, 0.12);
      box(w, padding, 1.678, 1, 0, 0.18 + spec.style * 0.025, 2.05, 0.17);
      let post = mesh(w, planeGeo, postMat, 1.675, 1, 0.09, 1.9, 0.15);
      post.rotation.z = 1.57;
    }
  }
  const shade = tex(128, 128, (g) => {
    let grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#080914cc");
    grad.addColorStop(1, "#08091400");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  function shadow(w, h, o) {
    let sh = mesh(
      scene,
      planeGeo,
      basic(0xffffff, {
        map: shade,
        transparent: true,
        opacity: o,
        depthWrite: false,
      }),
      0,
      0.01,
      0,
      w,
      h,
    );
    sh.rotation.x = -Math.PI / 2;
    return sh;
  }
  scene.add(new T.HemisphereLight(0xfffaff, 0x79849b, 0.92));
  for (let [x, y, z, col, p] of [
    [-3, 6, 3, 0xffeee0, 1.87],
    [1, 3, -4, 0xb7deff, 3.7],
    [4, 2, 2, 0xffeadf, 0.75],
  ]) {
    let light = new T.DirectionalLight(col, p);
    light.position.set(x, y, z);
    scene.add(light);
  }
  // Tint only the impacted patch of skin, following its local coordinates.
  // Bake the undamaged skin once. Replay can then seek in either direction
  // without painting cumulative bruises over a beard or a muscle crease.
  function bruise(mesh, key, center, radius, updates, pigment) {
    const geometry = mesh.geometry,
      pos = geometry.getAttribute("position");
    let weights = [],
      base = new Float32Array(pos.count * 3),
      colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const dz =
        key === "headDamage"
          ? Math.abs(pos.getZ(i)) - Math.abs(center[2])
          : pos.getZ(i) - center[2];
      const d =
        ((pos.getX(i) - center[0]) / radius[0]) ** 2 +
        ((pos.getY(i) - center[1]) / radius[1]) ** 2 +
        (dz / radius[2]) ** 2;
      weights.push(Math.exp(-d));
      const tone = pigment
        ? pigment(pos.getX(i), pos.getY(i), Math.abs(pos.getZ(i)))
        : [1, 1, 1];
      base.set(tone, 3 * i);
    }
    geometry.setAttribute("color", colors);
    mesh.material = mesh.material.clone();
    mesh.material.vertexColors = true;
    let lastDamage = -1,
      lastLeft = -1,
      lastRight = -1;
    updates.push((p) => {
      if (
        p[key] === lastDamage &&
        (key !== "headDamage" ||
          (lastLeft === p.leftEye && lastRight === p.rightEye))
      )
        return;
      lastLeft = p.leftEye;
      lastRight = p.rightEye;
      lastDamage = p[key];
      const intensity = 1 - Math.exp(-p[key] / 18);
      for (let i = 0; i < pos.count; i++) {
        const fraction =
          key === "headDamage" && (p.leftEye || p.rightEye)
            ? 0.18 + 0.82 * clamp(eyeLoad(p, Math.sign(pos.getZ(i))) / 32, 0, 1)
            : 1;
        const w = weights[i] * intensity * fraction;
        colors.setXYZ(
          i,
          base[i * 3] * (1 - 0.49 * w),
          base[i * 3 + 1] * (1 - 0.94 * w),
          base[i * 3 + 2] * (1 - 0.23 * w),
        );
      }
      colors.needsUpdate = true;
    });
  }
  // One strip of skin from the deltoid to the glove, or thigh to ankle.
  // Transport the cross-section down the limb without twisting at the joint.
  function sleeve(isArm, skin, mass, front, s, updates, tattoo = 0) {
    let profile = isArm
      ? [
          [-0.28, 0],
          [-0.23, 0.052],
          [-0.14, 0.081],
          [0, 0.094],
          [0.12, 0.099],
          [0.23, 0.094],
          [0.31, 0.083],
          [0.39, 0.077],
          [0.52, 0.079],
          [0.63, 0.075],
          [0.71, 0.069],
          [0.77, 0.06],
          [0.87, 0.052],
          [0.955, 0.054],
          [1, 0.055],
          [1.045, 0.056],
          [1.12, 0.061],
          [1.24, 0.066],
          [1.38, 0.059],
          [1.55, 0.049],
          [1.74, 0.041],
          [1.89, 0.038],
          [2, 0.037],
        ]
      : [
          [0.25, 0.102],
          [0.42, 0.111],
          [0.54, 0.105],
          [0.67, 0.099],
          [0.77, 0.088],
          [0.87, 0.071],
          [0.95, 0.067],
          [1, 0.067],
          [1.04, 0.065],
          [1.12, 0.06],
          [1.26, 0.068],
          [1.36, 0.072],
          [1.51, 0.058],
          [1.68, 0.041],
          [1.86, 0.034],
          [1.95, 0.04],
          [2.05, 0.037],
        ];
    // Subdivide only inked arms. Pigment uses the undeformed coordinates
    // and follows each vertex through elbow bends, throws and replay.
    if (tattoo) {
      const rings = [];
      for (let j = 0; j < profile.length - 1; j++) {
        const [h, r] = profile[j],
          [next, end] = profile[j + 1];
        const steps = h < 0.87 || tattoo === 3 ? Math.ceil((next - h) * 30) : 1;
        for (let i = 0; i < steps; i++)
          rings.push([
            h + ((next - h) * i) / steps,
            r + ((end - r) * i) / steps,
          ]);
      }
      rings.push(profile.at(-1));
      profile = rings;
    }
    const sides = tattoo
        ? [16, 28, 36][data.quality]
        : [10, 16, 22][data.quality],
      g = path(profile, sides),
      obj = mesh(scene, g, skin);
    if (tattoo) {
      const colors = [];
      for (const [h] of profile)
        for (let i = 0; i <= sides; i++) {
          const wave = Math.abs(2 * (((i / sides) * 3) % 1) - 1);
          const bands = (h > 0.26 && h < 0.41) || (h > 0.49 && h < 0.56);
          const arrow = (h + 0.14 * wave) % 0.29 < 0.14;
          const inked =
            tattoo === 1
              ? bands
              : tattoo === 2
                ? h > 0.08 && h < 0.82 && arrow
                : (h > -0.06 && h < 0.86 && (arrow || h < 0.04 || h > 0.75)) ||
                  (h > 1.09 &&
                    h < 1.78 &&
                    (h < 1.2 ||
                      h > 1.64 ||
                      Math.cos(h * 28 + (6 * Math.PI * i) / sides) > 0.02));
          colors.push(...(inked ? [0.085, 0.14, 0.21] : [1, 1, 1]));
        }
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      obj.material = skin.clone();
      obj.material.vertexColors = true;
    }
    obj.frustumCulled = false;
    obj.name = isArm ? "armSurface" : "legSurface";
    if (!isArm && front)
      bruise(
        obj,
        "legDamage",
        [0.029, 0.77, s * 0.078],
        [0.093, 0.17, 0.081],
        updates,
      );
    const pos = g.attributes.position,
      rest = pos.array.slice();
    pos.setUsage(T.DynamicDrawUsage);
    // The muscle bulge follows the direction of flexion as the limb bends.
    const bulge = (h, m, r) => Math.exp(-(((h - m) / r) ** 2));
    const anatomy = profile.map(([h]) => ({
      bend: isArm ? 0.014 * bulge(h, 0.54, 0.18) : 0.009 * bulge(h, 1.31, 0.2),
      span: isArm ? 0.105 * bulge(h, 0.55, 0.18) : 0.04 * bulge(h, 0.59, 0.22),
      offset: isArm
        ? -0.006 * bulge(h, 0.33, 0.2) + 0.005 * bulge(h, 1.31, 0.23)
        : -0.012 * bulge(h, 0.6, 0.23) + 0.01 * bulge(h, 1.31, 0.22),
    }));
    const first = vec(),
      second = vec(),
      center = vec(),
      x = vec(),
      z = vec(),
      base = vec(),
      rot = new T.Quaternion(),
      bend = new T.Quaternion();
    return (a, b, c, angle) => {
      first.subVectors(b, a).normalize();
      second.subVectors(c, b).normalize();
      base.set(-Math.sin(angle), 0, Math.cos(angle));
      if (Math.abs(base.dot(first)) > 0.96)
        base.set(Math.cos(angle), 0, Math.sin(angle));
      base.addScaledVector(first, -first.dot(base)).normalize();
      bend.setFromUnitVectors(first, second);
      const flex = clamp(1 - first.dot(second), 0, 2);
      const innerX = x.crossVectors(first, base).dot(second),
        innerZ = base.dot(second);
      const scale = 1 / Math.max(0.32, Math.hypot(innerX, innerZ));
      for (let j = 0; j < profile.length; j++) {
        const h = profile[j][0];
        const w = clamp((h - 0.8) / 0.4, 0, 1);
        rot.identity().slerp(bend, w * w * (3 - 2 * w));
        x.crossVectors(first, base).applyQuaternion(rot);
        z.copy(base).applyQuaternion(rot);
        if (h <= 1) center.copy(a).lerp(b, h);
        else center.copy(b).lerp(c, h - 1);
        // Round the elbow and kneecap across the joint rather than pinching it.
        if (h > 0.8 && h < 1.2) {
          const ease = (1 - Math.abs(1 - h) * 5) ** 2 * 0.013;
          center.addScaledVector(first, -ease).addScaledVector(second, ease);
        }
        const shape = anatomy[j];
        const shaping = 1 + shape.span * flex;
        const offset = mass * scale * (shape.offset + shape.bend * flex);
        center
          .addScaledVector(x, offset * innerX)
          .addScaledVector(z, offset * innerZ);
        const fold = 1 - 0.11 * flex * Math.max(0, 1 - Math.abs(1 - h) * 6);
        for (let i = 0; i <= sides; i++) {
          const index = j * (sides + 1) + i;
          const dx = rest[index * 3] * mass * shaping * fold,
            dz = rest[index * 3 + 2] * mass * (1 + 0.28 * shape.span * flex);
          pos.setXYZ(
            index,
            center.x + dx * x.x + dz * z.x,
            center.y + dx * x.y + dz * z.y,
            center.z + dx * x.z + dz * z.z,
          );
        }
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      weldSeam(g, sides);
      if (isArm) {
        const normal = g.attributes.normal;
        for (let i = 0; i <= sides; i++)
          normal.setXYZ(i, -first.x, -first.y, -first.z);
      }
    };
  }
  function weldSeam(g, sides) {
    const n = g.attributes.normal,
      v = vec(),
      end = vec();
    for (let i = 0; i < n.count; i += sides + 1) {
      v.fromBufferAttribute(n, i)
        .add(end.fromBufferAttribute(n, i + sides))
        .normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      n.setXYZ(i + sides, v.x, v.y, v.z);
    }
  }
  // Ballistic droplets are sampled from the hit time, so seeking is reversible.
  function makeSpray() {
    const drops = [],
      geo = new T.SphereGeometry(1, 5, 4);
    const glint = basic(0xe4f6ff);
    for (let i = 0; i < [5, 13, 20][data.quality]; i++) {
      const drop = mesh(scene, geo, glint);
      drop.name = "sweat";
      drops.push(drop);
    }
    return (p) => {
      const h = p.impact,
        t = h ? f.elapsed - h.at : 1;
      const active = h?.zone === "head" && !h.ground && t > 0 && t < 0.31;
      for (let i = 0; i < drops.length; i++) {
        const droplet = drops[i];
        droplet.visible = active && i < drops.length * h.strength;
        if (!droplet.visible) continue;
        const phi = i * 2.39996 + h.at * 0.49;
        const dx =
          p.s * (0.175 - t * (1.3 + Math.sin(phi * 4) * 0.73) * h.strength);
        const dz = p.s * (0.041 + t * (0.43 + 0.98 * Math.sin(phi)));
        const y =
          1.61 +
          0.05 * Math.cos(phi) +
          t * (0.89 + 0.87 * Math.cos(phi)) -
          4.9 * t * t;
        const ca = Math.cos(h.angle),
          sa = Math.sin(h.angle);
        droplet.position.set(
          h.x + dx * ca - dz * sa,
          y,
          h.z + dx * sa + dz * ca,
        );
        const radius = (0.004 + (0.003 * (i % 3)) / 2) * (1 - t / 0.31);
        droplet.scale.set(radius, radius * 0.78, radius);
      }
    };
  }
  const examFocus = vec(),
    koFocus = vec();
  function model(p) {
    const first = scene.children.length;
    let id = p.p.i,
      female = id >= 12,
      look = p.p.look || {},
      tone = look.tone ?? skinColors[id],
      skin = rich ? finish(tone,.78,grain,0,.63) : mat(tone, 0x38302c, 27),
      hair = mat(
        look.hairColor ??
          ([3, 15].includes(id) ? 0x9b683c : id === 7 ? 0x733923 : 0x1d1513),
      ),
      dark = mat(0x251712),
      trim = mat(look.trim ?? (p.s === 1 ? 0xc2f006 : 0x0ab5ed)),
      cloth = mat(look.kit ?? (p.s === 1 ? 0x191b22 : 0x134372)),
      glove = rich ? finish(look.gloves ?? 0x101217,.39,grain,.001,2.1) : mat(look.gloves ?? 0x101217, 0x585558, 23);
    let body = group(scene),
      head = group(scene),
      hips = group(scene),
      sh = shadow(1.7, 0.78, 0.71),
      limbs = [],
      updates = [];
    const spray = makeSpray();
    const build = clamp(
      0.91 +
        (f.division ?? weight) * 0.026 +
        (p.p.style === 2 ? 0.05 : 0) +
        (look.build || 0),
      0.83,
      1.22,
    );
    // The cervical spine turns independently when the torso leans on a kick.
    const neckBridge = part(scene, skin, [
      [-0.11, 0.041, 0.046],
      [0.13, 0.081, 0.079],
      [0.37, 0.071, 0.068],
      [0.61, 0.067, 0.065],
      [0.87, 0.064, 0.057],
      [1, 0, 0],
    ]);
    neckBridge.scale.x = neckBridge.scale.z = 0.55 + 0.45 * build;
    // One continuous surface for the ribs, chest and abdominal wall.
    const profile = [
      [0.015, 0.079, 0.098],
      [0.17, 0.102, 0.144],
      [0.39, 0.11, 0.158],
      [0.58, 0.121, 0.186],
      [0.78, 0.136, 0.221],
      [0.94, 0.118, 0.226],
      [1.02, 0.105, 0.177],
      [1.09, 0.088, 0.09],
      [1.14, 0.061, 0.062],
      [1.17, 0, 0],
    ];
    const rings = [profile[0]];
    const steps = data.quality === 0 ? 3 : 6;
    for (let i = 1; i < profile.length; i++)
      for (let j = 1; j <= steps; j++) {
        const row = profile[i].map(
          (v, k) => profile[i - 1][k] + ((v - profile[i - 1][k]) * j) / steps,
        );
        rings.push(row);
      }
    const sides = data.quality === 0 ? 28 : 48;
    const torso = mesh(body, path(rings, sides, 0.36), skin);
    const pos = torso.geometry.getAttribute("position");
    const bell = (v, width) => Math.exp(-((v / width) ** 2));
    const pecEdge = (y, z) =>
      bell(y - 0.677 - 3.1 * (z - 0.077) ** 2, 0.026) * bell(z - 0.091, 0.092);
    const midline = (y, z) => bell(z, 0.013) * bell(y - 0.579, 0.36);
    const abdominal = (y, z) => {
      let depth = 0;
      for (let j = 0; j < 3; j++)
        depth +=
          bell(y - 0.599 + 0.135 * j + 0.18 * z, 0.064) *
          bell(z - 0.045, 0.044);
      return depth;
    };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = Math.abs(pos.getZ(i));
      if (x < 0) {
        // Scapulae, lats and the shallow groove along the spine.
        const back = .014 * bell(y-.77,.14) * bell(z-.095,.062)
          + .011 * bell(y-.59,.18) * bell(z-.12,.056)
          - .008 * bell(z,.019) * bell(y-.65,.32);
        pos.setX(i,x-back*clamp(-x/.045,0,1));
        continue;
      }
      const rib = bell(y - 0.56 + z * 0.48, 0.067) * bell(z - 0.133, 0.038);
      const depth =
        (female ? 0.007 : 0.034) *
          bell(y - 0.811, 0.134) *
          bell(z - 0.088, 0.078) +
        (female ? 0.008 : 0.022) * abdominal(y, z) +
        0.013 * bell(y - 0.919, 0.042) * bell(z - 0.115, 0.085) -
        0.008 * pecEdge(y, z) -
        0.009 * midline(y, z) +
        0.012 * rib +
        0.012 * bell(y - 0.39, 0.197) * bell(z - 0.12, 0.035) +
        0.005 *
          bell(y - 0.53, 0.19) *
          bell(z - 0.132, 0.034) *
          Math.sin(61 * y + 31 * z) -
        0.005 * bell(y - 0.228, 0.027) * bell(z, 0.014);
      pos.setX(i, x + depth * clamp(x / 0.04, 0, 1));
    }
    bruise(
      torso,
      "bodyDamage",
      [0.07, 0.43, p.s * 0.125],
      [0.12, 0.175, 0.115],
      updates,
      (x, y, z) => {
        const shadow =
          x > 0
            ? 0.27 * pecEdge(y, z) +
              0.2 * midline(y, z) +
              0.15 * bell(z - 0.099, 0.017) * bell(y - 0.493, 0.18) +
              0.16 * bell(y - 0.228, 0.03) * bell(z, 0.014) -
              0.105 * abdominal(y, z)
            : 0.16 * bell(z, 0.02) * bell(y - 0.71, 0.34);
        const light =
          1 -
          shadow * clamp(Math.abs(x) / 0.048, 0, 1) -
          0.13 * bell(y - 1.11, 0.1);
        return [light, light, light];
      },
    );
    hips.scale.x = build;
    hips.scale.z = build;
    // A continuous trapezius, collarbone and back, without overlapping caps.
    const rib = torso.geometry.attributes.position;
    for (let i = 0; i < rib.count; i++) {
      const x = rib.getX(i),
        y = rib.getY(i),
        z = Math.abs(rib.getZ(i));
      const trap = bell(y - 1.026 + z * 0.35, 0.112) * bell(z - 0.105, 0.095);
      const lat = bell(y - 0.72, 0.245) * bell(z - 0.125, 0.075);
      const groove = bell(z, 0.021) * bell(y - 0.66, 0.34);
      const depth =
        x < 0
          ? -0.028 * trap - 0.033 * lat + 0.014 * groove
          : 0.012 * bell(y - 0.975 + z * 0.15, 0.032) * bell(z - 0.087, 0.066);
      rib.setX(i, x + depth * clamp(Math.abs(x) / 0.04, 0, 1));
    }
    torso.geometry.computeVertexNormals();
    weldSeam(torso.geometry, sides);
    part(hips, cloth, [
      [-0.155, 0.075, 0.137],
      [-0.117, 0.126, 0.184],
      [0.04, 0.138, 0.178],
      [0.096, 0.131, 0.17],
    ]);
    part(hips, ink, [
      [0.048, 0.14, 0.181],
      [0.099, 0.135, 0.174],
    ]);
    part(hips, trim, [
      [0.084, 0.14, 0.178],
      [0.094, 0.138, 0.177],
    ]);
    if (female) {
      // Continuous fabric from the elastic band up to the shoulder straps.
      const top = mesh(
        body,
        path(
          [
            [0.494, 0.133, 0.188, 0.003],
            [0.554, 0.141, 0.196, 0.006],
            [0.684, 0.155, 0.218, 0.017],
            [0.762, 0.159, 0.229, 0.016],
            [0.838, 0.152, 0.232, 0.014],
            [0.881, 0.147, 0.238, 0.012],
            [0.917, 0.145, 0.238, 0.011],
            [0.948, 0.137, 0.236, 0.006],
            [0.981, 0.129, 0.229, 0.003],
            [1.01, 0.108, 0.186, 0],
            [1.025, 0.087, 0.168, 0],
          ],
          48,
        ),
        cloth,
      );
      const fabric = top.geometry.attributes.position;
      for (let j = 0; j < fabric.count; j++) {
        const x = fabric.getX(j),
          y = fabric.getY(j),
          z = Math.abs(fabric.getZ(j));
        const w = clamp((y - 0.835) / 0.19, 0, 1);
        const collar = x > 0 ? 0.123 : 0.062;
        fabric.setY(j, y - w * collar * bell(z, 0.095));
        // Keep the back panel outside the sculpted lats and trapezius.
        const back =
          clamp(-x / 0.052, 0, 1) *
          (0.012 + 0.048 * bell(z - 0.12, 0.099)) *
          bell(y - 0.812, 0.269);
        fabric.setX(j, x + w * 0.014 * Math.sign(x) * bell(z, 0.088) - back);
      }
      top.geometry.computeVertexNormals();
      weldSeam(top.geometry, 48);
      part(body, ink, [
        [0.492, 0.135, 0.19, 0.003],
        [0.559, 0.144, 0.199, 0.006],
      ]);
      part(body, trim, [
        [0.504, 0.138, 0.195, 0.004],
        [0.519, 0.14, 0.196, 0.005],
      ]);
      for (const r of [-1, 1]) {
        part(body, cloth, [
          [0.854, 0.104, 0.039, -0.005],
          [0.924, 0.135, 0.038, -0.012],
          [1, 0.129, 0.037, -0.009],
          [1.034, 0.115, 0.036, -0.011],
          [1.068, 0.093, 0.033, -0.012],
          [1.091, 0.032, 0.029, -0.007],
          [1.094, 0, 0, -0.007],
        ]).position.z = 0.119 * r;
      }
    }
    const jaw = (female ? 0.89 : 0.98) + ((id % 5) - 2) * 0.04,
      cheek = 0.985 + (id % 3) * 0.021,
      beard = look.beard ?? [0, 1, 3, 4, 7, 11].includes(id),
      bridge = (female ? 0.87 : 1) + ((id % 4) - 1.5) * 0.065,
      faceSides = [36, 48, 64][data.quality];
    // Profile from the chin to the crown. The back of the skull stays rounded
    // while the front is shaped locally with paired orbital and cheek contours.
    const skull = [
      [-0.124, 0, 0, 0.068],
      [-0.12, 0.032, 0.033, 0.052],
      [-0.11, 0.055, 0.052 * jaw, 0.038],
      [-0.094, 0.073, 0.065 * jaw, 0.024],
      [-0.081, 0.084, 0.074 * jaw, 0.014],
      [-0.069, 0.092, 0.079 * jaw, 0.008],
      [-0.057, 0.098, 0.081 * jaw, 0.004],
      [-0.046, 0.102, 0.083 * jaw, 0.002],
      [-0.035, 0.104, 0.085 * cheek, 0],
      [-0.026, 0.106, 0.088 * cheek, -0.001],
      [-0.017, 0.107, 0.09 * cheek, -0.002],
      [-0.005, 0.108, 0.091, -0.003],
      [0.006, 0.109, 0.09, -0.004],
      [0.016, 0.109, 0.09, -0.004],
      [0.026, 0.11, 0.091, -0.004],
      [0.042, 0.11, 0.092, -0.005],
      [0.064, 0.106, 0.091, -0.006],
      [0.089, 0.096, 0.084, -0.008],
      [0.108, 0.081, 0.073, -0.009],
      [0.124, 0.057, 0.055, -0.01],
      [0.134, 0.032, 0.032, -0.011],
      [0.138, 0, 0, -0.011],
    ];
    const rows = [skull[0]];
    const count = [1, 2, 3][data.quality];
    for (let j = 1; j < skull.length; j++) {
      const n = j === 1 || j === skull.length - 1 ? 1 : count;
      for (let k = 1; k <= n; k++) {
        const a = skull[j - 1],
          b = skull[j];
        // Interpolate smoothly between skull rings, including the cheeks.
        const t = k / n;
        rows.push(
          b.map((v, i) => {
            if (!i || k === n) return a[i] + (v - a[i]) * t;
            const before = skull[j - 2][i],
              after = skull[j + 1][i];
            return (
              a[i] +
              t *
                (v -
                  before +
                  (2 * before - 5 * a[i] + 4 * v - after) * t +
                  (-before + 3 * a[i] - 3 * v + after) * t * t) *
                0.5
            );
          }),
        );
      }
    }
    const face = mesh(head, path(rows, faceSides, 0.67), skin);
    const skinPos = face.geometry.attributes.position;
    const orbit = (y, z) => bell(y - 0.006, 0.013) * bell(z - 0.038, 0.022);
    const browLine = (z) => 0.02 + 0.006 * bell(z - 0.047, 0.023);
    for (let i = 0; i < skinPos.count; i++) {
      const x = skinPos.getX(i),
        y = skinPos.getY(i),
        z = Math.abs(skinPos.getZ(i));
      if (x <= 0) continue;
      let d =
        -0.0088 * orbit(y, z) +
        (female ? 0.004 : 0.007) *
          bell(y - browLine(z), 0.011) *
          bell(z - 0.037, 0.031) +
        (0.004 + (id % 4) * 0.0009) * bell(y + 0.015, 0.016) * bell(z - 0.054, 0.024) -
        0.0017 * bell(y + 0.046, 0.016) * bell(z - 0.024 + (y + 0.04) * 0.46, 0.005) -
        0.0015 * bell(y + 0.044, 0.009) * bell(z, 0.004) -
        0.003 * bell(y + 0.043, 0.02) * bell(z - 0.063, 0.022) +
        0.005 * bell(y + 0.057, 0.019) * bell(z, 0.036) +
        0.006 * bell(y + 0.099, 0.014) * bell(z, 0.035) -
        0.003 * bell(y + 0.078, 0.006) * bell(z, 0.024);
      d +=
        bridge *
        (0.017 * bell(y + 0.006, 0.031) * bell(z, 0.011) +
          0.022 * bell(y + 0.024, 0.01) * bell(z, 0.014) +
          0.012 * bell(y + 0.03, 0.008) * bell(z - 0.014, 0.009));
      skinPos.setX(i, x + d * clamp(x / 0.047, 0, 1));
    }
    face.geometry.computeVertexNormals();
    weldSeam(face.geometry, faceSides);
    const hairTone = ["r", "g", "b"].map(
      (c) => hair.color[c] / Math.max(0.001, skin.color[c]),
    );
    bruise(
      face,
      "headDamage",
      [0.077, -0.009, 0.065 * p.s],
      [0.07, 0.045, 0.06],
      updates,
      (x, y, z) => {
        const front = clamp(x / 0.053, 0, 1);
        const shade =
          1 -
          front *
            (0.68 * orbit(y, z) +
              0.12 * bell(y + 0.008, 0.006) * bell(z - 0.038, 0.019) -
              0.08 * bell(y + 0.016, 0.008) * bell(z - 0.055, 0.02) +
              0.28 * bell(y + 0.036, 0.006) * bell(z, 0.022) +
              0.17 * bell(y + 0.042, 0.018) * bell(z - 0.062, 0.022) +
              0.22 * bell(y + 0.077, 0.006) * bell(z, 0.024));
        const blush = front * bell(y + 0.018, 0.025) * bell(z - 0.046, 0.033);
        const color = [
          shade,
          shade * (1 - 0.12 * blush),
          shade * (1 - 0.09 * blush),
        ];
        if (!beard || y > 0.005 || x < -0.05) return color;
        const line =
          -0.069 +
          0.059 * clamp((0.108 - x) / 0.098, 0, 1) +
          0.01 * bell(x - 0.027, 0.02);
        const edge =
          clamp((line - y + 0.006) / 0.011, 0, 1) *
          clamp((x + 0.05) / 0.048, 0, 1);
        const stache =
          bell(y + 0.049 + 0.009 * bell(z - 0.029, 0.012), 0.009) *
          bell(z, 0.047) *
          front;
        const lipGap = bell(y + 0.062, 0.01) * bell(z, 0.026) * front;
        const grain = 0.98 + 0.019 * Math.sin(3157 * x + 8491 * y + 1147 * z);
        const density = clamp(
          Math.max(edge, stache * 1.52) * (1 - lipGap) * grain,
          0,
          1,
        );
        return color.map((v, k) => v * (1 - density) + hairTone[k] * density);
      },
    );

    for (const side of [-1, 1]) {
      const shape = face.geometry.attributes.position;
      const patch = [];
      for (let j = 0; j < shape.count; j++) {
        const x = shape.getX(j),
          y = shape.getY(j),
          z = shape.getZ(j);
        if (x < 0 || side * z < 0.01) continue;
        const w = bell(y + 0.012, 0.023) * bell(z * side - 0.049, 0.032);
        patch.push({ j, x, y, z, w });
      }
      let lastSize = -1;
      const cut = ball(
        head,
        mat(0x7e2727),
        0.101,
        0.032,
        0.041 * side,
        0.003,
        0.002,
        0.013,
      );
      cut.name = "browCut";
      cut.rotation.set(-side * 0.28, -side * 0.52, 0, "YXZ");
      updates.push((p) => {
        const local = eyeLoad(p, side);
        const intensity = clamp((local - 7) / 56, 0, 1);
        if (intensity !== lastSize) {
          lastSize = intensity;
          for (const { j, x, y, z, w } of patch) {
            const offset = intensity * w;
            shape.setXYZ(
              j,
              x + 0.014 * offset,
              y + 0.006 * offset,
              z + side * 0.007 * offset,
            );
          }
          shape.needsUpdate = true;
          face.geometry.computeVertexNormals();
          weldSeam(face.geometry, faceSides);
        }
        cut.visible = (side > 0 ? p.rightCut : p.leftCut) >= 2;
      });
    }
    const drops = [];
    const bead = mat(0xaba39d, 0xffffff, 72);
    for (const side of [-1, 1]) {
      for (let j = 0; j < [1, 3, 5][data.quality]; j++) {
        const drop = ball(head, bead, 0, 0, 0, 0.0018, 0.0027, 0.0017);
        drop.name = "perspiration";
        drops.push({ drop, side, j });
      }
    }
    updates.push((p) => {
      const wet = p.sweat || 0;
      for (const surface of skinSurfaces) {
        if (surface.isMeshStandardMaterial) {
          surface.roughness = .78 - .38 * wet;
          surface.envMapIntensity = .63 + .9 * wet;
          continue;
        }
        surface.specular.setRGB(
          0.04 + 0.25 * wet,
          0.029 + 0.24 * wet,
          0.025 + 0.235 * wet,
        );
        surface.shininess = 27 + 39 * wet;
      }
      for (const { drop, side, j } of drops) {
        drop.visible = wet > 0.09 + j * 0.15;
        if (!drop.visible) continue;
        const slide = (f.elapsed * 0.21 + j * 0.47 + side * 0.24 + 1) % 1;
        const y = 0.068 - slide * 0.024,
          z = side * (0.015 + 0.01 * j);
        const x =
          (0.102 - (y - 0.044) * 0.42) * Math.sqrt(1 - (z / 0.091) ** 2) +
          0.001;
        drop.position.set(x, y, z);
        drop.scale.y = 0.0018 + 0.0025 * slide;
      }
    });
    const lip = mat(
      new T.Color(tone).multiply(new T.Color(0xd3a19b)),
      0x211d1e,
    );
    const mouth = ball(head, dark, 0.103, -0.061, 0, 0.006, 0.003, 0.026),
      lower = ball(head, lip, 0.103, -0.066, 0, 0.006, 0.004, 0.023),
      gum = ball(head, white, 0.109, -0.061, 0, 0.0016, 0.0023, 0.02);
    mouth.name = "mouth";
    updates.push((p, e) => {
      mouth.scale.y = 0.0014 + e.mouth * 0.01;
      mouth.position.y = -0.061 - 0.006 * e.mouth;
      gum.visible = e.mouth > 0.42;
      lower.position.y = -0.066 - 0.015 * e.mouth;
      lower.position.x = 0.103 - 0.003 * e.mouth;
    });
    const bone = mat(0xbab0a6);
    const iris = mat([0x704126, 0x39271d, 0x445850, 0x525f70][id % 4]);
    for (const r of [-1, 1]) {
      ball(
        head,
        lip,
        0.104,
        -0.0585,
        r * 0.009,
        0.0054,
        0.003,
        0.015,
      ).rotation.x = 0.12 * r;
      ball(
        head,
        skin,
        0.108 + 0.002 * bridge,
        -0.029,
        r * 0.014,
        0.006,
        0.005,
        0.0064,
      );
      ball(
        head,
        dark,
        0.113 + 0.003 * bridge,
        -0.033,
        r * 0.012,
        0.003,
        0.0016,
        0.0042,
      ).rotation.z = 0.37;
      ball(
        head,
        skin,
        -0.02,
        -0.018,
        0.089 * r,
        0.019,
        0.032,
        0.012,
      ).rotation.z = -0.28;
      ball(head, lip, -0.019, -0.016, 0.098 * r, 0.011, 0.021, 0.003);
      ball(head, skin, -0.016, -0.022, 0.101 * r, 0.007, 0.013, 0.003);
      const eye = group(head);
      eye.name = "eye";
      eye.position.set(0.085, 0.006, r * 0.037);
      eye.rotation.y = -r * 0.415;
      const lid = ball(
        head,
        skin,
        0.0855,
        -0.0015,
        r * 0.037,
        0.004,
        0.004,
        0.017,
      );
      lid.rotation.y = -r * 0.41;
      ball(eye, bone, 0.0005, 0, 0, 0.006, 0.0054, 0.016);
      ball(eye, iris, 0.005, 0.0006, -0.001 * r, 0.0018, 0.0052, 0.0057);
      ball(eye, dark, 0.0061, 0, -0.001 * r, 0.001, 0.0031, 0.0032);
      ball(eye, dark, 0.0045, 0.0044, 0, 0.002, 0.0011, 0.015);
      ball(eye, white, 0.0072, 0.0014, 0.0006, 0.0006, 0.00075, 0.00075);
      // A tapered arch follows the forehead all the way to the temple.
      const brow = group(head);
      brow.position.set(0.101, 0.023, r * 0.037);
      brow.rotation.order = "YXZ";
      brow.rotation.y = -r * 0.46;
      const arch = part(brow, hair, [
        [-0.026, 0.001, 0.002, -0.005],
        [-0.02, 0.003, 0.004, 0.001],
        [-0.007, 0.004, 0.005, 0.003],
        [0.007, 0.004, 0.004, 0.002],
        [0.018, 0.003, 0.003, 0],
        [0.028, 0, 0, -0.008],
      ]);
      arch.rotation.x = (r * Math.PI) / 2;
      updates.push((p, e) => {
        eye.scale.y = e.eye * (1 - Math.min(0.89, eyeLoad(p, r) / 84));
        brow.position.y = 0.023 - 0.005 * e.brow;
        brow.rotation.x = -r * (0.09 + 0.18 * e.brow);
      });
    }
    if (look.hair != null ? look.hair !== 0 : ![5, 9, 11].includes(id)) {
      const curly =
        look.hair != null ? look.hair === 2 : [0, 2, 4, 7, 8, 10].includes(id);
      const locks = [28, 40, 56][data.quality];
      const cap = mesh(
        head,
        path(
          [
            [0.002, 0.109, 0.09, -0.003],
            [0.019, 0.113, 0.095, -0.004],
            [0.045, 0.115, 0.098, -0.005],
            [0.064, 0.112, 0.098, -0.006],
            [0.078, 0.111, 0.098, -0.006],
            [0.093, 0.107, 0.096, -0.006],
            [0.107, 0.101, 0.091, -0.007],
            [0.119, 0.091, 0.083, -0.008],
            [0.13, 0.076, 0.072, -0.009],
            [0.14, 0.058, 0.055, -0.009],
            [0.146, 0.039, 0.037, -0.009],
            [0.15, 0.019, 0.018, -0.009],
            [0.151, 0, 0, -0.009],
          ],
          locks,
        ),
        hair,
      );
      const capPos = cap.geometry.attributes.position;
      for (let j = 0; j < capPos.count; j++) {
        const x = capPos.getX(j),
          y = capPos.getY(j),
          z = capPos.getZ(j);
        const line = clamp(1 - y / 0.114, 0, 1);
        const front = clamp(x / 0.085, 0, 1);
        const sideburn =
          bell(x - 0.02, 0.012) * bell(Math.abs(z) - 0.092, 0.014);
        const tilt =
          0.54 * x +
          front *
            (0.009 * bell(Math.abs(z) - 0.05, 0.023) - 0.004 * bell(z, 0.012)) -
          0.03 * sideburn;
        const curl =
          Math.sin(x * 272 + z * 193) * Math.cos(317 * z + 101 * y) +
          0.45 * Math.sin(x * 403 - z * 187);
        const wave = curly
          ? (0.01 + 0.006 * curl) * clamp((y - 0.05) / 0.045, 0, 1)
          : 0.002 * Math.cos(z * 310 + x * 27);
        capPos.setXYZ(
          j,
          x + wave * x * 5 + Math.min(0, x) * (-0.12 * line ** 3),
          y + line * tilt + wave * (1 - line),
          z * (1 + wave * 5),
        );
      }
      cap.geometry.computeVertexNormals();
      weldSeam(cap.geometry, locks);
      if (look.hair === 4) {
        cap.material = mat(new T.Color(tone).lerp(hair.color, 0.4));
        for (let j = -4; j <= 4; j++)
          ball(
            head,
            hair,
            j * 0.022,
            0.157 - j * j * 0.0028,
            0,
            0.03,
            0.044,
            0.026,
          ).rotation.z = -j * 0.13;
      }
      if (look.hair === 5) {
        cap.material = mat(new T.Color(tone).lerp(hair.color, 0.25));
        for (let j = -3; j <= 3; j++) {
          const z = j * 0.024;
          const ridge = ball(
            head,
            hair,
            -0.006,
            0.086 - j * j * 0.0035,
            z,
            0.116 - j * j * 0.003,
            0.078 - j * j * 0.002,
            0.011,
          );
          ridge.rotation.z = 0.12;
        }
        ball(head, hair, -0.115, 0.026, 0, 0.041, 0.045, 0.045);
        for (let i = 0; i < 6; i++)
          ball(
            head,
            hair,
            -0.126 - 0.005 * i,
            0.008 - 0.024 * i,
            0.005 * (i % 2),
            0.027 - i * 0.002,
            0.021,
            0.023 - i * 0.002,
          );
      }
      if (look.hair === 6) {
        for (let j = -3; j <= 3; j++)
          ball(
            head,
            hair,
            -0.104,
            0.006,
            0.022 * j,
            0.034,
            0.117 - Math.abs(j) * 0.013,
            0.026,
          ).rotation.z = -0.2;
        for (let j = -2; j <= 2; j++)
          ball(
            head,
            hair,
            0.025,
            0.135 - 0.006 * j * j,
            0.027 * j,
            0.078,
            0.031,
            0.023,
          ).rotation.z = 0.17;
      }
      if (look.hair != null ? look.hair === 3 : female)
        ball(head, hair, -0.105, 0.112, 0, 0.067, 0.069, 0.069);
    }
    for (let r of [1, -1]) {
      const mass = build * (female ? 0.88 : 1);
      const hand = group(scene),
        leg = group(scene),
        foot = group(scene),
        wrap = group(scene);
      const placement = look.placement ?? 1;
      const armSurface = sleeve(
          true,
          skin,
          mass * (look.arms || 1),
          r === 1,
          p.s,
          updates,
          placement === 2 || placement === r ? look.tattoo : 0,
        ),
        legSurface = sleeve(false, skin, mass, r === 1, p.s, updates);
      leg.scale.x = leg.scale.z = mass;
      part(leg, cloth, [
        [-0.14, 0.093],
        [0.05, 0.113],
        [0.3, 0.127],
        [0.55, 0.115],
        [0.62, 0.116],
      ]);
      part(leg, ink, [
        [0.497, 0.12],
        [0.558, 0.119],
      ]);
      for (let j = 0; j < 3; j++)
        box(
          leg,
          trim,
          0.12,
          0.19 + j * 0.085,
          0.027 * r,
          0.011,
          0.036,
          0.063 - j * 0.013,
        ).rotation.x = 0.32 * r;
      part(leg, trim, [
        [0.567, 0.118],
        [0.61, 0.119],
      ]);
      // Two angled stripes along the outside seam.
      for (const y of [0.27, 0.38]) {
        const stripe = box(leg, trim, 0, y, 0.124 * r, 0.117, 0.055, 0.009);
        stripe.rotation.z = -0.42;
      }
      part(hand, glove, [
        [-0.072, 0.053],
        [0.004, 0.073],
        [0.072, 0.057],
        [0.084, 0.015],
      ]);
      ball(hand, glove, 0, 0, 0.021, 0.083, 0.086, 0.061);
      ball(hand, skin, 0.031, 0.029, -0.035, 0.037, 0.051, 0.035);
      part(hand, trim, [
        [-0.043, 0.066],
        [-0.036, 0.068],
      ]);
      part(hand, ink, [
        [-0.142, 0.047],
        [-0.13, 0.048],
      ]);
      part(hand, trim, [
        [-0.132, 0.047],
        [-0.072, 0.053],
      ]);
      part(hand, ink, [
        [-0.091, 0.055],
        [-0.069, 0.055],
      ]);
      // Flat sole, arched instep and rounded toe line.
      part(foot, skin, [
        [-0.064, 0, 0, 0.058],
        [-0.064, 0.11, 0.041, 0.058],
        [-0.056, 0.128, 0.051, 0.062],
        [-0.034, 0.132, 0.056, 0.061],
        [-0.014, 0.126, 0.053, 0.058],
        [0.006, 0.083, 0.047, 0.023],
        [0.036, 0.051, 0.041, 0.002],
        [0.046, 0.033, 0.032, 0],
        [0.054, 0, 0, 0],
      ]);
      for (let j = 0; j < 5; j++)
        ball(
          foot,
          skin,
          0.177 - j * j * 0.0017,
          -0.042,
          (j - 2) * 0.019 * r,
          0.033 - j * 0.002,
          0.021 - j * 0.001,
          0.014 - j * 0.001,
        );
      part(wrap, ink, [
        [0.023, 0.034],
        [0.03, 0.045],
        [0.058, 0.044],
        [0.083, 0.042],
        [0.085, 0.033],
      ]);
      part(wrap, trim, [
        [0.06, 0.045],
        [0.069, 0.044],
      ]);
      // Padded knuckles, exposed fingertips and thumb.
      ball(hand, glove, 0.048, 0.008, -0.026, 0.041, 0.056, 0.039).rotation.z =
        0.41;
      part(hand, ink, [
        [-0.119, 0.05],
        [-0.102, 0.053],
      ]);
      for (let i = 0; i < 4; i++)
        ball(hand, glove, 0.041 - i * 0.026, 0.055, 0.033, 0.021, 0.031, 0.037);
      part(hand, trim, [
        [-0.097, 0.054],
        [-0.083, 0.055],
      ]);
      for (const x of [-0.018, 0.012])
        box(hand, trim, x, 0.008, 0.082, 0.014, 0.052, 0.006).rotation.z =
          -0.42;
      for (let j = 0; j < 4; j++)
        ball(hand, skin, 0.04 - j * 0.026, 0.073, -0.006, 0.012, 0.014, 0.019);
      limbs.push({
        armSurface,
        legSurface,
        hand,
        leg,
        foot,
        wrap,
        sh: shadow(0.56, 0.26, 0.88),
      });
    }
    const pieces = scene.children.slice(first);
    const skinSurfaces = new Set([skin, torso.material, face.material]);
    if (rich) {
      for(const root of pieces) root.traverse(o=>{
        if(o.name==="armSurface" || o.name==="legSurface") skinSurfaces.add(o.material);
      });
    }
    let shown = true,
      portrait = false;
    return function update() {
      const visible = f.exam
        ? p.s === f.exam.s
        : !f.walkout?.side || p.s === f.walkout.side;
      if (visible !== shown || portrait !== !!f.exam) {
        portrait = !!f.exam;
        for (const node of pieces) node.visible = visible;
        shown = visible;
      }
      if (!visible) return;
      const display = f.exam
        ? {
            ...f,
            ground: 0,
            clinch: 0,
            previous: null,
            grip: null,
            lock: null,
            spin: 0,
            a: { ...f.a, x: -0.91, z: 0, impact: null },
            b: { ...f.b, x: 0.91, z: 0, impact: null },
          }
        : f;
      let P = pose(display, p.s === 1 ? display.a : display.b),
        { s, hip, chest } = P;
      if (f.phase === "replay" && f.autoKO && p === (f.w ? f.b : f.a))
        koFocus.copy(P.head).lerp(chest, 0.43);
      const features = expression(f, p);
      const inhale = Math.sin((f.walkout?.time ?? f.elapsed) * 5 + s);
      const expansion =
        inhale * (0.016 + 0.022 * clamp(1 - p.energy / 70, 0, 1));
      body.scale.x = build * (1 + expansion);
      body.scale.z = build * (female ? 0.86 : 1) * (1 + expansion * 0.42);
      for (const apply of updates) apply(p, features);
      sh.position.x = hip.x + (chest.x - hip.x) * 0.45;
      sh.position.z = hip.z + (chest.z - hip.z) * 0.45;
      sh.material.opacity = clamp(0.9 - hip.y * 0.27, 0.34, 0.91);
      hips.position.copy(hip);
      const facing = (s === 1 ? 0 : Math.PI) - f.spin;
      hips.rotation.set(
        0,
        facing + P.pelvis - 0.09 * p.shuffle * s,
        P.down ? Math.PI / 2 : P.top ? -0.24 : P.fall * 1.14,
        "YZX",
      );
      link(neckBridge, chest, P.head);
      link(body, hip, chest);
      body.rotateY(facing + P.twist);
      head.position.copy(P.head);
      spray(p);
      head.rotation.set(0, facing + P.turn, P.tilt, "YZX");
      if (f.exam) {
        body.rotation.set(0, s === 1 ? 0 : Math.PI, 0);
        head.rotation.set(0, s === 1 ? 0 : Math.PI, -0.04, "YZX");
        for (const node of pieces)
          node.visible = node === head || node === body || node === neckBridge;
        examFocus.copy(P.head);
        return;
      }
      limbs.forEach((l, i) => {
        let { shoulder, elbow, hand } = P.arms[i],
          { thigh, knee, foot } = P.legs[i];
        l.armSurface(shoulder, elbow, hand, f.spin);
        l.legSurface(thigh, knee, foot, f.spin);
        link(l.leg, thigh, knee);
        l.leg.rotateY(facing);
        l.hand.position.copy(hand);
        l.hand.quaternion.setFromUnitVectors(
          Y,
          axis.subVectors(hand, elbow).normalize(),
        );
        l.hand.rotateY(facing);
        // The ankle tape follows the shin even when the instep turns over.
        l.wrap.position.copy(foot);
        l.wrap.quaternion.setFromUnitVectors(
          Y,
          axis.subVectors(knee, foot).normalize(),
        );
        l.foot.position.copy(foot);
        l.foot.rotation.set(
          i ? -0.95 * P.pivot : 0,
          facing +
            (i
              ? 0.65 * (1 - P.pivot) + 0.71 * P.pelvis
              : -0.1 - 1.6 * P.pivot) -
            p.shuffle * s * 0.24,
          P.top
            ? -1.1
            : P.down
              ? 0.65
              : P.legs[i].pitch + (i ? P.toe : -0.176 * P.pivot),
          "YZX",
        );
        l.sh.position.set(foot.x, 0.011, foot.z);
        l.sh.material.opacity = Math.max(0, 1.05 - foot.y * 3);
      });
    };
  }
  const ramp = group(scene);
  scene.userData.runway = ramp;
  box(ramp, ink, 0, -0.062, 0, 3, 0.12, 2.4);
  const runway = basic(0xc2f006);
  for (const z of [-1, 1]) box(ramp, runway, 0, 0.001, z, 3, 0.012, 0.039);
  // Three light gates along the walk to the cage. A single shared material
  // takes the event colour, with a white strip facing the tracking camera.
  if (!preview) {
    for (const x of [-1.4, -0.23, 0.94]) {
      for (const z of [-1.14, 1.14]) {
        box(ramp, ink, x, 1.34, z, 0.132, 2.68, 0.125);
        box(ramp, runway, x + 0.07, 1.34, z, 0.016, 2.68, 0.064);
        box(ramp, white, x + 0.081, 1.34, z, 0.008, 2.68, 0.013);
      }
      box(ramp, ink, x, 2.68, 0, 0.132, 0.146, 2.41);
      box(ramp, runway, x + 0.069, 2.69, 0, 0.016, 0.061, 2.36);
    }
  }
  const rim = new T.DirectionalLight(0xc2f006, 0);
  scene.add(rim);
  scene.userData.exclude = scene.children.length;
  let models = preview ? [model(f.a)] : [model(f.a), model(f.b)],
    width,
    height,
    zoom = 4.55,
    camX = 0,
    camZ = 0,
    previousTime = -1;
  return {
    draw() {
      if (!mount.clientWidth || !mount.clientHeight) return;
      if (width !== mount.clientWidth || height !== mount.clientHeight) {
        width = mount.clientWidth;
        height = mount.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
          Math.min(window.devicePixelRatio, [0.85, 1.4, 2][data.quality]),
        );
        renderer.setSize(width, height, false);
      }
      if (audience) audience(width, height);
      if (rig) {
        rig.visible = !f.exam && !f.walkout;
        const energy = arenaEnergy(f);
        glow.material.opacity = .44 + .24 * energy;
        haze.material.opacity = .22 + .12 * energy;
      }
      const side = f.walkout?.side;
      ramp.visible = !!side;
      rim.intensity = 0;
      if (!preview && !f.walkout) {
        rim.color.set(spec.accent);
        rim.position.set(-2, 3, -4);
        rim.intensity = 0.36;
      }
      if (f.walkout && !side) return;
      models.forEach((fn) => fn());
      if (f.exam) {
        const { s, side, t } = f.exam,
          angle = side * (0.32 + 0.065 * Math.min(1, t / 2));
        const radius = 0.68;
        const lateral = radius * camera.aspect * 0.103;
        camera.position.set(
          examFocus.x + s * radius * Math.cos(angle),
          examFocus.y + 0.018,
          examFocus.z + s * radius * Math.sin(angle),
        );
        camera.lookAt(
          examFocus.x - s * lateral * Math.sin(angle),
          examFocus.y - 0.038,
          examFocus.z + s * lateral * Math.cos(angle),
        );
        for (const w of walls) w.visible = false;
        renderer.render(scene, camera);
        return;
      }
      if (side) {
        const actor = side === 1 ? f.a : f.b,
          u = f.walkout.progress;
        ramp.position.x = -side * 5.56;
        ramp.rotation.y = side === 1 ? 0 : Math.PI;
        rim.color.set(side === 1 ? spec.accent : spec.secondary);
        runway.color.copy(rim.color);
        rim.position.set(-side * 4, 2, -side);
        rim.intensity = 1.8 + Math.sin(u * Math.PI);
        for (const [i, w] of walls.entries())
          w.visible = i !== (side === 1 ? 2 : 6) && w.position.x * side <= 0.01;
        const arc = u * u * (3 - 2 * u);
        const radius = 4.52 - 1.32 * arc,
          angle = 0.62 - 1.01 * arc;
        camera.position.set(
          actor.x + side * radius * Math.cos(angle),
          0.72 + 0.62 * arc,
          side * radius * Math.sin(angle),
        );
        camera.lookAt(actor.x, 1.02 + 0.36 * arc, side * 0.45);
        renderer.render(scene, camera);
        return;
      }
      if (preview) {
        const faceView = f.focus === "face";
        const radius = f.demo
          ? Math.max(3.97, 3.94 / camera.aspect)
          : f.focus
            ? Math.max(
                faceView ? 0.73 : 2.08,
                (faceView ? 0.416 : 1.19) / camera.aspect,
              )
            : Math.max(
                4.05,
                (f.phase === "out" || f.entrancePreview != null ? 3.14 : 2.06) /
                  camera.aspect,
              );
        const y = f.demo ? 0.982 : faceView ? 1.633 : f.focus ? 1.275 : 1.048;
        const aimX = f.demo ? 0.315 : faceView ? 0.133 : 0;
        camera.position.set(
          aimX + radius * Math.cos(f.angle),
          y + (faceView ? 0.015 : 0.09),
          radius * Math.sin(f.angle),
        );
        camera.lookAt(aimX, y, faceView ? 0.015 : 0);
        for (const wall of walls) wall.visible = false;
        renderer.render(scene, camera);
        return;
      }
      let mid = (f.a.x + f.b.x) / 2,
        midZ = (f.a.z + f.b.z) / 2,
        d = spacing(f),
        small = camera.aspect < 0.82;
      const blend = transition(f),
        ground =
          (1 - blend) * Number(!!f.previous?.ground) +
          blend * Number(!!f.ground),
        replay = f.phase === "replay",
        close = replay && f.closeUp && !ground,
        orbit = replay ? (f.progress - 0.5) * 0.84 + (close ? 0.35 : 0) : 0;
      const dropped = (
        replay ? f.visualPhase === "out" : ["out", "result"].includes(f.phase)
      )
        ? f.w
          ? f.b
          : f.a
        : null;
      const collapse = dropped?.landing
        ? clamp((1.55 - f.delay) / dropped.landing.duration, 0, 1)
        : 0;
      if (collapse) {
        mid += (dropped.x - mid) * 0.38 * collapse;
        midZ += (dropped.z - midZ) * 0.38 * collapse;
      }
      let target = Math.max(
        (4.34 +
          0.45 * clamp((d - 1.1) / 1.45, 0, 1) -
          0.59 * ground -
          (f.clinch ? 0.31 : 0)) *
          (replay ? 0.91 : 1),
        (d + 1.23 + 0.71 * ground) / (camera.aspect * 0.567),
      );
      if (close) target = Math.max(2.56, (d + 0.65) / (camera.aspect * 0.54));
      else if (replay && f.closeUp && ground) target *= 0.83;
      const shot = replay && f.autoKO && !close ? koTiming(f) : null;
      if (shot) {
        const weight = shot.focus * (0.58 + 0.29 * shot.follow);
        mid += (koFocus.x - mid) * weight;
        midZ += (koFocus.z - midZ) * weight;
        target +=
          (Math.max(2.84 + 0.57 * shot.follow, 3.55 / camera.aspect) - target) *
          shot.focus;
      }
      const delta = f.elapsed - previousTime;
      const follow =
        shot || f.cameraCut || delta < 0 || delta > 0.3
          ? 1
          : 1 - Math.exp(-delta * 9.5);
      previousTime = f.elapsed;
      f.cameraCut = false;
      zoom += (target - zoom) * follow;
      camX += (mid - camX) * follow;
      camZ += (midZ - camZ) * follow;
      let pulse = 0;
      let shake = () =>
        f.shake *
        (replay ? 0.14 : 0.5) *
        Math.sin(f.elapsed * 147 + 2.17 * pulse++);
      let y =
        0.905 -
        ground * 0.445 +
        (f.previous?.technique === "lift"
          ? 0.22 * Math.sin(blend * Math.PI)
          : 0);
      if (close)
        y =
          1.31 -
          0.43 *
            Math.max(0, 1.14 - f.delay) *
            (f.visualPhase === "out" && f.method !== "Décision" ? 1 : 0);
      if (collapse) y -= collapse * (close ? 0.22 : 0.18);
      if (shot) y += (koFocus.y - 0.16 + 0.12 * shot.follow - y) * shot.focus;
      const sideView =
        (f.level === 3 ? blend : 0) + (f.previous?.level === 3 ? 1 - blend : 0);
      const angle =
        (f.cameraSpin ?? f.spin) -
        sideView * 1.04 -
        orbit +
        (shot ? (f.w ? 1 : -1) * 0.52 * shot.arc : 0) -
        ground * 0.28 +
        0.34 *
          ((f.clinch || 0) * blend + (f.previous?.clinch || 0) * (1 - blend));
      const cs = Math.cos(angle),
        sn = Math.sin(angle);
      const pan =
        0.27 * (blend * f.ground + (1 - blend) * (f.previous?.ground || 0));
      const focusX = camX + pan * Math.cos(f.spin),
        focusZ = camZ + pan * Math.sin(f.spin);
      const arm = zoom * (1 - 0.16 * ground - 0.23 * sideView);
      camera.position.set(
        focusX - sn * arm + shake(),
        y +
          zoom * (0.139 + ground * 0.42 + sideView * 0.24 + collapse * 0.16) +
          shake(),
        focusZ + cs * arm + shake(),
      );
      camera.lookAt(focusX, y - (small ? 0.036 * zoom : 0) + shake(), focusZ);
      // Hide the fence panels between the action and the lens.
      for (const w of walls) {
        const outwardX = w.position.x / 4.06,
          outwardZ = w.position.z / 4.06;
        w.visible =
          outwardX * -sn + outwardZ * cs < 0.05 &&
          outwardX * camera.position.x + outwardZ * camera.position.z < 3.92;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
      textures.forEach((t) => t.dispose());
      if (!sharedRenderer) {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    },
  };
}

function flatArena(f) {
  let c = document.createElement("canvas"),
    g = c.getContext("2d");
  view.replaceChildren(c);
  const spec = f.spec || arenaTheme(f.o),
    crowd = stands(f, view, c, spec);
  function limb(a, b, r, color) {
    g.lineCap = "round";
    g.strokeStyle = color;
    g.lineWidth = r;
    g.beginPath();
    g.moveTo(a.x + a.z * 0.21, a.y);
    g.lineTo(b.x + b.z * 0.21, b.y);
    g.stroke();
  }
  function dot(a, r, color) {
    limb(a, { x: a.x + 0.0001, y: a.y, z: a.z }, r * 2, color);
  }
  return {
    draw() {
      crowd?.(view.clientWidth, view.clientHeight);
      c.width = view.clientWidth * 1.35;
      c.height = view.clientHeight * 1.35;
      const w = c.width,
        h = c.height,
        S = Math.min(h * 0.34, w / (spacing(f) + 1.54)),
        X = w / 2,
        Y = h * 0.45 + S * 0.88;
      g.fillStyle = "#b9bbc4";
      g.fillRect(0, Y - S * 0.12, w, h);
      g.fillStyle = spec.accent;
      g.fillRect(0, Y - S * 0.12, w, 3);
      g.fillStyle = spec.rail;
      g.font = "italic bold " + S * 0.22 + "px Arial";
      g.textAlign = "center";
      g.fillText("BREAKPOINT", w / 2, Y + S * 0.21, w * 0.72);
      g.strokeStyle = "#0009";
      g.lineWidth = 2;
      for (let i = -h; i < w + h; i += S * 0.08) {
        for (let j of [-1, 1]) {
          g.beginPath();
          g.moveTo(i, Y - S * 0.14);
          g.lineTo(i + j * S * 1.72, Y - S * 1.92);
          g.stroke();
        }
      }
      g.fillStyle = "#17171c";
      g.fillRect(0, Y - S * 0.18, w, S * 0.07);
      g.fillRect(0, Y - S * 1.93, w, S * 0.06);
      g.translate(X, Y);
      g.scale(S, -S);
      for (let p of [f.a, f.b]) {
        if (f.walkout?.side) {
          if (p.s !== f.walkout.side) continue;
          g.translate((w * 0.1) / S - (p.x - (f.a.x + f.b.x) / 2), 0);
        }
        let a = pose(f, p, true),
          col =
            "#" +
            (p.p.look?.tone ?? skinColors[p.p.i]).toString(16).padStart(6, "0"),
          t = p.s === 1 ? "#ccfc12" : "#25b7ee",
          black = "#17171a",
          pants =
            p.p.look?.kit != null
              ? "#" + p.p.look.kit.toString(16).padStart(6, "0")
              : p.s === 1
                ? "#29292d"
                : "#164b82";
        g.fillStyle = "#1415207a";
        g.beginPath();
        g.ellipse(a.hip.x, 0, 0.62, 0.06, 0, 0, 7);
        g.fill();
        for (let l of a.legs) {
          limb(l.thigh, l.knee, 0.196, col);
          limb(l.knee, l.foot, 0.123, col);
          limb(l.foot, { ...l.foot, x: l.foot.x + 0.13 * p.s }, 0.106, col);
          limb(l.thigh, l.thigh.clone().lerp(l.knee, 0.45), 0.23, pants);
          dot(l.thigh.clone().lerp(l.knee, 0.45), 0.095, t);
        }
        limb(a.hip, a.chest, 0.34, col);
        limb(a.hip, a.hip.clone().lerp(a.chest, 0.09), 0.35, pants);
        if (p.p.i >= 12)
          limb(a.chest, a.chest.clone().lerp(a.hip, 0.15), 0.355, pants);
        limb(a.chest, a.head, 0.16, col);
        dot(a.head, 0.145, col);
        dot(
          { ...a.head, y: a.head.y + 0.078, x: a.head.x - 0.029 * p.s },
          0.111,
          black,
        );
        dot({ ...a.head, x: a.head.x + 0.105 * p.s }, 0.019, black);
        for (const [key, point, size] of [
          [
            "headDamage",
            { ...a.head, x: a.head.x + 0.074 * p.s, y: a.head.y - 0.024 },
            0.042,
          ],
          ["bodyDamage", a.hip.clone().lerp(a.chest, 0.41), 0.083],
          [
            "legDamage",
            a.legs[0].thigh.clone().lerp(a.legs[0].knee, 0.73),
            0.058,
          ],
        ]) {
          if (p[key])
            dot(
              point,
              size,
              "rgba(92,23,48," + Math.min(0.85, p[key] / 58) + ")",
            );
        }
        for (let arm of a.arms) {
          limb(arm.shoulder, arm.elbow, 0.155, col);
          limb(arm.elbow, arm.hand, 0.114, col);
          dot(arm.elbow.clone().lerp(arm.hand, 0.69), 0.078, t);
          dot(arm.hand, 0.104, black);
        }
      }
    },
    dispose() {
      c.remove();
    },
  };
}

function makeRenderer(F) {
  const theme = F.spec || arenaTheme(F.o);
  let canvas = document.createElement("canvas"),
    gl =
      canvas.getContext("webgl2", {
        alpha: true,
        antialias: data.quality !== 0,
      }) ||
      canvas.getContext("webgl", {
        alpha: true,
        antialias: data.quality !== 0,
      });
  if (gl)
    return new THREE.WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: data.quality !== 0,
    });
  // Software depth buffer for devices without WebGL
  let g = canvas.getContext("2d"),
    layer = document.createElement("canvas"),
    lg = layer.getContext("2d"),
    W,
    H,
    buf,
    dep,
    pix;
  const M = new THREE.Matrix4(),
    vp = new THREE.Matrix4(),
    N = new THREE.Matrix3();
  let tmp = new Float32Array(5000);
  function renderMesh(o) {
    if (!o.isMesh || o.material.transparent || !o.visible) return;
    let geo = o.geometry,
      idx = geo.index.array,
      pos = geo.attributes.position.array,
      color = geo.attributes.color?.array,
      norm = geo.attributes.normal.array,
      m = M.multiplyMatrices(vp, o.matrixWorld).elements,
      n = N.getNormalMatrix(o.matrixWorld).elements;
    const required = geo.attributes.position.count * 5;
    if (tmp.length < required) tmp = new Float32Array(required);
    let rgb = o.material.color.getHex(),
      R = rgb >> 16,
      G = (rgb >> 8) & 255,
      B = rgb & 255;
    for (let j = 0, i = 0; j < pos.length; j += 3, i += 5) {
      let x = pos[j],
        y = pos[j + 1],
        z = pos[j + 2],
        w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
      tmp[i] = W * 0.5 * (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) * w);
      tmp[i + 1] = H * 0.5 * (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * w);
      tmp[i + 2] = w;
      x = norm[j];
      y = norm[j + 1];
      z = norm[j + 2];
      let a = n[0] * x + n[3] * y + n[6] * z,
        b = n[1] * x + n[4] * y + n[7] * z,
        c = n[2] * x + n[5] * y + n[8] * z,
        len = 1 / Math.sqrt(a * a + b * b + c * c || 1);
      a *= len;
      b *= len;
      c *= len;
      let light = Math.max(0, -0.52 * a + 0.76 * b + 0.38 * c),
        rim = Math.max(0, 0.27 * a + 0.49 * b - 0.83 * c),
        sp = Math.max(0, -0.37 * a + 0.52 * b + 0.77 * c);
      tmp[i + 3] =
        0.45 + 0.68 * light + 0.19 * Math.max(0, 0.8 * a + 0.1 * b + 0.4 * c);
      tmp[i + 4] = 3 + rim * rim * 165 + Math.pow(sp, 23) * 52;
    }
    for (let j = 0; j < idx.length; j += 3) {
      let i0 = idx[j] * 5,
        i1 = idx[j + 1] * 5,
        i2 = idx[j + 2] * 5,
        x0 = tmp[i0],
        y0 = tmp[i0 + 1],
        x1 = tmp[i1],
        y1 = tmp[i1 + 1],
        x2 = tmp[i2],
        y2 = tmp[i2 + 1],
        dx = x1 - x0,
        dy = y1 - y0,
        sx = x2 - x0,
        sy = y2 - y0,
        D = dx * sy - dy * sx;
      if (D >= -0.001) continue;
      let xMin = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
        xMax = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2))),
        yMin = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
        yMax = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2)));
      if (xMin > xMax || yMin > yMax) continue;
      const c0 = idx[j] * 3,
        c1 = idx[j + 1] * 3,
        c2 = idx[j + 2] * 3;
      let du = sy / D,
        dv = -dy / D;
      for (let y = yMin; y <= yMax; y++) {
        let u = (xMin - x0) * du - ((y - y0) * sx) / D,
          v = (xMin - x0) * dv + ((y - y0) * dx) / D;
        for (let x = xMin; x <= xMax; x++, u += du, v += dv) {
          if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
          let w = 1 - u - v,
            k = x + W * y,
            z = w * tmp[i0 + 2] + u * tmp[i1 + 2] + v * tmp[i2 + 2];
          if (z <= dep[k]) continue;
          dep[k] = z;
          let light = w * tmp[i0 + 3] + u * tmp[i1 + 3] + v * tmp[i2 + 3],
            spec = w * tmp[i0 + 4] + u * tmp[i1 + 4] + v * tmp[i2 + 4];
          k *= 4;
          let red = R * light,
            green = G * light,
            blue = B * light;
          if (color) {
            red *= Math.sqrt(w * color[c0] + u * color[c1] + v * color[c2]);
            green *= Math.sqrt(
              w * color[c0 + 1] + u * color[c1 + 1] + v * color[c2 + 1],
            );
            blue *= Math.sqrt(
              w * color[c0 + 2] + u * color[c1 + 2] + v * color[c2 + 2],
            );
          }
          pix[k] = red + spec;
          pix[k + 1] = green + spec;
          pix[k + 2] = blue + spec * 1.1;
          pix[k + 3] = 255;
        }
      }
    }
  }
  return {
    domElement: canvas,
    setPixelRatio() {},
    dispose() {},
    forceContextLoss() {},
    setSize(w, h) {
      let r = Math.min(
        [0.72, 1.26, 1.7][data.quality],
        Math.sqrt(1000000 / (w * h)),
      );
      W = layer.width = canvas.width = Math.floor(w * r);
      H = layer.height = canvas.height = Math.floor(h * r);
      buf = lg.createImageData(W, H);
      pix = buf.data;
      dep = new Float32Array(W * H);
    },
    render(scene, cam) {
      scene.updateMatrixWorld();
      cam.updateMatrixWorld();
      vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      pix.fill(0);
      dep.fill(0);
      g.clearRect(0, 0, W, H);
      if (!F.studio) {
        const floorView =
          transition(F) * Number(!!F.ground) +
          (1 - transition(F)) * Number(!!F.previous?.ground);
        let t = H * (0.21 - 0.31 * floorView),
          b = H * (0.598 - 0.39 * floorView),
          step = Math.max(12, H * 0.032);
        let floor = g.createLinearGradient(0, b, 0, H);
        floor.addColorStop(0, theme.edge);
        floor.addColorStop(0.45, "#dadce2");
        floor.addColorStop(1, "#515864");
        g.fillStyle = floor;
        g.fillRect(0, b, W, H - b);
        g.strokeStyle = "#060811aa";
        g.lineWidth = 1.6;
        g.beginPath();
        for (let x = -H; x < W + H; x += step) {
          for (let d of [-1, 1]) {
            g.moveTo(x, t);
            g.lineTo(x + d * (b - t), b);
          }
        }
        g.stroke();
        g.fillStyle = theme.accent;
        g.fillRect(0, b - step * 0.7 - 2, W, 2);
        g.fillStyle = theme.rail;
        g.fillRect(0, t - step * 0.8, W, step * 0.8);
        g.fillRect(0, b - step * 0.7, W, step * 0.7);
        g.textAlign = "center";
        g.fillStyle = "#eee";
        g.font = step * 0.6 + "px BC";
        g.fillText(F.o.n.toUpperCase(), W * 0.5, t - 3, W * 0.75);
        g.save();
        g.translate(W * 0.5, H * (0.77 - 0.21 * floorView));
        g.scale(1, 0.54);
        g.rotate(-(F.cameraSpin ?? F.spin));
        g.translate(-(F.a.x + F.b.x) * H * 0.15, -(F.a.z + F.b.z) * H * 0.15);
        arenaEmblem(g, theme, H * 0.00075);
        g.fillStyle = "#383d49";
        g.font = "italic " + H * 0.098 + "px OS";
        g.fillText("BREAKPOINT", 0, 0, W * 0.64);
        for (let i = 0; i < 8; i++) {
          g.rotate(Math.PI / 4);
          g.fillStyle = i % 2 ? theme.accent : theme.secondary;
          g.fillRect(-H * 0.35, H * 0.91, H * 0.7, H * 0.01);
        }
        g.restore();
        // Project the nearest wall behind a pinned fighter in software mode.
        if (F.clinch && nearFence(F)) {
          const sign = F.clinch;
          const anchor = new THREE.Vector3(F.b.x, 0, F.b.z);
          if (sign === -1) anchor.set(F.a.x, 0, F.a.z);
          const point = (depth, y) => {
            const x = 0.36 * sign,
              angle = F.spin;
            const pt = new THREE.Vector3(
              anchor.x + x * Math.cos(angle) - depth * Math.sin(angle),
              y,
              anchor.z + x * Math.sin(angle) + depth * Math.cos(angle),
            ).project(cam);
            return [((pt.x + 1) * W) / 2, ((1 - pt.y) * H) / 2];
          };
          g.save();
          const quad = (low, high, col) => {
            g.fillStyle = col;
            g.beginPath();
            g.moveTo(...point(-2.1, low));
            g.lineTo(...point(1.04, low));
            g.lineTo(...point(1.04, high));
            g.lineTo(...point(-2.1, high));
            g.closePath();
            g.fill();
          };
          quad(0, 1.97, "#09122472");
          g.strokeStyle = "#070a10c4";
          g.lineWidth = Math.max(1.1, H / 380);
          g.beginPath();
          for (const slope of [-1, 1]) {
            for (let offset = -4.1; offset < 3.1; offset += 0.12) {
              let ya = Math.max(0, slope === 1 ? -2.1 - offset : offset - 1.04),
                yb = Math.min(1.97, slope === 1 ? 1.04 - offset : offset + 2.1);
              if (yb <= ya) continue;
              g.moveTo(...point(offset + slope * ya, ya));
              g.lineTo(...point(offset + slope * yb, yb));
            }
          }
          g.stroke();
          quad(0, 0.09, "#101622");
          quad(1.9, 1.99, "#111823");
          quad(1.905, 1.916, sign > 0 ? "#0ab5ed" : "#c2f006");
          g.restore();
        }
      }
      if (F.walkout?.side) scene.userData.runway.traverse(renderMesh);
      for (let i = scene.userData.exclude; i < scene.children.length; i++) {
        let o = scene.children[i];
        if (!o.visible) continue;
        if (o.material?.transparent) {
          let pt = o.position.clone().project(cam),
            x = ((pt.x + 1) * W) / 2,
            y = ((1 - pt.y) * H) / 2,
            r = o.scale.x * H * 0.15;
          g.save();
          g.translate(x, y);
          g.scale(1, 0.2);
          let grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
          grad.addColorStop(0, "rgba(9,8,15," + o.material.opacity + ")");
          grad.addColorStop(1, "#12131c00");
          g.fillStyle = grad;
          g.fillRect(-r, -r, r * 2, r * 2);
          g.restore();
        } else o.traverse(renderMesh);
      }
      lg.putImageData(buf, 0, 0);
      g.drawImage(layer, 0, 0);
    },
  };
}

// Reuse the fight clock so pauses, replays and hidden tabs need no extra timer.
function stands(f, mount, front, s) {
  if (!mount.insertBefore) return;
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  if (!g) return;
  c.className = "arenaCrowd";
  c.setAttribute("aria-hidden", "true");
  mount.insertBefore(c, front);
  const still = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  )?.matches;
  let seed = s.seed,
    last = null;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const fans = [];
  for (let row = 0; row < 3 + s.tier; row++) {
    for (let x = random() * 12; x < 1000; x += 10 + random() * 6) {
      if (random() > 0.54 + 0.09 * s.tier) continue;
      fans.push([
        x,
        250 + row * 34 + random() * 12,
        random() * 6,
        random(),
        random(),
      ]);
    }
  }
  return (width, height) => {
    if (!width || !height) return;
    const w = Math.min(width, [640, 960, 1280][data.quality]),
      h = Math.round((w * height) / width);
    const time = still ? 0 : (f.walkout?.time ?? f.elapsed ?? 0),
      frameId = Math.floor(time * [8, 15, 20][data.quality]);
    if (last === frameId && c.width === w && c.height === h) return;
    last = frameId;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const power = still ? 0.2 : arenaEnergy(f);
    g.setTransform(w / 1000, 0, 0, h / 1000, 0, 0);
    g.clearRect(0, 0, 1000, 1000);
    g.fillStyle = s.rail + "70";
    g.fillRect(0, 0, 1000, 610);
    for (let i = 0; i < 6; i++) {
      const x = i * 180 + 50,
        end = x + 175 * Math.sin(time * 0.67 + i * 2.7),
        color = i % 2 ? s.accent : s.secondary;
      const cone = g.createLinearGradient(0, 30, 0, 480);
      cone.addColorStop(0, color + "cc");
      cone.addColorStop(1, color + "00");
      g.globalAlpha = 0.22 + power * 0.42;
      g.fillStyle = cone;
      g.beginPath();
      g.moveTo(x, 24);
      g.lineTo(end - 82, 470);
      g.lineTo(end + 82, 470);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = s.rail;
    g.fillRect(0, 156, 1000, 46);
    g.fillStyle = s.accent;
    g.fillRect(0, 154, 1000, 4);
    g.fillStyle = s.secondary;
    g.fillRect(0, 201, 1000, 3);
    g.textAlign = "center";
    g.font = "24px BC";
    g.fillStyle = "#ffffffcf";
    for (let i = 0; i < 5; i++)
      g.fillText(
        (i % 2
          ? s.title
            ? "CHAMPIONNAT"
            : f.o.v || "BREAKPOINT"
          : f.o.n
        ).toUpperCase(),
        100 + 200 * i,
        188,
        154,
      );
    for (const [x, y, phase, raise, phone] of fans) {
      const cheer = power > raise;
      const top = y - (cheer ? 13 : 3) * (1 + Math.sin(phase + time * 5));
      g.fillStyle = phone < 0.17 ? s.rail : "#090c15";
      g.fillRect(x - 5, top, 10, 34);
      g.beginPath();
      g.ellipse(x, top - 5, 3.8, 7, 0, 0, Math.PI * 2);
      g.fill();
      if (cheer) {
        g.strokeStyle = g.fillStyle;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(x - 9, top - 16);
        g.lineTo(x, top + 12);
        g.lineTo(x + 9, top - 17);
        g.stroke();
      }
      g.fillStyle =
        phone > 0.92 ? "#edffff" : (phase < 3 ? s.accent : s.secondary) + "88";
      g.fillRect(x - 3, top - 12, phone > 0.92 ? 3 : 2, 3);
    }
  };
}
function arenaEmblem(g, s, scale) {
  g.save();
  g.scale(scale, scale);
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = (i ? s.secondary : s.rail) + "99";
    g.lineWidth = i ? 7 : 15;
    const r = 284 + i * 25;
    g.beginPath();
    if (s.style === 0) g.rect(-r * 1.52, -r * 0.63, r * 3.04, r * 1.26);
    else if (s.style === 1) g.arc(0, 0, r, 0, Math.PI * 2);
    else {
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) * Math.PI) / 4;
        g.lineTo(r * 1.38 * Math.cos(a), r * Math.sin(a));
      }
      g.closePath();
    }
    g.stroke();
  }
  g.restore();
}
