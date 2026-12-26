{
  const checkpoint = JSON.stringify(data);
  for (const id of [1, 13]) {
    create();
    draftPick(id);
    draft.look = {
      tone: 0x643423,
      kit: 0xae1934,
      hair: 0,
      beard: false,
      build: -0.08,
    };
    debut();
    const rookie = data.career,
      org = offers()[0].id;
    const foe = offerFoe(rookie, org);
    contract(org);
    // Restore a V6 save in the middle of camp with a signed contract.
    delete rookie.life;
    delete rookie.contract.term;
    rookie.wear = { key: "bodyDamage", load: 12 };
    const old = JSON.stringify(rookie);
    const l = circuit(rookie);
    const { life, ...rest } = rookie;
    assert.equal(JSON.stringify(rest), old);
    assert.equal(orderOf(rookie).length, id < 12 ? 12 : 4);
    assert.equal(rookie.contract.foe.i, foe.i);
    career();
    financeDesk();
    gymDesk();
    rankingDesk();
    socialDesk();
    joinGym(4);
    assert.equal(l.gym, 0);
    signSponsor(2);
    assert.equal(l.sponsor, null);
    signSponsor(0);
    assert.equal(l.sponsor.left, 3);
    shareCamp();
    shareCamp();
    assert.equal(l.fans, 135);
    const before = l.ratings[id];
    let duelCard = init(rookie.f, rookie.contract.foe);
    finish(false, "Décision", duelCard);
    assert.equal(rookie.cash, 190);
    assert(l.ratings[id] < before);
    assert.equal(l.posted, false);
    assert.equal(l.records[foe.i].losses, 1);
    assert.equal(l.sponsor.left, 2);
    negotiate(org, foe.i);
    contract(org, 2, foe.i);
    assert.equal(rookie.contract.foe.i, foe.i);
    const current = rookie.contract;
    answerPress(2);
    answerPress(3);
    contract(org, 1);
    assert.equal(rookie.contract, current);
    assert.equal(current.press, 2);
    duelCard = init(rookie.f, current.foe);
    finish(true, "KO", duelCard);
    assert.equal(rookie.lastReport.pay, 560 + 200 + 90);
    assert.equal(l.records[foe.i].wins, 1);
    assert.equal(l.sponsor.left, 1);
    joinGym(1);
    const points = rookie.f.s[0];
    train(0);
    assert.equal(rookie.f.s[0], points + 4);
    assert.equal(rookie.cash, 740);
    contract(org, 1);
    answerPress(3);
    const stamina = rookie.contract.foe.s[4];
    answerPress(3);
    assert.equal(rookie.contract.foe.s[4], stamina);
    finish(false, "KO", init(rookie.f, rookie.contract.foe));
    assert.equal(rookie.lastReport.pay, 240 + 90);
    assert.equal(l.sponsor, null);
    assert.equal(
      rookie.cash,
      l.ledger.reduce((sum, row) => sum + row[1], 0),
    );
    assert.equal(rookie.cash, 1070);
    train(2);
    train(3);
    train(4);
    train(1);
    assert.equal(rookie.cash, 70);
    assert.equal(l.previous.length, orderOf(rookie).length);
    assert.equal(
      JSON.stringify(rookie),
      JSON.stringify(JSON.parse(localStorage.getItem("cvgmma1")).career),
    );
    for (const o of orgs)
      for (const j of [0, 1, 2]) {
        const t = fightTerms(prize(o), j);
        assert(Number.isSafeInteger(t.win) && Number.isSafeInteger(t.loss));
      }
  }
  data = JSON.parse(checkpoint);
  save();
  console.log(
    "V7 · Migration V6, deux divisions, promesse, contrats, sponsors, revanche, coach, classement et solde vérifiés.",
  );
}
{
  const stub = () => {};
  const ctx = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop: stub }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData(image) {
        pixels = image.data.slice();
      },
    },
    { get: (target, key) => target[key] ?? stub },
  );
  let pixels;
  const oldContext = view.getContext;
  view.clientWidth = 145;
  view.clientHeight = 270;
  view.getContext = (type) => (type === "2d" ? ctx : null);
  window.buildArena = buildArena;
  create();
  studio(true);
  assert(studioSession.arena);
  const first = pixels;
  assert(first.some((x) => x > 0));
  changeLook("kit", 5);
  assert(pixels.some((x, i) => x !== first[i]));
  const front = pixels;
  turnModel(160);
  assert(pixels.some((x, i) => x !== front[i]));
  keepLook();
  assert.equal(draft.look.kit, 0xf35415);
  assert.equal(studioSession, null);
  const snapshot = JSON.stringify(data);
  const oldDraft = draft;
  for (const id of [0, 13]) {
    create();
    draftPick(id);
    studio(true);
    // The preview owns its animation and never advances the current fight.
    const saveBefore = localStorage.getItem("cvgmma1");
    const fighterBefore = JSON.stringify(draft);
    const liveBefore = JSON.stringify(frame(F));
    // The test document doubles as every DOM element, including hidden menus.
    const wasHidden = document.hidden;
    document.hidden = false;
    const callbacks = new Map();
    let seq = 0;
    globalThis.requestAnimationFrame = (fn) => {
      callbacks.set(++seq, fn);
      return seq;
    };
    globalThis.cancelAnimationFrame = (id) => callbacks.delete(id);
    const renderNext = (now) => {
      assert.equal(callbacks.size, 1);
      const [id, fn] = callbacks.entries().next().value;
      callbacks.delete(id);
      fn(now);
    };
    turnModel(-41);
    const initialPose = pixels;
    studioTab(3);
    assert(studioPanel(studioSession).includes("previewEntrance()"));
    const arrivals = new Set();
    for (let i = 0; i < 4; i++) {
      changeLook("entrance", i);
      previewEntrance();
      renderNext(performance.now() + 2800);
      const f = studioSession.frame;
      assert(f.entrancePreview > 0.79 && f.entrancePreview < 1);
      const pair = {
        ...f,
        studio: false,
        entrancePreview: null,
        walkout: { side: 1, progress: f.entrancePreview, time: f.elapsed },
      };
      const preview = pose(f, f.a);
      assert.deepEqual(preview.arms, pose(pair, f.a).arms);
      arrivals.add(JSON.stringify(preview.arms.map((a) => a.hand)));
    }
    assert.equal(arrivals.size, 4);
    delete studioSession.look.entrance;
    studioTab(0);
    assert.equal(callbacks.size, 0);
    previewVictory();
    previewStrikes();
    const session = studioSession;
    assert.equal(callbacks.size, 1);
    assert.equal(session.strikes.speed, 0.5);
    assert.equal(session.frame.demo, true);
    assert.equal(session.strikes.label, "Jab");
    const time = performance.now();
    renderNext(time + 1100);
    assert.equal(session.strikes.label, "Crochet");
    renderNext(time + 2650);
    assert.equal(session.strikes.label, "High kick");
    strikeControl("speed");
    assert.equal(session.strikes.speed, 1);
    for (const k of studioMoves) {
      chooseStrike(k);
      strikeControl("impact");
      const f = session.frame;
      assert.equal(callbacks.size, 0);
      assert.equal(f.a.action.k, k);
      assert.equal(f.a.action.t, attacks[k][2]);
      assert.equal(strikeMotion(f.a.action).drive, 1);
      assert.equal(f.a.energy, 100);
      assert.equal(f.a.shots, 0);
      const hitPose = pose(f, f.a);
      const shot = pixels;
      turnModel(132);
      assert(pixels.some((v, i) => shot[i] !== v));
      turnModel(73);
      assert.deepEqual(pixels, shot);
      assert.deepEqual(pose(f, f.a), hitPose);
      strikeControl("play");
      assert.equal(callbacks.size, 1);
      strikeControl("play");
      assert.equal(callbacks.size, 0);
    }
    endStrikes();
    assert.equal(session.frame.a.action, null);
    assert.equal(session.frame.b.x, 1.8);
    assert.equal(session.frame.angle, (-41 * Math.PI) / 180);
    assert.deepEqual(pixels, initialPose);
    assert.equal(JSON.stringify(draft), fighterBefore);
    assert.equal(localStorage.getItem("cvgmma1"), saveBefore);
    assert.equal(JSON.stringify(frame(F)), liveBefore);
    previewStrikes();
    document.hidden = true;
    renderNext(performance.now() + 100);
    document.hidden = false;
    assert(session.strikes.paused);
    assert.equal(callbacks.size, 0);
    strikeControl("play");
    const lateFrame = [...callbacks.values()][0];
    stopStudio();
    lateFrame(performance.now());
    assert.equal(callbacks.size, 0);
    document.hidden = wasHidden;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
    studio(true);
    for (const group of [0, 1, 2]) {
      studioTab(group);
      studioZoom();
      assert.equal(studioSession.frame.focus, group === 0 ? "face" : "chest");
      studioZoom();
    }
    for (const [key, index] of [
      ["hair", 6],
      ["hairColor", 3],
      ["arms", 2],
      ["tattoo", 3],
      ["placement", 2],
      ["gloves", 1],
      ["trim", 3],
      ["victory", 2],
    ]) {
      const before = pixels;
      changeLook(key, index);
      if (!["placement", "victory"].includes(key))
        assert(
          pixels.some((x, i) => x !== before[i]),
          key,
        );
    }
    const s = studioSession;
    const poses = [];
    for (const style of looks.victory[2]) {
      s.look.victory = style;
      const f = s.frame;
      Object.assign(f, {
        phase: "out",
        delay: 0.07,
        w: true,
        method: "Décision",
      });
      const winner = pose(f, f.a);
      const replay = pose({ ...f, phase: "replay", visualPhase: "out" }, f.a);
      assert.deepEqual(winner.arms, replay.arms);
      poses.push(JSON.stringify(winner.arms.map((a) => a.hand)));
    }
    assert.equal(new Set(poses).size, 7);
    changeLook("entrance", 2);
    keepLook();
    debut();
    const saved = JSON.parse(localStorage.getItem("cvgmma1")).career.f;
    assert.deepEqual(saved.look, draft.look);
    assert.equal(saved.look.entrance, 2);
    assert.equal(saved.look.victory, 6);
    studio(false);
    changeLook("tattoo", 0);
    stopStudio();
    assert.equal(data.career.f.look.tattoo, 3);
    studio(false);
    changeLook("victory", 1);
    keepLook();
    assert.equal(
      JSON.parse(localStorage.getItem("cvgmma1")).career.f.look.victory,
      1,
    );
    assert.deepEqual(data.career.f.s, saved.s);
  }
  console.log(
    "V20 · Combo, cinq frappes, arrêt sur impact, rotation, reprise et sortie du vestiaire vérifiés.",
  );
  draft = oldDraft;
  data = JSON.parse(snapshot);
  save();
  console.log(
    "V13 · Vestiaire, tatouages, zoom, équipement, sept célébrations, ralenti et sauvegarde des deux divisions vérifiés.",
  );
  console.log(
    "V21 · Quatre entrées, sept victoires, aperçu, ralenti et sauvegarde vérifiés.",
  );
  delete window.buildArena;
  view.getContext = oldContext;
  console.log(
    "V7 · Aperçu 3D du vestiaire, rotation et changement de tenue vérifiés.",
  );
}
{
  const initial = JSON.stringify(data);
  for (const id of [1, 13]) {
    create();
    draftPick(id);
    debut();
    const org = offers()[0].id;
    contract(org);
    const rival = data.career.contract.foe.i;
    mediaDay();
    assert(modal.innerHTML.includes("Premier duel"));
    answerPress(2);
    data = JSON.parse(localStorage.getItem("cvgmma1"));
    const c = data.career,
      l = c.life;
    career();
    faceoffDesk();
    assert(modal.innerHTML.includes("Dernier mot"));
    const conclude = (win, method, r) => {
      const f = init(c.f, c.contract.foe);
      f.r = r;
      finish(win, method, f);
    };
    lastWord(3);
    lastWord(1);
    assert.equal(c.contract.challenge, 3);
    assert.equal(l.fans, 100);
    conclude(true, "KO", 1);
    const r = l.records[rival];
    assert.equal(l.fans, 100 + 200 + 150 + 125 + 60);
    assert.equal(c.lastReport.challenge, "Défi R1 réussi");
    assert(r.history[0].first);
    assert.equal(seriesName(r), "Revanche");
    contract(org, 0, rival);
    assert(mediaContext(c, c.contract).question.includes("KO"));
    answerPress(1);
    lastWord(3);
    const prior = l.fans;
    conclude(false, "Décision", 3);
    assert.equal(l.fans, prior - 60 + 30 + 20);
    assert.equal(seriesName(r), "Trilogie");
    contract(org, 0, rival);
    answerPress(3);
    assert(c.contract.reply.includes("un round"));
    const stamina = c.contract.foe.s[4];
    lastWord(2);
    lastWord(2);
    assert.equal(c.contract.foe.s[4], Math.min(99, stamina + 2));
    assert.equal(r.heat, 100);
    conclude(true, "Soumission", 2);
    for (let i = 0; i < 5; i++) {
      contract(org, 0, rival);
      answerPress(1);
      lastWord(1);
      assert.equal(r.heat, 85);
      conclude(true, "KO", 2);
    }
    assert.equal(r.history.length, 6);
    assert.equal(r.history[0].n, 8);
    assert.equal(r.wins, 7);
    rivalHistory(rival);
    assert(modal.innerHTML.includes("Combat n° 8"));
    delete r.history;
    contract(org, 0, rival);
    mediaDay();
    assert(modal.innerHTML.includes("7 – 1"));
    c.contract.press = 1;
    career();
    faceoffDesk();
    conclude(false, "Décision", 3);
    assert.equal(r.history.length, 1);
  }
  data = JSON.parse(initial);
  save();
  console.log(
    "V16 · Deux divisions, reprise, ancien contrat, choix uniques, défi R1, trilogie et historique vérifiés.",
  );
}
{
  const initial = JSON.stringify(data),
    original = startFight;
  let bout;
  startFight = (a, b, o, rounds) => {
    bout = { a, b, o, rounds };
  };
  for (let i = 0; i < 8; i++) {
    create();
    draftPick(i % 2 ? 13 : 1);
    draft.weight = i;
    debut();
    let c = data.career;
    const org = offers()[0].id;
    c.won[org] = 2;
    c.w = 2;
    contract(org, i % 3);
    const originalStats = c.f.s.slice();
    const plan = [1, 2, 3, 3, 3, 3, 3, 3][i],
      win = i < 5;
    if (plan === 2) c.camp = 0;
    launch();
    assert(modal.innerHTML.includes("Pesée officielle"));
    assert.equal(
      scaleForecast(c, c.contract).limit,
      [570, 610, 660, 700, 770, 840, 930, 1200][i],
    );
    if (plan === 2) {
      weighOfficial(1);
      assert(!c.contract.scale);
    }
    weighOfficial(plan);
    weighOfficial(1);
    assert.equal(c.camp, plan === 1 ? 1 : plan === 2 ? 0 : 2);
    data = JSON.parse(localStorage.getItem("cvgmma1"));
    c = data.career;
    const q = c.contract;
    launch();
    assert(modal.innerHTML.includes("Face-à-face"));
    contract(org, 2);
    answerPress(3);
    assert.equal(c.contract, q);
    assert.equal(q.press, undefined);
    const choice = (i % 3) + 1;
    chooseStare(choice);
    const after = JSON.stringify(c);
    chooseStare(3);
    assert.equal(JSON.stringify(c), after);
    launch();
    assert.equal(bout.rounds, plan === 3 ? 3 : 5);
    assert.equal(bout.a.s[4], originalStats[4] - (plan === 2 ? 3 : 0));
    const cash = win ? "win" : "loss";
    const gross = fightTerms(q.prize, q.term)[cash];
    const net = netPurse(q)[cash];
    assert.equal(net, plan === 3 ? gross * 0.8 : gross);
    const f = init(bout.a, bout.b);
    f.a[objective(q.foe).key] = 10;
    finish(win, "KO", f);
    assert.deepEqual(c.f.s, originalStats);
    assert.equal(c.lastReport.pay, net + q.prize / 4);
    assert.equal(c.lastReport.fine, gross - net);
    assert.equal(c.belts.includes(org), win && plan !== 3);
    assert.equal(
      c.life.ledger.reduce((total, row) => total + row[1], 0),
      c.cash,
    );
    assert.equal(c.life.records[q.foe.i].history[0].scale.plan, plan);
    contract(org);
    weighOfficial(0);
    assert.equal(c.contract.scale.miss, false);
  }
  data = JSON.parse(initial);
  save();
  startFight = original;
  console.log(
    "V17 · 8 catégories, 3 contrats, reprise, double appui, cardio temporaire, primes et titres vérifiés.",
  );
}
{
  const initial = JSON.stringify(data);
  for (const fighterId of [1, 13]) {
    create();
    draftPick(fighterId);
    debut();
    let c = data.career;
    const org = offers()[0].id,
      second = offers()[1].id;
    const fight = (win, miss = false) => {
      contract(org);
      const q = c.contract;
      moveDivision(6);
      assert.equal(c.contract, q);
      assert.notEqual(c.weight, 6);
      const projection = scaleForecast(c, q);
      const over = projection.projected > projection.limit;
      if (miss) assert(over);
      weighOfficial(over ? (miss ? 3 : 2) : 0);
      chooseStare(1);
      finish(win, "KO", init(fightProfile(c), q.foe));
    };
    // Existing V17 champion, without a prior defense ledger.
    c.w = 3;
    c.won[org] = 3;
    c.belts = [org];
    assert.equal(titleLabel(c, org), "Défense n° 1");
    fight(true);
    assert.equal(c.life.reigns[org].streak, 1);
    fight(false, true);
    assert.equal(c.life.reigns[org].streak, 1);
    assert(c.belts.includes(org));
    const rating = JSON.stringify(c.life.ratings),
      money = c.cash,
      fans = c.life.fans;
    moveDivision(4);
    assert.equal(c.cash, money);
    assert.equal(c.life.fans, fans);
    assert.equal(c.life.ratings[fighterId], 1000);
    assert.equal(c.won[org], undefined);
    assert.equal(championship(c).total, 1);
    assert.equal(c.life.divRecord.w, 0);
    divisionDesk();
    assert(menu.innerHTML.includes("Viser le titre en " + cats[4]));
    fight(true);
    fight(true);
    assert.equal(titleLabel(c, org), "Ceinture");
    fight(true);
    assert.equal(championship(c).max, 2);
    assert.equal(
      championship(c).label,
      fighterId === 1 ? "Double champion" : "Double championne",
    );
    divisionDesk();
    assert(menu.innerHTML.includes("Défendre ma ceinture"));
    data = JSON.parse(localStorage.getItem("cvgmma1"));
    c = data.career;
    moveDivision(3);
    assert.equal(JSON.stringify(c.life.ratings), rating);
    assert.equal(c.life.divRecord.w, 4);
    assert.equal(titleLabel(c, org), "Défense n° 2");
    fight(false);
    assert(!c.belts.includes(org));
    assert.equal(c.won[org], 1);
    assert.equal(c.life.reigns[org].best, 1);
    assert.equal(championship(c).max, 1);
    c.belts.push(second);
    assert.equal(championship(c).max, 1);
    c.belts.pop();
    fight(true);
    fight(true);
    assert.equal(c.life.reigns[org].reigns, 2);
    assert.equal(c.life.reigns[org].streak, 0);
    assert.equal(championship(c).max, 2);
    for (let i = 0; i < 8; i++) {
      moveDivision(i);
      assert.equal(c.weight, i);
      assert.equal(championship(c).total, 2);
    }
    moveDivision(4);
    assert.equal(c.life.divRecord.w, 3);
    assert.equal(c.life.divRecord.l, 0);
    assert.equal(c.life.reigns[org].reigns, 1);
    assert.equal(c.life.shelves[4], undefined);
  }
  data = JSON.parse(initial);
  save();
  console.log(
    "V18 · Migration, huit catégories, classement, double titre, défense, pesée manquée, perte et reconquête vérifiés.",
  );
}
{
  const initial = JSON.stringify(data);
  for (const id of [1, 13]) {
    create();
    draftPick(id);
    debut();
    const c = data.career,
      org = offers()[0].id;
    delete c.life.season;
    c.won[org] = 2;
    contract(org);
    const rival = c.contract.foe.i,
      oldName = c.contract.foe.n;
    assert.equal(ringAge(c), 21);
    breakSeason();
    retireCareer();
    assert.equal(data.career, c);
    assert.equal(season(c).week, 0);
    finish(true, "KO", init(c.f, c.contract.foe));
    assert.equal(season(c).week, 12);
    assert.equal(data.log[0].week, 12);
    assert.equal(season(c).events[0].foe, oldName);
    moveDivision(4);
    const before = c.f.s[4];
    for (let i = 0; i < 36; i++) breakSeason();
    assert.equal(season(c).week, 948);
    assert.equal(ringAge(c), 39);
    assert.equal(season(c).events.length, 12);
    assert.notEqual(rosterName(c, rival), oldName);
    assert.equal(c.life.records[rival], undefined);
    const prev = season(c).retired.findIndex((v) => v.name === oldName);
    assert(prev >= 0);
    rivalHistory(null, prev);
    assert(modal.innerHTML.includes(oldName));
    assert.equal(c.life.shelves[3].ratings[rival], 980);
    assert.equal(c.life.ratings[rival], 980);
    assert(ringAge(c, rival) < 40);
    contract(org);
    assert.equal(fightProfile(c).s[4], before - 5);
    assert.equal(c.f.s[4], before);
    finish(false, "Décision", init(c.f, c.contract.foe));
    for (let i = 0; i < 46; i++) advanceSeason(c);
    assert(season(c).roster[rival].gen >= 2);
    assert.equal(ageForm(c.f, ringAge(c)).s[4], before - 10);
    const saved = localStorage.setItem;
    localStorage.setItem = () => {
      throw Error("quota");
    };
    retireCareer();
    assert.equal(data.career, c);
    localStorage.setItem = saved;
    const total = data.hall.length;
    retireAsk();
    retireCareer();
    retireCareer();
    assert.equal(data.career, null);
    data = JSON.parse(localStorage.getItem("cvgmma1"));
    assert.equal(data.hall.length, total + 1);
    assert.equal(data.hall[0].titles[0].org, org);
    create();
    debut();
    assert.equal(data.hall.length, total + 1);
  }
  data = JSON.parse(initial);
  save();
  console.log(
    "V19 · Calendrier, deux générations, anciens rivaux, cardio, retraite et sauvegarde du Hall of Fame vérifiés.",
  );
}
