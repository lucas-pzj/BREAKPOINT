"use strict";
const $ = (s) => document.querySelector(s),
  menu = $("#menu"),
  modal = $("#modal"),
  ring = $("#match"),
  hud = $("#hud"),
  view = $("#view");
const clamp = (x, a, b) => Math.max(a, Math.min(x, b)),
  rand = (n) => Math.floor(Math.random() * n),
  pick = (a) => a[rand(a.length)],
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const symbols = {
  person:
    "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2Z",
  feed: "M3 3h18v14H10l-6 4v-4H3zM7 8h10M7 12h6",
  wallet: "M3 7l14-4v4M3 7h18v13H3zM21 11h-7v5h7",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m-6 0 6-6",
  settings:
    "M10 2h4l.6 2.5 2 .9 2.4-1.1 2.7 3.2-1.5 2 .5 2.1 2 1.6-1.3 4-2.6.1-1.5 1.6-.3 2.5-4 1-1.4-2-2-.5-2.3 1-3-3 1.2-2.3-.9-2L2 13V9l2.5-.7 1-2 2-1z M15.7 12a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0",
  play: "M5 3l15 9-15 9z",
  bolt: "M14 2 3.5 14h7L9 22l11.5-13H13z",
  cup: "M6 3h12v5q0 7-6 8-6-1-6-8z M6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-4 0h8",
  gym: "M4 6v12m3-14v16m10-16v16m3-14v12M7 12h10M2 12h2m16 0h2",
  keys: "M8 6q-4 0-5 5L2 17q0 4 5-1h10q5 5 5 1l-1-6q-1-5-5-5z M6 11h4m-2-2v4m7-1h.1m2-2h.1",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  save: "M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9M9 15l3 3 4-5",
  x: "M5 5l14 14m0-14L5 19",
  pause: "M8 5v14m8-14v14",
};
const ico = (k) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path ' +
    (k == "play" ? 'fill="currentColor" ' : "") +
    'd="' +
    symbols[k] +
    '"/></svg>',
  btn = (label, fn, cls = "", attr = "") =>
    '<button class="' +
    cls +
    '" onclick="' +
    fn +
    '" ' +
    attr +
    ">" +
    label +
    "</button>",
  act = (t, fn, a = "") => btn("<span>" + t + "</span>", fn, "act " + a),
  icon = (k, l, fn) =>
    btn(ico(k), fn, "icon", 'aria-label="' + l + '" title="' + l + '"'),
  bar = (x) =>
    '<div class="bar"><i style="width:' + clamp(x, 0, 100) + '%"></i></div>',
  pic = (i, w = "") =>
    '<span class="pic" style="--x:' +
    (i % 4) * 33.333 +
    "%;--y:" +
    Math.floor(i / 4) * 33.333 +
    "%;" +
    (w ? "width:" + w + "px" : "") +
    '"></span>',
  select = (label, items, val, fn, id = "") =>
    "<label>" +
    label +
    "<select " +
    (id ? 'id="' + id + '"' : "") +
    ' onchange="' +
    fn +
    '">' +
    items
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '" ' +
          (val == i ? "selected" : "") +
          ">" +
          esc(s) +
          "</option>",
      )
      .join("") +
    "</select></label>";
const grain = document.createElement("canvas");
grain.width = 500;
grain.height = 300;
const gc = grain.getContext("2d");
gc.fillRect(0, 0, 500, 300);
for (let i = 0; i < 6200; i++)
  gc.clearRect(
    rand(500),
    rand(300),
    Math.random() * 1.45,
    Math.random() * 1.35,
  );
document.documentElement.style.setProperty(
  "--grain",
  "url(" + grain.toDataURL() + ")",
);
let data = {
    sound: true,
    music: true,
    diff: 1,
    xp: 0,
    log: [],
    career: null,
    tour: null,
    trophies: 0,
    quality: 1,
    round: 45,
  },
  persist = true;
try {
  Object.assign(data, JSON.parse(localStorage.getItem("cvgmma1")));
} catch {
  persist = false;
}
function save() {
  try {
    localStorage.setItem("cvgmma1", JSON.stringify(data));
    return true;
  } catch {
    persist = false;
    return false;
  }
}
save();
const samples = {};
for (const k of ["jab", "whack", "gong", "music", "crowd"]) {
  samples[k] = new Audio("assets/" + k + ".mp3");
  samples[k].loop = ["music", "crowd"].includes(k);
}
function audio(k, v = 1, speed = 1) {
  if (!data.sound) return;
  let a = samples[k];
  a.volume = Math.min(v, 1);
  a.playbackRate = speed;
  a.currentTime = 0;
  a.play().catch(() => {});
}
const verticalScreen = window.matchMedia?.("(orientation: portrait)");
function portraitMode() {
  return !!verticalScreen?.matches;
}
async function requestLandscape() {
  try {
    await window.screen?.orientation?.lock?.("landscape");
  } catch {
    // When locking isn't supported, the in-game rotation screen stays active.
  }
}
function mix() {
  for (let k of ["music", "crowd"]) {
    let a = samples[k];
    if (
      data.sound &&
      !document.hidden &&
      !portraitMode() &&
      (k == "music" ? ring.hidden && data.music : !ring.hidden)
    ) {
      a.volume = k == "music" ? 0.24 : 0.58;
      if (a.paused) a.play().catch(() => {});
    } else a.pause();
  }
}
document.addEventListener("pointerdown", mix, { once: true });
document.addEventListener("visibilitychange", mix);
const regions = new Intl.DisplayNames(["fr"], { type: "region" }),
  country = (c) => regions.of(c),
  flag = (c) =>
    String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0))),
  countries = [...new Set(catalog.map((o) => o[1]))].sort((a, b) =>
    country(a).localeCompare(country(b), "fr"),
  );
