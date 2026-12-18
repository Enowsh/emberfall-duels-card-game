// main.js — Emberfall Duels boot, input (mouse + keyboard), Vesper's
// turn sequencing, synthesized sound, and deterministic showcase states
// (?shot=title|battle|victory|defeat) used for the entry screenshots.

import { cardById } from "./cards.js";
import {
  aiAttackStep, aiPlayCards, attackWith, endTurn, newDuel, playCard,
  resolveTargetedSpell, say, showcaseBattle, showcaseEnd, startTurn,
} from "./battle.js";
import { findCreatureEl, renderOverlay, renderTable, spawnFloater } from "./render.js";

const SHOWCASE = ["magma-colossus", "tempest-roc", "elderstag"]
  .map((id) => ({ ...cardById(id) }));

let state = newDuel();
let soundOn = true;
let audioCtx = null;
let rivalTimer = null;

function tone(freq, dur = 0.12, type = "triangle", gain = 0.08) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; never break the duel for it */ }
}

const sfx = {
  play: () => { tone(392); setTimeout(() => tone(587), 70); },
  hit: () => tone(140, 0.16, "sawtooth", 0.06),
  hurt: () => tone(98, 0.2, "square", 0.05),
  heal: () => { tone(523); setTimeout(() => tone(784), 80); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.24), i * 150)),
};

// Turn battle events into flashes, lunges and floating numbers, then clear.
function drainEvents() {
  const events = state.events.splice(0);
  for (const event of events) {
    if (event.kind === "hero-hurt") {
      const portrait = document.getElementById(event.side + "-portrait");
      spawnFloater(portrait, "-" + event.amount);
      portrait.classList.remove("anim-shake");
      void portrait.offsetWidth;
      portrait.classList.add("anim-shake");
      sfx.hurt();
    } else if (event.kind === "creature-hurt") {
      spawnFloater(findCreatureEl(event.uid), "-" + event.amount);
      sfx.hit();
    } else if (event.kind === "heal") {
      spawnFloater(document.getElementById(event.side + "-portrait"), "+" + event.amount, "heal");
      sfx.heal();
    } else if (event.kind === "lunge") {
      const node = findCreatureEl(event.uid);
      if (node) node.classList.add(event.side === "player" ? "anim-lunge-up" : "anim-lunge-down");
    } else if (event.kind === "summon") {
      const node = findCreatureEl(event.uid);
      if (node) node.classList.add("anim-deal");
      sfx.play();
    } else if (event.kind === "spell") {
      sfx.play();
    }
  }
  if (state.phase === "over" && events.length > 0) {
    if (state.winner === "player") sfx.win(); else sfx.lose();
  }
}

function refresh() {
  renderTable(state, handlers);
  renderOverlay(state, SHOWCASE);
  drainEvents();
}

function beginDuel() {
  clearTimeout(rivalTimer);
  state = newDuel();
  state.phase = "battle";
  startTurn(state, "player");
  say(state, "Turn 1 — play a glowing card, then end your turn.");
  refresh();
}

function finishIfOver() {
  if (state.phase === "over") { clearTimeout(rivalTimer); refresh(); return true; }
  return false;
}

// Vesper's turn plays out in readable steps so the player can follow it.
function runRivalTurn() {
  refresh();
  rivalTimer = setTimeout(() => {
    aiPlayCards(state);
    refresh();
    if (finishIfOver()) return;
    const step = () => {
      if (state.winner) { finishIfOver(); return; }
      if (aiAttackStep(state)) {
        refresh();
        if (!finishIfOver()) rivalTimer = setTimeout(step, 620);
      } else {
        endTurn(state); // hands back to the player, energy refilled
        refresh();
      }
    };
    rivalTimer = setTimeout(step, 650);
  }, 750);
}

function playerEndsTurn() {
  if (state.phase !== "battle" || state.active !== "player" || state.winner) return;
  state.selectedAttacker = null;
  state.pendingSpell = null;
  endTurn(state); // now Vesper's turn
  runRivalTurn();
}

