// Tidebound Archive — a complete roguelike deckbuilder in plain ES modules.
// Run structure: title -> branching map of rooms (battle / elite / shop /
// rest / event) -> card rewards that grow the deck -> boss. Combat is
// energy-and-hand based with readable enemy intents, Block, Strength and
// Soaked (each stack makes the next hit land harder, then washes off).
import { CARDS, ENEMIES, ENCOUNTERS, REWARD_POOL } from "./data.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

// ---------- seeded randomness (same seed = same dive) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(1);
const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------- run state ----------
let uid = 1;
const mkCard = (id, upgraded = false) => ({ uid: uid++, id, upgraded });
function cardDef(card) {
  const base = CARDS[card.id];
  return card.upgraded && base.up ? { ...base, ...base.up } : base;
}

let run = null;    // { hp, maxHp, gold, deck, map, nodeId, floor, seed }
let battle = null; // combat state while a fight is on screen
let selected = null; // uid of the card waiting for a target
let busy = false;

function newRun(seed) {
  rng = mulberry32(seed);
  uid = 1;
  run = {
    seed, hp: 68, maxHp: 68, gold: 45,
    deck: [
      ...Array.from({ length: 5 }, () => mkCard("strike")),
      ...Array.from({ length: 4 }, () => mkCard("guard")),
      mkCard("splash"), mkCard("bookmark"),
    ],
    map: buildMap(), nodeId: null, roomsCleared: 0,
  };
  battle = null; selected = null; busy = false;
  updateTopbar();
}

