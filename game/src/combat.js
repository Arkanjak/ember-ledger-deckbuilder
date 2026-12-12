/* EMBER LEDGER — turn-based combat engine.
   State lives on EL.G (owned by main.js); this module mutates the combat
   slice and calls EL.render() plus small UI hooks (floaters, shake, log)
   that render.js installs. Damage numbers, Block, Burn/Poison ticks,
   Vulnerable/Weak multipliers and enemy intent cycling all live here. */
(function () {
  'use strict';
  var EL = window.EL;

  function G() { return EL.G; }
  function C() { return EL.G.combat; }
  function aliveEnemies() { return C().enemies.filter(function (e) { return e.hp > 0; }); }
  function hasRelic(id) { return G().relics.indexOf(id) !== -1; }

  function makeEnemy(id, rand) {
    var def = EL.ENEMIES[id];
    var hp = def.hp + Math.floor(rand() * 5);
    return {
      id: id, name: def.name, emoji: def.emoji, boss: !!def.boss, elite: !!def.elite,
      hp: hp, maxhp: hp, block: 0, patternIdx: 0,
      pattern: def.pattern, intent: def.pattern[0],
      status: { burn: 0, poison: 0, vuln: 0, weak: 0, strength: 0 }
    };
  }

  function startCombat(enemyIds, kind) {
    var g = G();
    var deck = g.deck.map(function (e) { return { id: e.id, up: e.up }; });
    shuffle(deck);
    g.combat = {
      kind: kind, turn: 1, busy: false,
      energy: 3 + (hasRelic('ember_charm') ? 1 : 0), maxEnergy: 3,
      block: hasRelic('iron_wick') ? 8 : 0,
      drawPile: deck, hand: [], discardPile: [], exhaustPile: [],
      enemies: enemyIds.map(function (id) { return makeEnemy(id, g.rand); }),
      status: { strength: hasRelic('coal_heart') ? 1 : 0, dex: 0, weak: 0, vuln: 0, regen: 0, burnAllStart: 0 },
      selected: -1, potionArmed: -1
    };
    drawCards(5 + (hasRelic('tide_compass') ? 1 : 0));
    g.screen = 'combat';
    EL.logMsg(kind === 'boss' ? 'Vesper waits at the crown. Keep the light!' :
      kind === 'elite' ? 'An elite guardian bars the stair!' : 'Ash-things crawl from the sea-mist…');
    EL.render();
    EL.ui.banner('YOUR TURN');
  }

  function shuffle(pile) {
    var rand = G().rand;
    for (var i = pile.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = pile[i]; pile[i] = pile[j]; pile[j] = t;
    }
  }

  function drawCards(n) {
    var c = C();
    for (var i = 0; i < n; i++) {
      if (c.hand.length >= 10) return;
      if (c.drawPile.length === 0) {
        if (c.discardPile.length === 0) return;
        c.drawPile = c.discardPile; c.discardPile = [];
        shuffle(c.drawPile);
        EL.logMsg('Discard reshuffled into the draw pile.');
      }
      c.hand.push(c.drawPile.pop());
    }
  }

  /* Damage one enemy; returns HP actually lost. Block absorbs first. */
  function damageEnemy(enemy, raw, ignoreBlock) {
    var amount = raw;
    if (!ignoreBlock && enemy.block > 0) {
      var absorbed = Math.min(enemy.block, amount);
      enemy.block -= absorbed; amount -= absorbed;
      if (absorbed > 0) EL.ui.floaterEnemy(enemy, '🛡 ' + absorbed, 'block');
    }
    enemy.hp = Math.max(0, enemy.hp - amount);
    if (amount > 0) EL.ui.floaterEnemy(enemy, '-' + amount, 'hurt');
    EL.ui.flashEnemy(enemy);
    return amount;
  }

  function damagePlayer(raw) {
    var g = G(), c = C();
    var amount = raw;
    if (c.status.vuln > 0) amount = Math.floor(amount * 1.5);
    if (c.block > 0) {
      var absorbed = Math.min(c.block, amount);
      c.block -= absorbed; amount -= absorbed;
      if (absorbed > 0) EL.ui.floaterKeeper('🛡 ' + absorbed, 'block');
    }
    g.hp = Math.max(0, g.hp - amount);
    if (amount > 0) {
      EL.ui.floaterKeeper('-' + amount, 'hurt');
      EL.ui.shake();
      EL.audio.play('hurt');
    } else if (raw > 0) {
      EL.audio.play('block');
    }
    return amount;
  }

  function healPlayer(amount) {
    var g = G();
    var healed = Math.min(g.maxhp - g.hp, amount);
    g.hp += healed;
    if (healed > 0) { EL.ui.floaterKeeper('+' + healed, 'heal'); EL.audio.play('heal'); }
    return healed;
  }

  function cardDamage(card, enemy) {
    var dmg = card.dmg + C().status.strength;
    if (C().status.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (enemy && enemy.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
    return Math.max(0, dmg);
  }

  function applyToEnemy(card, enemy) {
    if (card.dmg) {
      var hits = card.hits || 1;
      for (var h = 0; h < hits && enemy.hp > 0; h++) damageEnemy(enemy, cardDamage(card, enemy));
      EL.audio.play(card.dmg * hits >= 14 ? 'bigHit' : 'hit');
    }
    if (enemy.hp > 0) {
      if (card.burn) enemy.status.burn += card.burn;
      if (card.poison) enemy.status.poison += card.poison;
      if (card.vuln) enemy.status.vuln += card.vuln;
      if (card.weak) enemy.status.weak += card.weak;
    }
  }

  /* Play hand[handIdx]; targetIdx is an enemy index for targeted cards. */
  function playCard(handIdx, targetIdx) {
    var c = C();
    if (c.busy) return false;
    var entry = c.hand[handIdx];
    if (!entry) return false;
    var card = EL.resolveCard(entry);
    if (card.cost > c.energy) { EL.logMsg('Not enough Energy for ' + card.name + '.'); EL.render(); return false; }
    var target = (targetIdx !== undefined && targetIdx !== null) ? c.enemies[targetIdx] : null;
    if (card.target && (!target || target.hp <= 0)) return false;

    c.energy -= card.cost;
    c.hand.splice(handIdx, 1);
    c.selected = -1;
    EL.audio.play('card');

    if (card.aoe) aliveEnemies().forEach(function (e) { applyToEnemy(card, e); });
    else if (target) applyToEnemy(card, target);
    if (card.weakAll) aliveEnemies().forEach(function (e) { e.status.weak += card.weakAll; });
    if (card.block) { c.block += card.block + c.status.dex; EL.audio.play('block'); EL.ui.floaterKeeper('🛡 +' + (card.block + c.status.dex), 'block'); }
    if (card.energy) c.energy += card.energy;
    if (card.heal) healPlayer(card.heal);
    if (card.strength) c.status.strength += card.strength;
    if (card.dex) c.status.dex += card.dex;
    if (card.regen) c.status.regen += card.regen;
    if (card.burnAllStart) c.status.burnAllStart += card.burnAllStart;
    if (card.draw) drawCards(card.draw);

    if (card.type === 'power' || card.exhaustSelf) c.exhaustPile.push(entry);
    else c.discardPile.push(entry);

    EL.logMsg('Played ' + card.name + '.');
    EL.render();
    checkCombatEnd();
    return true;
  }

  function usePotion(potionIdx, targetIdx) {
    var g = G(), c = C();
    var id = g.potions[potionIdx];
    if (!id || c.busy) return false;
    var potion = EL.POTIONS[id];
    var target = (targetIdx !== undefined && targetIdx !== null) ? c.enemies[targetIdx] : null;
    if (potion.target && (!target || target.hp <= 0)) return false;
    g.potions.splice(potionIdx, 1);
    c.potionArmed = -1;
    if (id === 'fire_flask') { damageEnemy(target, 14); EL.audio.play('bigHit'); }
    if (id === 'ward_brew') { c.block += 14; EL.audio.play('block'); }
    if (id === 'surge_tonic') c.energy += 2;
    if (id === 'mending_draught') healPlayer(12);
    EL.logMsg('Used ' + potion.name + '.');
    EL.render();
    checkCombatEnd();
    return true;
  }

  function checkCombatEnd() {
    var g = G();
    if (g.hp <= 0) { EL.onCombatLost(); return true; }
    if (aliveEnemies().length === 0) { EL.onCombatWon(C().kind); return true; }
    return false;
  }

  function tickDamageOverTime(enemy) {
    var total = 0;
    if (enemy.status.burn > 0) { total += enemy.status.burn; enemy.status.burn -= 1; }
    if (enemy.status.poison > 0) { total += enemy.status.poison; enemy.status.poison -= 1; }
    if (total > 0 && enemy.hp > 0) {
      enemy.hp = Math.max(0, enemy.hp - total);
      EL.ui.floaterEnemy(enemy, '🔥 -' + total, 'hurt');
      EL.ui.flashEnemy(enemy);
    }
  }

  function enemyActs(enemy) {
    var intent = enemy.intent;
    enemy.block = 0; // enemy Block lasts until its next turn
    if (intent.kind === 'attack') {
      var each = intent.amount + enemy.status.strength;
      if (enemy.status.weak > 0) each = Math.floor(each * 0.75);
      for (var h = 0; h < intent.hits && G().hp > 0; h++) damagePlayer(Math.max(0, each));
      EL.logMsg(enemy.name + ' attacks for ' + each + (intent.hits > 1 ? '×' + intent.hits : '') + '!');
    } else if (intent.kind === 'defend') {
      enemy.block += intent.amount;
      EL.logMsg(enemy.name + ' braces behind ' + intent.amount + ' Block.');
      EL.audio.play('block');
    } else if (intent.kind === 'buff') {
      enemy.status.strength += intent.amount;
      EL.logMsg(enemy.name + ' grows stronger (+' + intent.amount + ' Strength).');
    } else if (intent.kind === 'debuff') {
      if (intent.what === 'weak') C().status.weak += intent.amount;
      else C().status.vuln += intent.amount;
      EL.logMsg(enemy.name + ' hexes you: ' + intent.amount + ' ' + (intent.what === 'weak' ? 'Weak' : 'Vulnerable') + '.');
    } else if (intent.kind === 'charge') {
      enemy.block += 6;
      EL.logMsg(enemy.name + ' is charging a devastating blow…');
    }
    enemy.patternIdx = (enemy.patternIdx + 1) % enemy.pattern.length;
    enemy.intent = enemy.pattern[enemy.patternIdx];
    if (enemy.status.vuln > 0) enemy.status.vuln -= 1;
    if (enemy.status.weak > 0) enemy.status.weak -= 1;
  }

  function endTurn() {
    var c = C();
    if (c.busy) return;
    c.busy = true;
    c.selected = -1; c.potionArmed = -1;
    while (c.hand.length) c.discardPile.push(c.hand.pop());
    EL.ui.banner('ENEMY TURN');
    EL.render();

    var queue = aliveEnemies().slice();
    function nextEnemy() {
      if (G().hp <= 0) { c.busy = false; EL.onCombatLost(); return; }
      var enemy = queue.shift();
      if (!enemy) { startPlayerTurn(); return; }
      if (enemy.hp > 0) {
        tickDamageOverTime(enemy);
        EL.render();
        if (enemy.hp > 0) {
          setTimeout(function () {
            enemyActs(enemy);
            EL.render();
            setTimeout(nextEnemy, 420);
          }, 380);
          return;
        }
      }
      setTimeout(nextEnemy, 160);
    }
    setTimeout(nextEnemy, 520);
  }

  function startPlayerTurn() {
    var c = C();
    if (checkCombatEnd()) { c.busy = false; return; }
    c.turn += 1;
    c.block = 0;
    c.energy = c.maxEnergy;
    if (c.status.weak > 0) c.status.weak -= 1;
    if (c.status.vuln > 0) c.status.vuln -= 1;
    if (c.status.regen > 0) healPlayer(c.status.regen);
    if (c.status.burnAllStart > 0) {
      aliveEnemies().forEach(function (e) { e.status.burn += c.status.burnAllStart; });
    }
    drawCards(5);
    c.busy = false;
    EL.logMsg('Turn ' + c.turn + ' — the lantern flares. Your move, Keeper.');
    EL.audio.play('turn');
    EL.render();
    EL.ui.banner('YOUR TURN');
  }

  EL.combat = {
    startCombat: startCombat,
    playCard: playCard,
    usePotion: usePotion,
    endTurn: endTurn,
    drawCards: drawCards,
    healPlayer: healPlayer,
    aliveEnemies: aliveEnemies
  };
})();
