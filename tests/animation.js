// Damage, geometry and replay use the same timeline.
mode = 2;
for (const [k, zone] of [
  ["k", "head"],
  ["j", "head"],
  ["i", "head"],
  ["o", "body"],
  ["l", "leg"],
  ["guard", "guard"],
]) {
  const f = duel();
  f.b.guard = k === "guard";
  assert(go(k === "guard" ? "k" : k, f.a));
  const m = f.a.action;
  assert.equal(strikeMotion(m).drive, 0);
  m.t = m.h;
  assert.equal(strikeMotion(m).drive, 1);
  assert.equal(strikeMotion({ ...m, t: m.d }).drive, 0);
  hit(f.a, f.b, m);
  const h = f.b.impact;
  assert.equal(h.zone, zone);
  assert.equal(reaction(f, f.b).force, 0);
  const contact = pose(f, f.b);
  f.elapsed += 0.075;
  const after = pose(f, f.b),
    r = reaction(f, f.b);
  assert(r.force > 0);
  if (zone === "head") {
    assert(after.head.x > contact.head.x);
    assert(expression(f, f.b).eye < 0.7);
    assert(Math.abs(after.turn) > 0.01);
  } else if (zone === "leg") {
    assert(after.legs[0].foot.y > contact.legs[0].foot.y);
    assert.equal(r.face, 0);
  } else if (zone === "body") {
    assert(after.chest.y < contact.chest.y);
    assert.equal(r.leg, 0);
  } else {
    assert.equal(h.push, 0);
    assert.equal(r.face, 0);
  }
  f.elapsed += 0.32;
  assert.equal(reaction(f, f.b).force, 0);
}
{
  const f = duel();
  f.o = orgs[0];
  f.tape = [];
  f.arena = { draw: () => assert(Number.isFinite(pose(f, f.b).head.x)) };
  step(f, 20);
  go("j", f.a);
  step(f, 51);
  go("k", f.a);
  step(f, 78);
  pauseFight();
  const saved = JSON.stringify(frame(f)),
    career = JSON.stringify(data);
  const tape = JSON.stringify(f.tape);
  startReplay();
  assert.equal(f.contacts.length, 2);
  seekImpact();
  assert.equal(f.b.impact.k, "k");
  assert(f.filmPaused);
  const pos = f.progress;
  speedReplay();
  zoomReplay();
  playFrame(f, 0.2);
  assert.equal(f.progress, pos);
  assert(f.closeUp && f.filmSpeed === 0.25);
  seekImpact();
  assert.equal(f.b.impact.k, "j");
  assert(f.progress < pos);
  scrubReplay(1);
  assert(f.progress > 0.999);
  toggleReplay();
  playFrame(f, 0.1);
  assert(f.progress < 0.1);
  stopReplay();
  assert.equal(f.phase, "pause");
  assert.equal(JSON.stringify(frame(f)), saved);
  assert.equal(JSON.stringify(f.tape), tape);
  assert.equal(JSON.stringify(data), career);
  resume();
  assert.equal(f.phase, "live");
}
console.log(
  "V5 · Réactions par zone et garde, ralenti interactif, reprise du sparring et intégrité de la sauvegarde validés.",
);

// V9. Strike timing, direction, floor clearance and reproducible knockouts.
{
  const f = duel();
  go("i", f.a);
  const m = f.a.action;
  m.t = 0.52 * m.h;
  assert(strikeMotion(m).rotate > strikeMotion(m).drive);
  assert(pose(f, f.a).legs[1].foot.y > 0.2);
}
for (const side of [-1, 1])
  for (const k of ["j", "k", "o", "i", "l"])
    for (const wall of [true, false]) {
      mode = 0;
      const f = duel(),
        p = side === 1 ? f.a : f.b,
        q = side === 1 ? f.b : f.a;
      if (wall) {
        q.x = side * matLimit;
        p.x = q.x - side * 0.96;
      }
      q.hp = 0.1;
      assert(go(k, p));
      p.action.t = p.action.h;
      hit(p, q, p.action);
      assert.equal(f.phase, "out");
      assert.equal(q.landing.wall, wall);
      assert.equal(
        q.landing.zone,
        k === "o" ? "body" : k === "l" ? "leg" : "head",
      );
      if (k !== "j") assert(q.impact.lateral > 0);
      let lastHead = pose(f, q).head;
      for (let j = 0; j < 110; j++) {
        tick(f, 0.01);
        const P = pose(f, q);
        assert(lastHead.distanceTo(P.head) < 0.14);
        lastHead = P.head;
        assert(fenceGap(q) > -1e-6);
        for (const v of [
          P.head,
          P.hip,
          P.chest,
          ...P.legs.flatMap((l) => [l.knee, l.foot]),
          ...P.arms.flatMap((l) => [l.elbow, l.hand]),
        ]) {
          assert(v.y > 0.05 && Number.isFinite(v.x + v.z));
        }
        const replay = pose({ ...f, phase: "replay", visualPhase: "out" }, q);
        assert.deepEqual(P, replay);
      }
      assert(wall ? lastHead.y > 0.66 : lastHead.y < 0.2);
    }
