// Fixed fixtures for close decisions, mirrored corners and extra rounds.
{
  const oldMode = mode,
    originalLog = data.log,
    oldXp = data.xp;
  mode = 0;
  data.log = [];
  for (const side of [1, -1]) {
    for (const [lead, hits, name] of [
      [12, 0, "unanime"],
      [2, 4, "partagée"],
      [1, 1, "majoritaire"],
    ]) {
      const f = duel();
      const [winner, other] = side === 1 ? [f.a, f.b] : [f.b, f.a];
      winner.score = 30 + lead;
      other.score = 30;
      other.hits = hits;
      bell();
      assert.equal(f.w, side === 1);
      assert.equal(f.method, "Décision");
      assert.equal(f.finishName, "Décision " + name);
      assert.equal(data.log[0].method, f.finishName);
      assert.equal(f.card.rounds.length, 1);
      bell();
      assert.equal(f.card.rounds.length, 1);
      assert(
        scoreSheet(JSON.parse(JSON.stringify(data.log[0].card))).includes(
          "Juge 3",
        ),
      );
    }
  }
  const g = duel();
  g.rounds = 3;
  g.a.score = 65;
  g.a.hits = 8;
  g.a.controlTime = 5;
  bell();
  assert.equal(g.phase, "break");
  assert(g.card.rounds[0].scores.every(([a, b]) => a === 10 && b === 8));
  nextRound();
  tick(g, 1.21);
  g.b.score = 20;
  g.b.hits = 3;
  bell();
  assert.equal(g.card.rounds[1].stats[0][1], 0);
  assert.equal(g.card.rounds[1].stats[0][4], 0);
  nextRound();
  tick(g, 1.21);
  g.b.score = 10;
  bell();
  assert.equal(g.phase, "break");
  assert(g.overtime);
  assert(judgeTotals(g.card).every(([x, y]) => x === 28 && y === 28));
  nextRound();
  assert.equal(g.time, 30);
  tick(g, 1.21);
  g.b.score = 12;
  bell();
  assert.equal(g.w, false);
  assert.equal(g.method, "Décision");
  assert.equal(g.card.limit, 3);
  assert(scoreSheet(g.card).includes("Prol. 1"));
  const h = duel();
  bell();
  assert(
    h.overtime &&
      h.card.rounds[0].scores.every(([a, b]) => a === 10 && b === 10),
  );
  nextRound();
  tick(h, 1.21);
  endFight(true, "KO");
  assert.equal(data.log[0].card.rounds.length, 1);
  assert.equal(data.log[0].method, "KO");
  const k = duel();
  k.rounds = 5;
  for (let i = 0; i < 5; i++) {
    if (i) {
      nextRound();
      tick(k, 1.21);
    }
    k.a.score = 18;
    bell();
  }
  assert(judgeTotals(k.card).every(([x, y]) => x === 50 && y === 45));
  records();
  assert(menu.innerHTML.includes("Cartes des juges"));
  mode = oldMode;
  data.log = originalLog;
  data.xp = oldXp;
  save();
  console.log(
    "V12 · Décisions unanimes, partagées et majoritaires, 10–8, égalités, prolongation, historique et 5 rounds vérifiés.",
  );
}