const orgs = catalog.map(([n, c, v, t, h, u, z], id) => ({
    n,
    c,
    v,
    t,
    h,
    u,
    z,
    id,
  })),
  sorted = [...orgs].sort((a, b) => !!a.h - !!b.h || b.t - a.t),
  rank = ["Local", "Régional", "National", "International", "Élite"],
  threshold = [0, 2, 4, 7, 10],
  modes = ["Combat rapide", "Tournoi", "Entraînement", "Carrière"],
  cats = [
    "Mouches · 57 kg",
    "Coqs · 61 kg",
    "Plumes · 66 kg",
    "Légers · 70 kg",
    "Mi-moyens · 77 kg",
    "Moyens · 84 kg",
    "Mi-lourds · 93 kg",
    "Lourds · 120 kg",
  ],
  styles = ["Boxe", "Muay-thaï", "Lutte", "Jiu-jitsu", "Polyvalent"],
  stats = ["Poings", "Pieds", "Lutte", "Sol", "Cardio"],
  dif = ["Débutant", "Pro", "Légende"];
const names = [
    "Léo Torres",
    "Malik King",
    "Ren Sato",
    "Viktor Falk",
    "Idris Bekov",
    "Rui Barbosa",
    "Jay Brooks",
    "Cian Walsh",
    "Chai Arun",
    "Pavel Orlov",
    "Diego Vargas",
    "Kwame Mensah",
    "Inès Rey",
    "Aïcha Diop",
    "Hana Mori",
    "Nora Berg",
  ],
  nats = "FR US JP SE KZ BR GB IE TH RU MX GH FR SN JP NO".split(" ");
function fighter(
  i,
  style = [4, 0, 3, 2, 2, 3, 0, 1, 1, 2, 0, 4, 4, 0, 3, 1][i],
  base = 77,
) {
  return {
    i,
    n: names[i],
    c: nats[i],
    style,
    s: [
      [14, 0, -4, -5, 2],
      [4, 14, -4, -5, 1],
      [-1, -6, 14, 4, 3],
      [-3, -4, 4, 15, 2],
      [4, 3, 3, 3, 4],
    ][style].map((v) => clamp(v + base, 35, 99)),
  };
}
function statsHTML(p) {
  return (
    '<div class="stats">' +
    stats
      .map(
        (n, i) =>
          '<div class="between">' +
          n +
          "<b>" +
          p.s[i] +
          "</b></div>" +
          bar(p.s[i]),
      )
      .join("") +
    "</div>"
  );
}
function bio(p, label = "") {
  return (
    '<div class="panel fighter">' +
    pic(p.i) +
    '<div class="grow col"><em class="meta">' +
    label +
    "</em><h3>" +
    esc(p.n) +
    "</h3><small>" +
    flag(p.c) +
    " " +
    country(p.c) +
    " · " +
    styles[p.style] +
    "</small>" +
    statsHTML(p) +
    "</div></div>"
  );
}
let current = 0,
  mode = 0,
  oid = 0,
  me = 0,
  opp = 1,
  weight = 3,
  rounds = 3,
  choosing = 0,
  filter = "",
  area = 0,
  kind = 0,
  purpose = "browse",
  draft = null;
const player = () => (me === 16 ? data.career.f : fighter(me)),
  tier = () => threshold.filter((t) => data.career.w >= t).length;