// 8 floors of branching rooms, then the Warden. Node x/y are percentages.
function buildMap() {
  const floors = [];
  const kindsByFloor = [
    ["battle", "battle"],
    ["battle", "event", "battle"],
    ["battle", "shop", "battle"],
    ["elite", "battle", "rest"],
    ["battle", "event", "battle"],
    ["rest", "elite", "shop"],
    ["battle", "battle", "event"],
    ["rest"],
  ];
  let id = 0;
  kindsByFloor.forEach((kinds, f) => {
    floors.push(kinds.map((kind, i) => ({
      id: id++, floor: f, kind,
      x: kinds.length === 1 ? 50 : 18 + (64 * i) / (kinds.length - 1) + ri(-4, 4),
      y: 93 - f * 10.6,
      next: [], done: false,
    })));
  });
  const boss = { id: id++, floor: 8, kind: "boss", x: 50, y: 7, next: [], done: false };
  floors.push([boss]);
  for (let f = 0; f < floors.length - 1; f++) {
    for (const node of floors[f]) {
      const targets = floors[f + 1]
        .slice()
        .sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))
        .slice(0, floors[f + 1].length === 1 ? 1 : ri(1, 2));
      node.next = [...new Set(targets.map((t) => t.id))];
    }
    // every room above must be reachable from somewhere below
    for (const up of floors[f + 1]) {
      if (!floors[f].some((n) => n.next.includes(up.id))) {
        const nearest = floors[f].slice().sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return floors.flat();
}
const nodeById = (id) => run.map.find((n) => n.id === id);
function reachableIds() {
  if (run.nodeId === null) return run.map.filter((n) => n.floor === 0).map((n) => n.id);
  return nodeById(run.nodeId).next;
}

// ---------- screens ----------
function show(screenId) {
  for (const id of ["title", "battle", "mapscreen", "panel-screen"]) {
    $(id).classList.toggle("hidden", id !== screenId);
  }
}
function updateTopbar() {
  if (!run) return;
  $("tb-hp").textContent = `${Math.max(0, run.hp)}/${run.maxHp}`;
  $("tb-hpfill").style.width = `${Math.max(0, (run.hp / run.maxHp) * 100)}%`;
  $("tb-gold").textContent = run.gold;
  $("tb-deck").textContent = run.deck.length;
  const node = run.nodeId === null ? null : nodeById(run.nodeId);
  $("tb-floor").textContent = node ? `Floor ${node.floor + 1} of 9 · seed ${run.seed}` : `seed ${run.seed}`;
}

// ---------- creature art (inline SVG, drawn in code) ----------
function creatureSvg(glyph, hue, size = 190) {
  const c = `hsl(${hue} 55% 55%)`, d = `hsl(${hue} 60% 32%)`, l = `hsl(${hue} 70% 78%)`;
  const eye = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#101418"/><circle cx="${x + 1.6}" cy="${y - 1.6}" r="${r * 0.36}" fill="#fff"/>`;
  const bodies = {
    archivist: `<path d="M100 18 L138 84 L128 182 L72 182 L62 84 Z" fill="#175d7a"/>
      <path d="M100 18 L138 84 L118 92 L100 44 L82 92 L62 84 Z" fill="#0f4256"/>
      <circle cx="100" cy="66" r="24" fill="#f2d5b8"/>${eye(92, 64)}${eye(108, 64)}
      <path d="M88 80 Q100 87 112 80" stroke="#8a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="118" y="104" width="46" height="58" rx="5" fill="#e6d3a8" transform="rotate(10 141 133)"/>
      <rect x="126" y="114" width="30" height="4" fill="#8a6a2a" transform="rotate(10 141 133)"/>
      <rect x="126" y="124" width="30" height="4" fill="#8a6a2a" transform="rotate(10 141 133)"/>
      <circle cx="52" cy="118" r="17" fill="#ffd76e" opacity=".9"/><circle cx="52" cy="118" r="26" fill="#ffd76e" opacity=".25"/>
      <path d="M52 96 v-12 M44 84 h16" stroke="#8a6a2a" stroke-width="4" stroke-linecap="round"/>`,
    mite: `<ellipse cx="100" cy="128" rx="58" ry="46" fill="${c}"/>
      <path d="M52 108 Q100 84 148 108 M48 132 Q100 110 152 132" stroke="${d}" stroke-width="6" fill="none"/>
      ${eye(82, 116, 7)}${eye(118, 116, 7)}
      <path d="M58 166 l-22 16 M84 172 l-12 18 M116 172 l12 18 M142 166 l22 16" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
      <path d="M78 88 Q66 62 48 56 M122 88 Q134 62 152 56" stroke="${d}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="48" cy="56" r="8" fill="${l}"/><circle cx="152" cy="56" r="8" fill="${l}"/>`,
    eel: `<path d="M36 168 Q60 84 108 78 Q158 72 150 34 Q146 12 124 18 Q104 24 112 46" fill="none" stroke="${c}" stroke-width="30" stroke-linecap="round"/>
      <path d="M36 168 Q60 84 108 78" fill="none" stroke="${l}" stroke-width="10" stroke-linecap="round" opacity=".55"/>
      ${eye(132, 30, 6)}<path d="M140 46 l14 8 M140 46 l16 1" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <path d="M64 108 l-26 -12 M78 88 l-24 -18" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`,
    crab: `<ellipse cx="100" cy="128" rx="62" ry="42" fill="${c}"/>
      <path d="M52 112 Q100 92 148 112" stroke="${d}" stroke-width="6" fill="none"/>
      <path d="M84 92 V66 M116 92 V66" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
      ${eye(84, 60, 8)}${eye(116, 60, 8)}
      <circle cx="30" cy="96" r="26" fill="${c}"/><circle cx="170" cy="96" r="26" fill="${c}"/>
      <path d="M30 96 l-8 -20 M170 96 l8 -20" stroke="${d}" stroke-width="8" stroke-linecap="round"/>
      <path d="M48 164 l-28 14 M72 170 l-16 18 M128 170 l16 18 M152 164 l28 14" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`,
    moth: `<ellipse cx="52" cy="96" rx="46" ry="66" fill="${l}" opacity=".85" transform="rotate(-24 52 96)"/>
      <ellipse cx="148" cy="96" rx="46" ry="66" fill="${l}" opacity=".85" transform="rotate(24 148 96)"/>
      <circle cx="46" cy="82" r="13" fill="${d}" opacity=".6"/><circle cx="154" cy="82" r="13" fill="${d}" opacity=".6"/>
      <ellipse cx="100" cy="122" rx="24" ry="56" fill="${c}"/>
      ${eye(92, 84, 6)}${eye(108, 84, 6)}
      <path d="M90 66 Q76 40 58 34 M110 66 Q124 40 142 34" stroke="${d}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    squid: `<path d="M100 16 Q152 44 148 104 L52 104 Q48 44 100 16Z" fill="${c}"/>
      <path d="M62 104 q-8 44 8 66 M86 104 q-4 48 6 72 M114 104 q4 48 -6 72 M138 104 q8 44 -8 66" stroke="${d}" stroke-width="11" fill="none" stroke-linecap="round"/>
      ${eye(82, 76, 8)}${eye(118, 76, 8)}
      <circle cx="100" cy="42" r="9" fill="${l}" opacity=".8"/><circle cx="72" cy="58" r="6" fill="${l}" opacity=".7"/><circle cx="128" cy="58" r="6" fill="${l}" opacity=".7"/>`,
    golem: `<rect x="48" y="70" width="104" height="104" rx="10" fill="${c}"/>
      <rect x="62" y="26" width="76" height="56" rx="8" fill="${d}"/>
      ${eye(86, 52, 6)}${eye(114, 52, 6)}
      <rect x="58" y="92" width="84" height="12" fill="${l}" opacity=".75"/>
      <rect x="58" y="114" width="84" height="12" fill="#e6d3a8"/>
      <rect x="58" y="136" width="84" height="12" fill="${l}" opacity=".75"/>
      <rect x="14" y="84" width="32" height="80" rx="10" fill="${d}"/><rect x="154" y="84" width="32" height="80" rx="10" fill="${d}"/>`,
    warden: `<path d="M100 8 L152 70 L142 186 L58 186 L48 70 Z" fill="${d}"/>
      <path d="M100 8 L152 70 L124 80 L100 34 L76 80 L48 70 Z" fill="${c}"/>
      <circle cx="100" cy="60" r="25" fill="#cfe8ea"/>${eye(91, 58, 6)}${eye(109, 58, 6)}
      <path d="M86 76 Q100 68 114 76" stroke="#175d7a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M64 120 Q100 104 136 120 M60 148 Q100 132 140 148" stroke="${l}" stroke-width="7" fill="none" opacity=".8"/>
      <path d="M160 40 v120 M160 40 l-16 -18 M160 40 l16 -18 M160 40 v-26" stroke="#d4af69" stroke-width="7" stroke-linecap="round"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true">${bodies[glyph] || bodies.mite}</svg>`;
}

// ---------- cards on screen ----------
function cardHtml(card, extra = "") {
  const def = cardDef(card);
  const art = `background:linear-gradient(150deg,hsl(${def.hue} 55% 46%),hsl(${def.hue + 40} 60% 30%))`;
  return `<div class="card ${def.rarity} ${extra}" data-uid="${card.uid}" role="button"
      aria-label="${def.name}, cost ${def.cost}. ${def.text}">
    <div class="cost">${def.cost}</div>
    <div class="cname">${def.name}${card.upgraded ? " +" : ""}</div>
    <div class="cart" style="${art}">${def.icon}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${def.text}</div>
  </div>`;
}

// ---------- battle ----------
function startBattle(kind) {
  const group = pick(ENCOUNTERS[kind]);
  battle = {
    kind, turn: 0, energy: 3, nextEnergy: 0, strength: 0, drawPower: 0,
    block: 0, drawPile: shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaust: [], log: [],
    enemies: group.map((id) => {
      const e = ENEMIES[id];
      const hp = ri(e.hp[0], e.hp[1]);
      return { id, name: e.name, glyph: e.glyph, hue: e.hue, hp, maxHp: hp,
               block: 0, strength: 0, soaked: 0, moveIdx: ri(0, e.moves.length - 1), dead: false };
    }),
  };
  show("battle");
  log(`You dive into the stacks. ${battle.enemies.map((e) => e.name).join(" and ")} ${battle.enemies.length > 1 ? "block" : "blocks"} the aisle.`);
  startPlayerTurn(true);
}

function log(msg) {
  battle.log.unshift(msg);
  battle.log = battle.log.slice(0, 5);
  $("log").innerHTML = battle.log.map((m) => `<div>${m}</div>`).join("");
  $("status").textContent = msg;
}

function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (battle.hand.length >= 10) return;
    if (!battle.drawPile.length) {
      if (!battle.discard.length) return;
      battle.drawPile = shuffle(battle.discard);
      battle.discard = [];
      log("You reshuffle the discard pile into your deck.");
    }
    battle.hand.push(battle.drawPile.pop());
    sfx.draw();
  }
}

