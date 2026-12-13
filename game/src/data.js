// Tidebound Archive — card and enemy tables. Every name, creature and
// mechanic here is original to this game: a drowned library that only
// surfaces for one tide, and the archivist who dives its stacks with a
// deck of waterproof index cards.

export const CARDS = {
  // --- starter deck ---
  strike:   { name: "Paper Cut",     cost: 1, type: "attack", rarity: "starter", icon: "✂", hue: 8,
              text: "Deal 6 damage.", dmg: 6, up: { dmg: 9, text: "Deal 9 damage." } },
  guard:    { name: "Ledger Guard",  cost: 1, type: "skill",  rarity: "starter", icon: "▦", hue: 210,
              text: "Gain 5 Block.", block: 5, up: { block: 8, text: "Gain 8 Block." } },
  // --- common ---
  splash:   { name: "Ink Splash",    cost: 1, type: "attack", rarity: "common", icon: "●", hue: 265,
              text: "Deal 4 damage. Apply 1 Soaked.", dmg: 4, soaked: 1,
              up: { dmg: 6, soaked: 2, text: "Deal 6 damage. Apply 2 Soaked." } },
  bookmark: { name: "Bookmark",      cost: 0, type: "skill",  rarity: "common", icon: "⚑", hue: 45,
              text: "Draw 1 card.", draw: 1, up: { draw: 2, text: "Draw 2 cards." } },
  shelve:   { name: "Reshelve",      cost: 1, type: "skill",  rarity: "common", icon: "☰", hue: 150,
              text: "Gain 7 Block. Draw 1 card.", block: 7, draw: 1,
              up: { block: 10, draw: 1, text: "Gain 10 Block. Draw 1 card." } },
  quill:    { name: "Quill Jab",     cost: 0, type: "attack", rarity: "common", icon: "✒", hue: 20,
              text: "Deal 3 damage twice.", dmg: 3, hits: 2,
              up: { dmg: 4, hits: 2, text: "Deal 4 damage twice." } },
  tidepool: { name: "Tide Pool",     cost: 1, type: "skill",  rarity: "common", icon: "≈", hue: 190,
              text: "Gain 4 Block. Gain 1 Energy next turn.", block: 4, nextEnergy: 1,
              up: { block: 7, nextEnergy: 1, text: "Gain 7 Block. Gain 1 Energy next turn." } },
  // --- uncommon ---
  riptide:  { name: "Riptide Slash", cost: 2, type: "attack", rarity: "uncommon", icon: "≋", hue: 200,
              text: "Deal 14 damage.", dmg: 14, up: { dmg: 19, text: "Deal 19 damage." } },
  marginalia:{ name: "Marginalia",   cost: 1, type: "skill",  rarity: "uncommon", icon: "✎", hue: 90,
              text: "Apply 2 Soaked. Draw 1 card.", soaked: 2, draw: 1,
              up: { soaked: 3, draw: 1, text: "Apply 3 Soaked. Draw 1 card." } },
  lamplight:{ name: "Lamplight",     cost: 1, type: "power",  rarity: "uncommon", icon: "☀", hue: 40,
              text: "Gain 2 Strength.", strength: 2, up: { strength: 3, text: "Gain 3 Strength." } },
  brine:    { name: "Brine Ward",    cost: 2, type: "skill",  rarity: "uncommon", icon: "⬢", hue: 175,
              text: "Gain 12 Block. Heal 3.", block: 12, heal: 3,
              up: { block: 16, heal: 5, text: "Gain 16 Block. Heal 5." } },
  footnote: { name: "Footnote",      cost: 1, type: "attack", rarity: "uncommon", icon: "†", hue: 320,
              text: "Deal 5 damage to ALL enemies.", dmg: 5, all: true,
              up: { dmg: 8, all: true, text: "Deal 8 damage to ALL enemies." } },
  current:  { name: "Undercurrent",  cost: 0, type: "skill",  rarity: "uncommon", icon: "↺", hue: 230,
              text: "Gain 1 Energy. Exhaust.", energy: 1, exhaust: true,
              up: { energy: 2, exhaust: true, text: "Gain 2 Energy. Exhaust." } },
  // --- rare ---
  deluge:   { name: "Deluge",        cost: 3, type: "attack", rarity: "rare", icon: "☂", hue: 215,
              text: "Deal 12 damage to ALL enemies. Apply 2 Soaked to all.",
              dmg: 12, all: true, soaked: 2,
              up: { dmg: 16, all: true, soaked: 3, text: "Deal 16 damage to ALL enemies. Apply 3 Soaked to all." } },
  first_ed: { name: "First Edition", cost: 2, type: "power",  rarity: "rare", icon: "♛", hue: 48,
              text: "At the start of your turn, draw 1 extra card.", drawPower: 1,
              up: { cost: 1, drawPower: 1, text: "At the start of your turn, draw 1 extra card." } },
  anchor:   { name: "Drop Anchor",   cost: 2, type: "attack", rarity: "rare", icon: "⚓", hue: 160,
              text: "Deal 10 damage. Gain 10 Block.", dmg: 10, block: 10,
              up: { dmg: 14, block: 14, text: "Deal 14 damage. Gain 14 Block." } },
  // --- curse / status added by enemies ---
  soggy:    { name: "Soggy Page",    cost: 1, type: "status", rarity: "status", icon: "≀", hue: 200,
              text: "Unplayable. Exhausts at end of turn.", unplayable: true },
};

export const REWARD_POOL = [
  "splash", "bookmark", "shelve", "quill", "tidepool",
  "riptide", "marginalia", "lamplight", "brine", "footnote", "current",
  "deluge", "first_ed", "anchor",
];

// Enemy kinds. `moves` is the intent cycle the archivist can read ahead:
// atk = damage, block = shields itself, buff = +Strength, soak = adds a
// Soggy Page to your discard, drain = damage and heals itself.
export const ENEMIES = {
  mite:     { name: "Paper Mite",    hp: [18, 24], glyph: "mite",    hue: 35,
              moves: [{ atk: 5 }, { atk: 7 }, { block: 6 }] },
  eel:      { name: "Margin Eel",    hp: [26, 34], glyph: "eel",     hue: 160,
              moves: [{ atk: 8 }, { soak: 1 }, { atk: 6 }, { atk: 10 }] },
  crab:     { name: "Catalog Crab",  hp: [34, 44], glyph: "crab",    hue: 12,
              moves: [{ block: 9 }, { atk: 9 }, { atk: 12 }] },
  moth:     { name: "Dust Moth",     hp: [22, 30], glyph: "moth",    hue: 280,
              moves: [{ buff: 2 }, { atk: 6 }, { atk: 8 }] },
  squid:    { name: "Ink Squid",     hp: [30, 40], glyph: "squid",   hue: 255,
              moves: [{ soak: 1 }, { atk: 9 }, { atk: 7 }, { block: 8 }] },
  golem:    { name: "Stack Golem",   hp: [58, 70], glyph: "golem",   hue: 95, elite: true,
              moves: [{ atk: 13 }, { block: 12 }, { atk: 9 }, { buff: 2 }] },
  warden:   { name: "The Tide Warden", hp: [118, 128], glyph: "warden", hue: 200, boss: true,
              moves: [{ atk: 14 }, { soak: 2 }, { block: 16 }, { atk: 18 }, { buff: 3 }, { drain: 10 }] },
};

export const ENCOUNTERS = {
  battle: [["mite"], ["mite", "mite"], ["eel"], ["moth", "mite"], ["crab"], ["squid"], ["eel", "moth"]],
  elite: [["golem"], ["crab", "squid"]],
  boss: [["warden"]],
};