function header() {
  let p = data.career?.f;
  return (
    "<header>" +
    btn(
      '<svg viewBox="0 0 108 34"><path d="M37 1H8L1 8v18l7 7h29V22H14V12h23zM36 1h14l7 20 7-20h14L64 33H49zM107 1H81l-7 12v13l7 7h26V15H90v7h6v2h-9V11h20z"/></svg><b>MMA</b>',
      "home()",
      "brand",
      'aria-label="BREAKPOINT · Accueil CVG"',
    ) +
    "<nav>" +
    ["Jouer", "Combattants", "Organisations", "Palmarès"]
      .map((x, i) =>
        btn(
          x,
          ["home()", "roster()", "directory()", "records()"][i],
          i === current ? "on" : "",
        ),
      )
      .join("") +
    '</nav><div class="row">' +
    icon(data.sound ? "sound" : "mute", "Son", "mute()") +
    icon("settings", "Réglages", "settings()") +
    btn(
      '<div class="oct">' +
        pic(p?.i || 0) +
        '</div><div class="name"><b>' +
        esc(p?.n.split(" ")[0] || "Lulu") +
        '</b><br><em class="meta">Niv. ' +
        (1 + Math.floor(data.xp / 500)) +
        "</em></div>",
      "records()",
      "row user",
    ) +
    "</div></header>"
  );
}
function mute() {
  data.sound = !data.sound;
  save();
  mix();
  $("header").outerHTML = header();
}
function show(t, s, i = 0, back = "home()") {
  current = i;
  modal.close();
  menu.innerHTML =
    header() +
    '<section class="page"><div class="inner col"><div class="between"><h2><em class="slash"></em>' +
    t +
    "</h2>" +
    btn("Retour", back, "meta") +
    "</div>" +
    s +
    "</div></section>";
  scrollTo(0, 0);
}
function pop(title, s, close = "modal.close()") {
  modal.innerHTML =
    '<div class="col"><div class="between"><h3>' +
    title +
    "</h3>" +
    icon("x", "Fermer", close) +
    "</div>" +
    s +
    "</div>";
  if (!modal.open) modal.showModal();
}
function home() {
  current = 0;
  modal.close();
  menu.innerHTML =
    header() +
    '<section class="home"><div class="wall"></div><div class="intro"><div class="meta kicker"><i class="slash"></i>Carrière · Road to Glory</div><h1 aria-label="BREAKPOINT"><span>BREAK</span><em>POINT</em></h1>' +
    btn(
      ico("play") +
        "<span>" +
        (data.career ? "Continuer ma carrière" : "Créer ma carrière") +
        "</span>",
      "career()",
      "act start",
    ) +
    '</div><div class="tiles grid">' +
    modes
      .slice(0, 3)
      .map((x, i) =>
        btn(
          ico(["bolt", "cup", "gym"][i]) + "<b>" + x + "</b>",
          "setup(" + i + ")",
          "tile",
          'style="--pos:' + ["0 0", "100% 0", "0 100%"][i] + '"',
        ),
      )
      .join("") +
    '</div><footer><div class="row">' +
    btn(ico("keys") + "Commandes", "help()") +
    screenControl() +
    btn("V22 · Jaquette", "cover()", "coverLink") +
    '</div><span class="state">' +
    ico("save") +
    (persist ? "Sauvegarde locale" : "Session temporaire") +
    "</span></footer></section>";
  scrollTo(0, 0);
  mix();
}
function cover() {
  pop(
    "BREAKPOINT · Vol. 22",
    '<img class="cover" alt="Un combattant de BREAKPOINT dans la cage" src="assets/cover.webp"><a href="assets/cover.webp" class="act" download="BREAKPOINT.webp">Télécharger la jaquette</a>',
  );
}
function appDisplay() {
  return (
    navigator.standalone === true ||
    ["standalone", "fullscreen"].some(
      (mode) => window.matchMedia?.("(display-mode: " + mode + ")").matches,
    )
  );
}
function fullElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}
function requestScreen() {
  const root = document.documentElement;
  if (document.fullscreenEnabled !== false && root.requestFullscreen)
    return root.requestFullscreen.bind(root);
  if (
    document.webkitFullscreenEnabled !== false &&
    root.webkitRequestFullscreen
  )
    return root.webkitRequestFullscreen.bind(root);
}
function screenControl() {
  const active = fullElement();
  if (!active && (appDisplay() || !requestScreen())) return "";
  return btn(
    ico("full") + (active ? "Réduire" : "Plein écran"),
    "fullscreen()",
    "",
    'id="screenControl"',
  );
}
function refreshScreenControl() {
  const button = $("#screenControl");
  if (button) button.outerHTML = screenControl();
  if (fullElement()) requestLandscape();
}
document.addEventListener("fullscreenchange", refreshScreenControl);
document.addEventListener("webkitfullscreenchange", refreshScreenControl);
async function fullscreen() {
  try {
    if (fullElement()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(
        document,
      );
    } else if (!appDisplay()) {
      await requestScreen()?.();
    }
  } catch {
    // Embedded browsers may advertise the API but block the request.
    const button = $("#screenControl");
    if (button) button.hidden = true;
  }
}
function options() {
  return (
    select("Difficulté", dif, data.diff, "data.diff=+this.value;save()") +
    select(
      "Durée du round",
      ["30 s", "45 s", "90 s", "5 min"],
      [30, 45, 90, 300].indexOf(data.round),
      "data.round=[30,45,90,300][this.value];save()",
    )
  );
}
function settings() {
  pop(
    "Réglages",
    options() +
      select(
        "Avant-combat",
        ["Complet", "Face-à-face", "Désactivé"],
        data.showtime ??
          (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
            ? 1
            : 0),
        "data.showtime=+this.value;save()",
      ) +
      select(
        "Qualité graphique",
        ["Économie", "Standard", "Élevée"],
        data.quality,
        "data.quality=+this.value;save()",
      ) +
      select(
        "Ambiance et effets",
        ["Désactivés", "Activés"],
        +data.sound,
        "mute()",
      ) +
      select(
        "Musique du menu",
        ["Désactivée", "Activée"],
        +data.music,
        "data.music=!!+this.value;save();mix()",
      ) +
      act("Terminé", "modal.close()") +
      "<small>La progression reste sur cet appareil dans ce navigateur.</small>",
  );
}
function help(back = "modal.close()") {
  pop(
    "Commandes",
    "<p>Tu es en jaune. Glisse le joystick à droite pour avancer, à gauche pour reculer, vers le haut ou le bas pour tourner. Combine les directions pour sortir du grillage. Le plan de la cage indique vos positions et la distance en mètres.</p>" +
      [
        ["← / → ou Q / D", "Reculer / avancer"],
        ["↑ / ↓ ou Z / S", "Tourner autour du rival"],
        ["J / K", "Jab / crochet"],
        ["L / I", "Low kick / high kick"],
        ["O", "Crochet au foie"],
        ["E", "Esquive haute"],
        ["U", "Balayage / double leg"],
        ["Garde + U", "Clinch au contact"],
        ["Espace", "Garde maintenue"],
        ["Échap", "Pause"],
      ]
        .map(
          ([a, b]) =>
            '<div class="between"><em>' + a + "</em><b>" + b + "</b></div>",
        )
        .join("") +
      "<p>Sors de l’axe après le départ d’un coup. Si la frappe te manque de côté, tu as une demi-seconde pour lancer un contre renforcé. Les crochets et les kicks couvrent plus de largeur que le jab.</p><p>Au contact, la lutte déclenche un balayage. De plus loin, le double leg coûte 20 points de cardio et fait davantage de dégâts. La garde aide à défendre la projection.</p>" +
      "<p>Les jauges orange indiquent les dégâts reçus. La tête devient plus vulnérable, les coups au corps freinent le cardio et les jambes touchées limitent les déplacements. Entre deux rounds, choisis ton soin dans le coin.</p><p>Trois juges notent chaque reprise. Il faut deux cartes gagnantes au total. En cas d’égalité, une prolongation de 30 secondes départage les deux coins. Retrouve les cartes dans le palmarès.</p>" +
      "<p>Esquive un coup à la tête juste avant l’impact, puis frappe dans les 0,69 s pour faire 40 % de dégâts en plus. Le crochet au foie passe sous la garde et épuise le cardio. L’esquive ne protège ni le foie ni les jambes.</p>" +
      "<p>Manette Xbox en combat · X et Y pour les kicks, A et B pour les poings, LB pour la garde, RB pour la lutte, LT pour esquiver, RT pour viser le foie, stick gauche pour bouger. La garde debout laisse passer les low kicks.</p><h3>Clinch</h3><p>Au contact, maintiens Garde et appuie sur Lutte. Près du grillage adverse, Lutte suffit. Avance pour le plaquer, K pour le genou ou U pour projeter. Dos à la cage, U inverse le contrôle. E permet de sortir.</p><h3>Au sol</h3><p>J et K frappent au visage, O vise les côtes. L passe la garde ou la récupère. I redresse le buste pour frapper plus fort, mais facilite le renversement. En dessous, I déclenche un pont et U inverse la position. E sert à bloquer une transition annoncée ou à se relever depuis la garde fermée.</p><p>En demi-garde dessus, touche Redresse puis Latéral pour passer sur le côté. Passe te mène directement en montée.</p><p>Place deux frappes nettes, puis appuie sur U pour tenter une Kimura en demi-garde, une Americana en contrôle latéral ou un étranglement en montée. En garde fermée dessous, après deux frappes nettes, Triangle remplace Pont (I). Réussis deux commandes sur trois avant la fin de chaque barre. Même règle pour défendre. Les boutons affichent les lettres du clavier et de la manette Xbox.</p>" +
      act("Compris", back),
    back,
  );
}
function roster() {
  show(
    "Combattants",
    '<p>Choisis ton personnage pour le prochain combat rapide.</p><div class="grid catalog">' +
      names
        .map((n, i) =>
          btn(
            pic(i, 78) +
              "<div><h3>" +
              n +
              "</h3><small>" +
              flag(nats[i]) +
              " " +
              styles[fighter(i).style] +
              "</small></div>",
            "choose(" + i + ");setup(0)",
            "row panel",
          ),
        )
        .join("") +
      "</div>",
    1,
  );
}
function choose(i) {
  me = i;
  const women = player().i >= 12;
  if (women !== opp >= 12 || opp === player().i)
    opp = women ? 12 + ((player().i + 1) % 4) : (player().i + 1) % 12;
}
function thumbs(sel, fn, op = false) {
  return (
    '<div class="thumbs grid">' +
    names
      .map((n, i) =>
        op && (i >= 12 != player().i >= 12 || i === player().i)
          ? ""
          : btn(
              pic(i),
              fn + "(" + i + ")",
              sel === i ? "chosen" : "",
              'aria-label="' + n + '" title="' + n + '"',
            ),
      )
      .join("") +
    "</div>"
  );
}
function change(i) {
  if (choosing) opp = i;
  else choose(i);
  setup(mode, true);
}
function setup(i, keep = false) {
  mode = i;
  if (!keep) {
    if (i === 2) practiceStart = 0;
    choosing = 0;
    choose(me);
  }
  if (i === 1 && data.tour) return bracket();
  let o = orgs[oid],
    p = player();
  show(
    modes[i],
    '<div class="row form"><label>Organisation · ' +
      arenaTheme(o).name +
      btn(flag(o.c) + " " + o.n + " · " + o.v + " ▾", "directory(1)", "field") +
      "</label>" +
      select("Catégorie", cats, weight, "weight=+this.value") +
      (i === 0
        ? select(
            "Rounds",
            [1, 3, 5],
            [1, 3, 5].indexOf(rounds),
            "rounds=[1,3,5][this.value]",
          )
        : "") +
      (i !== 2
        ? select("Difficulté", dif, data.diff, "data.diff=+this.value;save()")
        : select(
            "Départ",
            starts,
            practiceStart,
            "practiceStart=+this.value",
            "practiceStart",
          )) +
      '</div><div class="grid vs">' +
      bio(p, "Ton coin") +
      bio(
        fighter(opp),
        i === 2 ? "Partenaire" : i === 1 ? "Quart de finale" : "Adversaire",
      ) +
      '</div><div class="row wrap">' +
      btn(
        "Ton choix",
        "choosing=0;setup(mode,true)",
        "meta " + (!choosing ? "on" : ""),
      ) +
      btn(
        "Adversaire",
        "choosing=1;setup(mode,true)",
        "meta " + (choosing ? "on" : ""),
      ) +
      (data.career
        ? btn("Mon athlète", "choose(16);choosing=0;setup(mode,true)", "meta")
        : "") +
      "</div>" +
      thumbs(choosing ? opp : me, "change", choosing) +
      (i === 1
        ? "<p>8 places, 3 victoires pour remporter le tournoi. Rounds uniques à élimination directe.</p>"
        : i === 2
          ? "<p>Choisis ta position de départ. Le partenaire te laisse travailler, sauf dans « Défendre une prise ». Mets en pause pour recommencer l’exercice ou revoir les échanges.</p>"
          : "") +
      '<div class="row actions">' +
      act("Commandes", "help()", "alt") +
      act(
        i === 1 ? "Générer le tableau" : "Entrer dans la cage",
        i === 1 ? "makeTour()" : "launch()",
      ) +
      "</div>",
  );
}
const zones = ["Toutes les zones", ...new Set(orgs.map((o) => o.z))];
function directory(dest = 0) {
  purpose = dest;
  filter = "";
  area = 0;
  kind = 0;
  show(
    dest === 2 ? "Trouver un contrat" : "Organisations",
    '<div class="row form"><label>Recherche<input id="search" placeholder="Nom, pays ou ville" oninput="filter=this.value;listOrgs()"></label>' +
      select("Région", zones, 0, "area=+this.value;listOrgs()") +
      select(
        "Circuit",
        dest === 2 ? ["Accessibles", ...rank] : ["Tous", ...rank, "Historique"],
        0,
        "kind=+this.value;listOrgs()",
      ) +
      '</div><div class="between"><b id="total"></b><small>' +
      btn("À propos des données", "about()") +
      '</small></div><div id="orglist" class="grid catalog"></div>',
    2,
    dest === 1 ? "setup(mode,true)" : dest === 2 ? "career()" : "home()",
  );
  listOrgs();
}
function about() {
  pop(
    "Le circuit mondial",
    "<p>" +
      orgs.length +
      " organisations, ligues et séries de galas de MMA dans " +
      countries.length +
      " pays et territoires, dont des circuits amateurs et des promotions historiques. Sélection non exhaustive, sans garantie d’activité actuelle.</p><p>Chaque fiche propose un lien vers sa source. Le pays correspond à un marché associé. Les villes, niveaux, divisions, adversaires, règles communes, contrats et résultats sont des choix de simulation. Jeu indépendant sans affiliation officielle.</p>",
  );
}
function listOrgs() {
  let normal = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");
  let results = sorted.filter(
    (o) =>
      (!area || o.z === zones[area]) &&
      (!kind || (kind === 6 ? o.h : o.t === kind)) &&
      (purpose !== 2 || (!o.h && o.t <= tier())) &&
      normal(
        [
          o.n,
          o.c,
          country(o.c),
          o.v,
          {
            UFC: "Ultimate Fighting Championship",
            PFL: "Professional Fighters League",
            "ARES Fighting Championship": "Ares FC",
          }[o.n] || "",
        ].join(" "),
      ).includes(normal(filter)),
  );
  $("#total").textContent = results.length + " / " + orgs.length + " résultats";
  $("#orglist").innerHTML =
    results
      .map((o) =>
        btn(
          "<small>" +
            flag(o.c) +
            " " +
            country(o.c) +
            " · " +
            o.v +
            "</small><h3>" +
            o.n +
            '</h3><em class="meta">' +
            rank[o.t - 1] +
            (o.h ? " · Historique" : "") +
            "</em>",
          "detail(" + o.id + ")",
          "org col panel",
        ),
      )
      .join("") || "<p>Aucun gala trouvé avec ces filtres.</p>";
}
function detail(i) {
  let o = orgs[i];
  pop(
    o.n,
    "<p>" +
      flag(o.c) +
      " " +
      o.v +
      " · " +
      country(o.c) +
      "<br>" +
      rank[o.t - 1] +
      " · " +
      (o.h
        ? "Circuit historique"
        : threshold[o.t - 1] + " victoire(s) requise(s) en carrière") +
      "</p>" +
      (purpose === 2
        ? act("Négocier le contrat", "negotiate(" + i + ")")
        : purpose === 1
          ? act("Sélectionner", "oid=" + i + ";setup(mode,true)")
          : act("Combat rapide", "oid=" + i + ";setup(0)") +
            act(
              data.tour ? "Reprendre mon tournoi" : "Jouer un tournoi",
              "oid=" + i + ";setup(1)",
              "alt",
            )) +
      '<small><a target="_blank" rel="noopener noreferrer" href="' +
      esc(o.u) +
      '">Consulter la source</a></small>',
  );
}
function records() {
  let wins = data.log.filter((m) => m.w).length;
  show(
    "Palmarès",
    '<div class="panel row wrap between banner">' +
      [
        ["Victoires", wins],
        ["Défaites", data.log.length - wins],
        ["Tournois", data.trophies],
        ["Ceintures", data.career ? championship(data.career).total : 0],
        ["XP", data.xp],
      ]
        .map(
          ([k, v]) =>
            '<div><em class="record">' +
            v +
            '</em><div class="meta">' +
            k +
            "</div></div>",
        )
        .join("") +
      "</div>" +
      btn("Hall of Fame", "fameDesk()", "act alt") +
      "<h3>Historique des combats</h3>" +
      (data.log
        .map(
          (m) =>
            '<div class="entry between"><div><em>' +
            (m.w ? "Victoire" : "Défaite") +
            "</em> · " +
            m.method +
            " · R" +
            m.r +
            "<p>" +
            esc(m.a) +
            " vs " +
            esc(m.b) +
            '</p></div><small class="end">' +
            orgs[m.o].n +
            "<br>" +
            modes[m.m] +
            (m.week ? " · " + eventDate(m.week) : "") +
            "</small></div>" +
            (m.card ? scoreSheet(m.card) : ""),
        )
        .join("") ||
        "<p>Ton premier résultat apparaîtra ici après un combat.</p>") +
      "<div>" +
      act("Jouer", "home()") +
      "</div>",
    3,
  );
}
function makeTour() {
  let p = player(),
    pool = names
      .map((_, i) => fighter(i))
      .filter((f) => f.i >= 12 === p.i >= 12 && f.i !== p.i && f.i !== opp),
    a = [p, fighter(opp)];
  while (a.length < 8) {
    if (pool.length) a.push(pool.splice(rand(pool.length), 1)[0]);
    else {
      let i = 12 + (a.length % 4);
      a.push({
        ...fighter(i, rand(5)),
        n: ["Lina Melo", "Ana Lee", "Cléo Silva", "Cara Dunn"][a.length - 4],
      });
    }
  }
  data.tour = { o: oid, a, weight };
  save();
  bracket();
}
function bracket() {
  let t = data.tour;
  mode = 1;
  oid = t.o;
  weight = t.weight;
  show(
    "Tournoi",
    '<div class="panel banner col"><em class="meta">' +
      orgs[oid].n +
      " · " +
      cats[weight] +
      "</em><h3>" +
      { 8: "Quarts de finale", 4: "Demi-finales", 2: "Finale" }[t.a.length] +
      '</h3></div><div class="grid stack">' +
      t.a
        .map((f, i) =>
          i % 2
            ? ""
            : '<div class="between panel ' +
              (!i ? "chosen" : "") +
              '">' +
              pic(f.i) +
              "<b>" +
              esc(f.n) +
              '</b><em class="tag">VS</em><b>' +
              esc(t.a[i + 1].n) +
              "</b>" +
              pic(t.a[i + 1].i) +
              "</div>",
        )
        .join("") +
      '</div><div class="row actions">' +
      act("Abandonner", "dropTour()", "alt") +
      act("Combattre", "launch()") +
      "</div>",
  );
}
function dropTour() {
  pop(
    "Quitter le tournoi ?",
    act("Conserver", "modal.close()", "alt") +
      act("Abandonner", "data.tour=null;save();setup(1)"),
  );
}
function draftPick(i) {
  draft.i = i;
  $("#looks").innerHTML = thumbs(i, "draftPick");
  $("#portrait").innerHTML = bio(
    { ...fighter(i, draft.style, 59), n: draft.n || "Lulu", c: draft.c },
    "Débuts pro",
  );
}
function create() {
  draft = { i: 0, n: "Lulu", style: 4, c: "FR", weight: 3 };
  show(
    "Créer ma carrière",
    '<div class="grid stack"><div class="col panel"><label>Nom de combat<input value="Lulu" maxlength="24" oninput="draft.n=this.value.trim();draftPick(draft.i)"></label>' +
      select(
        "Pays",
        countries.map(country),
        countries.indexOf("FR"),
        "draft.c=countries[this.value];draftPick(draft.i)",
      ) +
      select(
        "Discipline",
        styles,
        4,
        "draft.style=+this.value;draftPick(draft.i)",
      ) +
      select("Catégorie", cats, 3, "draft.weight=+this.value") +
      '</div><div id="portrait"></div></div><div id="looks"></div><div class="row actions">' +
      act("Personnaliser", "studio(true)", "alt") +
      act("Débuter ma carrière", "debut()") +
      "</div>",
  );
  draftPick(0);
}
function debut() {
  data.career = {
    f: {
      ...fighter(draft.i, draft.style, 59),
      look: draft.look,
      n: draft.n || "Lulu",
      c: draft.c,
    },
    w: 0,
    l: 0,
    cash: 0,
    weight: draft.weight,
    belts: [],
    camp: 2,
    contract: null,
    won: {},
  };
  circuit(data.career);
  if (me === 16) choose(16);
  save();
  career();
}
const damageKeys = ["headDamage", "bodyDamage", "legDamage"],
  zoneNames = ["Tête", "Corps", "Jambes"];