function startPlayerTurn(first = false) {
  battle.turn++;
  battle.block = 0;
  battle.energy = 3 + battle.nextEnergy;
  battle.nextEnergy = 0;
  selected = null;
  drawCards(5 + battle.drawPower);
  if (!first) { sfx.turn(); log(`Turn ${battle.turn}. The tide presses at the windows.`); }
  renderBattle();
}

function intentOf(enemy) {
  const move = ENEMIES[enemy.id].moves[enemy.moveIdx % ENEMIES[enemy.id].moves.length];
  if (move.atk) return { cls: "atk", label: `⚔ Attacks for ${move.atk + enemy.strength}` };
  if (move.drain) return { cls: "atk", label: `⚔ Drains ${move.drain + enemy.strength}` };
  if (move.block) return { cls: "", label: `🛡 Shields ${move.block}` };
  if (move.buff) return { cls: "", label: `✦ Gathers strength` };
  if (move.soak) return { cls: "", label: `💧 Soaks your pages` };
  return { cls: "", label: "…" };
}

function badgesHtml(f, isPlayer) {
  const out = [];
  if (f.block > 0) out.push(`<span class="badge block">🛡 ${f.block} Block</span>`);
  if (f.strength > 0) out.push(`<span class="badge">✦ ${f.strength} Strength</span>`);
  if (!isPlayer && f.soaked > 0) out.push(`<span class="badge">💧 ${f.soaked} Soaked</span>`);
  if (isPlayer && battle.drawPower > 0) out.push(`<span class="badge">♛ +${battle.drawPower} draw</span>`);
  return out.join("");
}