const handlers = {
  onHandCard(index) {
    if (state.phase !== "battle" || state.active !== "player") return;
    state.selectedAttacker = null;
    playCard(state, "player", index);
    refresh();
    finishIfOver();
  },
  onBoardCreature(side, uid) {
    if (state.phase !== "battle" || state.active !== "player") return;
    if (state.pendingSpell) {
      const creature = state[side].board.find((c) => c.uid === uid);
      if (creature) resolveTargetedSpell(state, { side, creature });
      refresh();
      finishIfOver();
      return;
    }
    if (side === "player") {
      const creature = state.player.board.find((c) => c.uid === uid);
      if (creature && creature.ready) {
        state.selectedAttacker = state.selectedAttacker === uid ? null : uid;
        say(state, state.selectedAttacker
          ? `${creature.name} (${creature.attack}⚔) — click a foe, or Vesper herself.`
          : "Attack cancelled.");
      } else if (creature) {
        say(state, creature.name + " is spent for this turn.");
      }
      refresh();
      return;
    }
    if (state.selectedAttacker !== null) {
      const defender = state.rival.board.find((c) => c.uid === uid);
      if (defender) {
        const result = attackWith(state, "player", state.selectedAttacker, { creature: defender });
        if (result === "attacked") state.selectedAttacker = null;
      }
      refresh();
      finishIfOver();
    }
  },
};

function onPortrait(side) {
  if (state.phase !== "battle" || state.active !== "player") return;
  if (state.pendingSpell) {
    resolveTargetedSpell(state, { side, hero: true });
    refresh();
    finishIfOver();
    return;
  }
  if (side === "rival" && state.selectedAttacker !== null) {
    const result = attackWith(state, "player", state.selectedAttacker, { hero: true });
    if (result === "attacked") state.selectedAttacker = null;
    refresh();
    finishIfOver();
  }
}

function onKey(event) {
  const key = event.key.toLowerCase();
  if (key === "m") { soundOn = !soundOn; say(state, soundOn ? "Sound on." : "Sound muted."); refresh(); return; }
  if (state.phase !== "battle") {
    if (key === "enter" || key === " ") { event.preventDefault(); beginDuel(); }
    return;
  }
  if (state.active !== "player") return;
  if (key >= "1" && key <= "7") {
    handlers.onHandCard(Number(key) - 1);
  } else if ("qwert".includes(key)) {
    const creature = state.player.board["qwert".indexOf(key)];
    if (creature) handlers.onBoardCreature("player", creature.uid);
  } else if (key === "a") {
    onPortrait("rival");
  } else if (key === " ") { // Space ends the turn (E picks the third attacker)
    event.preventDefault();
    playerEndsTurn();
  } else if (key === "escape") {
    state.selectedAttacker = null;
    state.pendingSpell = null;
    say(state, "Cancelled.");
    refresh();
  } else if (key === "r") {
    beginDuel();
  }
}

// Fit the fixed 1280x720 table into any desktop window.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1300, window.innerHeight / 740, 1.4);
  document.getElementById("stage").style.transform = `scale(${scale})`;
}

function boot() {
  const shot = new URLSearchParams(location.search).get("shot") ||
    location.hash.replace("#", "");
  if (shot === "battle") state = showcaseBattle();
  else if (shot === "victory") state = showcaseEnd("player");
  else if (shot === "defeat") state = showcaseEnd("rival");
  else state = newDuel(20261218); // title over a fresh table
  document.getElementById("overlay-button").addEventListener("click", beginDuel);
  document.getElementById("end-turn").addEventListener("click", playerEndsTurn);
  document.getElementById("rival-portrait").addEventListener("click", () => onPortrait("rival"));
  document.getElementById("player-portrait").addEventListener("click", () => onPortrait("player"));
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", fitStage);
  fitStage();
  refresh();
}

boot();