function damageMap(p) {
  const tone = (k) =>
    p[k] >= 45
      ? "#ff554e"
      : p[k] >= 20
        ? "#ffad50"
        : p[k] > 0
          ? "#ffe374"
          : "#747f8c";
  return (
    '<svg class="anatomy" aria-hidden="true" viewBox="0 0 64 115">' +
    '<path fill="' +
    tone("headDamage") +
    '" d="M25 5 29 2H35L39 5 38 14 35 18H29L26 14Z"/>' +
    '<path fill="' +
    tone("bodyDamage") +
    '" d="M27 20H37L48 24 53 37 58 57 53 60 45 43 42 35 40 47 42 58H22L24 47 22 35 19 43 11 60 6 57 11 37 16 24Z"/>' +
    '<path fill="' +
    tone("legDamage") +
    '" d="M22 60H42L43 76 41 83 42 91 40 107 45 111 44 113H35L33 84 32 72 31 84 29 113H20L19 111 24 107 22 91 23 83 21 76Z"/></svg>'
  );
}
function damageReport(a, b) {
  return (
    '<div class="report"><div class="meta">Dégâts reçus · sur 100</div><div class="reportGrid">' +
    damageMap(a) +
    '<div class="reportBars"><div class="between"><strong>Toi</strong><strong>IA</strong></div>' +
    damageKeys
      .map(
        (k, i) =>
          '<div class="between"><b>' +
          Math.round(a[k]) +
          "</b><small>" +
          zoneNames[i] +
          "</small><b>" +
          Math.round(b[k]) +
          '</b></div><div class="twin"><i style="--v:' +
          a[k] +
          '%"></i><i style="--v:' +
          b[k] +
          '%"></i></div>',
      )
      .join("") +
    "</div>" +
    damageMap(b) +
    "</div></div>"
  );
}
const impactNotes = [
  "Les frappes à la tête font plus de dégâts.",
  "Ton cardio remonte plus lentement.",
  "Tes appuis sont moins rapides.",
];
function campReport(c) {
  let w = c.wear;
  if (!w && !c.lastReport) return "";
  const msg = c.lastReport;
  return (
    '<section class="campHealth panel">' +
    (msg
      ? '<div class="lastFight"><em class="meta">Dernier combat · ' +
        esc(orgs[msg.o].n) +
        "</em><h3>" +
        (msg.w ? "Victoire" : "Défaite") +
        " · " +
        esc(msg.method) +
        "</h3><small>Face à " +
        esc(msg.foe) +
        " · R" +
        msg.r +
        " · " +
        msg.hits +
        " frappes réussies</small><p>Revenus · " +
        msg.pay.toLocaleString("fr") +
        " €" +
        (msg.position
          ? " · " +
            (msg.gain >= 0 ? "+" : "") +
            msg.gain +
            " fans · N° " +
            msg.position
          : "") +
        "</p>" +
        (msg.division != null
          ? "<p>" +
            cats[msg.division] +
            (msg.beltResult ? " · " + esc(msg.beltResult) : "") +
            "</p>"
          : "") +
        (msg.scale
          ? "<p>" +
            scaleSummary(msg.scale) +
            (msg.fine ? " · Retenue " + euros(msg.fine) : "") +
            "</p>"
          : "") +
        (msg.challenge
          ? "<em class=meta>" + esc(msg.challenge) + "</em>"
          : "") +
        "</div>"
      : "") +
    (w
      ? '<div class="condition">' +
        damageMap({ [w.key]: w.load }) +
        '<div><em class="meta">Récupération</em><h3>' +
        zoneNames[damageKeys.indexOf(w.key)] +
        " · " +
        w.load +
        "/100</h3><small>" +
        impactNotes[damageKeys.indexOf(w.key)] +
        " Ces dégâts disparaîtront après le prochain combat.</small></div></div>" +
        btn(
          "<span>Récupérer</span><small>" +
            (c.camp ? "1 séance" : "1 000 €") +
            "</small>",
          "recoverCamp()",
          "act",
          c.camp || c.cash >= 1000 ? "" : "disabled",
        )
      : '<div><em class="meta">Forme physique</em><h3>Prêt à combattre</h3></div>') +
    "</section>"
  );
}
function spendSession(c, label = "Séance au camp") {
  if (c.camp > 0) c.camp--;
  else return transfer(c, label, -1000);
  return true;
}
function recoverCamp() {
  const c = data.career;
  if (!c?.wear || !spendSession(c, "Récupération")) return;
  c.wear = null;
  save();
  career();
}
function objective(foe) {
  const list = [
    ["slips", 2, "Esquive deux frappes à la tête"],
    ["downs", 1, "Amène ton adversaire au sol"],
    ["bodyHits", 2, "Place deux crochets au foie"],
    ["hits", 8, "Place huit frappes"],
    ["counters", 1, "Réussis un contre"],
  ];
  const [key, count, title] = list[foe.style] || list[4];
  return { key, count, title };
}
function debrief(c, q, f, win, method) {
  const a = f.a,
    task = objective(q.foe);
  const bonus = a[task.key] >= task.count ? Math.round(q.prize / 4) : 0;
  const { pay, gain, position, first, fine, beltResult } = settleFight(
    c,
    q,
    win,
    method,
    bonus,
    f,
  );
  c.lastReport = {
    w: win,
    method: f.finishName || method,
    r: f.r,
    hits: a.hits,
    division: c.weight,
    beltResult,
    scale: q.scale,
    fine,
    challenge:
      q.challenge === 3 ? (first ? "Défi R1 réussi" : "Défi R1 manqué") : null,
    foe: q.foe.n,
    o: q.o,
    pay,
    gain,
    position,
  };
  // Only new damage can be carried into the next fight.
  const loads = damageKeys.map((key) =>
    Math.max(0, a[key] - (c.wear?.key === key ? a.carry : 0)),
  );
  const peak = Math.max(...loads);
  c.wear =
    peak >= 32
      ? {
          key: damageKeys[loads.indexOf(peak)],
          load: Math.min(25, Math.round(peak * 0.36)),
        }
      : null;
  return (
    "+" +
    pay.toLocaleString("fr") +
    " €" +
    (bonus ? " dont " + bonus + " € d’objectif" : "") +
    (fine ? " · Retenue de pesée déduite · " + euros(fine) : "") +
    " · " +
    (gain >= 0 ? "+" : "") +
    gain +
    " fans · N° " +
    position +
    (c.wear ? " · Récupération disponible au camp" : "")
  );
}

