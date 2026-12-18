// battle.js — Emberfall Duels rules engine: turns, energy, combat, spells,
// and Vesper's AI. Pure state transitions; render.js draws whatever this holds.

import { buildDeck, cardById, seededRng } from "./cards.js";

export const MAX_LIFE = 20;
export const MAX_BOARD = 5;
export const MAX_HAND = 7;
export const MAX_ENERGY = 10;

let nextUid = 1;

function makeSide(name, deck) {
  return {
    name, life: MAX_LIFE, deck, hand: [], board: [],
    energy: 0, maxEnergy: 0, fatigue: 0, damageDealt: 0, cardsPlayed: 0,
  };
}

export function newDuel(seed = Date.now() % 100000) {
  const rng = seededRng(seed);
  const state = {
    rng, turn: 1, active: "player", phase: "title", winner: null,
    selectedAttacker: null, pendingSpell: null, log: "The embers stir…",
    events: [], // {kind, side, uid, amount} — render.js turns these into flashes
    player: makeSide("You", buildDeck("player", rng)),
    rival: makeSide("Vesper", buildDeck("rival", rng)),
  };
  drawCards(state, "player", 4);
  drawCards(state, "rival", 4);
  return state;
}

export function other(side) { return side === "player" ? "rival" : "player"; }

export function drawCards(state, side, count) {
  const hero = state[side];
  for (let i = 0; i < count; i++) {
    if (hero.deck.length === 0) {
      hero.fatigue += 1;
      hurtHero(state, side, hero.fatigue, "fatigue");
      say(state, `${hero.name} draws ash — fatigue ${hero.fatigue}!`);
    } else if (hero.hand.length < MAX_HAND) {
      hero.hand.push(hero.deck.pop());
    } else {
      hero.deck.pop(); // burned: a full hand cannot hold more
      say(state, `${hero.name}'s hand is full — a card burns away.`);
    }
  }
}

export function say(state, line) { state.log = line; }

function pushEvent(state, kind, side, uid, amount) {
  state.events.push({ kind, side, uid, amount });
}

export function hurtHero(state, side, amount, source = "attack") {
  const hero = state[side];
  hero.life = Math.max(0, hero.life - amount);
  state[other(side)].damageDealt += amount;
  pushEvent(state, "hero-hurt", side, null, amount);
  if (hero.life <= 0 && !state.winner) {
    state.winner = other(side);
    state.phase = "over";
    say(state, source === "fatigue" ? "The ash takes the last breath." : "A final blow — the duel is decided!");
  }
}

function hurtCreature(state, side, creature, amount) {
  creature.health -= amount;
  pushEvent(state, "creature-hurt", side, creature.uid, amount);
}

export function sweepDead(state) {
  for (const side of ["player", "rival"]) {
    const before = state[side].board.length;
    state[side].board = state[side].board.filter((c) => c.health > 0);
    if (state[side].board.length < before) pushEvent(state, "death", side, null, before - state[side].board.length);
  }
}

export function startTurn(state, side) {
  const hero = state[side];
  state.active = side;
  state.selectedAttacker = null;
  state.pendingSpell = null;
  hero.maxEnergy = Math.min(MAX_ENERGY, hero.maxEnergy + 1);
  hero.energy = hero.maxEnergy;
  for (const creature of hero.board) creature.ready = true;
  drawCards(state, side, 1);
  if (side === "player") state.turn += 0; // turn counter ticks on rival end, below
  say(state, side === "player"
    ? `Turn ${state.turn} — your move. Energy ${hero.energy}/${hero.maxEnergy}.`
    : `Vesper broods over her cards…`);
}

export function canAfford(state, side, card) {
  return state[side].energy >= card.cost;
}

export function playableCards(state, side) {
  const hero = state[side];
  return hero.hand.filter((card) =>
    canAfford(state, side, card) &&
    (card.kind === "spell" || hero.board.length < MAX_BOARD));
}

