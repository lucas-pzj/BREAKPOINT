// Centimetre checks in both directions. The sparring partner stands still.
mode = 2;
for (const sign of [-1, 1]) {
  const f = duel();
  const start = spacing(f);
  press(sign === 1 ? "up" : "down");
  for (let i = 0; i < 580; i++) {
    const angle = f.spin,
      camera = f.cameraSpin ?? 0;
    step(f, 1);
    assert(Math.abs(f.spin - angle) < 0.02);
    assert(Math.abs(f.cameraSpin - camera) < 0.02);
    assert(Math.abs(f.cameraSpin - f.spin) < 0.38);
    assert(fenceGap(f.a) > 0);
    const model = pose(f, f.a);
    assert(Number.isFinite(model.head.z));
    assert(Math.abs(model.hip.z - f.a.z) < 0.1);
  }
  assert(f.spin * sign > Math.PI * 2);
  assert(
    Math.abs(spacing(f) - start) < 0.012,
    "Side steps must preserve radius",
  );
  assert(f.a.travel > 7.5);
  const snapshot = frame(f);
  step(f, 50);
  restoreFrame(f, snapshot);
  assert.equal(f.spin, snapshot.spin);
  assert.equal(f.a.z, snapshot.a.z);
  assert.equal(f.cameraSpin, snapshot.cameraSpin);
}
// The cage is an octagon. Check every wall and every corner at several headings.
for (let i = 0; i < 64; i++) {
  const f = duel(),
    theta = (i * Math.PI) / 32;
  f.a.x = f.b.x = Math.cos(theta) * 6;
  f.a.z = f.b.z = Math.sin(theta) * 6;
  f.spin = theta - 0.8;
  settle(f, 0.01);
  assert(Math.abs(spacing(f) - 0.76) < 1e-6);
  for (const p of [f.a, f.b]) assert(fenceGap(p) >= -1e-6);
  f.ground = 1;
  settle(f, 0.01);
  assert(Math.abs(spacing(f) - 0.66) < 1e-6);
  rise();
  assert(Math.abs(spacing(f) - 1.4) < 1e-6);
  for (const p of [f.a, f.b]) assert(fenceGap(p) >= -1e-6);
}
{
  const f = duel();
  press("left");
  step(f, 400);
  assert(fenceGap(f.a) < 1e-6 && fenceGap(f.a) >= -1e-6);
  const travel = f.a.travel;
  step(f, 40);
  assert(Math.abs(f.a.travel - travel) < 0.001);
  release("left");
  press("up");
  step(f, 60);
  assert(Math.abs(f.a.z) > 0.5);
  clearMotion(f);
}
{
  const f = duel();
  f.a.x = f.b.x = 0;
  f.a.z = -1;
  f.b.z = 1;
  settle(f, 0.01);
  assert(go("j", f.a));
  hit(f.a, f.b, f.a.action);
  assert.equal(f.b.hp, 100);
  f.a.action = null;
  f.b.z = 0;
  assert(go("j", f.a));
  hit(f.a, f.b, f.a.action);
  assert(f.b.hp < 100 && f.b.z === 0);
  f.a.action = null;
  step(f, 4);
  const partial = f.b.z;
  assert(partial > 0 && partial < f.b.impact.push);
  step(f, 10);
  assert(Math.abs(f.b.z - f.b.impact.push) < 1e-6);
  assert(Math.abs(f.b.x) < 0.001);
}
{
  const f = duel();
  press("up");
  step(f, 25);
  go("j", f.b);
  step(f, 14);
  assert.equal(f.a.pivots, 1);
  assert(f.a.counterUntil > f.elapsed);
  assert(go("k", f.a) && f.a.action.riposte);
}
{
  const f = duel();
  press("down");
  press("right");
  step(f, 100);
  assert(f.a.travel < 1.56 && f.a.z !== 0);
  const d = spacing(f);
  assert(d >= 0.75999);
  clearMotion(f);
  assert(axes(0.1, 0.09, 0.19).x === 0);
  for (const k of ["ArrowUp", "z", "Z", "w"])
    assert.equal(key({ key: k }), "up");
  const stick = $("#stick");
  stick.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 100,
    height: 100,
  });
  stick.setPointerCapture = () => {};
  bindStick(f);
  const event = { pointerId: 5, clientX: 86, clientY: 50, preventDefault() {} };
  stick.onpointerdown(event);
  assert.equal(direction(f).x, 1);
  stick.onpointermove({ ...event, clientX: 50, clientY: 10 });
  assert.equal(direction(f).y, -1);
  stick.onpointercancel(event);
  assert.equal(direction(f).y, 0);
}
{
  const f = duel();
  f.o = orgs[0];
  const controller = { axes: [0.5, -0.5], buttons: [] };
  navigator.getGamepads = () => [null, controller];
  pad();
  assert(direction(f).x > 0 && direction(f).y < 0);
  controller.buttons[9] = { pressed: true };
  for (let i = 0; i < 8; i++) pad();
  assert.equal(f.phase, "pause");
  controller.buttons[9].pressed = false;
  pad();
  controller.buttons[9].pressed = true;
  for (let i = 0; i < 8; i++) pad();
  assert.equal(f.phase, "live");
  controller.buttons[9].pressed = false;
  controller.axes = [0, 0];
  controller.buttons[12] = { pressed: true };
  pad();
  assert.equal(direction(f).y, -1);
  navigator.getGamepads = () => [];
  pad();
  assert.equal(direction(f).y, 0);
  assert(!gameKeys.size);
}
console.log(
  "V4 · Tours complets dans les deux sens, cage, portée, pas de côté, ralenti joystick et manette simulée validés.",
);
