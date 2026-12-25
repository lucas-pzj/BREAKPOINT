{
  const root = document.documentElement;
  assert.equal(screenControl(), "");
  root.requestFullscreen = function () {
    this.calls = (this.calls || 0) + 1;
  };
  navigator.standalone = true;
  assert.equal(screenControl(), "");
  fullscreen();
  assert.equal(root.calls, undefined);
  navigator.standalone = false;
  window.matchMedia = (query) => ({ matches: query.includes("standalone") });
  assert.equal(screenControl(), "");
  delete window.matchMedia;
  assert.match(screenControl(), /Plein écran/);
  fullscreen();
  assert.equal(root.calls, 1);
  document.fullscreenElement = root;
  assert.match(screenControl(), /Réduire/);
  delete document.fullscreenElement;
  document.fullscreenEnabled = false;
  assert.equal(screenControl(), "");
  delete root.requestFullscreen;
  delete root.calls;
  delete document.fullscreenEnabled;
  delete navigator.standalone;
  console.log(
    "Display: standalone, unsupported, native and restricted modes OK",
  );
}
{
  const f = duel();
  f.o = orgs[0];
  const saved = localStorage.getItem("cvgmma1");
  const handlers = {};
  const panel = {
    addEventListener(type, fn, opts) {
      handlers[type] = { fn, opts };
    },
  };
  bindFightTouches(panel);
  const jab = { dataset: { key: "j" }, setPointerCapture() {} };
  bindAttackButtons([jab]);
  const stick = $("#stick");
  bindStick(f);
  const ev = { pointerId: 1, clientX: 86, clientY: 50, preventDefault() {} };
  stick.onpointerdown(ev);
  const vp = (window.visualViewport = { scale: 1 });
  for (let id = 2; id <= 5; id++) {
    f.queue = null;
    jab.onpointerdown({ ...ev, pointerId: id });
    assert.equal(f.queue, "j");
    assert.equal(f.touch.x, 1);
    jab.onpointerup({ ...ev, pointerId: id });
    assert(!held.has("j"));
    for (const type of ["touchstart", "touchend", "dblclick"]) {
      if (type !== "dblclick") assert.equal(handlers[type].opts.passive, false);
      let prevented = false;
      handlers[type].fn({
        cancelable: true,
        preventDefault() {
          prevented = true;
        },
      });
      assert(prevented);
    }
  }
  vp.scale = 2;
  syncTouchZoom();
  assert.equal(f.phase, "pause");
  assert.equal(f.touch, null);
  assert.equal(f.queueTime, 0);
  syncTouchZoom();
  assert.equal(f.phase, "pause");
  handlers.touchend.fn({
    cancelable: true,
    preventDefault() {
      assert.fail("pinch blocked");
    },
  });
  vp.scale = 1;
  syncTouchZoom();
  assert.equal(f.phase, "pause");
  resume();
  assert.equal(f.phase, "live");
  assert.equal(localStorage.getItem("cvgmma1"), saved);
  delete window.visualViewport;
  console.log(
    "V7.1 · Frappes rapides, joystick simultané, zoom, pause et reprise OK.",
  );
}
