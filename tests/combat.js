// These checks run in the same VM as the game, using the test document.
function duel() {
  held.clear();
  const f = init(fighter(0), fighter(1));
  f.a.x = -0.48;
  f.b.x = 0.48;
  f.brain = 100;
  return f;
}
function step(f, count) {
  for (let i = 0; i < count; i++) {
    tick(f, 0.01);
    record(f);
  }
}
mode = 0;
{
  const themes = orgs.map((o) => arenaTheme(o));
  assert.equal(new Set(themes.map((s) => s.name)).size, 8);
  assert.equal(arenaTheme({ n: "UFC" }).name, "Nuit rouge");
  assert.equal(arenaTheme({ n: "PFL" }, true).secondary, "#ffd465");
  const f = duel();
  f.o = orgs[0];
  f.spec = themes[0];
  const create = document.createElement;
  let draws = 0,
    signals = 0;
  const ctx = new Proxy(
    {
      clearRect() {
        draws++;
      },
      stroke() {
        signals++;
      },
      createLinearGradient() {
        return { addColorStop() {} };
      },
    },
    { get: (obj, k) => obj[k] ?? (() => {}) },
  );
  document.createElement = () => ({ setAttribute() {}, getContext: () => ctx });
  const draw = stands(f, { insertBefore() {} }, null, f.spec);
  document.createElement = create;
  draw(844, 390);
  draw(844, 390);
  assert.equal(draws, 1);
  assert.equal(signals, 0);
  assert(go("k", f.a));
  hit(f.a, f.b, f.a.action);
  const peak = arenaEnergy(f),
    sample = frame(f);
  assert(peak > 0);
  f.elapsed += 0.2;
  draw(844, 390);
  assert(signals > 0);
  tick(f, 0.01);
  assert(arenaEnergy(f) < peak);
  restoreFrame(f, sample);
  assert.equal(arenaEnergy(f), peak);
  console.log(
    "V14 ·",
    themes.length,
    "organisations, huit ambiances, réaction, pause et ralenti vérifiés.",
  );
}
{
  const { a, b } = duel();
  b.guard = true;
  assert(go("o", a));
  hit(a, b, a.action);
  assert.equal(a.bodyHits, 1);
  assert.equal(b.energy, 83);
  assert(b.hp < 95 && b.recover > 1);
}
for (const k of ["i", "j", "k", "o", "l", "u"]) {
  const f = duel(),
    { a, b } = f;
  assert(go("e", a));
  assert(go(k, b));
  hit(b, a, b.action);
  if ("jki".includes(k)) {
    assert.equal(a.hp, 100);
    assert.equal(a.slips, 1);
    assert(go("k", a) && a.action.riposte);
    hit(a, b, a.action);
    assert.equal(a.counters, 1);
    assert(b.hp < 86);
  } else {
    assert(a.hp < 100);
    assert.equal(a.slips, 0);
  }
}
{
  const f = duel();
  go("e", f.a);
  step(f, 34);
  go("k", f.b);
  hit(f.b, f.a, f.b.action);
  assert(f.a.hp < 100);
}
for (const side of [1, -1])
  for (const technique of ["lift", "sweep"]) {
    const f = duel(),
      attacker = side === 1 ? f.a : f.b,
      defender = side === 1 ? f.b : f.a;
    if (technique === "lift") {
      f.a.x = -0.71;
      f.b.x = 0.71;
    }
    assert(go("u", attacker));
    assert.equal(attacker.action.technique, technique);
    const contact = technique === "lift" ? 34 : 26;
    assert.equal(attacker.energy, technique === "lift" ? 80 : 85);
    step(f, contact - 1);
    assert.equal(f.ground, 0);
    step(f, 2);
    assert.equal(f.ground, side);
    assert.equal(f.previous.technique, technique);
    assert(transition(f) < 0.02);
    assert(defender.bodyDamage > 0);
    const height = () => pose(f, defender).head.y;
    let previousHeight = height(),
      minFootPeak = 0;
    for (let i = 0; i < 50; i++) {
      step(f, 1);
      const model = pose(f, defender);
      // Compare the take-off, before the feet cross behind the opponent.
      if (transition(f) <= 0.55)
        minFootPeak = Math.max(
          minFootPeak,
          Math.min(...model.legs.map((l) => l.foot.y)),
        );
      assert(Math.abs(height() - previousHeight) < 0.1);
      assert(Number.isFinite(pose(f, attacker).arms[1].elbow.x));
      previousHeight = height();
    }
    assert(technique === "lift" ? minFootPeak > 0.56 : minFootPeak < 0.4);
    assert(height() < 0.2 && f.level === 0);
    const ankles = pose(f, defender).legs.map((leg) => leg.foot);
    assert(ankles.every((v) => v.y > 0.45));
    assert(Math.abs(ankles[0].z - ankles[1].z) < 0.12);
    rise();
    assert(height() < 0.2);
    step(f, 46);
    assert(height() > 1.4);
  }
{
  mode = 2;
  const f = duel();
  for (const key of "jkoli") {
    f.b.x = f.a.x + 1;
    assert(go(key, f.a));
    step(f, 95);
  }
  assert.equal(drillKeys[f.drill], "e");
  step(f, 93);
  assert.equal(f.b.action?.k, "i");
  assert(go("e", f.a));
  step(f, 25);
  assert.equal(f.a.slips, 1);
  assert.equal(drillKeys[f.drill], "u");
  assert(go("u", f.a));
  step(f, 45);
  assert.equal(f.drill, 0);
  assert.equal(f.ground, 1);
}
{
  mode = 3;
  contract(offers()[0].id);
  const f = init(c.f, c.contract.foe);
  f.tape = [];
  f.arena = {
    draw() {
      for (const p of [f.a, f.b]) assert(Number.isFinite(pose(f, p).head.x));
    },
  };
  f.brain = 200;
  step(f, 500);
  f.a.x = -0.5;
  f.b.x = 0.5;
  f.b.hp = 1;
  go("k", f.a);
  step(f, 180);
  assert.equal(f.phase, "result");
  assert.equal(f.method, "KO");
  const saved = JSON.stringify(data),
    state = JSON.stringify(frame(f)),
    a = f.a,
    b = f.b;
  assert(f.tape.length <= 285);
  for (const skip of [true, false]) {
    startReplay();
    assert.equal(f.phase, "replay");
    assert(f.b.hp > 0);
    if (skip) stopReplay();
    else
      for (let i = 0; i < 550 && f.phase === "replay"; i++) playFrame(f, 0.017);
    assert.equal(f.phase, "result");
    assert.equal(f.a, a);
    assert.equal(f.b, b);
    assert.equal(JSON.stringify(frame(f)), state);
    assert.equal(JSON.stringify(data), saved);
    assert.equal(localStorage.getItem("cvgmma1"), saved);
  }
}
console.log("Esquive, contre, foie, sol, sparring, ralenti et sauvegarde OK");
mode = 0;
// A clean connection affects one area only. A successful high guard absorbs it.
for (const [k, zone] of [
  ["j", "headDamage"],
  ["o", "bodyDamage"],
  ["l", "legDamage"],
  ["k", "headDamage"],
  ["i", "headDamage"],
]) {
  const { a, b } = duel();
  go(k, a);
  hit(a, b, a.action);
  for (const area of damageKeys) assert.equal(b[area] > 0, zone === area);
  assert.equal(b.legs > 0, k === "l");
}
{
  const { a, b } = duel();
  b.guard = true;
  go("k", a);
  hit(a, b, a.action);
  assert.equal(b.headDamage, 0);
}
function energyAfter(damage) {
  const f = duel();
  f.a.energy = 0;
  markHit(f.a, "bodyDamage", damage);
  step(f, 80);
  return f.a.energy;
}
assert(energyAfter(60) < energyAfter(0));
function headStrike(damage) {
  const { a, b } = duel();
  markHit(b, "headDamage", damage);
  go("k", a);
  hit(a, b, a.action);
  return 100 - b.hp;
}
assert(headStrike(60) > headStrike(0));
for (let option = 0; option < 4; option++) {
  const f = duel();
  f.rounds = 2;
  f.a.hp = 53;
  for (const key of damageKeys) markHit(f.a, key, 34);
  bell();
  assert.equal(f.phase, "break");
  focusCorner(option);
  nextRound();
  nextRound();
  assert.equal(f.r, 2);
  assert.equal(f.a.hp, option ? 62 : 68);
  damageKeys.forEach((key, i) =>
    assert.equal(f.a[key], i + 1 === option ? 14 : 34),
  );
  assert.equal(f.a.legs, f.a.legDamage * 0.006);
}
{
  mode = 3;
  const org = offers()[0].id;
  contract(org);
  const q = c.contract,
    f = init(c.f, q.foe),
    cash = c.cash;
  f.a[objective(q.foe).key] = objective(q.foe).count;
  markHit(f.a, "headDamage", 51);
  endFight(true, "KO");
  assert.equal(c.cash - cash, 1.25 * q.prize);
  assert.equal(c.lastReport.pay, 1.25 * q.prize);
  assert.equal(c.wear.key, "headDamage");
  assert.equal(c.wear.load, 18);
  assert(campReport(c).includes("Récupérer"));
  const fresh = combatant(c.f, 1);
  applyWear(fresh, c);
  assert.equal(fresh.headDamage, 18);
  assert.equal(fresh.carry, 18);
  const campBefore = c.camp;
  recoverCamp();
  recoverCamp();
  assert.equal(c.camp, campBefore - 1);
  assert.equal(c.wear, null);
  c.camp = 0;
  c.cash = 1000;
  c.wear = { key: "legDamage", load: 14 };
  recoverCamp();
  assert.equal(c.cash, 0);
  assert.equal(c.wear, null);
  contract(org);
  c.wear = { key: "legDamage", load: 19 };
  const g = init(c.f, c.contract.foe);
  applyWear(g.a, c);
  assert.equal(g.a.legs, 0.114);
  endFight(false, "Décision");
  assert.equal(c.wear, null);
  assert.equal(c.l, 1);
  assert.equal(c.camp, 2);
}
console.log(
  "V3 · Deux projections, trois zones, quatre choix de coin, prime et récupération validés.",
);
{
  const priorMode = mode;
  mode = 0;
  for (const s of [-1, 1]) {
    const f = duel(),
      p = s === 1 ? f.a : f.b;
    f.o = orgs[0];
    f.tape = [];
    f.arena = { draw() {} };
    step(f, 4);
    const clean = frame(f);
    p.impact = { at: 0, zone: "head", k: "k", strength: 1 };
    markHit(p, "headDamage", 48);
    facialHit(p, "k", 24);
    facialHit(p, "k", 24);
    p.reviewAt = 0.29;
    assert.equal(p.leftEye, 0);
    assert.equal(p.rightEye, 48);
    assert.equal(clean[s === 1 ? "a" : "b"].rightEye, 0);
    assert(injuryNote(p).includes("Arcade ouverte"));
    step(f, 28);
    assert.equal(f.phase, "exam");
    const frozen = [f.time, f.elapsed, p.energy];
    press("k");
    assert(!held.has("k"));
    pauseFight();
    assert.equal(f.phase, "pause");
    resume();
    assert.equal(f.phase, "exam");
    step(f, 160);
    assert.deepEqual([f.time, f.elapsed, p.energy], frozen);
    f.brain = 100; // Isolate the restart from random CPU attacks.
    step(f, 195);
    f.brain = 100;
    step(f, 125);
    assert.equal(f.phase, "live");
    assert.equal(examDue(p), 0);
    markHit(p, "headDamage", 31);
    facialHit(p, "i", 31);
    p.reviewAt = f.elapsed + 0.29;
    p.impact = { at: f.elapsed, zone: "head", k: "i", strength: 1 };
    const logs = data.log.length;
    step(f, 540);
    assert.equal(f.phase, "result");
    assert.equal(f.w, s === -1);
    assert.equal(f.method, "TKO");
    assert.equal(p.hp, 100);
    assert.equal(data.log[0].method, "TKO · Arrêt médical");
    assert.equal(data.log.length, logs + 1);
    const saved = JSON.stringify(data);
    startReplay();
    scrubReplay(0.45);
    stopReplay();
    assert.equal(JSON.stringify(data), saved);
    assert.equal(p.rightEye, 79);
  }
  const g = duel();
  g.rounds = 2;
  const p = g.a;
  markHit(p, "headDamage", 50);
  facialHit(p, "j", 50);
  p.leftCut = 2;
  bell();
  focusCorner(1);
  nextRound();
  assert.equal(p.leftEye, 30);
  assert.equal(p.leftCut, 0);
  mode = 2;
  facialHit(p, "j", 55);
  g.phase = "live";
  assert(!startExam(g, p));
  resetDamage(p);
  assert.equal(injuryNote(p), "");
  mode = priorMode;
  console.log(
    "V11 · Examens, reprise, TKO médical des deux côtés, soin des arcades et ralenti vérifiés.",
  );
}