mode = 2;
console.log(
  "V9 · 20 KO debout, recul, appuis et trajectoires du ralenti vérifiés.",
);

// V10. Keep observation, feints and planned combinations out of the replay and career.
{
  const oldMode = mode,
    oldDiff = data.diff;
  mode = 0;
  const prior = JSON.stringify(data);
  for (let style = 0; style < 5; style++) {
    const f = duel();
    f.b.p = fighter(1, style);
    const m = readFight(f, 0.01);
    assert(tacticalHint(f).includes(styles[style]));
    assert.equal(
      chooseString(f, m, 0.98, () => 0),
      fightPlans[style].strings[0],
    );
    assert.equal(
      chooseString(f, m, 2, () => 0),
      "",
    );
    f.a.guard = true;
    for (let i = 0; i < 300; i++) readFight(f, 0.01);
    assert(m.cover > 0.52 && tacticalHint(f).includes("foie"));
    assert.equal(
      chooseString(f, m, 0.98, () => 0),
      "oj",
    );
    f.a.guard = false;
    readFight(f, 5);
    for (const k of "jjj") {
      f.a.action = { k, t: 0, h: 0.128 };
      const n = m.recent.length;
      readFight(f, 0.01);
      assert.equal(m.recent.length, n);
      f.a.action.t = 0.12;
      readFight(f, 0.01);
      readFight(f, 0.01);
      assert.equal(m.recent.length, n + 1);
    }
    assert.equal(m.pattern, "j");
    assert(tacticalHint(f).includes("Jab"));
    for (const k of "olkueolk") {
      f.a.action = { k, t: 0.2, h: 0.21 };
      readFight(f, 0.01);
    }
    assert.equal(m.recent.length, 8);
    assert(!m.pattern);
  }
  const f = duel();
  f.elapsed = 2;
  const m = readFight(f, 0.01);
  assert(startFeint(f, m));
  f.b.action.t = 0.115;
  assert(strikeMotion(f.b.action).drive < 0.5);
  assert.equal(f.b.energy, 97);
  step(f, 19);
  assert(!f.b.action);
  assert.equal(f.a.hp, 100);
  assert.equal(f.b.shots, 0);
  assert(!f.a.impact);
  assert(!startFeint(f, m));
  f.b.energy = 12;
  f.brain = 0;
  m.combo = "ki";
  bot(f, 0.01);
  assert(m.rest && !m.combo && !f.b.action && f.b.walk < 0);
  f.b.energy = 37;
  bot(f, 0.01);
  assert(m.rest);
  f.b.energy = 55;
  bot(f, 0.01);
  assert(!m.rest);
  f.b.stun = 0.1;
  m.combo = "k";
  bot(f, 0.01);
  assert(!m.combo);
  assert.equal(JSON.stringify(data), prior);
  for (const difficulty of [0, 1, 2]) {
    data.diff = difficulty;
    const g = duel();
    g.b.p = fighter(1, 0);
    g.brain = 0;
    const memory = readFight(g, 0.01);
    memory.combo = "j";
    bot(g, 0.01);
    assert.equal(g.b.action.k, "j");
    assert.equal(g.b.energy, 94);
    assert.equal(g.b.shots, 1);
  }
  mode = 2;
  const spar = duel();
  spar.brain = 0;
  step(spar, 20);
  assert(!spar.scout && !spar.b.action);
  mode = oldMode;
  data.diff = oldDiff;
  console.log(
    "V10 · 5 styles, 3 difficultés, mémoire sur 8 gestes, garde, feinte, fatigue, interruption et sparring vérifiés.",
  );
}

