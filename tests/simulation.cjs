const vm = require("vm"),
  fs = require("fs"),
  assert = require("node:assert/strict");
let doc = {
  classList: { add() {}, remove() {} },
  querySelector: () => doc,
  querySelectorAll: () => [],
  createElement: () => doc,
  getContext: () => doc,
  fillRect() {},
  clearRect() {},
  toDataURL() {},
  style: { setProperty() {} },
  addEventListener() {},
  showModal() {},
  close() {},
  documentElement: { style: { setProperty() {} } },
};
const memory = new Map();
const context = {
  setTimeout,
  performance,
  document: doc,
  window: doc,
  navigator: {},
  localStorage: {
    setItem(k, v) {
      memory.set(k, v);
    },
    getItem(k) {
      return memory.get(k) ?? "null";
    },
  },
  Audio: function () {
    this.play = () => Promise.resolve();
    this.pause = () => {};
  },
  console,
  assert,
  Intl,
  scrollTo() {},
  THREE: require("../dist/assets/three.js"),
};
vm.runInNewContext(
  ["promos", "menu", "career", "grappling", "fight", "scene"]
    .map((x) => fs.readFileSync("dist/" + x + ".js", "utf8"))
    .join("\n") +
    `
assert.equal(orgs.length,655);assert.equal(countries.length,124);
for(const o of orgs){assert(o.t>=1&&o.t<=5);assert(o.u.startsWith('http'));country(o.c);detail(o.id)}
directory();filter='hexagone';listOrgs();assert(docTest=!!$('#orglist').innerHTML.includes('Hexagone'));create();debut();assert.equal(tier(),1);
function init(a,b){F={a:combatant(a,1),b:combatant(b,-1),r:1,rounds:1,time:45,phase:'live',elapsed:0,delay:0,brain:0,ground:0,sub:0,shake:0,freeze:0,msg:'',ttl:0,drill:0,spin:0,go:0,history:[]};return F}
let c=data.career;for(let j=0;j<12;j++){let i=offers()[0].id;contract(i);assert(c.contract);let f=init(c.f,c.contract.foe);f.a.score=22;bell();assert(f.w);assert.equal(f.method,'Décision')}
assert.equal(tier(),5);assert.equal(c.belts.length,1);console.log('Career',c.w,c.cash,c.belts);
for(const i of [0,12]){choose(i);setup(1);makeTour();for(let j=0;j<3;j++){let f=init(...data.tour.a);endFight(true,'KO')}assert(!data.tour)}assert.equal(data.trophies,2);
mode=0;
for(let i=0;i<60;i++){let f=init(fighter(i%12),fighter((i+1)%12));data.diff=i%3;for(let j=0;j<12000&&f.phase!=='out';j++){if(f.phase==='break')nextRound();if(j%36===0)press(pick('jkliujkoe'));tick(f,1/60);if(j%35===0){let a=pose(f,f.a);assert(isFinite(a.arms[1].elbow.x));assert(isFinite(a.legs[0].knee.y))}}assert(f.phase==='out');assert(f.method);assert(f.a.energy>=0&&f.b.energy>=0)}
console.log('Simulations',data.log.slice(0,60).map(x=>x.method).reduce((a,v)=>(a[v]=(a[v]||0)+1,a),{}));
`.replace("docTest=", ""),
  context,
);

vm.runInNewContext(fs.readFileSync("tests/combat.js", "utf8"), context, {
  filename: "tests/combat.js",
});
vm.runInNewContext(fs.readFileSync("tests/judges.js","utf8"),context,{filename:"tests/judges.js"});
vm.runInNewContext(fs.readFileSync("tests/movement.js", "utf8"), context, {
  filename: "tests/movement.js",
});
vm.runInNewContext(fs.readFileSync("tests/animation.js", "utf8"), context, {
  filename: "tests/animation.js",
});
vm.runInNewContext(fs.readFileSync("tests/grappling.js", "utf8"), context, {
  filename: "tests/grappling.js",
});
const persisted = memory.get("cvgmma1");
vm.runInNewContext(
  ["promos", "menu", "career"]
    .map((x) => fs.readFileSync("dist/" + x + ".js", "utf8"))
    .join("\n") + "\ncareer();assert(data.career.w>0);",
  { ...context },
);
assert.equal(memory.get("cvgmma1"), persisted);
vm.runInNewContext(fs.readFileSync("tests/screen.js", "utf8"), context, {
  filename: "tests/screen.js",
});
vm.runInNewContext(fs.readFileSync("tests/career.js", "utf8"), context, {
  filename: "tests/career.js",
});
assert.equal(memory.get("cvgmma1"), persisted);

// Separate boot in portrait with an independent top-layer dialog.
{
  const orientation = {
    matches: true,
    addEventListener(type, fn) {
      assert.equal(type, "change");
      this.change = fn;
    },
  };
  const gate = {
    open: false,
    addEventListener(type, fn) {
      this[type] = fn;
    },
    showModal() {
      assert(!this.open);
      this.open = true;
    },
    close() {
      this.open = false;
    },
  };
  const page = {
    ...doc,
    matchMedia: (q) =>
      q === "(orientation: portrait)" ? orientation : { matches: false },
    getElementById: (id) => (id === "rotate" ? gate : null),
    querySelector: () => page,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
  };
  const temp = {
    ...context,
    window: page,
    document: page,
    gate,
    orientation,
    requestAnimationFrame: () => 1,
  };
  vm.runInNewContext(
    ["promos", "menu", "career", "grappling", "fight"]
      .map((x) => fs.readFileSync("dist/" + x + ".js", "utf8"))
      .join("\n") +
      `
    function rotateDevice(vertical){orientation.matches=vertical;orientation.change();assert.equal(gate.open,vertical)}
    assert(gate.open);
    let cancelBlocked=false;
    gate.cancel({preventDefault(){cancelBlocked=true}});
    assert(cancelBlocked);
    startFight(fighter(0), fighter(1), orgs[0],3);
    assert.equal(F,null);
    rotateDevice(false);
    pop("Réglages","Test");
    const html=modal.innerHTML;
    rotateDevice(true);rotateDevice(false);
    assert.equal(modal.innerHTML,html);
    assert(modal.open);
    modal.close();
    for(const phase of ["live","intro","exam","replay","out","break","result","pause"]){
      F={phase,o:orgs[0],time:27,elapsed:4,queueTime:.25,touch:{x:1,y:0},filmPaused:false};
      rotateDevice(true);
      const frozen=["intro","live","exam"].includes(phase)?"pause":phase;
      assert.equal(F.phase,frozen);
      if(phase==="replay")assert(F.filmPaused);
      loop(performance.now()+60000);
      assert.equal(F.time,27);assert.equal(F.elapsed,4);
      resume();assert.equal(F.phase,frozen);
      rotateDevice(false);assert.equal(F.phase,frozen);
      if(["intro","live","exam"].includes(phase)){
        assert.equal(F.touch,null);assert.equal(F.queueTime,0);
        resume();assert.equal(F.phase,phase);
      }
    }
    console.log("V7.2 · Portrait bloqué, menu conservé, 8 phases de combat et reprise contrôlées.");
  `,
    temp,
  );
  assert.equal(memory.get("cvgmma1"), persisted);
}
