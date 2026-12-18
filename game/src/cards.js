// cards.js — the Emberfall card catalog: five elements, creatures and spells.
// Every card is plain data; battle.js turns a catalog entry into a live instance.

export const ELEMENTS = {
  ember: { name: "Ember", glyph: "▲", hue: "#ff7a3c", deep: "#7a2408", glow: "#ffb37a" },
  tide:  { name: "Tide",  glyph: "●", hue: "#35b6e8", deep: "#0b4468", glow: "#9fe4ff" },
  grove: { name: "Grove", glyph: "◆", hue: "#5fce62", deep: "#1d5c26", glow: "#b6f2ae" },
  storm: { name: "Storm", glyph: "✦", hue: "#b98cff", deep: "#452a7a", glow: "#e2d2ff" },
  void:  { name: "Void",  glyph: "☾", hue: "#e85d9e", deep: "#5e1a3c", glow: "#ffb9d9" },
};

// kind: "creature" fights on the board; "spell" resolves at once.
// keywords: guard (must be attacked first), swift (attacks the turn it lands),
// spark N (deals N to a random enemy on arrival), mend N (heals your hero),
// draw N, rally N (your other creatures gain +N attack).
export const CATALOG = [
  { id: "cinder-imp",     name: "Cinder Imp",     element: "ember", kind: "creature", cost: 1, attack: 2, health: 1, text: "Swift. Born running, dies grinning.", keywords: ["swift"] },
  { id: "ash-squire",     name: "Ash Squire",     element: "ember", kind: "creature", cost: 2, attack: 2, health: 3, text: "Spark 1: singes a foe on arrival.", keywords: ["spark1"] },
  { id: "pyre-knight",    name: "Pyre Knight",    element: "ember", kind: "creature", cost: 4, attack: 4, health: 4, text: "Guard. His shield is a door of fire.", keywords: ["guard"] },
  { id: "magma-colossus", name: "Magma Colossus", element: "ember", kind: "creature", cost: 7, attack: 7, health: 8, text: "Guard. The mountain learned to walk.", keywords: ["guard"] },
  { id: "tide-sprite",    name: "Tide Sprite",    element: "tide",  kind: "creature", cost: 1, attack: 1, health: 2, text: "Mend 2: cool water, kind hands.", keywords: ["mend2"] },
  { id: "reef-warden",    name: "Reef Warden",    element: "tide",  kind: "creature", cost: 3, attack: 2, health: 5, text: "Guard. The reef remembers every ship.", keywords: ["guard"] },
  { id: "storm-serpent",  name: "Storm Serpent",  element: "tide",  kind: "creature", cost: 5, attack: 5, health: 5, text: "Swift. It arrives with the thunder.", keywords: ["swift"] },
  { id: "bramble-cub",    name: "Bramble Cub",    element: "grove", kind: "creature", cost: 2, attack: 3, health: 2, text: "All thorns, no patience.", keywords: [] },
  { id: "oak-sentinel",   name: "Oak Sentinel",   element: "grove", kind: "creature", cost: 4, attack: 3, health: 7, text: "Guard. Rooted. Unmoved. Watching.", keywords: ["guard"] },
  { id: "thorn-druid",    name: "Thorn Druid",    element: "grove", kind: "creature", cost: 3, attack: 3, health: 3, text: "Rally 1: the grove fights as one.", keywords: ["rally1"] },
  { id: "elderstag",      name: "Elderstag",      element: "grove", kind: "creature", cost: 6, attack: 6, health: 7, text: "Mend 3. Antlers full of spring.", keywords: ["mend3"] },
  { id: "gale-dancer",    name: "Gale Dancer",    element: "storm", kind: "creature", cost: 2, attack: 3, health: 1, text: "Swift. Here, gone, bleeding.", keywords: ["swift"] },
  { id: "rune-sage",      name: "Rune Sage",      element: "storm", kind: "creature", cost: 3, attack: 2, health: 3, text: "Draw 1: she reads tomorrow aloud.", keywords: ["draw1"] },
  { id: "tempest-roc",    name: "Tempest Roc",    element: "storm", kind: "creature", cost: 6, attack: 6, health: 5, text: "Swift. Its shadow is a warning.", keywords: ["swift"] },
  { id: "gloom-rat",      name: "Gloom Rat",      element: "void",  kind: "creature", cost: 1, attack: 2, health: 1, text: "It knows the way under everything.", keywords: [] },
  { id: "veil-assassin",  name: "Veil Assassin",  element: "void",  kind: "creature", cost: 4, attack: 5, health: 3, text: "Swift. You saw nothing. That was her.", keywords: ["swift"] },
  { id: "night-bastion",  name: "Night Bastion",  element: "void",  kind: "creature", cost: 5, attack: 3, health: 8, text: "Guard. A wall that dreams.", keywords: ["guard"] },
  { id: "ember-bolt",     name: "Ember Bolt",     element: "ember", kind: "spell", cost: 2, text: "Deal 3 damage to any target.", spell: { type: "damage", amount: 3, target: "any" } },
  { id: "tidal-surge",    name: "Tidal Surge",    element: "tide",  kind: "spell", cost: 3, text: "Draw 2 cards. The tide provides.", spell: { type: "draw", amount: 2, target: "none" } },
  { id: "wild-bloom",     name: "Wild Bloom",     element: "grove", kind: "spell", cost: 2, text: "Restore 5 life to your hero.", spell: { type: "mend", amount: 5, target: "none" } },
  { id: "starfall",       name: "Starfall",       element: "storm", kind: "spell", cost: 5, text: "Deal 2 damage to ALL enemy creatures.", spell: { type: "sweep", amount: 2, target: "none" } },
  { id: "void-grasp",     name: "Void Grasp",     element: "void",  kind: "spell", cost: 3, text: "Deal 4 damage to a creature.", spell: { type: "damage", amount: 4, target: "creature" } },
  { id: "war-horn",       name: "War Horn",       element: "ember", kind: "spell", cost: 2, text: "Your creatures gain +2 attack.", spell: { type: "rally", amount: 2, target: "none" } },
];

