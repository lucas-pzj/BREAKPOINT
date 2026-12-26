mode = 2;
function trainHold(index) {
  const f = duel();
  f.o = orgs[0];
  f.arena = {
    draw: () => {
      for (const p of [f.a, f.b]) assert(Number.isFinite(pose(f, p).head.x));
    },
  };
  practice(f, index);
  return f;
}
function actionStep(f, key, n, p = f.a) {
  assert(go(key, p), "Action " + key + " indisponible");
  step(f, n);
}
function resolvePrompts(f, count) {
  for (let i = 0; i < 3; i++) {
    step(f, 18);
    const k = f.lock.required[i],
      choice = i < count ? k : lockKeys.find((other) => other !== k);
    press(choice);
    release(choice);
  }
}
// Carry the clinch into all eight fence panels. Releasing guard doesn't break the hold.
for (let n = 0; n < 8; n++) {
  const f = duel();
  f.spin = (n * Math.PI) / 4;
  setDistance(f, 0.94, f.spin);
  press(" ");
  assert(go("u", f.a));
  release(" ");
  assert.equal(f.clinch, 1);
  assert(!f.ground);
  press("right");
  step(f, 350);
  release("right");
  assert(nearFence(f));
  assert(fenceGap(f.b) > -1e-6);
  assert(Math.abs(spacing(f) - 0.58) < 1e-6);
  actionStep(f, "k", 60);
  assert(f.b.bodyDamage > 0 && f.b.headDamage === 0);
  actionStep(f, "u", 115);
  assert.equal(f.ground, 1);
  assert.equal(f.level, 1);
  assert.equal(f.a.downs, 1);
  assert.equal(f.clinch, 0);
  assert(f.a.controlTime > 3);
}
{
  const f = trainHold(2);
  actionStep(f, "u", 135);
  assert.equal(f.clinch, 1);
  assert.equal(f.a.reversals, 1);
  actionStep(f, "e", 124);
  assert.equal(f.clinch, 0);
  assert.equal(f.ground, 0);
}
{
  const f = trainHold(3);
  actionStep(f, "l", 125);
  assert.equal(f.level, 1);
  assert(!go("u", f.a));
  actionStep(f, "j", 45);
  actionStep(f, "k", 64);
  assert.equal(f.a.chain, 2);
  actionStep(f, "l", 126);
  assert.equal(f.level, 2);
  assert.equal(f.a.passes, 2);
  actionStep(f, "u", 86);
  assert.equal(f.lock.name, "Étranglement bras-tête");
  const before = JSON.stringify(data);
  resolvePrompts(f, 2);
  assert.equal(f.ground, 0);
  assert.equal(f.phase, "live");
  assert.equal(f.lesson, "Soumission réussie");
  assert.equal(JSON.stringify(data), before);
}
{
  const f = trainHold(4);
  actionStep(f, "j", 47);
  actionStep(f, "j", 47);
  actionStep(f, "u", 86);
  assert.equal(f.lock.name, "Kimura");
  const snap = frame(f);
  resolvePrompts(f, 1);
  assert.equal(f.ground, 1);
  assert.equal(f.level, 0);
  assert.equal(snap.lock.beat, 0);
}
{
  const f = trainHold(6);
  assert.equal(holdKeys(f, f.a).u, "Pont");
  actionStep(f, "i", 106);
  assert.equal(f.level, 1);
  actionStep(f, "l", 125);
  assert.equal(f.level, 0);
  actionStep(f, "u", 146);
  assert.equal(f.ground, 1);
  assert.equal(f.a.reversals, 1);
}
{
  const f = trainHold(4);
  assert(go("l", f.b));
  step(f, 25);
  press("e");
  step(f, 1);
  release("e");
  assert.equal(f.grip, null);
  assert.equal(f.a.denials, 1);
  assert.equal(f.level, 1);
}
{
  const f = trainHold(7);
  step(f, 142);
  assert.equal(f.lock.side, -1);
  pauseFight();
  const saved = JSON.stringify(frame(f)),
    tape = JSON.stringify(f.tape);
  startReplay();
  scrubReplay(0.35);
  stopReplay();
  assert.equal(JSON.stringify(frame(f)), saved);
  assert.equal(JSON.stringify(f.tape), tape);
  resume();
  resolvePrompts(f, 3);
  assert.equal(f.lesson, "Prise défendue");
  assert.equal(f.phase, "live");
  pauseFight();
  resetPractice();
  assert.equal(f.ground, -1);
  assert.equal(f.tape.length, 0);
}
{
  const f = trainHold(5);
  actionStep(f, "k", 65);
  const flat = 100 - f.b.hp;
  f.b.hp = 100;
  resetDamage(f.b);
  actionStep(f, "i", 62);
  actionStep(f, "k", 65);
  assert(100 - f.b.hp > flat * 1.25);
  assert.equal(f.a.groundHits, 2);
}
for (const side of [1, -1]) {
  for (const level of [1, 2]) {
    const f = trainHold(3 + level);
    mode = 0;
    f.ground = side;
    startLock(f, side === 1 ? f.a : f.b);
    if (side === 1) resolvePrompts(f, 3);
    else for (let i = 0; i < 490 && f.phase === "live"; i++) step(f, 1);
    assert.equal(f.phase, "out");
    assert.equal(f.w, side === 1);
    assert.equal(f.method, "Soumission");
    assert.equal(
      data.log[0].method,
      level === 1 ? "Kimura" : "Étranglement bras-tête",
    );
    mode = 2;
  }
}
{
  const f = trainHold(6);
  f.rounds = 2;
  mode = 0;
  startLock(f, f.b);
  f.time = 0.08;
  step(f, 10);
  assert.equal(f.phase, "break");
  nextRound();
  assert.equal(f.ground, 0);
  assert.equal(f.level, 0);
  assert(!f.clinch && !f.lock && !f.grip);
}
console.log(
  "V6 · Huit parois, clinch, positions, frappes, défenses, deux soumissions, pause, ralenti et fin de round validés.",
);

