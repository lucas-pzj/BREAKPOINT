"use strict";

// V7 keeps the original save key and contracted opponent, even mid-camp.
const camps = [
  ["Club du Rhône", "Romans-sur-Isère", "Yanis Armand", -1, 0],
  ["Rive Gauche", "Lyon", "Nadia Vernet", 0, 300],
  ["Siam South", "Bangkok", "Lek Sawan", 1, 400],
  ["Black Ridge", "Tbilissi", "Irakli Lomi", 2, 400],
  ["Maré Alta", "Rio de Janeiro", "Lia Reis", 3, 500],
  ["Altitude 2100", "Font-Romeu", "Noé Faure", 4, 600],
];
const partners = [
  ["Premier Round", 0, 90, "par combat", "présence"],
  ["Atlas Fightwear", 500, 300, "par victoire", "victoire"],
  ["Foudre Studio", 1500, 850, "par victoire avant la limite", "finish"],
];
const euros = (n) => n.toLocaleString("fr-FR") + " €";
function initialRatings(c, bonus) {
  const ratings = {};
  let offset = 0;
  names.forEach((_, i) => {
    if (i >= 12 === c.f.i >= 12 && i !== c.f.i)
      ratings[i] = 1020 + offset++ * 26;
  });
  ratings[c.f.i] = 1000 + bonus;
  return ratings;
}
function circuit(c) {
  if (c.life) return c.life;
  const ratings = initialRatings(c, c.w * 32 - c.l * 14);
  const l = (c.life = {
    ratings,
    fans: 100 + c.w * 150 + c.l * 35,
    gym: 0,
    sponsor: null,
    records: {},
    feed: [],
    ledger: [],
    previous: [],
    posted: false,
  });
  if (c.cash) l.ledger.push(["Solde initial", c.cash]);
  bulletin(
    c,
    "Le coin",
    c.w + c.l
      ? "Ton équipe a repris ton dossier. Tes résultats et tes ceintures sont conservés."
      : "Bienvenue au Club du Rhône. Choisis ton premier contrat et prépare ton entrée dans la cage.",
  );
  return l;
}
function bulletin(c, author, message) {
  const l = c.life;
  l.feed.unshift([author, message, c.w + c.l]);
  l.feed.length = Math.min(24, l.feed.length);
}
function transfer(c, label, amount) {
  const l = circuit(c);
  if (!Number.isSafeInteger(amount) || amount + c.cash < 0) return false;
  c.cash += amount;
  if (amount) l.ledger.unshift([label, amount]);
  l.ledger.length = Math.min(30, l.ledger.length);
  return true;
}
// The active division stays in the original save fields. Park only inactive
// divisions, so a JSON round trip never leaves two copies out of sync.
function activeDivision(c) {
  const l = circuit(c);
  return {
    won: c.won,
    belts: c.belts,
    last: c.last,
    ratings: l.ratings,
    previous: l.previous,
    record: l.divRecord ?? { w: c.w, l: c.l },
    reigns: l.reigns ?? {},
  };
}
function divisions(c) {
  return { ...circuit(c).shelves, [c.weight]: activeDivision(c) };
}
function championship(c) {
  const counts = new Map();
  let total = 0;
  for (const d of Object.values(divisions(c))) {
    for (const id of d.belts) {
      total++;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  const max = Math.max(0, ...counts.values());
  const label =
    max >= 3
      ? "Champion de " + max + " catégories"
      : max === 2
        ? "Double champion"
        : max === 1
          ? "Champion"
          : "Challenger";
  return {
    total,
    max,
    label:
      c.f.i >= 12
        ? label
            .replace("Champion", "Championne")
            .replace(" champion", " championne")
        : label,
  };
}
function moveDivision(index) {
  const c = data.career;
  if (
    !c ||
    c.contract ||
    !Number.isInteger(index) ||
    !cats[index] ||
    index === c.weight
  )
    return;
  const l = circuit(c),
    shelves = (l.shelves ??= {});
  shelves[c.weight] = activeDivision(c);
  const next = shelves[index] ?? {
    won: {},
    belts: [],
    ratings: initialRatings(c, 0),
    previous: [],
    record: { w: 0, l: 0 },
    reigns: {},
  };
  delete shelves[index];
  c.weight = index;
  c.won = next.won;
  c.belts = next.belts;
  c.last = next.last;
  l.ratings = next.ratings;
  l.previous = next.previous;
  l.divRecord = next.record;
  l.reigns = next.reigns;
  bulletin(
    c,
    "Le coin",
    "Catégorie active · " + cats[index] + ". Classement · n° " + place(c) + ".",
  );
  save();
  career();
}
function titleLabel(c, id) {
  if (c.belts.includes(id))
    return "Défense n° " + ((c.life?.reigns?.[id]?.streak || 0) + 1);
  return (c.won[id] || 0) >= 2 ? "Ceinture" : "3 rounds";
}
function settleTitle(c, q, win) {
  const l = circuit(c),
    record = (l.divRecord ??= { w: c.w, l: c.l });
  record[win ? "w" : "l"]++;
  if (!q.title) return "";
  const i = q.o,
    defense = c.belts.includes(i);
  const ledger = (l.reigns ??= {});
  const current = (ledger[i] ??= {
    streak: 0,
    best: 0,
    reigns: defense ? 1 : 0,
  });
  let label;
  if (win && defense) {
    current.streak++;
    current.best = Math.max(current.best, current.streak);
    label = "Défense réussie n° " + current.streak;
  } else if (win) {
    c.belts.push(i);
    current.streak = 0;
    current.reigns++;
    label = current.reigns > 1 ? "Ceinture reconquise" : "Ceinture remportée";
    const champ = championship(c);
    if (champ.max >= 2) label += " · " + champ.label;
  } else if (defense) {
    c.belts = c.belts.filter((id) => id !== i);
    current.streak = 0;
    c.won[i] = 1;
    label = "Ceinture perdue · Une victoire avant de rejouer le titre";
  } else label = "Titre manqué";
  bulletin(c, orgs[i].n, label + " · " + cats[c.weight]);
  return label;
}
function divisionDesk() {
  const c = data.career,
    all = divisions(c),
    champ = championship(c);
  const buttons = cats
    .map((name, i) => {
      const d = all[i],
        active = i === c.weight;
      const hint = d
        ? d.record.w +
          " V · " +
          d.record.l +
          " D · " +
          d.belts.length +
          " titre(s)"
        : "Aucun combat";
      return btn(
        "<small>" +
          (active
            ? "Catégorie actuelle"
            : c.contract
              ? "Verrouillée"
              : "Changer pour") +
          "</small><b>" +
          name +
          "</b><span>" +
          hint +
          "</span>",
        "moveDivision(" + i + ")",
        "divisionPick" + (active ? " currentWeight" : ""),
        active || c.contract ? "disabled" : "",
      );
    })
    .join("");
  const rows = Object.entries(all)
    .flatMap(([w, d]) =>
      [...new Set([...d.belts, ...Object.keys(d.reigns).map(Number)])]
        .filter((i) => d.belts.includes(i) || d.reigns[i]?.reigns)
        .map((i) => {
          const live = d.belts.includes(i),
            r = d.reigns[i],
            here = Number(w) === c.weight;
          return `<article class="beltRow ${live ? "heldBelt" : ""}"><div>${ico("cup")}<strong>${esc(orgs[i].n)}</strong> · ${cats[w]}</div>
 <small>${live ? "En titre" : "Ancien titre"} · ${r?.reigns ?? 1} règne(s) · ${r?.streak ?? 0} défense(s) de suite · Record ${r?.best ?? 0}</small>
 ${c.contract ? "" : here ? btn(live ? "Défendre ma ceinture" : "Revenir dans la course", "negotiate(" + i + ")", "meta on") : btn("Revenir en " + cats[w], "moveDivision(" + w + ")", "meta on")}
 ${!c.contract && !here && live && !c.belts.includes(i) ? btn("Viser le titre en " + cats[c.weight] + " · " + Math.min(2, c.won[i] || 0) + "/2 victoires", "negotiate(" + i + ")", "meta on") : ""}</article>`;
        }),
    )
    .join("");
  desk(
    "Catégories et titres",
    `<section class="beltHeader"><div><em class="meta">Palmarès · ${champ.total} titre(s) en cours</em><h2>${champ.label}</h2></div><p>${c.contract ? "Termine ton contrat avant de changer de catégorie." : "Choisis ta catégorie. Chaque classement est indépendant. Tu gardes tes ceintures quand tu changes de catégorie."}</p></section>
 <div class="divisionGrid">${buttons}</div>
 <h3>Mes ceintures</h3>${rows || "<p>Gagne deux fois dans la même organisation et la même catégorie pour disputer le titre.</p>"}
 <small>Détiens deux ceintures de la même organisation dans deux catégories pour décrocher le statut de double champion. Après une défense perdue, gagne un combat dans cette organisation et cette catégorie pour rejouer le titre.</small>`,
  );
}

// Weeks are simulated. Older careers begin this timeline at their current
// contract, without assigning fictional dates to completed fights.
function season(c) {
  const l = circuit(c);
  return (l.season ??= { week: 0, roster: {}, retired: [], events: [] });
}
function eventDate(week) {
  const d = new Date(Date.UTC(2027, 0, 2 + week * 7));
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
function ringAge(c, id = c.f.i, week = season(c).week) {
  const entry = season(c).roster[id];
  const start =
    id === c.f.i ? 21 : entry ? entry.age : 24 + ((id * 7 + 3) % 14);
  return start + Math.floor(((week - (entry?.since || 0)) * 7) / 365.2425);
}
function rosterName(c, id) {
  return id === c.f.i ? c.f.n : (season(c).roster[id]?.name ?? names[id]);
}
function ageForm(p, age) {
  const fatigue = clamp(age - 34, 0, 10);
  if (!fatigue) return p;
  const s = p.s.slice();
  s[4] = Math.max(1, s[4] - fatigue);
  return { ...p, s };
}
function nextGeneration(c, id) {
  const l = circuit(c),
    cal = season(c),
    old = rosterName(c, id),
    g = (cal.roster[id]?.gen || 0) + 1;
  const given = (
    id >= 12
      ? ["Inès", "Sofia", "Kaya", "Nina", "Alma", "Zoé", "Leïla"]
      : ["Noé", "Diego", "Rayan", "Isaac", "Adem", "Tiago", "Kenji"]
  )[(id + g) % 7];
  const family = [
    "Vidal",
    "Mori",
    "Costa",
    "Reyes",
    "Mercier",
    "Silva",
    "Brooks",
    "Sato",
    "Bensaïd",
    "Torres",
    "Park",
    "Vega",
    "Diaz",
    "Santos",
    "Rossi",
    "Solis",
  ][(id + 3 * g) % 16];
  const name = given + " " + family;
  cal.retired.unshift({ name: old, week: cal.week, record: l.records[id] });
  delete l.records[id];
  cal.roster[id] = {
    gen: g,
    name,
    since: cal.week,
    age: 19 + ((id + g) % 4),
    style: (id + g * 2) % 5,
  };
  for (const d of Object.values(divisions(c))) {
    d.ratings[id] = 980;
    d.previous.length = 0;
  }
  bulletin(
    c,
    "Relève",
    old + " quitte la cage à 40 ans. " + name + " rejoint le circuit.",
  );
}
function advanceSeason(c, q, win, method) {
  const cal = season(c);
  cal.week += q ? 12 : 26;
  cal.events.unshift(
    q
      ? {
          week: cal.week,
          org: q.o,
          foe: q.foe.n,
          win,
          method,
          division: c.weight,
        }
      : { week: cal.week },
  );
  cal.events.length = Math.min(12, cal.events.length);
  if (q) c.lastReport.week = cal.week;
  for (const id of orderOf(c)) {
    if (id !== c.f.i && ringAge(c, id) >= 40) nextGeneration(c, id);
  }
}
function breakSeason() {
  const c = data.career;
  if (!c || c.contract) return;
  advanceSeason(c);
  save();
  seasonDesk();
}
function seasonDesk() {
  const c = data.career,
    cal = season(c),
    age = ringAge(c),
    q = c.contract;
  const history = cal.events
    .slice(0, 12)
    .map(
      (e) =>
        `<article class="entry"><em class="meta">${eventDate(e.week)}</em><p>${e.foe ? (e.win ? "Victoire" : "Défaite") + " · " + esc(e.method) + " face à " + esc(e.foe) + " · " + esc(orgs[e.org].n) + " · " + cats[e.division] : "Pause de 26 semaines"}</p></article>`,
    )
    .join("");
  const veterans = cal.retired
    .map(
      (v, i) =>
        `<article class="entry"><b>${esc(v.name)}</b> · ${eventDate(v.week)}${v.record ? btn("Nos duels", "rivalHistory(null," + i + ")", "meta on") : ""}</article>`,
    )
    .join("");
  desk(
    "Calendrier",
    `<section class="beltHeader"><div><em class="meta">${eventDate(cal.week)} · ${age} ans</em><h2>${esc(c.f.n)}</h2></div><p>À partir de 35 ans, le cardio en combat baisse de 1 point par an, jusqu’à −10. Effet actuel · −${clamp(age - 34, 0, 10)}.</p></section>
 <div class="grid stack"><section class="panel col"><em class="meta">Prochaine date · ${q ? esc(orgs[q.o].n) : "Disponible"}</em><h3>${eventDate(cal.week + 12)}</h3>
 ${q ? "<p>" + esc(q.foe.n) + " · " + cats[c.weight] + "</p>" + act("Voir le contrat", "career()") : "<p>Chaque combat avance le calendrier de 12 semaines. Une pause fait vieillir tout le circuit sans modifier tes séances.</p>" + btn("Passer 26 semaines", "breakSeason()", "act alt")}
 ${btn("Hall of Fame", "fameDesk()", "meta on")}
 ${!q && c.w + c.l ? btn("Prendre ma retraite", "retireAsk()", "meta") : "<small>Retraite disponible après un combat, entre deux contrats.</small>"}</section>
 <section class="panel"><h3>Relève du circuit</h3>${veterans || "<p>À 40 ans, tes adversaires passent le relais. Consulte leur âge dans le classement.</p>"}</section></div>
 <h3>12 derniers événements</h3>${history || "<p>Ton calendrier démarre ici.</p>"}`,
  );
}
function retireAsk() {
  const c = data.career;
  if (!c || c.contract || !(c.w + c.l)) return;
  pop(
    "Raccrocher les gants ?",
    "<p>La carrière de " +
      esc(c.f.n) +
      " prendra fin définitivement. Ton bilan, tes titres et tes records resteront au Hall of Fame de ce navigateur. Tu ne pourras plus reprendre cette carrière.</p>" +
      act("Continuer ma carrière", "modal.close()") +
      act("Confirmer ma retraite", "retireCareer()", "alt"),
  );
}
function retireCareer() {
  const c = data.career;
  if (!c || c.contract || !(c.w + c.l)) return;
  const titles = Object.entries(divisions(c)).flatMap(([w, d]) =>
    [...new Set([...d.belts, ...Object.keys(d.reigns).map(Number)])]
      .filter((i) => d.belts.includes(i) || d.reigns[i]?.reigns)
      .map((i) => ({
        org: i,
        weight: +w,
        best: d.reigns[i]?.best || 0,
        reigns: d.reigns[i]?.reigns || 1,
      })),
  );
  (data.hall ??= []).unshift({
    name: c.f.n,
    i: c.f.i,
    age: ringAge(c),
    week: season(c).week,
    w: c.w,
    l: c.l,
    fans: c.life.fans,
    titles,
  });
  data.career = null;
  if (!save()) {
    data.career = c;
    data.hall.shift();
    return pop(
      "Retraite annulée",
      "<p>Le navigateur ne peut pas enregistrer ton palmarès. La carrière reste ouverte.</p>",
    );
  }
  if (me === 16) choose(0);
  fameDesk();
}
function fameDesk() {
  show(
    "Hall of Fame",
    (data.hall || [])
      .map(
        (h) =>
          `<section class="beltHeader"><div class="row">${pic(h.i, 70)}<div><em class="meta">${eventDate(h.week)} · ${h.age} ans</em><h2>${esc(h.name)}</h2><b>${h.w} V · ${h.l} D · ${h.fans.toLocaleString("fr")} fans</b></div></div><p>${h.titles.map((t) => esc(orgs[t.org].n) + " · " + cats[t.weight] + " · " + t.reigns + " règne(s) · Record de défenses · " + t.best).join("<br>") || "Carrière sans ceinture"}</p></section>`,
      )
      .join("") ||
      "<p>Prends ta retraite depuis le calendrier pour inscrire ton nom ici.</p>",
    3,
    data.career ? "seasonDesk()" : "records()",
  );
}

function orderOf(c) {
  const r = circuit(c).ratings;
  return Object.keys(r)
    .map(Number)
    .sort((a, b) => r[b] - r[a] || a - b);
}
function place(c, i = c.f.i) {
  return orderOf(c).indexOf(i) + 1;
}
function pairing(c, a, b, win, k) {
  const r = c.life.ratings;
  const delta = Math.round(
    k * (Number(win) - 1 / (1 + 10 ** ((r[b] - r[a]) / 400))),
  );
  r[a] += delta;
  r[b] -= delta;
}
function fightTerms(base, term) {
  return (
    [
      { label: "Équilibré", win: base, loss: base / 4 },
      {
        label: "Garantie",
        win: Math.round(base * 0.8),
        loss: Math.round(base * 0.6),
      },
      { label: "Tout pour la gagne", win: Math.round(base * 1.4), loss: 0 },
    ][term] || { label: "Équilibré", win: base, loss: base / 4 }
  );
}
function offerFoe(c, i, target) {
  const o = orgs[i],
    title = (c.won[i] || 0) >= 2;
  const pool = orderOf(c)
    .filter((id) => id !== c.f.i)
    .reverse();
  const zone = Math.floor(((o.t - 1) * (pool.length - 1)) / 4);
  const index = Math.min(
    pool.length - 1,
    zone + ((i + c.w + c.l) % Math.min(3, pool.length)),
  );
  const id =
    pool.includes(target) && c.life.records[target]
      ? target
      : pool[title ? pool.length - 1 : index];
  const entry = season(c).roster[id];
  const p = fighter(id, entry?.style, 46 + o.t * 7 + (title ? 6 : 0));
  p.n = rosterName(c, id);
  if (entry)
    p.look = {
      hair: (id + entry.gen) % 4,
      kit: entry.gen % 2 ? 0x146977 : 0x9b3449,
    };
  return ageForm(p, ringAge(c, id, season(c).week + 12));
}
function negotiate(i, target) {
  const c = data.career,
    o = orgs[i];
  if (!o || o.h || o.t > tier()) return;
  const foe = offerFoe(c, i, target),
    base = prize(o);
  const same = c.contract?.o === i && c.contract.foe.i === foe.i;
  if (c.contract?.press || c.contract?.scale)
    return pop(
      "Affiche confirmée",
      "<p>Termine ce combat avant de changer de contrat.</p>" +
        act("Voir le combat", "career()"),
    );
  pop(
    "Négocier le contrat",
    '<em class="meta">' +
      esc(o.n) +
      " · " +
      esc(o.v) +
      '</em><div class="row">' +
      pic(foe.i, 62) +
      "<div><h3>" +
      esc(foe.n) +
      "</h3><small>N° " +
      place(c, foe.i) +
      " · " +
      styles[foe.style] +
      " · " +
      titleLabel(c, i) +
      "</small></div></div><p>" +
      objective(foe).title +
      " pour gagner " +
      euros(base / 4) +
      " de plus, même en cas de défaite.</p>" +
      [0, 1, 2]
        .map((j) => {
          const t = fightTerms(base, j);
          return btn(
            "<b>" +
              t.label +
              "</b><small>Victoire " +
              euros(t.win) +
              " · Défaite " +
              euros(t.loss) +
              "</small>",
            "contract(" + i + "," + j + "," + foe.i + ")",
            "panel col bpOption" +
              (same && (c.contract.term || 0) === j ? " chosen" : ""),
          );
        })
        .join("") +
      "<small>" +
      (c.contract
        ? "Le choix remplace ton contrat actuel."
        : "Choisis une formule pour signer le combat.") +
      "</small>",
  );
}
function contract(i, term = 0, target) {
  const c = data.career,
    o = orgs[i];
  if (!o || o.h || o.t > tier() || c.contract?.press || c.contract?.scale)
    return;
  oid = i;
  c.contract = {
    o: i,
    foe: offerFoe(c, i, target),
    title: (c.won[i] || 0) >= 2,
    prize: prize(o),
    term,
  };
  save();
  career();
}
function seriesName(r) {
  const n = r.wins + r.losses;
  return n === 0
    ? "Premier duel"
    : n === 1
      ? "Revanche"
      : n === 2
        ? "Trilogie"
        : "Duel n° " + (n + 1);
}
function mediaContext(c, q) {
  const r = circuit(c).records[q.foe.i] || { wins: 0, losses: 0, heat: 0 };
  const last = r.history?.[0],
    score = r.wins + " – " + r.losses;
  const topic = q.title
    ? c.belts.includes(q.o)
      ? "Tu défends ta ceinture. "
      : "La ceinture est en jeu. "
    : "";
  const question = last
    ? (last.win ? "Tu as gagné" : "Tu as perdu") +
      " au round " +
      last.round +
      " (" +
      last.method +
      "). Qu’est-ce qui va changer ?"
    : r.wins + r.losses
      ? "Votre bilan est de " +
        score +
        ". Comment tu abordes les retrouvailles ?"
      : [
          "Comment tu vas passer sa garde ?",
          "Tu vas accepter le combat à distance ?",
          "Comment tu vas éviter le sol ?",
          "Tu prends le risque de jouer au sol ?",
          "Où tu comptes faire la différence ?",
        ][q.foe.style];
  const reply =
    last?.press === 2 && !last.kept
      ? "La dernière fois, tu promettais déjà un finish. On attend toujours."
      : last?.challenge === 3 && !last.first
        ? "La dernière fois, tu me donnais un round. Tu veux revoir les images ?"
        : r.wins === 1 && r.losses === 1
          ? "Une victoire partout. Ce soir, on règle ça."
          : last?.win
            ? "J’ai revu le round " +
              last.round +
              " cent fois. Tu ne m’auras pas deux fois comme ça."
            : last
              ? "Tu connais le résultat. Tu veux vraiment qu’on recommence ?"
              : r.heat >= 65
                ? "On s’est assez parlé. Le prochain mot, c’est le gong."
                : [
                    "Quand mon jab va partir, tu vas oublier ton plan.",
                    "Tu vas sentir chaque low kick demain matin.",
                    "Tu peux préparer ta défense. Tu finiras quand même au sol.",
                    "Laisse-moi un bras et tu vas taper.",
                    "J’ai regardé tes appuis. Je sais déjà où tu vas aller.",
                  ][q.foe.style];
  return { r, score, question: topic + question, reply };
}
function pressStage(c, q, who, line, options, note) {
  const { r, score } = mediaContext(c, q);
  const rival = !!q.press;
  pop(
    rival ? "Dernier mot" : "Conférence de presse",
    `<div class="micStage"><section class="micCard"><small>${esc(orgs[q.o].n)} · ${seriesName(r)}</small>
 <div class="micScore">${pic(c.f.i, 52)}<b>${score}</b>${pic(q.foe.i, 52)}</div>
 <div class="between"><span>Toi</span><span>${esc(q.foe.n)}</span></div>
 <small>Tension · ${r.heat}/100</small>${bar(r.heat)}
 <article><em class="meta">${esc(who)}</em><p>« ${esc(line)} »</p></article></section>
 <div class="col micChoices">${options.map(([txt, hint], j) => btn("<b>" + esc(txt) + "</b><small>" + esc(hint) + "</small>", (rival ? "lastWord" : "answerPress") + "(" + (j + 1) + ")", "panel col bpOption")).join("")}<small>${note}</small></div></div>`,
  );
  modal.scrollTop = 0;
  // A second tap on the previous answer must not select the next option.
  if (rival) guardChoices();
}
function guardChoices() {
  const choices = modal.querySelectorAll(".micChoices button");
  for (const choice of choices) choice.disabled = true;
  setTimeout(() => {
    for (const choice of choices) choice.disabled = false;
  }, 350);
}
// Weights are fictional game values in tenths of a kilogram. Changing
// opponents cannot reroll the projection for the current camp.
function scaleForecast(c, q) {
  const limit = Number(cats[c.weight].match(/\d+/)[0]) * 10;
  const delta = [6, -2, 4, 0, 9, 3, -1][(c.w + c.l) % 7];
  return {
    limit,
    projected: limit + delta,
    opponent: limit - ((q.foe.i + c.w + c.l) % 5),
  };
}
const scaleWeight = (n) => (n / 10).toFixed(1).replace(".", ",") + " kg";
function netPurse(q) {
  const base = fightTerms(q.prize, q.term || 0);
  if (!q.scale?.miss) return base;
  return {
    ...base,
    win: base.win - Math.round(base.win / 5),
    loss: base.loss - Math.round(base.loss / 5),
  };
}
function weighDesk() {
  const c = data.career,
    q = c?.contract;
  if (!q) return;
  if (q.scale) return stareDesk();
  const { limit, projected } = scaleForecast(c, q),
    over = projected > limit;
  const option = (id, title, desc) =>
    btn(
      "<b>" + title + "</b><small>" + desc + "</small>",
      "weighOfficial(" + id + ")",
      "panel col bpOption",
    );
  pop(
    "Pesée officielle",
    `<div class="micStage">
 <section class="scaleRead ${over ? "over" : ""}"><small>${esc(orgs[q.o].n)} · ${q.title ? "Titre" : "3 rounds"}</small>
 <h3>${cats[c.weight]}</h3><span>Poids prévu</span><strong>${scaleWeight(projected)}</strong>
 <div class="scaleTicks"></div><b>${over ? "+" + scaleWeight(projected - limit) : "Dans la limite"}</b></section>
 <div class="col micChoices">${
   over
     ? (c.camp > 0
         ? option(
             1,
             "Réserver une séance",
             "−1 séance · Poids validé, cardio intact.",
           )
         : "") +
       option(
         2,
         "Ajuster le camp",
         "Gratuit · Poids validé, −3 en cardio pour ce combat.",
       ) +
       option(
         3,
         "Accepter le dépassement",
         "−20 % sur la bourse hors primes." +
           (q.title ? " Titre retiré, 3 rounds." : ""),
       )
     : option(0, "Valider ma pesée", "Aucune pénalité · Cardio intact.")
 }
 <small>Ton choix confirme le contrat et clôt la conférence de presse.</small></div></div>`,
  );
  modal.scrollTop = 0;
}
function weighOfficial(plan) {
  const c = data.career,
    q = c?.contract;
  if (!q || q.scale) return;
  const { limit, projected, opponent } = scaleForecast(c, q);
  if (projected > limit ? ![1, 2, 3].includes(plan) : plan !== 0) return;
  if (plan === 1) {
    if (!(c.camp > 0)) return;
    c.camp--;
  }
  const miss = plan === 3;
  q.scale = {
    plan,
    limit,
    opponent,
    weight: plan === 1 || plan === 2 ? limit : projected,
    miss,
    voidTitle: miss && q.title,
  };
  if (miss) q.title = false;
  bulletin(
    c,
    "Pesée officielle",
    scaleWeight(q.scale.weight) +
      (miss
        ? " · Hors limite, retenue de 20 % sur la bourse."
        : " · Poids validé."),
  );
  save();
  career();
  stareDesk();
}
function scaleSummary(s) {
  return (
    scaleWeight(s.weight) +
    (s.miss
      ? " · Hors limite · −20 %" + (s.voidTitle ? " · Sans titre" : "")
      : s.plan === 2
        ? " · Cardio −3"
        : " · Validé")
  );
}
const stareLabels = ["", "Garder son calme", "Soutenir le regard", "Provoquer"];
function stareDesk() {
  const c = data.career,
    q = c?.contract,
    s = q?.scale;
  if (!s) return;
  const r = circuit(c).records[q.foe.i] || { heat: 0, wins: 0, losses: 0 };
  const line = s.miss
    ? "La limite, c’était pour nous deux. Je vais te le rappeler dans la cage."
    : r.heat >= 65
      ? "Cette fois, personne ne nous sépare avant le gong."
      : r.wins + r.losses
        ? "Tu te souviens de notre dernier combat ? Moi aussi."
        : "Regarde-moi bien. Demain, on se retrouve au centre.";
  const card = (p, w) =>
    `<div>${pic(p.i, 74)}<b>${esc(p.n)}</b><small>${scaleWeight(w)}</small></div>`;
  const terms = netPurse(q);
  pop(
    "Face-à-face",
    `<div class="stareStage"><section class="stareCard">
 <small>${seriesName(r)} · ${q.title ? titleLabel(c, q.o) + " · 5 rounds" : "3 rounds"} · Tension ${r.heat}/100</small>
 <div class="starePair">${card(c.f, s.weight)}<em>VS</em>${card(q.foe, s.opponent)}</div>
 <p>« ${line} »</p></section>
 <div class="col micChoices"><b class="${s.miss ? "missedScale" : "on"}">${scaleSummary(s)}</b>
 <small>Victoire ${euros(terms.win)} · Défaite ${euros(terms.loss)} · Hors primes</small>
 ${
   s.stare
     ? "<b>" + stareLabels[s.stare] + "</b>" + act("Combattre", "launch()")
     : [
         "+25 fans · −10 tension",
         "+15 tension",
         "+55 fans · +25 tension · +2 poings adverses",
       ]
         .map((hint, i) =>
           btn(
             "<b>" + stareLabels[i + 1] + "</b><small>" + hint + "</small>",
             "chooseStare(" + (i + 1) + ")",
             "panel col bpOption",
           ),
         )
         .join("")
 }</div></div>`,
  );
  modal.scrollTop = 0;
  if (!s.stare) guardChoices();
}
function chooseStare(j) {
  const c = data.career,
    q = c?.contract,
    s = q?.scale;
  if (!s || s.stare || ![1, 2, 3].includes(j)) return;
  s.stare = j;
  const r = rivalry(c, q.foe.i);
  r.heat = clamp(r.heat + [0, -10, 15, 25][j], 0, 100);
  c.life.fans += [0, 25, 0, 55][j];
  if (j === 3) q.foe.s[0] = Math.min(99, q.foe.s[0] + 2);
  bulletin(
    c,
    "Face-à-face",
    stareLabels[j] + " · Tension avec " + q.foe.n + " · " + r.heat + "/100",
  );
  save();
  career();
}
function fightProfile(c) {
  const base = ageForm(c.f, ringAge(c, c.f.i, season(c).week + 12));
  if (c.contract.scale?.plan !== 2) return base;
  const s = base.s.slice();
  s[4] = Math.max(1, s[4] - 3);
  return { ...c.f, s };
}

function mediaDay() {
  const c = data.career,
    q = c.contract;
  if (!q || q.scale || q.press) return;
  pressStage(
    c,
    q,
    "Presse",
    mediaContext(c, q).question,
    [
      ["Je respecte son niveau.", "+60 fans, quel que soit le résultat."],
      [
        "Je vais finir avant la limite.",
        "+200 fans et " +
          euros(q.prize / 2) +
          " si tu tiens parole. Sinon, −50 fans.",
      ],
      [
        "On va voir qui tient la pression.",
        "+90 fans · +35 tension · +3 cardio adverse.",
      ],
    ],
    "Ta réponse verrouille le contrat.",
  );
}
function rivalry(c, id) {
  return (c.life.records[id] ??= { wins: 0, losses: 0, heat: 0 });
}
function answerPress(j) {
  const c = data.career,
    q = c.contract,
    l = circuit(c);
  if (!q || q.scale || q.press || ![1, 2, 3].includes(j)) return;
  const { r, reply } = mediaContext(c, q);
  q.press = j;
  l.fans += [0, 60, 0, 90][j];
  if (j === 3) {
    const record = rivalry(c, q.foe.i);
    record.heat = Math.min(100, record.heat + 35);
    q.foe.s[4] = Math.min(99, q.foe.s[4] + 3);
  }
  q.reply =
    r.wins + r.losses
      ? reply
      : [
          null,
          "Respect. On se serre la main après le gong.",
          "Tu veux me finir ? On en reparle au dernier gong.",
          reply,
        ][j];
  bulletin(c, q.foe.n, q.reply);
  save();
  career();
  faceoffDesk();
}
function faceoffDesk() {
  const c = data.career,
    q = c.contract;
  if (!q?.reply || q.scale || q.challenge) return;
  pressStage(
    c,
    q,
    q.foe.n,
    q.reply,
    [
      ["Je te serre la main.", "+45 fans · −15 tension."],
      ["Le public veut une guerre.", "+20 tension · +2 cardio adverse."],
      [
        "Tu passes pas le premier round.",
        "Victoire avant la limite au R1 · +150 fans. Sinon, −60 fans.",
      ],
    ],
    "Facultatif. Ferme pour répondre plus tard ou combattre directement.",
  );
}
const micLabels = [
  "",
  "Poignée de main",
  "Provocation",
  "Défi du premier round",
];
function lastWord(j) {
  const c = data.career,
    q = c.contract;
  if (!q?.reply || q.scale || q.challenge || ![1, 2, 3].includes(j)) return;
  q.challenge = j;
  const r = rivalry(c, q.foe.i);
  if (j === 1) {
    c.life.fans += 45;
    r.heat = Math.max(0, r.heat - 15);
  }
  if (j === 2) {
    r.heat = Math.min(100, r.heat + 20);
    q.foe.s[4] = Math.min(99, q.foe.s[4] + 2);
  }
  bulletin(
    c,
    c.f.n,
    [
      null,
      "On s’est serré la main. Le reste se joue dans la cage.",
      "Le public veut une guerre. On va lui donner ça.",
      "Je vais finir " + q.foe.n + " au premier round.",
    ][j],
  );
  save();
  career();
}
function rivalHistory(id, retired) {
  const past = season(data.career).retired[retired];
  const r = past ? past.record : circuit(data.career).records[id];
  if (!r) return;
  pop(
    "Duels · " + esc(past ? past.name : rosterName(data.career, id)),
    `<div class="between"><strong>${r.wins} V · ${r.losses} D</strong><small>Tension · ${r.heat}/100</small></div>${bar(r.heat)}` +
      ((r.history || [])
        .map(
          (
            h,
          ) => `<article class="entry"><em class="meta">Combat n° ${h.n} · ${h.week ? eventDate(h.week) + " · " : ""} ${esc(orgs[h.org].n)}${h.title ? " · Titre" : ""}</em>
 <h3>${h.win ? "Victoire" : "Défaite"} · ${esc(h.method)} · R${h.round}</h3>
 ${h.division != null ? "<p>" + cats[h.division] + (h.beltResult ? " · " + esc(h.beltResult) : "") + "</p>" : ""}
 ${h.scale ? "<p>" + scaleSummary(h.scale) + " · " + stareLabels[h.scale.stare] + (h.fine ? " · Retenue " + euros(h.fine) : "") + "</p>" : ""}
 ${h.press === 2 ? "<small>Finish " + (h.kept ? "promis et réussi" : "promis mais manqué") + "</small>" : ""}
 ${h.challenge ? "<p>" + micLabels[h.challenge] + (h.challenge === 3 ? (h.first ? " · +150 fans" : " · −60 fans") : "") + "</p>" : ""}
 </article>`,
        )
        .join("") ||
        "<p>Les détails seront enregistrés à partir de votre prochain combat.</p>") +
      "<small>Les six derniers duels enregistrés depuis la V16.</small>",
  );
  modal.scrollTop = 0;
}
function settleFight(c, q, win, method, bonus, f) {
  const l = circuit(c),
    id = q.foe.i,
    r = rivalry(c, id);
  const beltResult = settleTitle(c, q, win);
  const finishEarly = win && method !== "Décision";
  const terms = fightTerms(q.prize, q.term || 0);
  const cash = c.cash,
    audience = l.fans;
  transfer(
    c,
    orgs[q.o].n + (win ? " · Victoire" : " · Défaite"),
    win ? terms.win : terms.loss,
  );
  const fine = q.scale?.miss
    ? Math.round((win ? terms.win : terms.loss) / 5)
    : 0;
  if (fine) transfer(c, "Retenue de pesée · 20 %", -fine);
  transfer(c, "Objectif technique", bonus);
  if (q.press === 2) {
    l.fans = Math.max(0, l.fans + (finishEarly ? 200 : -50));
    if (finishEarly) transfer(c, "Promesse tenue", q.prize / 2);
  }
  const first = finishEarly && f.r === 1;
  if (q.challenge === 3) {
    l.fans = Math.max(0, l.fans + (first ? 150 : -60));
    bulletin(
      c,
      "Le coin",
      first
        ? "Défi du premier round réussi · +150 fans."
        : "Défi du premier round manqué · −60 fans.",
    );
  }
  (r.history ??= []).unshift({
    n: c.w + c.l + 1,
    org: q.o,
    title: q.title,
    week: season(c).week + 12,
    division: c.weight,
    beltResult,
    scale: q.scale,
    fine,
    win,
    method: f.finishName || method,
    round: f.r,
    press: q.press,
    kept: finishEarly,
    challenge: q.challenge,
    first,
  });
  r.history.length = Math.min(6, r.history.length);
  const deal = l.sponsor;
  if (deal) {
    const [name, , fee, , goal] = partners[deal.id];
    const ok = goal === "présence" || (goal === "victoire" ? win : finishEarly);
    if (ok) transfer(c, name, fee);
    if (--deal.left === 0) {
      bulletin(c, name, "Contrat terminé. Tu peux choisir un nouveau sponsor.");
      l.sponsor = null;
    }
  }
  r.org = q.o;
  const heat = r.heat;
  l.fans +=
    (win ? 125 : 30) +
    (finishEarly ? 60 : 0) +
    (q.title && win ? 250 : 0) +
    heat;
  r[win ? "wins" : "losses"]++;
  r.heat = Math.min(100, heat + 20 + (win ? 0 : 10));
  l.previous = orderOf(c);
  pairing(c, c.f.i, id, win, 64);
  const others = l.previous.filter((i) => i !== id && i !== c.f.i);
  const shift = (c.w + c.l) % others.length;
  const field = others.slice(shift).concat(others.slice(0, shift));
  for (let n = 1; n < field.length; n += 2) {
    const a = field[n - 1],
      b = field[n],
      first =
        Math.random() < 1 / (1 + 10 ** ((l.ratings[b] - l.ratings[a]) / 400));
    pairing(c, a, b, first, 36);
    if (n === 1)
      bulletin(
        c,
        "Tour du monde",
        rosterName(c, first ? a : b) +
          " bat " +
          rosterName(c, first ? b : a) +
          " dans ta catégorie.",
      );
  }
  l.posted = false;
  bulletin(
    c,
    q.foe.n,
    q.challenge === 3
      ? first
        ? "Même pas un round. Tu as tenu parole."
        : "Un seul round, tu disais ? Garde le micro, je garde les images."
      : r.wins === 1 && r.losses === 1
        ? "Un partout. On signe pour la belle ?"
        : win
          ? "Cette fois, tu m’as eu. On remet ça ?"
          : "Le résultat parle pour moi. À toi de réclamer la revanche.",
  );
  const gain = l.fans - audience;
  return {
    pay: c.cash - cash,
    gain,
    position: place(c),
    first,
    fine,
    beltResult,
  };
}
function coaching(c, i) {
  return camps[circuit(c).gym][3] === i ? 4 : 2;
}
function desk(title, html) {
  show(title, html, 0, "career()");
}
function gymDesk() {
  const c = data.career,
    l = circuit(c);
  desk(
    "Mon équipe",
    "<p>Solde · " +
      euros(c.cash) +
      '. Un seul coach actif. Les séances classiques donnent +2. La spécialité du coach donne +4, dans la limite de 99.</p><div class="grid catalog">' +
      camps
        .map(([name, city, coach, skill, cost], i) =>
          btn(
            '<em class="meta">' +
              city +
              "</em><h3>" +
              name +
              "</h3><b>" +
              coach +
              "</b><p>" +
              (skill < 0
                ? "Entraînement général"
                : stats[skill] + " +4 par séance") +
              "</p><em>" +
              (i === l.gym ? "Équipe actuelle" : "Rejoindre · " + euros(cost)) +
              "</em>",
            "joinGym(" + i + ")",
            "panel col" + (i === l.gym ? " chosen" : ""),
            cost > c.cash ? "disabled" : "",
          ),
        )
        .join("") +
      "</div><small>Tu paies les frais d’inscription à chaque changement de salle. Le Club du Rhône reste gratuit.</small>",
  );
}
function joinGym(i) {
  const c = data.career,
    l = circuit(c),
    g = camps[i];
  if (!g || i === l.gym || !transfer(c, "Inscription · " + g[0], -g[4])) return;
  l.gym = i;
  bulletin(
    c,
    g[2],
    "Bienvenue chez " + g[0] + ". Prêt pour ta première séance ?",
  );
  save();
  career();
}
function financeDesk() {
  const c = data.career,
    l = circuit(c);
  desk(
    "Finances",
    '<div class="between wrap"><h3>' +
      euros(c.cash) +
      '</h3><em class="meta">' +
      l.fans +
      ' fans</em></div><h3>Sponsors · 3 combats</h3><div class="grid catalog">' +
      partners
        .map(([name, need, fee, hint], i) => {
          const active = l.sponsor?.id === i;
          return btn(
            "<h3>" +
              name +
              "</h3><p>" +
              euros(fee) +
              " " +
              hint +
              "</p><em>" +
              (active
                ? l.sponsor.left + " combat(s) restant(s)"
                : l.fans < need
                  ? need + " fans requis"
                  : l.sponsor
                    ? "Sous contrat"
                    : "Signer pour 3 combats") +
              "</em>",
            "signSponsor(" + i + ")",
            "panel col" + (active ? " chosen" : ""),
            !active && (l.sponsor || l.fans < need) ? "disabled" : "",
          );
        })
        .join("") +
      '</div><h3>Dernières opérations</h3><div class="panel">' +
      (l.ledger
        .map(
          ([label, amount]) =>
            '<div class="entry between"><span>' +
            esc(label) +
            '</span><b class="' +
            (amount > 0 ? "on" : "") +
            '">' +
            (amount > 0 ? "+" : "") +
            euros(amount) +
            "</b></div>",
        )
        .join("") || "<p>Ton premier revenu apparaîtra ici.</p>") +
      "</div>",
  );
}
function signSponsor(i) {
  const c = data.career,
    l = circuit(c);
  if (!partners[i] || l.sponsor || l.fans < partners[i][1]) return;
  l.sponsor = { id: i, left: 3 };
  bulletin(
    c,
    partners[i][0],
    "On t’accompagne pour les trois prochains combats.",
  );
  save();
  financeDesk();
}
function rankingDesk() {
  const c = data.career,
    l = circuit(c);
  desk(
    "Classement mondial",
    "<p>" +
      cats[c.weight] +
      ' · Simulation de ta division. Les points évoluent selon la différence de niveau. Les autres combattants disputent aussi leurs propres rencontres.</p><div class="panel bpRanks">' +
      orderOf(c)
        .map((id, j) => {
          const mine = id === c.f.i,
            delta = l.previous.length ? l.previous.indexOf(id) - j : 0;
          return (
            '<div class="entry row ' +
            (mine ? "bpMine" : "") +
            '"><h3>' +
            (j + 1) +
            "</h3>" +
            pic(id, 45) +
            '<b class="grow">' +
            esc(rosterName(c, id)) +
            " · " +
            ringAge(c, id) +
            " ans" +
            (mine ? " · Toi" : "") +
            "</b><small>" +
            (delta > 0 ? "↑ " + delta : delta < 0 ? "↓ " + -delta : "–") +
            "</small><b>" +
            l.ratings[id] +
            " pts</b></div>"
          );
        })
        .join("") +
      "</div>",
  );
}
function socialDesk() {
  const c = data.career,
    l = circuit(c);
  const ids = Object.keys(l.records)
    .map(Number)
    .sort((a, b) => l.records[b].heat - l.records[a].heat);
  desk(
    "Réseau",
    '<div class="between wrap"><h3>' +
      l.fans.toLocaleString("fr") +
      " fans</h3>" +
      (l.posted
        ? "<small>Nouvelle publication après ton combat</small>"
        : btn(
            "Publier mon entraînement · +35 fans",
            "shareCamp()",
            "meta on",
          )) +
      '</div><div class="grid stack"><section class="col"><h3>Rivalités</h3>' +
      (ids
        .map((id) => {
          const r = l.records[id];
          return (
            '<div class="panel col"><div class="row">' +
            pic(id, 58) +
            "<div><h3>" +
            esc(rosterName(c, id)) +
            "</h3><small>" +
            r.wins +
            " V · " +
            r.losses +
            " D · Tension " +
            r.heat +
            "/100</small></div></div>" +
            bar(r.heat) +
            btn("Historique des duels", "rivalHistory(" + id + ")", "meta") +
            (c.contract
              ? "<small>Termine ton contrat pour proposer une revanche.</small>"
              : btn(
                  "Proposer une revanche · " + esc(orgs[r.org ?? c.last].n),
                  "negotiate(" + (r.org ?? c.last) + "," + id + ")",
                  "meta on",
                )) +
            "</div>"
          );
        })
        .join("") ||
        "<p>Après ton premier combat, tu pourras défier à nouveau ton adversaire. Chaque point de tension ajoute un fan à votre prochaine rencontre.</p>") +
      '</section><section class="panel"><h3>Fil d’actualité</h3>' +
      l.feed
        .map(
          ([who, msg, n]) =>
            '<article class="entry"><em class="meta">' +
            esc(who) +
            "</em><p>" +
            esc(msg) +
            "</p><small>Combat n° " +
            (n + 1) +
            "</small></article>",
        )
        .join("") +
      "</section></div>",
  );
}
function shareCamp() {
  const c = data.career,
    l = circuit(c);
  if (l.posted) return;
  l.posted = true;
  l.fans += 35;
  bulletin(
    c,
    c.f.n,
    "Séance chez " + camps[l.gym][0] + ". On se retrouve dans la cage !",
  );
  save();
  socialDesk();
}
function career() {
  const c = data.career;
  if (!c) return create();
  mode = 3;
  weight = c.weight;
  const l = circuit(c),
    t = tier(),
    q = c.contract,
    team = camps[l.gym],
    deal = l.sponsor;
  const champ = championship(c);
  const hero =
    '<div class="bpHero"><div class="bpIdentity">' +
    pic(c.f.i, 108) +
    '<div><em class="meta">' +
    flag(c.f.c) +
    " " +
    cats[weight] +
    " · " +
    styles[c.f.style] +
    "</em><h2>" +
    esc(c.f.n) +
    "</h2><b>" +
    c.w +
    " V &nbsp; " +
    c.l +
    " D &nbsp; / &nbsp; " +
    (champ.total ? champ.label + " · " + champ.total : 0) +
    ' titre(s)</b></div></div><div class="bpProgress"><div class="between"><b class="meta">Circuit ' +
    rank[t - 1] +
    "</b><strong>" +
    euros(c.cash) +
    "</strong></div>" +
    bar(
      t === 5
        ? 100
        : (100 * (c.w - threshold[t - 1])) / (threshold[t] - threshold[t - 1]),
    ) +
    "<small>" +
    (t === 5
      ? "Tous les circuits sont ouverts."
      : threshold[t] - c.w + " victoire(s) avant le circuit " + rank[t]) +
    "</small></div></div>";
  const links = [
    ["Catégories", "Titres · " + champ.total, "divisionDesk()", "cup"],
    ["Classement", "N° " + place(c), "rankingDesk()", "cup"],
    ["Réseau", l.fans.toLocaleString("fr") + " fans", "socialDesk()", "feed"],
    [
      "Finances",
      deal ? partners[deal.id][0] : "Sponsors",
      "financeDesk()",
      "wallet",
    ],
    ["Équipe", team[0], "gymDesk()", "gym"],
    ["Vestiaire", "Apparence", "studio()", "person"],
  ]
    .map(([label, txt, fn, ic]) =>
      btn(
        ico(ic) +
          "<div><small>" +
          label +
          "</small><b>" +
          esc(txt) +
          "</b></div>",
        fn,
        "bpTab",
      ),
    )
    .join("");
  let events;
  if (q) {
    const terms = netPurse(q);
    events =
      '<div class="panel bpFight"><div class="row">' +
      pic(q.foe.i, 82) +
      '<div class="grow"><em class="meta">' +
      esc(orgs[q.o].n) +
      " · " +
      esc(orgs[q.o].v) +
      "</em><h3>" +
      esc(q.foe.n) +
      "</h3><small>" +
      styles[q.foe.style] +
      " · " +
      ringAge(c, q.foe.i, season(c).week + 12) +
      " ans" +
      " · " +
      (q.title ? titleLabel(c, q.o) + " · 5 rounds" : "3 rounds") +
      " · N° " +
      place(c, q.foe.i) +
      "</small></div></div><div><b>" +
      terms.label +
      "</b><p>Victoire " +
      euros(terms.win) +
      " · Défaite " +
      euros(terms.loss) +
      "</p><em>" +
      objective(q.foe).title +
      " · +" +
      euros(q.prize / 4) +
      '</em></div><div class="col">' +
      (!q.scale
        ? "<small>Poids prévu · " +
          scaleWeight(scaleForecast(c, q).projected) +
          "</small>"
        : "") +
      act(
        !q.scale
          ? "Pesée officielle"
          : !q.scale.stare
            ? "Face-à-face"
            : "Combattre",
        "launch()",
      ) +
      (q.scale
        ? btn(scaleSummary(q.scale), "stareDesk()", "meta on")
        : q.press
          ? "<small>" +
            [
              "",
              "Respect · +60 fans",
              "Promesse · Finir avant la limite",
              "Provocation · Cardio adverse +3",
            ][q.press] +
            "</small>" +
            (q.challenge
              ? "<small>" + micLabels[q.challenge] + "</small>"
              : q.reply
                ? btn("Dernier mot", "faceoffDesk()", "meta on")
                : "")
          : btn("Conférence de presse", "mediaDay()", "meta on")) +
      "</div></div>";
  } else {
    events =
      '<div class="grid catalog">' +
      offers()
        .map((o) => {
          const foe = offerFoe(c, o.id);
          return btn(
            '<em class="meta">' +
              esc(o.v) +
              " · " +
              rank[o.t - 1] +
              "</em><h3>" +
              esc(o.n) +
              '</h3><div class="row">' +
              pic(foe.i, 44) +
              "<div><b>" +
              esc(foe.n) +
              "</b><p>" +
              titleLabel(c, o.id) +
              " · " +
              euros(prize(o)) +
              '</p></div></div><em class="meta">Négocier &nbsp; →</em>',
            "negotiate(" + o.id + ")",
            "panel col bpOffer",
          );
        })
        .join("") +
      "</div>";
  }
  show(
    "Road to Glory",
    hero +
      btn(
        "<strong>Calendrier · " +
          eventDate(season(c).week) +
          " · " +
          ringAge(c) +
          " ans</strong><span>" +
          (q ? "Combat" : "Prochaine date") +
          " · " +
          eventDate(season(c).week + 12) +
          "  →</span>",
        "seasonDesk()",
        "seasonStrip",
      ) +
      '<div class="bpTabs">' +
      links +
      '</div><div class="between wrap"><h3>' +
      (q ? "Prochain combat" : "Offres de combat") +
      "</h3>" +
      (!q?.press && !q?.scale
        ? btn(
            q ? "Changer de contrat" : "Tous les contrats",
            "directory(2)",
            "meta on",
          )
        : "") +
      "</div>" +
      events +
      '<div class="between wrap"><h3>Camp d’entraînement</h3><small>' +
      c.camp +
      ' séance(s) gratuite(s) · Puis 1 000 € par séance</small></div><div class="bpStats">' +
      stats
        .map((s, i) =>
          btn(
            "<small>" +
              s +
              '</small><div class="between"><h3>' +
              c.f.s[i] +
              "</h3><em>+" +
              Math.min(99 - c.f.s[i], coaching(c, i)) +
              "</em></div>" +
              bar(c.f.s[i]),
            "train(" + i + ")",
            "panel",
            (!c.camp && c.cash < 1000) || c.f.s[i] >= 99 ? "disabled" : "",
          ),
        )
        .join("") +
      "</div><p>" +
      team[2] +
      " · " +
      team[0] +
      (team[3] >= 0 ? " · Spécialité " + stats[team[3]] : "") +
      "</p>" +
      campReport(c) +
      '<div class="between wrap"><small>Titres dans cette catégorie · ' +
      (c.belts.map((i) => esc(orgs[i].n)).join(", ") ||
        "Deux victoires ici dans la même organisation ouvrent le combat pour le titre.") +
      "</small>" +
      btn("Nouvelle carrière", "resetAsk()", "meta") +
      "</div>",
  );
}

// The dressing room uses the same skeleton, skin and kit as a fight.
const looks = {
  tone: [
    "Teint",
    ["Du portrait", "Clair", "Doré", "Cuivré", "Brun", "Ébène"],
    [null, 0xe8a984, 0xd19361, 0xb77246, 0x84472d, 0x643423],
  ],
  hair: [
    "Coiffure",
    [
      "Du portrait",
      "Crâne rasé",
      "Court",
      "Boucles",
      "Chignon",
      "Crête",
      "Tresses",
      "Mulet",
    ],
    [null, 0, 1, 2, 3, 4, 5, 6],
  ],
  beard: [
    "Barbe",
    ["Du portrait", "Rasé", "Barbe courte"],
    [null, false, true],
  ],
  build: ["Carrure", ["Athlétique", "Fine", "Puissante"], [0, -0.08, 0.08]],
  hairColor: [
    "Couleur de cheveux",
    ["Du portrait", "Noir", "Châtain", "Cuivre", "Blond", "Platine"],
    [null, 0x141316, 0x543227, 0x9b4726, 0xc79956, 0xe2d9c7],
  ],
  arms: [
    "Musculature des bras",
    ["Standard", "Sèche", "Massive"],
    [1, 0.9, 1.16],
  ],
  tattoo: [
    "Tatouage",
    ["Aucun", "Double anneau", "Chevrons", "Manchette géométrique"],
    [0, 1, 2, 3],
  ],
  placement: [
    "Emplacement",
    ["Bras avant", "Bras arrière", "Les deux bras"],
    [1, -1, 2],
  ],
  trim: [
    "Liserés et bandes",
    ["Citron", "Or", "Glace", "Rouge", "Noir", "Blanc"],
    [0xc2f006, 0xffbd36, 0x53d9ff, 0xe43b45, 0x15161a, 0xf5f5ec],
  ],
  gloves: [
    "Gants",
    ["Noir", "Rouge", "Bleu", "Blanc", "Or"],
    [0x101217, 0xb51b28, 0x134ea3, 0xeaeae5, 0xc09331],
  ],
  entrance: [
    "Entrée",
    [
      "Salut au public",
      "Garde haute",
      "Les bras en croix",
      "Poing sur le cœur",
    ],
    [0, 1, 2, 3],
  ],
  victory: [
    "Victoire debout",
    [
      "Deux bras levés",
      "Poing au ciel",
      "Main sur le cœur",
      "Bras ouverts",
      "À l’écoute du public",
      "Poings croisés",
      "Salut du combattant",
    ],
    [0, 1, 2, 3, 4, 5, 6],
  ],
  kit: [
    "Tenue",
    ["Carbone", "Grenat", "Blanc cassé", "Émeraude", "Violet", "Orange"],
    [0x191b22, 0xae1934, 0xe3e1cf, 0x147456, 0x6834ad, 0xf35415],
  ],
};
let studioSession;
const studioGroups = [
  ["Visage", ["tone", "hair", "hairColor", "beard"]],
  ["Corps", ["build", "arms", "tattoo", "placement"]],
  ["Tenue", ["kit", "trim", "gloves"]],
  ["Show", ["entrance", "victory"]],
];
function studioPanel(s) {
  return (
    '<div class="studioTabs">' +
    studioGroups
      .map(([title], i) =>
        btn(title, "studioTab(" + i + ")", "", "aria-pressed=" + (s.tab === i)),
      )
      .join("") +
    '</div><div class="studioChoices">' +
    studioGroups[s.tab][1]
      .map((key) => {
        const [label, items, values] = looks[key];
        return select(
          label,
          items,
          Math.max(0, values.indexOf(s.look[key])),
          "changeLook('" + key + "',+this.value)",
        );
      })
      .join("") +
    '</div><div class="studioTools">' +
    (s.tab === 3
      ? btn("Entrée", "previewEntrance()")
      : btn(s.zoom ? "Vue entière" : "Zoom", "studioZoom()")) +
    btn("Frappes", "previewStrikes()", "studioStrikeOpen") +
    btn("Victoire", "previewVictory()") +
    "</div>"
  );
}
function studioTab(index) {
  const s = studioSession;
  if (!s) return;
  s.tab = index;
  s.zoom = false;
  resetPose(s);
  $("#studioPanel").innerHTML = studioPanel(s);
  s.arena?.draw();
}
function studioZoom() {
  const s = studioSession;
  if (!s?.frame) return;
  s.zoom = !s.zoom;
  resetPose(s);
  $("#studioPanel").innerHTML = studioPanel(s);
  s.arena?.draw();
}
function resetPose(s) {
  if (s.raf != null) cancelAnimationFrame(s.raf);
  s.raf = null;
  if (!s.frame) return;
  if (s.strikes) {
    s.strikes = null;
    s.frame.demo = false;
    s.frame.a.action = null;
    s.frame.b.x = 1.8;
    s.frame.angle = s.savedAngle;
    const slider = $("#studioAngle");
    if (slider) slider.value = Math.round((s.frame.angle * 180) / Math.PI);
  }
  Object.assign(s.frame, {
    entrancePreview: null,
    phase: "live",
    delay: 1.55,
    elapsed: 0.21,
    focus: s.zoom ? (s.tab === 0 ? "face" : "chest") : null,
  });
}
// The dressing room samples the fight's animation clock in isolation. No hits,
// stamina costs, career events or replay data are generated here.
const studioMoves = ["j", "k", "o", "l", "i"];
function sampleStrikes(f, key, time, impact = false) {
  const keys = key ? [key] : ["j", "k", "i"];
  const gap = key ? 0.44 : 0.15;
  const span = keys.reduce((t, k) => t + attacks[k][1] + gap, 0);
  let t = time % span;
  for (const k of keys) {
    const [label, d, h] = attacks[k];
    if (t >= d + gap && k !== keys.at(-1)) {
      t -= d + gap;
      continue;
    }
    const local = impact ? h : t - gap / 2;
    const sampled = impact ? time + h - (t - gap / 2) : time;
    f.elapsed = 0.21 + sampled;
    f.b.x = k === "j" ? 1.29 : k === "i" || k === "l" ? 1.4 : 1.12;
    f.a.action = local < 0 || local > d ? null : { k, d, h, t: local, aim: 0 };
    return { label, time: sampled, progress: (sampled % span) / span };
  }
}
function strikePanel(s) {
  const d = s.strikes;
  return (
    '<div class="studioStrikeHead">' +
    btn("‹ Retour", "endStrikes()") +
    '<strong id="strikeName"></strong></div>' +
    '<div class="studioStrikeChoices">' +
    ["", ...studioMoves]
      .map((k) =>
        btn(
          k ? attacks[k][0] : "Combo",
          "chooseStrike('" + k + "')",
          "",
          "aria-pressed=" + (k === d.key),
        ),
      )
      .join("") +
    '</div><div class="strikeTrack"><i id="strikeTime"></i></div>' +
    '<div class="studioTools">' +
    btn(
      d.paused ? "Lecture" : "Pause",
      "strikeControl('play')",
      "",
      "id=strikePlay",
    ) +
    btn(
      d.speed === 1 ? "× 1" : "× 0,5",
      "strikeControl('speed')",
      "",
      'id=strikeSpeed aria-label="Changer la vitesse de lecture"',
    ) +
    btn("Impact", "strikeControl('impact')") +
    "</div>"
  );
}
function drawStrike(s, impact = false) {
  const d = s.strikes,
    point = sampleStrikes(s.frame, d.key, d.time, impact);
  d.time = point.time;
  if (d.label !== point.label) {
    $("#strikeName").textContent = point.label;
    d.label = point.label;
  }
  $("#strikeTime").style.transform = "scaleX(" + point.progress + ")";
  s.arena.draw();
}
function pauseStudioWhenHidden() {
  const d = studioSession?.strikes;
  if (d && !d.paused && (portraitMode() || document.hidden))
    strikeControl("play");
}
document.addEventListener("visibilitychange", pauseStudioWhenHidden);
verticalScreen?.addEventListener?.("change", pauseStudioWhenHidden);
function runStrikes(s) {
  const d = s.strikes;
  let last = performance.now();
  function animate(now) {
    if (studioSession !== s || s.strikes !== d || d.paused) return;
    pauseStudioWhenHidden();
    if (d.paused) return;
    d.time += (Math.max(0, now - last) * d.speed) / 1000;
    last = now;
    drawStrike(s);
    s.raf = requestAnimationFrame(animate);
  }
  animate(last);
}
function chooseStrike(key) {
  const s = studioSession;
  if (!s?.strikes || (key && !studioMoves.includes(key))) return;
  if (s.raf != null) cancelAnimationFrame(s.raf);
  s.raf = null;
  s.strikes = { key, paused: false, speed: s.strikes.speed, time: 0 };
  $("#studioPanel").innerHTML = strikePanel(s);
  runStrikes(s);
}
function strikeControl(cmd) {
  const s = studioSession,
    d = s?.strikes;
  if (!d) return;
  if (cmd === "speed") {
    d.speed = d.speed === 1 ? 0.5 : 1;
    $("#strikeSpeed").textContent = d.speed === 1 ? "× 1" : "× 0,5";
    return;
  }
  if (s.raf != null) cancelAnimationFrame(s.raf);
  s.raf = null;
  d.paused = cmd === "impact" || !d.paused;
  $("#strikePlay").textContent = d.paused ? "Lecture" : "Pause";
  if (cmd === "impact") drawStrike(s, true);
  else if (!d.paused) runStrikes(s);
}
function previewStrikes() {
  const s = studioSession;
  if (!s?.arena || s.strikes) return;
  s.zoom = false;
  resetPose(s);
  s.savedAngle = s.frame.angle;
  s.frame.demo = true;
  s.strikes = { speed: 0.5 };
  $("#studioAngle").value = 73;
  s.frame.angle = (73 * Math.PI) / 180;
  chooseStrike("");
}
function endStrikes() {
  const s = studioSession;
  if (!s?.strikes) return;
  resetPose(s);
  $("#studioPanel").innerHTML = studioPanel(s);
  s.arena.draw();
}
function previewEntrance() {
  const s = studioSession;
  if (!s?.arena) return;
  resetPose(s);
  const start = performance.now();
  function animate(now) {
    if (studioSession !== s) return;
    const t = Math.max(0, (now - start) / 1000);
    if (t >= 3.5 || portraitMode() || document.hidden) resetPose(s);
    else {
      s.frame.elapsed = t;
      s.frame.entrancePreview = t / 3.5;
      s.raf = requestAnimationFrame(animate);
    }
    s.arena.draw();
  }
  animate(start);
}
function previewVictory() {
  const s = studioSession;
  if (!s?.arena) return;
  s.zoom = false;
  resetPose(s);
  $("#studioPanel").innerHTML = studioPanel(s);
  const f = s.frame;
  f.phase = "out";
  f.w = true;
  f.method = "Décision";
  const start = performance.now();
  function animate(now) {
    if (studioSession !== s) return;
    const t = Math.max(0, (now - start) / 1000);
    f.elapsed = 0.21 + t;
    f.delay = Math.max(0, 1.55 - t);
    if (t >= 2.1) resetPose(s);
    else s.raf = requestAnimationFrame(animate);
    s.arena.draw();
  }
  animate(start);
}

function stopStudio() {
  const s = studioSession;
  if (!s) return;
  resetPose(s);
  s.observer?.disconnect();
  s.arena?.dispose();
  s.renderer?.dispose();
  s.renderer?.forceContextLoss();
  studioSession = null;
}
modal.addEventListener("close", () => {
  if (!modal.open) stopStudio();
});
function studio(creating = false) {
  stopStudio();
  const person = creating ? draft : data.career.f;
  const look = { ...person.look };
  const s = (studioSession = { person, look, creating, tab: 0, zoom: false });
  pop(
    "Vestiaire",
    '<div class="bpStudio"><div><div id="bpPreview"></div><label>Angle de vue<input id="studioAngle" type="range" min="-180" max="180" value="28" oninput="turnModel(+this.value)"></label></div><div id="studioPanel">' +
      studioPanel(s) +
      '</div></div><small class="studioNote">Apparence 3D uniquement. Ton portrait et tes statistiques restent identiques.</small>' +
      act("Enregistrer", "keepLook()"),
  );
  const mount = $("#bpPreview");
  if (!window.buildArena) {
    mount.textContent = "Aperçu 3D indisponible";
    return;
  }
  const a = combatant({ ...person, look }, 1),
    b = combatant(fighter(1), -1);
  a.x = 0;
  b.x = 1.8;
  s.frame = {
    studio: true,
    division: creating ? draft.weight : data.career.weight,
    a,
    b,
    phase: "live",
    elapsed: 0.21,
    ground: 0,
    spin: 0,
    angle: 0.49,
    o: { n: "BREAKPOINT" },
  };
  drawLook();
  if (window.ResizeObserver) {
    s.observer = new ResizeObserver(() => s.arena?.draw());
    s.observer.observe(mount);
  }
}
function turnModel(angle) {
  const s = studioSession;
  if (!s?.frame) return;
  s.frame.angle = (angle * Math.PI) / 180;
  s.arena?.draw();
}
function drawLook() {
  const s = studioSession;
  if (!s?.frame) return;
  const mount = $("#bpPreview");
  s.arena?.dispose();
  s.arena = null;
  try {
    s.renderer ??= makeRenderer(s.frame);
    s.arena = buildArena(s.frame, mount, s.renderer);
    s.arena.draw();
  } catch (error) {
    s.arena?.dispose();
    s.arena = null;
    mount.textContent =
      "Aperçu 3D indisponible. Tu peux enregistrer tes choix.";
    console.warn(error);
  }
}
function changeLook(key, index) {
  resetPose(studioSession);
  studioSession.look[key] = looks[key][2][index];
  drawLook();
}
function keepLook() {
  const s = studioSession;
  s.person.look = s.look;
  if (!s.creating) save();
  stopStudio();
  modal.close();
}