// Play hand[index] for `side`. Targeted spells return "needs-target" and park
// in state.pendingSpell until resolveTargetedSpell is called.
export function playCard(state, side, index) {
  const hero = state[side];
  const card = hero.hand[index];
  if (!card || state.phase !== "battle" || state.active !== side) return "no";
  if (!canAfford(state, side, card)) { say(state, "Not enough energy for " + card.name + "."); return "no"; }
  if (card.kind === "creature" && hero.board.length >= MAX_BOARD) {
    say(state, "Your board is full — five creatures at most."); return "no";
  }
  if (card.kind === "spell" && card.spell.target !== "none" && side === "player") {
    state.pendingSpell = { index };
    say(state, card.name + ": choose a target (Esc to cancel).");
    return "needs-target";
  }
  hero.hand.splice(index, 1);
  hero.energy -= card.cost;
  hero.cardsPlayed += 1;
  if (card.kind === "creature") summonCreature(state, side, card);
  else resolveSpell(state, side, card, null);
  sweepDead(state);
  return "played";
}

export function summonCreature(state, side, card) {
  const hero = state[side];
  const creature = {
    uid: nextUid++, id: card.id, name: card.name, element: card.element, kind: "creature",
    cost: card.cost, attack: card.attack, health: card.health, maxHealth: card.health,
    text: card.text, keywords: [...card.keywords],
    ready: card.keywords.includes("swift"), justPlayed: true,
  };
  hero.board.push(creature);
  pushEvent(state, "summon", side, creature.uid, 0);
  say(state, `${hero.name} summon${side === "player" ? "" : "s"} ${card.name} (${card.attack}/${card.health}).`);
  for (const keyword of card.keywords) applyArrivalKeyword(state, side, creature, keyword);
  return creature;
}

function applyArrivalKeyword(state, side, creature, keyword) {
  const hero = state[side];
  const foe = state[other(side)];
  if (keyword.startsWith("spark")) {
    const amount = Number(keyword.slice(5));
    const targets = [...foe.board.map((c) => ({ c })), { hero: true }];
    const pick = targets[Math.floor(state.rng() * targets.length)];
    if (pick.hero) hurtHero(state, other(side), amount);
    else hurtCreature(state, other(side), pick.c, amount);
    say(state, `${creature.name} sparks for ${amount}!`);
  } else if (keyword.startsWith("mend")) {
    const amount = Number(keyword.slice(4));
    hero.life = Math.min(MAX_LIFE, hero.life + amount);
    pushEvent(state, "heal", side, null, amount);
  } else if (keyword.startsWith("rally")) {
    const amount = Number(keyword.slice(5));
    for (const ally of hero.board) if (ally !== creature) ally.attack += amount;
    say(state, `${creature.name} rallies the line: +${amount} attack!`);
  } else if (keyword.startsWith("draw")) {
    drawCards(state, side, Number(keyword.slice(4)));
  }
}

export function resolveSpell(state, side, card, target) {
  const hero = state[side];
  const foeSide = other(side);
  const foe = state[foeSide];
  const { type, amount } = card.spell;
  pushEvent(state, "spell", side, null, amount);
  if (type === "damage" && target) {
    if (target.hero) { hurtHero(state, target.side, amount); say(state, `${card.name} sears ${state[target.side].name} for ${amount}!`); }
    else { hurtCreature(state, target.side, target.creature, amount); say(state, `${card.name} blasts ${target.creature.name} for ${amount}!`); }
  } else if (type === "draw") {
    drawCards(state, side, amount);
    say(state, `${hero.name} ride${side === "player" ? "" : "s"} the surge — draw ${amount}.`);
  } else if (type === "mend") {
    hero.life = Math.min(MAX_LIFE, hero.life + amount);
    pushEvent(state, "heal", side, null, amount);
    say(state, `${card.name} restores ${amount} life.`);
  } else if (type === "sweep") {
    for (const creature of foe.board) hurtCreature(state, foeSide, creature, amount);
    say(state, `Starfall! Every enemy creature takes ${amount}.`);
  } else if (type === "rally") {
    for (const ally of hero.board) ally.attack += amount;
    say(state, `The War Horn sounds: +${amount} attack to all!`);
  }
  sweepDead(state);
}