// Exercise actual Three.js mesh generation in Node without requiring a GPU.
{
  const stub = () => {};
  const ctx = new Proxy(
    { createRadialGradient: () => ({ addColorStop: stub }), createLinearGradient: () => ({ addColorStop: stub }) },
    { get: (target, key) => target[key] ?? stub },
  );
  const oldContext = view.getContext;
  view.replaceChildren = stub;
  view.clientWidth = 390;
  view.clientHeight = 844;
  view.getContext = () => ctx;
  window.devicePixelRatio = 2;
  const oldRenderer = makeRenderer;
  let frames = 0;
  const healthy = new WeakMap();
  makeRenderer = () => ({
    isWebGLRenderer: true,
    setPixelRatio: stub,
    setSize: stub,
    dispose: stub,
    forceContextLoss: stub,
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      assert(Number.isFinite(camera.position.y));
      const lights = scene.getObjectByName("LED");
      if (data.quality === 0) {
        assert(!lights && !scene.environment);
      } else {
        assert.equal(scene.environment.mapping, THREE.EquirectangularReflectionMapping);
        assert.equal(lights.count, data.quality === 2 ? 144 : 80);
        for (const batch of [lights, scene.getObjectByName("Bloom"), scene.getObjectByName("Beams")]) {
          assert(batch.isInstancedMesh);
          assert(batch.instanceMatrix.array.every(Number.isFinite));
          assert(batch.instanceColor.array.every(Number.isFinite));
        }
        let skinCount = 0;
        scene.traverse(obj => {
          if (obj.name !== "armSurface") return;
          const m = obj.material;
          assert(m.isMeshStandardMaterial && m.roughnessMap.isDataTexture);
          assert(Math.abs(m.roughness - (frames%2 ? .4 : .78)) < 1e-6);
          skinCount++;
        });
        assert.equal(skinCount,4);
      }
      let arms = 0,
        legs = 0,
        eyes = 0,
        mouths = 0,
        surfaces = 0,
        bruises = 0;
      scene.traverse((obj) => {
        if (obj.name === "eye") eyes++;
        if (obj.name === "mouth") mouths++;
        if (!obj.geometry) return;
        if (obj.name === "armSurface" || obj.name === "legSurface") {
          if (obj.name === "armSurface") arms++;
          else legs++;
          for (const key of ["position", "normal"])
            assert(obj.geometry.getAttribute(key).array.every(Number.isFinite));
        }
        assert(obj.matrixWorld.elements.every(Number.isFinite));
        const colors = obj.geometry.getAttribute("color");
        if (colors) {
          surfaces++;
          assert(colors.array.every(Number.isFinite));
          // Compare each patch to its own skin, including beard and shadows.
          if (frames % 2 === 0) healthy.set(obj, colors.array.slice());
          const base = healthy.get(obj);
          assert(base);
          if (colors.array.some((x, i) => i % 3 === 1 && x < base[i] * 0.7))
            bruises++;
        }
      });
      assert.deepEqual([arms, legs, eyes, mouths], [4, 4, 4, 2]);
      assert.equal(surfaces, 6);
      assert.equal(bruises, frames % 2 === 0 ? 0 : 6);
      frames++;
    },
  });
  for (let index = 0; index < 16; index += 2) {
    weight = index < 12 ? 7 - index / 2 : 0;
    data.quality = (index + 2) % 3;
    const f = init(fighter(index), fighter(index + 1));
    f.o = orgs[0];
    const arena = buildArena(f);
    arena.draw();
    go("k", f.a);
    f.a.action.t = f.a.action.h;
    f.b.impact = {
      k: "k",
      zone: "head",
      at: 0,
      strength: 0.9,
      x: f.b.x,
      z: 0,
      angle: 0,
    };
    f.elapsed = 0.09;
    f.a.sweat = f.b.sweat = 1;
    for (const p of [f.a, f.b])
      for (const zone of damageKeys) markHit(p, zone, 55);
    arena.draw();
    arena.dispose();
  }
  makeRenderer = oldRenderer;
  console.log("V24 · 16 athlètes, 3 qualités, éclairage, matériaux et sueur vérifiés.");
  // Verify rasterization of the high-detail torso on software-only devices.
  let buffer;
  ctx.createLinearGradient = ctx.createRadialGradient;
  ctx.createImageData = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  ctx.putImageData = (image) => {
    buffer = image.data.slice();
  };
  view.getContext = (type) => (type === "2d" ? ctx : null);
  view.clientWidth = 320;
  view.clientHeight = 180;
  const demo = duel();
  demo.o = orgs[0];
  data.quality = 1;
  const arena = buildArena(demo);
  for (let i = 0; i < 2; i++) arena.draw();
  const before = buffer;
  demo.exam = { s: 1, side: 1, t: 0.5 };
  arena.draw();
  const unmarked = buffer;
  facialHit(demo.a, "k", 53);
  markHit(demo.a, "headDamage", 53);
  demo.a.sweat = 0.91;
  arena.draw();
  assert(buffer.some((v, i) => v !== unmarked[i]));
  resetDamage(demo.a);
  arena.draw();
  assert.deepEqual(buffer, unmarked);
  demo.exam = null;
  arena.draw();
  assert.deepEqual(buffer, before);
  const previousMode = mode;
  mode = 0;
  let panel;
  hud.remove = () => {};
  hud.insertAdjacentHTML = (_, html) => (panel = html);
  demo.phase = "intro";
  demo.rounds = 3;
  demo.delay = 1.55;
  beginShow(demo);
  for (const side of [1, -1]) {
    assert.equal(demo.walkout.side, side);
    const entrant = side === 1 ? demo.a.p : demo.b.p;
    assert(panel.includes(forte(entrant)) && panel.includes("DIRECT"));
    assert(panel.includes("showSteps"));
    tick(demo, 1);
    arena.draw();
    assert(buffer.some((v) => v > 0));
    press("j");
    assert(!held.has("j"));
    demo.phase = "pause";
    const clock = demo.walkout.time;
    tick(demo, 2);
    finishShow(demo);
    assert.equal(demo.walkout.time, clock);
    demo.phase = "intro";
    tick(demo, 2.5);
  }
  assert.equal(demo.walkout.side, 0);
  assert(panel.includes("Face-à-face") && panel.includes("Cardio"));
  assert.equal(panel.match(/bestSkill/g).length, 2);
  assert.equal(panel.match(/versusRow/g).length, 5);
  tick(demo, 4.5);
  assert(!demo.walkout);
  assert.equal(demo.elapsed, 0);
  assert.equal(demo.time, 45);
  assert.equal(demo.a.x, -0.91);
  assert.equal(demo.b.x, 0.91);
  data.showtime = 1;
  beginShow(demo);
  assert.equal(demo.walkout.side, 0);
  finishShow(demo);
  assert(!demo.walkout);
  data.showtime = 2;
  beginShow(demo);
  assert(!demo.walkout);
  delete data.showtime;
  mode = 2;
  beginShow(demo);
  assert(!demo.walkout);
  mode = previousMode;
  demo.phase = "live";
  demo.a.x = -0.48;
  demo.b.x = 0.48;
  console.log(
    "V8 • Entrées, pause, face-à-face, saut et entraînement vérifiés.",
  );
  markHit(demo.a, "bodyDamage", 60);
  arena.draw();
  assert(buffer.some((v, i) => v !== before[i]));
  for (const start of [1, 2, 3, 4, 5, 6, 7]) {
    practice(demo, start);
    arena.draw();
    assert(buffer.some((v) => v > 0));
  }
  arena.dispose();
  view.getContext = oldContext;
  assert.equal(frames, 16);
  console.log(
    "Maillages 3D, visages et couleurs des impacts vérifiés sur les 16 combattants.",
  );
}