function resetAsk() {
  pop(
    "Remplacer ta carrière ?",
    "<p>Tu perdras ce personnage, ses contrats et ses ceintures. L’historique général restera accessible.</p>" +
      act("Annuler", "modal.close()", "alt") +
      act(
        "Remplacer",
        "data.career=null;me=0;choose(0);save();create()",
        "alt",
      ),
  );
}
function train(i) {
  let c = data.career;
  if (c.f.s[i] >= 99 || !spendSession(c)) return;
  c.f.s[i] = Math.min(99, c.f.s[i] + coaching(c, i));
  save();
  career();
}
function offers() {
  let c = data.career,
    a = sorted.filter((o) => !o.h && o.t <= tier()),
    first =
      a.find((o) => o.id === c.last) || a.find((o) => o.c === c.f.c) || a[0],
    local =
      a.find((o) => o.c === c.f.c && o.id !== first.id) ||
      a.find((o) => o !== first);
  return [first, local, a.find((o) => o !== first && o !== local)];
}
function prize(o) {
  return 400 * o.t ** 2 * ((data.career.won[o.id] || 0) >= 2 ? 2 : 1);
}
function launch() {
  let c = data.career,
    t = data.tour;
  if (mode === 3 && !c.contract?.scale?.stare) return weighDesk();
  const a = mode === 3 ? fightProfile(c) : mode === 1 ? t.a[0] : player(),
    b = mode === 3 ? c.contract.foe : mode === 1 ? t.a[1] : fighter(opp);
  if (mode === 3) oid = c.contract.o;
  startFight(
    a,
    b,
    orgs[oid],
    mode === 3 ? (c.contract.title ? 5 : 3) : mode === 1 ? 1 : rounds,
  );
}
function finish(win, method, f) {
  let c = data.career,
    t = data.tour,
    extra = "",
    xp = win ? 160 : 45;
  data.log.unshift({
    w: win,
    method: f.finishName || method,
    card: f.card,
    r: f.r,
    a: f.a.p.n,
    b: f.b.p.n,
    o: oid,
    m: mode,
    week: mode === 3 ? season(c).week + 12 : null,
  });
  data.xp += xp;
  if (mode === 3) {
    let q = c.contract;
    oid = q.o;
    c.last = q.o;
    const earnings = debrief(c, q, f, win, method);
    c.camp = 2;
    if (win) {
      c.w++;
      c.won[oid] = (c.won[oid] || 0) + 1;
    } else c.l++;
    if (c.lastReport.beltResult) extra = c.lastReport.beltResult + " · ";
    extra += earnings;
    c.contract = null;
    advanceSeason(c, q, win, f.finishName || method);
  }
  if (mode === 1) {
    if (win && t.a.length > 2) {
      let next = [t.a[0]];
      for (let i = 2; i < t.a.length; i += 2) next.push(t.a[i + rand(2)]);
      t.a = next;
      extra = "Qualification au tour suivant";
    } else {
      data.tour = null;
      if (win) {
        data.trophies++;
        extra = "Tournoi remporté !";
      } else extra = "Élimination";
    }
  }
  save();
  return (extra ? extra + " · " : "") + "+" + xp + " XP";
}
home();

