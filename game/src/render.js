// render.js — draws the Emberfall table from battle state: hero bars,
// energy gems, fanned hand, board rows, turn banner, overlays, floaters.

import { ELEMENTS, keywordLabel } from "./cards.js";
import { legalAttackTargets, MAX_BOARD } from "./battle.js";

const el = (id) => document.getElementById(id);

function elementStyle(card) {
  const e = ELEMENTS[card.element];
  return `--hue:${e.hue};--deep:${e.deep};--glow:${e.glow}`;
}

function keywordChips(card) {
  return (card.keywords || []) // spells carry no keywords
    .filter((k) => k === "guard" || k === "swift")
    .map((k) => `<span class="keyword-chip">${keywordLabel(k)}</span>`)
    .join(" ");
}

// One full card face. `stats` overrides printed attack/health for board
// creatures that have taken damage or been rallied.
export function cardFaceHtml(card, stats = null) {
  const e = ELEMENTS[card.element];
  const attack = stats ? stats.attack : card.attack;
  const health = stats ? stats.health : card.health;
  const hurt = stats && health < stats.maxHealth ? " hurt" : "";
  const buffed = stats && attack > card.attack ? " buffed" : "";
  const statBlock = card.kind === "creature" ? `
    <div class="card-stats">
      <span class="stat attack${buffed}" title="Attack">${attack}</span>
      <span class="stat health${hurt}" title="Health">${health}</span>
    </div>` : "";
  return `
    <div class="card-top">
      <span class="cost-gem" title="Energy cost"><span>${card.cost}</span></span>
      <span class="card-name">${card.name}</span>
    </div>
    <div class="card-art"><span class="art-ring"></span><span class="glyph">${e.glyph}</span>${keywordChips(card)}</div>
    <div class="card-kind">${e.glyph} ${e.name} ${card.kind}</div>
    <div class="card-text">${card.text}</div>
    ${statBlock}`;
}

function renderEnergy(rowEl, hero) {
  let gems = `<span class="energy-label">⚡ ${hero.energy}/${hero.maxEnergy}</span>`;
  for (let i = 0; i < hero.maxEnergy; i++) {
    gems += `<span class="gem ${i < hero.energy ? "full" : "spent"}"></span>`;
  }
  rowEl.innerHTML = gems;
}

function renderHeroBar(state, side) {
  const hero = state[side];
  el(side + "-life").textContent = hero.life;
  renderEnergy(el(side + "-energy"), hero);
  el(side + "-deck").querySelector(".deck-count").textContent = hero.deck.length;
}

function renderRivalHand(state) {
  const hand = state.rival.hand;
  el("rival-hand").innerHTML = hand.map((_, i) => {
    const mid = (hand.length - 1) / 2;
    const tilt = (i - mid) * 5;
    const dip = Math.abs(i - mid) * 4;
    return `<div class="card-back" style="--tilt:${tilt}deg;--dip:${dip}px">☾</div>`;
  }).join("");
}

function renderPlayerHand(state, handlers) {
  const handEl = el("player-hand");
  const hand = state.player.hand;
  const myTurn = state.phase === "battle" && state.active === "player";
  handEl.innerHTML = "";
  hand.forEach((card, index) => {
    const node = document.createElement("div");
    const affordable = myTurn && card.cost <= state.player.energy &&
      (card.kind === "spell" || state.player.board.length < MAX_BOARD);
    node.className = "card hand-card " + (affordable ? "playable" : "unplayable") +
      (state.pendingSpell && state.pendingSpell.index === index ? " parked" : "");
    const mid = (hand.length - 1) / 2;
    node.style.cssText = `${elementStyle(card)};--tilt:${(index - mid) * 4}deg;` +
      `--dip:${Math.abs(index - mid) * 6}px;--z:${index + 1}`;
    node.innerHTML = cardFaceHtml(card);
    node.title = `${card.name} — press ${index + 1} or click to play`;
    node.addEventListener("click", () => handlers.onHandCard(index));
    handEl.appendChild(node);
  });
}

function renderBoard(state, side, handlers) {
  const rowEl = el(side + "-board");
  const hero = state[side];
  const myTurn = state.phase === "battle" && state.active === "player";
  const targeting = myTurn && (state.selectedAttacker !== null || state.pendingSpell);
  const legal = state.selectedAttacker !== null
    ? legalAttackTargets(state, "player").creatures : [];
  rowEl.innerHTML = "";
  hero.board.forEach((creature) => {
    const node = document.createElement("div");
    const classes = ["card", "board-card"];
    if (side === "player" && creature.ready && myTurn) classes.push("ready");
    if (!creature.ready) classes.push("exhausted");
    if (state.selectedAttacker === creature.uid) classes.push("selected");
    const isLegalTarget = side === "rival" && targeting &&
      (state.pendingSpell ? true : legal.includes(creature));
    const isOwnSpellTarget = side === "player" && state.pendingSpell;
    if (isLegalTarget || isOwnSpellTarget) classes.push("targetable");
    node.className = classes.join(" ");
    node.style.cssText = elementStyle(creature);
    node.dataset.uid = creature.uid;
    node.dataset.side = side;
    node.innerHTML = cardFaceHtml(creature, creature);
    node.title = `${creature.name} — ${creature.attack} attack, ${creature.health} health`;
    node.addEventListener("click", () => handlers.onBoardCreature(side, creature.uid));
    rowEl.appendChild(node);
  });
  for (let i = hero.board.length; i < MAX_BOARD; i++) {
    const slot = document.createElement("div");
    slot.className = "board-slot";
    slot.textContent = side === "player" ? "▲" : "☾";
    rowEl.appendChild(slot);
  }
}

