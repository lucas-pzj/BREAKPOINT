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