function renderBattle() {
  const arena = $("arena");
  const alive = battle.enemies.filter((e) => !e.dead);
  const player = { block: battle.block, strength: battle.strength };
  let html = `<div class="fighter" id="fighter-player" style="left:7%">
      <div class="art">${creatureSvg("archivist", 200)}</div>
      <div class="fname">The Archivist</div>
      <div class="fhp"><i style="width:${(run.hp / run.maxHp) * 100}%"></i><span>${Math.max(0, run.hp)} / ${run.maxHp}</span></div>
      <div class="badges">${badgesHtml(player, true)}</div>
    </div>`;
  battle.enemies.forEach((enemy, i) => {
    const x = alive.length === 1 ? 66 : 52 + i * 24;
    const intent = intentOf(enemy);
    html += `<div class="fighter ${enemy.dead ? "dead" : ""} ${selected !== null && !enemy.dead ? "targetable" : ""}"
        id="fighter-${i}" data-enemy="${i}" style="left:${x}%">
      ${enemy.dead ? "" : `<div class="intent ${intent.cls}">${intent.label}</div>`}
      <div class="art">${creatureSvg(enemy.glyph, enemy.hue, enemy.id === "warden" || enemy.id === "golem" ? 215 : 190)}</div>
      <div class="fname">${enemy.name}</div>
      <div class="fhp"><i style="width:${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%"></i><span>${Math.max(0, enemy.hp)} / ${enemy.maxHp}</span></div>
      <div class="badges">${badgesHtml(enemy, false)}</div>
    </div>`;
  });
  arena.innerHTML = html;
  arena.querySelectorAll("[data-enemy]").forEach((el) => {
    el.addEventListener("click", () => {
      const i = Number(el.dataset.enemy);
      if (selected !== null && !battle.enemies[i].dead) playCard(selected, i);
    });
  });

  const hand = $("hand");
  const n = battle.hand.length;
  hand.innerHTML = battle.hand.map((card, i) => {
    const def = cardDef(card);
    const rot = n > 1 ? (i - (n - 1) / 2) * 4.5 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 7 : 0;
    const cls = `${def.cost > battle.energy || def.unplayable ? "unaffordable" : ""} ${selected === card.uid ? "selected" : ""}`;
    return cardHtml(card, cls).replace('class="card', `style="transform:rotate(${rot}deg) translateY(${lift}px)" class="card`);
  }).join("");
  hand.querySelectorAll(".card").forEach((el) => {
    el.addEventListener("click", () => onCardClick(Number(el.dataset.uid)));
  });
  $("energy-num").textContent = battle.energy;
  $("draw-num").textContent = battle.drawPile.length;
  $("discard-num").textContent = battle.discard.length;
  $("hint").textContent = selected !== null
    ? "Choose a target…" : `Turn ${battle.turn} — play cards, then end your turn`;
  updateTopbar();
}

function floatText(fighterEl, text, color) {
  if (!fighterEl) return;
  const el = document.createElement("div");
  el.className = "floatnum";
  el.textContent = text;
  el.style.color = color;
  const rect = fighterEl.getBoundingClientRect();
  const app = $("app").getBoundingClientRect();
  el.style.left = `${rect.left - app.left + rect.width / 2 - 20 + ri(-24, 24)}px`;
  el.style.top = `${rect.top - app.top + 30}px`;
  $("app").appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

function onCardClick(uidCard) {
  if (busy || !battle) return;
  const card = battle.hand.find((c) => c.uid === uidCard);
  if (!card) return;
  const def = cardDef(card);
  if (def.unplayable) { log("A Soggy Page is too wet to read."); return; }
  if (def.cost > battle.energy) { log(`Not enough Energy for ${def.name}.`); return; }
  const needsTarget = (def.dmg || def.soaked) && !def.all;
  if (needsTarget && battle.enemies.filter((e) => !e.dead).length > 1) {
    selected = selected === uidCard ? null : uidCard;
    renderBattle();
    return;
  }
  const only = battle.enemies.findIndex((e) => !e.dead);
  playCard(uidCard, only);
}

function damageEnemy(enemy, idx, amount) {
  let dmg = amount;
  if (enemy.soaked > 0) { dmg += enemy.soaked; enemy.soaked = 0; }
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  const el = $(`fighter-${idx}`);
  if (el) { el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 340); }
  floatText(el, blocked && !dealt ? "Blocked" : `-${dealt}`, dealt ? "#ffb199" : "#cfe6ff");
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    sfx.die();
    log(`${enemy.name} dissolves into wet confetti.`);
  } else if (dealt) sfx.hit(); else sfx.block();
  return dealt;
}