const byId = new Map(CATALOG.map((card) => [card.id, card]));
export function cardById(id) { return byId.get(id); }

// Two copies of a 15-card recipe make each 30-card deck; the rival leans void/ember.
const PLAYER_RECIPE = [
  "cinder-imp", "tide-sprite", "gloom-rat", "ash-squire", "bramble-cub", "gale-dancer",
  "reef-warden", "thorn-druid", "rune-sage", "pyre-knight", "oak-sentinel", "veil-assassin",
  "ember-bolt", "tidal-surge", "wild-bloom",
];
const RIVAL_RECIPE = [
  "gloom-rat", "cinder-imp", "tide-sprite", "gale-dancer", "ash-squire", "bramble-cub",
  "thorn-druid", "reef-warden", "veil-assassin", "pyre-knight", "night-bastion", "storm-serpent",
  "void-grasp", "ember-bolt", "starfall",
];

export function buildDeck(side, rng) {
  const recipe = side === "rival" ? RIVAL_RECIPE : PLAYER_RECIPE;
  const deck = [...recipe, ...recipe].map((id) => ({ ...cardById(id) }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deterministic PRNG so screenshot states and replays are stable.
export function seededRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function keywordLabel(keyword) {
  if (keyword === "guard") return "GUARD";
  if (keyword === "swift") return "SWIFT";
  if (keyword.startsWith("spark")) return "SPARK " + keyword.slice(5);
  if (keyword.startsWith("mend")) return "MEND " + keyword.slice(4);
  if (keyword.startsWith("rally")) return "RALLY " + keyword.slice(5);
  if (keyword.startsWith("draw")) return "DRAW " + keyword.slice(4);
  return keyword.toUpperCase();
}