// A parked targeted spell meets its chosen target: {side, creature|null, hero}.
export function resolveTargetedSpell(state, target) {
  const pending = state.pendingSpell;
  if (!pending) return "no";
  const hero = state.player;
  const card = hero.hand[pending.index];
  if (!card) { state.pendingSpell = null; return "no"; }
  if (card.spell.target === "creature" && !target.creature) {
    say(state, card.name + " needs a creature target."); return "no";
  }
  hero.hand.splice(pending.index, 1);
  hero.energy -= card.cost;
  hero.cardsPlayed += 1;
  state.pendingSpell = null;
  resolveSpell(state, "player", card, target);
  return "played";
}

export function guardsOf(state, side) {
  return state[side].board.filter((c) => c.keywords.includes("guard"));
}

// Legal targets for a ready attacker: guards first, else anything.
export function legalAttackTargets(state, attackerSide) {
  const foeSide = other(attackerSide);
  const guards = guardsOf(state, foeSide);
  if (guards.length > 0) return { creatures: guards, hero: false };
  return { creatures: [...state[foeSide].board], hero: true };
}

export function attackWith(state, side, attackerUid, target) {
  const hero = state[side];
  const attacker = hero.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || state.phase !== "battle") return "no";
  const legal = legalAttackTargets(state, side);
  if (target.hero && !legal.hero) { say(state, "A Guard blocks the way — answer it first!"); return "blocked"; }
  if (target.creature && !legal.creatures.includes(target.creature)) {
    say(state, "A Guard blocks the way — answer it first!"); return "blocked";
  }
  attacker.ready = false;
  pushEvent(state, "lunge", side, attacker.uid, attacker.attack);
  if (target.hero) {
    hurtHero(state, other(side), attacker.attack);
    say(state, `${attacker.name} strikes ${state[other(side)].name} for ${attacker.attack}!`);
  } else {
    const defender = target.creature;
    hurtCreature(state, other(side), defender, attacker.attack);
    hurtCreature(state, side, attacker, defender.attack);
    say(state, `${attacker.name} crashes into ${defender.name} — ${attacker.attack} dealt, ${defender.attack} taken.`);
  }
  sweepDead(state);
  return "attacked";
}

export function endTurn(state) {
  if (state.phase !== "battle" || state.winner) return;
  if (state.active === "player") {
    startTurn(state, "rival");
  } else {
    state.turn += 1;
    startTurn(state, "player");
  }
}

// ---- Vesper's AI: greedy curve, removal for big threats, trades when ahead.

function aiChooseSpellTarget(state, card) {
  const foe = state.player;
  if (card.spell.type !== "damage") return null;
  const { amount, target } = card.spell;
  const killable = foe.board.filter((c) => c.health <= amount)
    .sort((a, b) => b.attack - a.attack)[0];
  if (killable && killable.attack >= 3) return { side: "player", creature: killable };
  if (target === "any" && foe.life <= amount) return { side: "player", hero: true };
  const biggest = [...foe.board].sort((a, b) => b.attack - a.attack)[0];
  if (biggest && biggest.attack >= 5) return { side: "player", creature: biggest };
  if (target === "any" && foe.board.length === 0) return { side: "player", hero: true };
  return "hold";
}

export function aiPlayCards(state) {
  const hero = state.rival;
  let guard = 0;
  while (guard++ < 8 && !state.winner) {
    const options = hero.hand
      .map((card, index) => ({ card, index }))
      .filter(({ card }) => canAfford(state, "rival", card))
      .filter(({ card }) => card.kind === "spell" || hero.board.length < MAX_BOARD)
      .sort((a, b) => b.card.cost - a.card.cost);
    if (options.length === 0) break;
    const { card, index } = options[0];
    if (card.kind === "spell" && card.spell.target !== "none") {
      const target = aiChooseSpellTarget(state, card);
      if (target === "hold") {
        // Try the next affordable card instead of wasting removal.
        const alt = options.find((o) => o.card.kind === "creature");
        if (!alt) break;
        hero.hand.splice(alt.index, 1);
        hero.energy -= alt.card.cost; hero.cardsPlayed += 1;
        summonCreature(state, "rival", alt.card);
        sweepDead(state);
        continue;
      }
      hero.hand.splice(index, 1);
      hero.energy -= card.cost; hero.cardsPlayed += 1;
      resolveSpell(state, "rival", card, target);
    } else {
      hero.hand.splice(index, 1);
      hero.energy -= card.cost; hero.cardsPlayed += 1;
      if (card.kind === "creature") summonCreature(state, "rival", card);
      else resolveSpell(state, "rival", card, null);
    }
    sweepDead(state);
  }
}