// Artistic event packages. A stable name hash keeps the same room across saves.
function arenaTheme(o, title = false) {
  const looks = [
    ["Nuit rouge", "#ff3746", "#ffb5a9", "#36121a", "#94868b"],
    ["Glace", "#2fdfff", "#257aff", "#08233f", "#7392ab"],
    ["Jade", "#19efbc", "#ffd376", "#073532", "#769993"],
    ["Tokyo néon", "#ff4ebc", "#976cff", "#27144a", "#9687ae"],
    ["Fournaise", "#ff841f", "#ffdb74", "#421f14", "#a18f7e"],
    ["Bleu royal", "#498aff", "#a3efff", "#111d4a", "#818eaa"],
    ["Tricolore", "#4b9fff", "#ff3f59", "#0b2140", "#788ca0"],
    ["Archives", "#e7ad66", "#fff0ca", "#37291e", "#998a79"],
  ];
  const named = new Map([
    ["UFC", 0],
    ["PFL", 1],
    ["ONE Championship", 2],
    ["RIZIN Fighting Federation", 3],
    ["KSW", 4],
    ["ARES Fighting Championship", 5],
    ["Hexagone MMA", 6],
  ]);
  let seed = 17;
  for (const ch of o?.n || "BP")
    seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const index = named.get(o?.n) ?? (o?.h ? 7 : seed % 7);
  const [name, accent, secondary, rail, edge] = looks[index];
  return {
    name,
    accent,
    secondary: title ? "#ffd465" : secondary,
    rail,
    edge,
    seed,
    style: index % 3,
    tier: o?.t || 2,
    title,
  };
}