// V15. Track a planted ankle in world space over most of a support phase.
for (const sign of [-1, 1]) {
  const f = duel(),
    p = f.a;
  p.stride = p.walk = sign;
  p.steps = 0.55 * Math.PI;
  const support = pose(f, p).legs[0].foot;
  for (let i = 0; i < 18; i++) {
    movePair(f, 0.01);
    const P = pose(f, p);
    assert(P.legs[0].foot.distanceTo(support) < 0.001);
    assert(P.legs[1].foot.y > support.y);
  }
}
{
  const f = duel(),
    p = f.b;
  const fresh = pose(f, p);
  p.energy = 0;
  const tired = pose(f, p);
  assert(tired.arms[0].hand.y < fresh.arms[0].hand.y - 0.12);
  p.guard = true;
  assert(pose(f, p).arms[0].hand.y > fresh.arms[0].hand.y);
  p.guard = false;
  p.impact = {
    at: 0,
    k: "k",
    zone: "head",
    strength: 1,
    push: 0.1,
    lateral: 0.04,
  };
  f.elapsed = 0.03;
  assert.equal(reaction(f, p).follow, 0);
  f.elapsed = 0.18;
  assert(reaction(f, p).follow > 0.95);
  assert(reaction(f, p).turn > 0);
  p.impact.lateral = -0.06;
  assert(reaction(f, p).turn < 0);
  f.phase = "out";
  f.w = true;
  f.delay = 0.4;
  p.landing = { zone: "body", duration: 0.81, wall: false, drift: 0.21 };
  const curled = pose(f, p);
  p.landing.zone = "head";
  const flat = pose(f, p);
  assert(Math.abs(curled.arms[0].shoulder.y - curled.arms[1].shoulder.y) > 0.2);
  assert(
    curled.legs[0].foot.distanceTo(curled.hip) <
      flat.legs[0].foot.distanceTo(flat.hip),
  );
}
console.log(
  "V15 · Appuis avant et arrière, fatigue, direction des impacts et repli au sol vérifiés.",
);

// V20. Five distinct guards, feet planted and identical poses in a replay.
{
  const f = duel(),
    p = f.a;
  f.elapsed = 0.68;
  const poses = [];
  for (let style = 0; style < 5; style++) {
    p.p = fighter(0, style);
    const now = pose(f, p);
    const later = pose({ ...f, elapsed: 0.88 }, p);
    const slow = pose({ ...f, phase: "replay", visualPhase: "live" }, p);
    assert.deepEqual(now, slow);
    assert.deepEqual(
      now.legs.map((l) => l.foot),
      later.legs.map((l) => l.foot),
    );
    assert(now.arms[0].hand.distanceTo(later.arms[0].hand) > 0.001);
    poses.push(now);
  }
  assert.equal(new Set(poses.map((x) => x.arms[0].hand.y)).size, 5);
  assert(poses[1].arms[0].hand.y > poses[2].arms[0].hand.y + 0.13);
  assert(poses[2].hip.y < poses[4].hip.y);
  for (const k of ["j", "k", "o", "l", "i"]) {
    const [, d, h] = attacks[k];
    p.action = { k, t: h, d, h, aim: 0 };
    const hit = pose(f, p);
    assert(Math.abs(hit.pelvis) > 0.1);
    p.action.t = d;
    const end = pose(f, p);
    p.action = null;
    const rest = pose(f, p);
    assert(Math.abs(end.pelvis - rest.pelvis) < 1e-6);
    assert(end.head.distanceTo(rest.head) < 1e-6);
  }
}

// V23. Adaptive speed, manual override and sub-frame seeking from both corners.
for (const win of [true, false]) {
  mode = 0;
  const f = duel(),
    p = win ? f.a : f.b,
    q = win ? f.b : f.a;
  f.o = orgs[0];
  f.tape = [];
  f.arena = { draw: () => {} };
  step(f, 45);
  q.hp = 0.1;
  assert(go("i", p));
  p.action.t = p.action.h;
  hit(p, q, p.action);
  record(f);
  step(f, 125);
  assert.equal(q.landing.sweep, 1);
  f.phase = "result";
  const tape = JSON.stringify(f.tape),
    save = JSON.stringify(data);
  startReplay();
  assert(f.autoKO);
  assert.equal(q.landing, null);
  assert(koTiming(f).speed > 0.8);
  seekImpact();
  assert(f.filmPaused && koTiming(f).speed < 0.22);
  const time = f.koAt + 0.255;
  const mark =
    (time - f.tape[0].elapsed) / (f.tape.at(-1).elapsed - f.tape[0].elapsed);
  scrubReplay(mark);
  assert(Math.abs(f.elapsed - time) < 1e-8);
  const down = pose(f, q);
  scrubReplay(0.94);
  scrubReplay(0.02);
  scrubReplay(mark);
  assert.deepEqual(pose(f, q), down);
  for (const speed of [0.5, 0.25, 1]) {
    speedReplay();
    assert(!f.autoKO);
    assert.equal(f.filmSpeed, speed);
  }
  speedReplay();
  assert(f.autoKO);
  stopReplay();
  assert.equal(f.phase, "result");
  assert.equal(JSON.stringify(data), save);
  assert.equal(JSON.stringify(f.tape), tape);
}
mode = 2;
console.log(
  "V23 · KO des deux côtés, ralenti automatique, vitesses manuelles, retour arrière et sauvegarde vérifiés.",
);