export function aiAttackStep(state) {
  const hero = state.rival;
  const attacker = hero.board.find((c) => c.ready && c.attack > 0);
  if (!attacker || state.winner) return false;
  const legal = legalAttackTargets(state, "rival");
  let target = null;
  if (legal.hero && state.player.life <= attacker.attack) {
    target = { hero: true };
  } else {
    // Favour a clean kill that survives, then any kill, then face.
    const clean = legal.creatures
      .filter((c) => c.health <= attacker.attack && c.attack < attacker.health)
      .sort((a, b) => b.attack - a.attack)[0];
    const trade = legal.creatures
      .filter((c) => c.health <= attacker.attack && c.attack >= 4)
      .sort((a, b) => b.attack - a.attack)[0];
    if (clean) target = { creature: clean };
    else if (trade) target = { creature: trade };
    else if (legal.hero) target = { hero: true };
    else target = { creature: [...legal.creatures].sort((a, b) => a.health - b.health)[0] };
  }
  if (!target) { attacker.ready = false; return true; }
  attackWith(state, "rival", attacker.uid, target);
  return true;
}

// ---- Deterministic showcase states for screenshots (real game state,
// rendered by the same code path as live play).

function placeCreature(state, side, id, opts = {}) {
  const card = cardById(id);
  const creature = summonCreature(state, side, { ...card });
  if (opts.health !== undefined) creature.health = opts.health;
  if (opts.attack !== undefined) creature.attack = opts.attack;
  creature.ready = opts.ready !== false;
  creature.justPlayed = false;
  return creature;
}

export function showcaseBattle() {
  const state = newDuel(20261218);
  state.phase = "battle";
  state.turn = 6;
  state.player.life = 14;
  state.rival.life = 17;
  state.player.maxEnergy = 7; state.player.energy = 5;
  state.rival.maxEnergy = 6; state.rival.energy = 1;
  state.player.hand = ["ember-bolt", "pyre-knight", "gale-dancer", "tidal-surge", "oak-sentinel"]
    .map((id) => ({ ...cardById(id) }));
  state.rival.hand = ["void-grasp", "gloom-rat", "night-bastion", "ember-bolt"]
    .map((id) => ({ ...cardById(id) }));
  state.player.deck = state.player.deck.slice(0, 16);
  state.rival.deck = state.rival.deck.slice(0, 15);
  placeCreature(state, "rival", "night-bastion", { health: 6 });
  placeCreature(state, "rival", "veil-assassin", { health: 2 });
  placeCreature(state, "rival", "ash-squire", { health: 3 });
  placeCreature(state, "rival", "gloom-rat", { health: 1 });
  const knight = placeCreature(state, "player", "pyre-knight", { health: 3 });
  placeCreature(state, "player", "thorn-druid", { health: 3, attack: 4 });
  placeCreature(state, "player", "storm-serpent", { health: 4 });
  placeCreature(state, "player", "gale-dancer", { health: 1, ready: false });
  state.player.life = 14; // arrival sparks during setup do not count
  state.rival.life = 17;
  state.selectedAttacker = knight.uid;
  state.events = [];
  say(state, "Pyre Knight readies his burning shield — choose a target!");
  return state;
}

export function showcaseEnd(winnerSide) {
  const state = showcaseBattle();
  state.phase = "over";
  state.winner = winnerSide;
  state.selectedAttacker = null;
  state.player.cardsPlayed = 11;
  state.rival.cardsPlayed = 10;
  if (winnerSide === "player") {
    state.rival.life = 0; state.player.life = 9;
    state.player.damageDealt = 24; state.rival.damageDealt = 11;
    say(state, "Tempest strikes true — Vesper's oracle fire goes out!");
  } else {
    state.player.life = 0; state.rival.life = 6;
    state.player.damageDealt = 15; state.rival.damageDealt = 23;
    say(state, "The veil closes over the table…");
  }
  state.events = [];
  return state;
}