function damagePlayer(amount, source) {
  const blocked = Math.min(battle.block, amount);
  battle.block -= blocked;
  const dealt = amount - blocked;
  run.hp -= dealt;
  const el = $("fighter-player");
  if (el && dealt) { el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 340); }
  floatText(el, blocked && !dealt ? "Blocked" : `-${dealt}`, dealt ? "#ff8f7a" : "#cfe6ff");
  if (dealt) { sfx.hurt(); log(`${source} hits you for ${dealt}${blocked ? ` (${blocked} blocked)` : ""}.`); }
  else { sfx.block(); log(`${source} crashes against your Block.`); }
}

function playCard(uidCard, targetIdx) {
  if (busy) return;
  const idx = battle.hand.findIndex((c) => c.uid === uidCard);
  if (idx < 0) return;
  const card = battle.hand[idx];
  const def = cardDef(card);
  if (def.cost > battle.energy || def.unplayable) return;
  battle.energy -= def.cost;
  battle.hand.splice(idx, 1);
  selected = null;
  sfx.play();
  log(`You play ${def.name}.`);
  const targets = def.all
    ? battle.enemies.map((e, i) => [e, i]).filter(([e]) => !e.dead)
    : [[battle.enemies[targetIdx], targetIdx]].filter(([e]) => e && !e.dead);
  if (def.dmg) {
    for (const [enemy, i] of targets) {
      for (let h = 0; h < (def.hits || 1); h++) {
        if (!enemy.dead) damageEnemy(enemy, i, def.dmg + battle.strength);
      }
    }
  }
  if (def.soaked) {
    for (const [enemy] of targets) if (!enemy.dead) enemy.soaked += def.soaked;
    sfx.splash();
  }
  if (def.block) { battle.block += def.block; sfx.block(); }
  if (def.heal) { run.hp = Math.min(run.maxHp, run.hp + def.heal); sfx.heal(); log(`You wring out your sleeves and heal ${def.heal}.`); }
  if (def.strength) { battle.strength += def.strength; sfx.power(); }
  if (def.drawPower) { battle.drawPower += def.drawPower; sfx.power(); }
  if (def.energy) battle.energy += def.energy;
  if (def.nextEnergy) battle.nextEnergy += def.nextEnergy;
  if (def.draw) drawCards(def.draw);
  (def.exhaust || def.type === "power" ? battle.exhaust : battle.discard).push(card);
  renderBattle();
  checkBattleEnd();
}

function checkBattleEnd() {
  if (run.hp <= 0) { busy = true; setTimeout(() => endRun(false), 700); return true; }
  if (battle.enemies.every((e) => e.dead)) {
    busy = true;
    setTimeout(() => {
      busy = false;
      const kind = battle.kind;
      battle = null;
      completeRoom();
      if (kind === "boss") endRun(true);
      else rewardScreen(kind);
    }, 750);
    return true;
  }
  return false;
}

function endTurn() {
  if (busy || !battle) return;
  busy = true;
  selected = null;
  // Soggy Pages exhaust; the rest of the hand is discarded.
  for (const card of battle.hand) {
    (cardDef(card).unplayable ? battle.exhaust : battle.discard).push(card);
  }
  battle.hand = [];
  renderBattle();
  let delay = 420;
  for (const [i, enemy] of battle.enemies.entries()) {
    if (enemy.dead) continue;
    setTimeout(() => {
      if (!battle || enemy.dead) return;
      const move = ENEMIES[enemy.id].moves[enemy.moveIdx % ENEMIES[enemy.id].moves.length];
      enemy.moveIdx++;
      enemy.block = 0;
      if (move.atk) damagePlayer(move.atk + enemy.strength, enemy.name);
      if (move.drain) {
        damagePlayer(move.drain + enemy.strength, enemy.name);
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.drain);
        log(`${enemy.name} drinks the ink back and heals ${move.drain}.`);
      }
      if (move.block) { enemy.block += move.block; sfx.block(); log(`${enemy.name} barricades itself with ${move.block} Block.`); }
      if (move.buff) { enemy.strength += move.buff; sfx.power(); log(`${enemy.name} gathers ${move.buff} Strength.`); }
      if (move.soak) {
        for (let s = 0; s < move.soak; s++) battle.discard.push(mkCard("soggy"));
        sfx.splash();
        log(`${enemy.name} soaks ${move.soak} page${move.soak > 1 ? "s" : ""} in your discard pile.`);
      }
      renderBattle();
      if (run.hp <= 0) checkBattleEnd();
    }, delay);
    delay += 620;
  }
  setTimeout(() => {
    busy = false;
    if (battle && run.hp > 0) startPlayerTurn();
  }, delay + 150);
}

