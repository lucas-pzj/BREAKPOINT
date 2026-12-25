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
