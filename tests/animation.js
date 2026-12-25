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