function renderMidline(state) {
  const banner = el("turn-banner");
  if (state.phase === "over") {
    banner.textContent = state.winner === "player" ? "🏆 VICTORY" : "☾ DEFEAT";
  } else if (state.active === "player") {
    banner.textContent = `⚔ TURN ${state.turn} — YOUR MOVE`;
  } else {
    banner.textContent = `☾ TURN ${state.turn} — VESPER`;
  }
  banner.classList.toggle("rival-turn", state.active === "rival" && state.phase === "battle");
  el("battle-log").textContent = state.log;
  el("end-turn").disabled = !(state.phase === "battle" && state.active === "player" && !state.winner);
}

function renderPortraits(state) {
  const myTurn = state.phase === "battle" && state.active === "player";
  const canHitHero = myTurn && state.selectedAttacker !== null &&
    legalAttackTargets(state, "player").hero;
  const spellAtHero = myTurn && state.pendingSpell;
  el("rival-portrait").classList.toggle("targetable", Boolean(canHitHero || spellAtHero));
  el("player-portrait").classList.toggle("targetable", Boolean(spellAtHero));
}

export function renderTable(state, handlers) {
  renderHeroBar(state, "rival");
  renderHeroBar(state, "player");
  renderRivalHand(state);
  renderBoard(state, "rival", handlers);
  renderBoard(state, "player", handlers);
  renderPlayerHand(state, handlers);
  renderMidline(state);
  renderPortraits(state);
}

// Damage / heal numbers that float up from a board card or portrait.
export function spawnFloater(anchorEl, text, kind = "hurt") {
  if (!anchorEl) return;
  const stage = el("stage").getBoundingClientRect();
  const box = anchorEl.getBoundingClientRect();
  const scale = stage.width / 1280;
  const node = document.createElement("div");
  node.className = "floater" + (kind === "heal" ? " heal" : "");
  node.textContent = text;
  node.style.left = ((box.left + box.width / 2 - stage.left) / scale) + "px";
  node.style.top = ((box.top + box.height / 2 - stage.top) / scale) + "px";
  el("floaters").appendChild(node);
  setTimeout(() => node.remove(), 1100);
}

export function findCreatureEl(uid) {
  return document.querySelector(`.board-card[data-uid="${uid}"]`);
}

// Title / victory / defeat overlay over the (dimmed) table.
export function renderOverlay(state, showcaseCards) {
  const overlay = el("overlay");
  const title = el("overlay-title");
  const stats = el("overlay-stats");
  const showcase = el("showcase-cards");
  if (state.phase === "battle") { overlay.classList.add("hidden"); return; }
  overlay.classList.remove("hidden");
  if (state.phase === "title") {
    el("overlay-kicker").textContent = "A DUEL OF FIVE ELEMENTS · ▲ ● ◆ ✦ ☾";
    title.className = "";
    title.innerHTML = "EMBERFALL<br>DUELS";
    el("overlay-text").textContent =
      "Spend energy, summon creatures, and burn Vesper's 20 life to ash before she does " +
      "the same to you. Guards must be answered first — Swift creatures strike at once.";
    stats.classList.add("hidden");
    showcase.innerHTML = "";
    showcaseCards.forEach((card, i) => {
      const node = document.createElement("div");
      node.className = "card hand-card";
      node.style.cssText = `${elementStyle(card)};--tilt:${(i - 1) * 7}deg;--dip:${Math.abs(i - 1) * 8}px;--z:${i + 1}`;
      node.innerHTML = cardFaceHtml(card);
      showcase.appendChild(node);
    });
    el("overlay-button").innerHTML = "⚔&nbsp; BEGIN THE DUEL";
  } else {
    const won = state.winner === "player";
    el("overlay-kicker").textContent = won ? "THE ASH ORACLE FALLS" : "THE VEIL CLOSES";
    title.className = won ? "victory" : "defeat";
    title.innerHTML = won ? "VICTORY!" : "DEFEAT";
    el("overlay-text").textContent = won
      ? "Vesper's oracle fire sputters out. The embers crown a new duelist — you."
      : "Vesper reads your last card before you play it. Shuffle up and burn brighter.";
    showcase.innerHTML = "";
    showcase.style.height = "0px";
    stats.classList.remove("hidden");
    stats.innerHTML =
      `<span><b>${state.turn}</b>turns</span>` +
      `<span><b>${state.player.damageDealt}</b>damage dealt</span>` +
      `<span><b>${state.player.cardsPlayed}</b>cards played</span>` +
      `<span><b>${state.player.life} ♥</b>life left</span>`;
    el("overlay-button").innerHTML = "↻&nbsp; DUEL AGAIN";
  }
  if (state.phase === "title") showcase.style.height = "190px";
}