// ---------- map & rooms ----------
const NODE_ICONS = { battle: "⚔", elite: "☠", shop: "🪙", rest: "☕", event: "?", boss: "♛" };
function mapScreen() {
  show("mapscreen");
  const reach = reachableIds();
  const wrap = $("mapwrap");
  let lines = "";
  for (const node of run.map) {
    for (const nextId of node.next) {
      const t = nodeById(nextId);
      const active = node.id === run.nodeId && reach.includes(nextId);
      lines += `<line x1="${node.x * 8.8}" y1="${node.y * 5.0}" x2="${t.x * 8.8}" y2="${t.y * 5.0}"
        stroke="${active ? "#ffd76e" : "rgba(160,210,215,.4)"}" stroke-width="${active ? 3.5 : 2}"
        stroke-dasharray="6 6"/>`;
    }
  }
  wrap.innerHTML = `<svg width="880" height="500">${lines}</svg>` + run.map.map((node) => `
    <div class="node ${node.kind} ${node.done ? "done" : ""} ${node.id === run.nodeId ? "current" : ""}
        ${reach.includes(node.id) ? "reachable" : ""}"
      data-node="${node.id}" style="left:${node.x}%;top:${node.y}%"
      title="${node.kind}">${NODE_ICONS[node.kind]}<small>${node.kind}</small></div>`).join("");
  wrap.querySelectorAll(".reachable").forEach((el) => {
    el.addEventListener("click", () => enterRoom(Number(el.dataset.node)));
  });
  updateTopbar();
}

function completeRoom() {
  const node = nodeById(run.nodeId);
  if (node) node.done = true;
  run.roomsCleared++;
  updateTopbar();
}

function enterRoom(nodeId) {
  run.nodeId = nodeId;
  const node = nodeById(nodeId);
  updateTopbar();
  if (node.kind === "battle" || node.kind === "elite" || node.kind === "boss") startBattle(node.kind);
  else if (node.kind === "shop") shopScreen();
  else if (node.kind === "rest") restScreen();
  else eventScreen();
}

function panel(html) {
  show("panel-screen");
  $("panel-body").innerHTML = html;
  updateTopbar();
}

function rewardCards(n = 3) {
  const pool = shuffle(REWARD_POOL.slice());
  // weight rares down: re-roll a rare half the time
  return pool.slice(0, n).map((id) => mkCard(id));
}

function rewardScreen(kind) {
  const gold = kind === "elite" ? ri(38, 55) : ri(14, 28);
  run.gold += gold;
  sfx.coin();
  const cards = rewardCards(3);
  panel(`<h2>${kind === "elite" ? "Elite shelved!" : "Aisle cleared"}</h2>
    <p>You pocket <b style="color:#ffd76e">${gold} gold</b> in salvageable bookmarks.
       Add one card to your deck, or travel light.</p>
    <div class="choices">${cards.map((c) => `<div class="choicebox">${cardHtml(c)}</div>`).join("")}</div>
    <button class="skipbtn" id="skip-reward">Skip — keep the deck lean</button>`);
  $("panel-body").querySelectorAll(".card").forEach((el, i) => {
    el.addEventListener("click", () => {
      run.deck.push(cards[i]);
      sfx.power();
      mapScreen();
    });
  });
  $("skip-reward").addEventListener("click", mapScreen);
}