// V22. Follow both routes out of half guard and test both corners.
mode = 2;
{
  const f = trainHold(4);
  actionStep(f, "i", 65);
  assert.equal(holdKeys(f, f.a).l, "Latéral");
  actionStep(f, "l", 125);
  assert.equal(f.level, 3);
  assert.equal(grappleLabel(f), "Contrôle latéral");
  assert(!go("u", f.a));
  actionStep(f, "j", 50);
  actionStep(f, "o", 50);
  actionStep(f, "u", 90);
  assert.equal(f.lock.name, "Americana");
  resolvePrompts(f, 1);
  assert.equal(f.level, 1);
  assert.equal(f.ground, 1);
  assert.equal(f.b.denials, 1);
}
{
  const f = trainHold(8);
  actionStep(f, "l", 125);
  assert.equal(f.level, 2);
  const g = trainHold(9);
  actionStep(g, "l", 125);
  assert.equal(g.level, 1);
  const h = trainHold(9);
  actionStep(h, "u", 145);
  assert.equal(h.ground, 1);
  assert.equal(h.level, 0);
}
{
  const f = trainHold(10);
  assert.equal(holdKeys(f, f.a).i, "Pont");
  actionStep(f, "j", 50);
  actionStep(f, "j", 50);
  assert.equal(holdKeys(f, f.a).i, "Triangle");
  actionStep(f, "i", 90);
  assert.equal(f.lock.name, "Triangle");
  assert.equal(f.lock.side, 1);
  resolvePrompts(f, 0);
  assert.equal(f.ground, -1);
  assert.equal(f.a.chain, 0);
  const g = trainHold(11);
  step(g, 150);
  assert.equal(g.lock.name, "Triangle");
  assert.equal(g.lock.side, -1);
  resolvePrompts(g, 3);
  assert.equal(g.lesson, "Prise défendue");
  assert.equal(g.ground, 0);
}
for (const side of [1, -1]) {
  for (const level of [0, 3]) {
    const f = trainHold(level ? 8 : 10);
    const attacker = side === 1 ? f.a : f.b;
    f.ground = level ? side : -side;
    f.spin = 0.6;
    setDistance(f, 0.66, f.spin);
    attacker.chain = 2;
    const key = level ? "u" : "i";
    assert(go(key, attacker));
    step(f, 26);
    assert(stopMove(f, side === 1 ? f.b : f.a));
    assert.equal(f.grip, null);
    step(f, 60);
    actionStep(f, key, 90, attacker);
    assert.equal(f.lock.name, level ? "Americana" : "Triangle");
    const saved = frame(f);
    step(f, 20);
    const required = f.lock.required[0];
    lockBeat(f, side === -1 ? required : lockKeys.find((k) => k !== required));
    assert(f.lock.resisted);
    step(f, 20);
    for (const p of [f.a, f.b]) {
      const P = pose(f, p);
      assert(
        [
          P.hip,
          P.chest,
          P.head,
          ...P.legs.map((l) => l.foot),
          ...P.arms.map((a) => a.hand),
        ].every((v) => v.toArray().every(Number.isFinite)),
      );
      assert.deepEqual(
        P,
        pose({ ...f, phase: "replay", visualPhase: "live" }, p),
      );
    }
    restoreFrame(f, saved);
    assert.equal(f.lock.beat, 0);
    mode = 0;
    resolvePrompts(f, side === 1 ? 3 : 0);
    assert.equal(f.phase, "out");
    assert.equal(f.w, side === 1);
    assert.equal(data.log[0].method, matLocks[level]);
    mode = 2;
  }
}
console.log(
  "V22 · Passages latéraux, Americana et triangle des deux côtés, défense et ralenti vérifiés.",
);