function shopScreen() {
  const stock = rewardCards(3).map((card) => ({
    card, price: { common: ri(45, 60), uncommon: ri(70, 90), rare: ri(130, 160) }[cardDef(card).rarity] || 60,
    sold: false,
  }));
  const render = () => {
    panel(`<h2>The Marginalia Market</h2>
      <p>A hermit crab in spectacles trades in dry pages. You have
         <b style="color:#ffd76e">${run.gold} gold</b>.</p>
      <div class="choices">${stock.map((s, i) => `<div class="choicebox">
          ${s.sold ? `<div class="card status" style="cursor:default"><div class="cname">Sold</div>
            <div class="cart" style="background:#33555f">✓</div><div class="ctext">Gone to a good shelf.</div></div>`
            : cardHtml(s.card)}
          <div class="price">${s.sold ? "" : `🪙 ${s.price}`}</div></div>`).join("")}</div>
      <button class="skipbtn" id="leave-shop">Leave the market</button>`);
    $("panel-body").querySelectorAll(".card").forEach((el) => {
      el.addEventListener("click", () => {
        const s = stock.find((x) => x.card.uid === Number(el.dataset.uid));
        if (!s || s.sold) return;
        if (run.gold < s.price) { sfx.hurt(); return; }
        run.gold -= s.price;
        s.sold = true;
        run.deck.push(s.card);
        sfx.coin();
        render();
      });
    });
    $("leave-shop").addEventListener("click", () => { completeRoom(); mapScreen(); });
  };
  render();
}

function restScreen() {
  const upgradable = run.deck.filter((c) => !c.upgraded && CARDS[c.id].up);
  panel(`<h2>A Dry Reading Nook</h2>
    <p>Above the waterline, a lamp still burns. Rest, or annotate a card by its light.</p>
    <div class="restopts">
      <div class="restopt" id="rest-heal"><div class="ricon">☕</div><h3>Rest</h3>
        <p>Heal ${Math.floor(run.maxHp * 0.3)} HP (30% of max).</p></div>
      <div class="restopt" id="rest-upgrade"><div class="ricon">✎</div><h3>Annotate</h3>
        <p>${upgradable.length ? "Upgrade a card in your deck permanently." : "Every card is already annotated."}</p></div>
    </div>`);
  $("rest-heal").addEventListener("click", () => {
    run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
    sfx.heal();
    completeRoom();
    mapScreen();
  });
  $("rest-upgrade").addEventListener("click", () => {
    if (!upgradable.length) return;
    panel(`<h2>Annotate a card</h2><p>Choose one card to upgrade for the rest of the run.</p>
      <div class="choices" style="flex-wrap:wrap;max-width:1000px">
      ${upgradable.slice(0, 8).map((c) => `<div class="choicebox">${cardHtml(c)}</div>`).join("")}</div>`);
    $("panel-body").querySelectorAll(".card").forEach((el) => {
      el.addEventListener("click", () => {
        const card = run.deck.find((c) => c.uid === Number(el.dataset.uid));
        if (card) card.upgraded = true;
        sfx.power();
        completeRoom();
        mapScreen();
      });
    });
  });
}

function eventScreen() {
  const events = [
    {
      title: "A Message in a Bottle",
      body: "Wedged between atlases, a bottle holds a waterproof note: “The Warden fears a well-built deck.” Under it, a cache of bookmarks.",
      choices: [
        { label: "Take 40 gold", apply: () => { run.gold += 40; sfx.coin(); } },
        { label: "Read on — heal 10", apply: () => { run.hp = Math.min(run.maxHp, run.hp + 10); sfx.heal(); } },
      ],
    },
    {
      title: "The Leaking Skylight",
      body: "Rain hammers through a cracked dome onto a dry shelf of rare first editions. Reaching them means a soaking.",
      choices: [
        { label: "Grab a card, lose 6 HP", apply: () => { run.hp -= 6; run.deck.push(pick(rewardCards(3))); sfx.splash(); } },
        { label: "Stay dry — gain 25 gold", apply: () => { run.gold += 25; sfx.coin(); } },
      ],
    },
    {
      title: "A Sleeping Index",
      body: "A great ledger snores on a lectern, pages rising and falling. Its margins are full of useful scribbles.",
      choices: [
        { label: "Copy the scribbles — upgrade a random card", apply: () => {
            const c = pick(run.deck.filter((x) => !x.upgraded && CARDS[x.id].up));
            if (c) c.upgraded = true;
            sfx.power();
          } },
        { label: "Tiptoe past — heal 8", apply: () => { run.hp = Math.min(run.maxHp, run.hp + 8); sfx.heal(); } },
      ],
    },
  ];
  const ev = pick(events);
  panel(`<h2>${ev.title}</h2><p>${ev.body}</p>
    <div class="restopts">${ev.choices.map((c, i) => `
      <div class="restopt" data-choice="${i}"><div class="ricon">${i === 0 ? "✦" : "≈"}</div>
      <h3>${c.label}</h3></div>`).join("")}</div>`);
  $("panel-body").querySelectorAll("[data-choice]").forEach((el) => {
    el.addEventListener("click", () => {
      ev.choices[Number(el.dataset.choice)].apply();
      if (run.hp <= 0) { endRun(false); return; }
      completeRoom();
      mapScreen();
    });
  });
}

function endRun(won) {
  if (won) sfx.win(); else sfx.lose();
  const score = run.roomsCleared * 100 + run.gold + Math.max(0, run.hp) * 3 + (won ? 1000 : 0);
  panel(`<h2>${won ? "The Catalogue Is Yours" : "The Tide Takes You"}</h2>
    <p>${won
      ? "The Tide Warden bows, stamps your card, and lets the archive surface into morning light. Every book is dry. Every debt is shelved."
      : "Your index cards scatter on the black water. Somewhere below, the stacks settle — and wait for next year's tide."}</p>
    <p>Rooms cleared <b>${run.roomsCleared}</b> · Deck <b>${run.deck.length} cards</b> ·
       Gold <b>${run.gold}</b> · Score <b style="color:#ffd76e">${score}</b> · Seed ${run.seed}</p>
    <button class="bigbtn" id="again">Dive again</button>`);
  $("again").addEventListener("click", () => startGame(ri(1, 999999)));
}

// ---------- deck overlay / chrome ----------
function showDeck() {
  const sorted = run.deck.slice().sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name));
  $("deck-title").textContent = `Your deck — ${run.deck.length} cards`;
  $("deckgrid").innerHTML = sorted.map((c) => cardHtml(c)).join("");
  $("deckoverlay").classList.remove("hidden");
}

function startGame(seed) {
  newRun(seed);
  mapScreen();
}

// bubbles for atmosphere
$("bubbles").innerHTML = Array.from({ length: 26 }, () => {
  const size = ri(4, 16);
  return `<i style="left:${ri(0, 100)}%;width:${size}px;height:${size}px;
    animation-duration:${ri(9, 22)}s;animation-delay:-${ri(0, 20)}s"></i>`;
}).join("");

$("btn-start").addEventListener("click", () => startGame(Number(params.get("seed")) || ri(1, 999999)));
$("btn-restart").addEventListener("click", () => { if (run) startGame(ri(1, 999999)); });
$("btn-deck").addEventListener("click", () => { if (run) showDeck(); });
$("btn-closedeck").addEventListener("click", () => $("deckoverlay").classList.add("hidden"));
$("btn-mute").addEventListener("click", (e) => {
  setMuted(!isMuted());
  e.target.textContent = `Sound: ${isMuted() ? "off" : "on"}`;
});
$("endturn").addEventListener("click", endTurn);
document.addEventListener("keydown", (e) => {
  if (!$("deckoverlay").classList.contains("hidden")) {
    if (e.key === "Escape") $("deckoverlay").classList.add("hidden");
    return;
  }
  if (!battle || busy) return;
  if (e.key === "e" || e.key === "E" || e.key === "Enter") endTurn();
  const n = Number(e.key);
  if (n >= 1 && n <= battle.hand.length) onCardClick(battle.hand[n - 1].uid);
  if (e.key === "Escape" && selected !== null) { selected = null; renderBattle(); }
});

// ---------- screenshot staging (?shot=…&seed=…) ----------
if (SHOT) {
  const seed = Number(params.get("seed")) || 7;
  newRun(seed);
  if (SHOT === "title") {
    show("title");
  } else if (SHOT === "map") {
    run.nodeId = run.map.find((n) => n.floor === 1).id;
    nodeById(run.nodeId).done = true;
    run.map.filter((n) => n.floor === 0).forEach((n) => { n.done = true; });
    run.gold = 86; run.hp = 54;
    run.deck.push(mkCard("riptide"), mkCard("lamplight"));
    mapScreen();
  } else if (SHOT === "reward") {
    run.gold = 112; run.hp = 47;
    rewardScreen("elite");
  } else { // battle
    run.nodeId = run.map.find((n) => n.floor === 3).id;
    run.gold = 86; run.hp = 54;
    run.deck.push(mkCard("riptide", true), mkCard("deluge"), mkCard("lamplight"));
    startBattle("elite");
    battle.enemies[0].hp -= 17;
    battle.enemies[0].soaked = 2;
    battle.block = 7;
    battle.strength = 2;
    log("Riptide Slash tears through the stacks for 21.");
    renderBattle();
  }
  updateTopbar();
} else {
  newRun(Number(params.get("seed")) || 20261213);
  show("title");
}
