/* EMBER LEDGER — game state, run flow and input.
   A run climbs 9 floors of a branching map; each room is a battle, elite,
   rest, shop, event or treasure, and floor 9 is the boss who ends the run.
   Screenshot presets (?shot=combat|map|reward|boss) drop into a realistic
   mid-run state rendered by this same code; without the parameter the game
   starts at the title screen as normal. */
(function () {
  'use strict';
  var EL = window.EL;

  /* Deterministic seeded RNG (mulberry32) so a seed always climbs the
     same tower; the seed is shown in the top bar. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newRun(seed) {
    var rand = mulberry32(seed);
    EL.G = {
      seed: seed,
      seedLabel: seed.toString(36).toUpperCase(),
      rand: rand,
      screen: 'title',
      hp: 75, maxhp: 75, gold: 60,
      deck: EL.starterDeck(),
      relics: [], potions: ['fire_flask'],
      map: EL.generateMap(rand),
      currentNodeId: null, floor: 0,
      combat: null, reward: null, shop: null, event: null, treasure: null,
      overlay: null, overlayCards: [],
      log: ''
    };
    return EL.G;
  }

  function G() { return EL.G; }
  function randInt(lo, hi) { return lo + Math.floor(G().rand() * (hi - lo + 1)); }
  function pick(list) { return list[Math.floor(G().rand() * list.length)]; }
  function hasRelic(id) { return G().relics.indexOf(id) !== -1; }

  function grantRelic(id) {
    if (!id || hasRelic(id)) return;
    G().relics.push(id);
    if (id === 'salt_locket') { G().maxhp += 10; G().hp = Math.min(G().maxhp, G().hp + 10); }
  }
  function unownedRelics() {
    return Object.keys(EL.RELICS).filter(function (id) { return !hasRelic(id); });
  }
  function grantPotion(id) {
    if (id && G().potions.length < 2) G().potions.push(id);
  }
  function randomCardChoices(n) {
    var pool = EL.rewardPool().slice();
    var out = [];
    while (out.length < n && pool.length) {
      var idx = Math.floor(G().rand() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  /* ---------- room entry ---------- */
  function encounterFor(node) {
    if (node.type === 'boss') return { ids: pick(EL.ENCOUNTERS.boss), kind: 'boss' };
    if (node.type === 'elite') return { ids: pick(EL.ENCOUNTERS.elite), kind: 'elite' };
    var band = node.floor <= 3 ? 'early' : node.floor <= 6 ? 'mid' : 'late';
    return { ids: pick(EL.ENCOUNTERS[band]), kind: 'battle' };
  }

  function enterNode(nodeId) {
    var g = G();
    var node = g.map.byId[nodeId];
    if (!node) return;
    node.visited = true;
    g.currentNodeId = node.id;
    g.floor = node.floor;
    g.overlay = null;
    EL.audio.play('click');
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      var enc = encounterFor(node);
      EL.combat.startCombat(enc.ids, enc.kind);
    } else if (node.type === 'rest') {
      g.screen = 'rest'; EL.render();
    } else if (node.type === 'shop') {
      openShop();
    } else if (node.type === 'event') {
      openEvent();
    } else if (node.type === 'treasure') {
      g.treasure = { gold: randInt(35, 70), relic: pick(unownedRelics()) || null };
      g.screen = 'treasure'; EL.render();
    }
  }

  function leaveRoom() {
    var g = G();
    g.overlay = null;
    g.screen = 'map';
    EL.audio.play('click');
    EL.render();
  }

  /* ---------- combat outcomes ---------- */
  EL.onCombatWon = function (kind) {
    var g = G();
    if (g.screen === 'win' || g.screen === 'over') return;
    if (kind === 'boss') {
      g.screen = 'win';
      EL.audio.play('win');
      EL.render();
      return;
    }
    if (hasRelic('gull_feather')) g.hp = Math.min(g.maxhp, g.hp + 4);
    var gold = kind === 'elite' ? randInt(45, 65) : randInt(18, 32);
    if (hasRelic('brass_key')) gold = Math.round(gold * 1.25);
    g.gold += gold;
    var relic = kind === 'elite' ? (pick(unownedRelics()) || null) : null;
    var potion = (kind === 'elite' || G().rand() < 0.3) && g.potions.length < 2
      ? pick(Object.keys(EL.POTIONS)) : null;
    grantRelic(relic);
    grantPotion(potion);
    g.reward = {
      gold: gold, relic: relic, potion: potion,
      cards: randomCardChoices(hasRelic('glass_lens') ? 4 : 3)
    };
    g.screen = 'reward';
    EL.audio.play('coin');
    EL.render();
  };

  EL.onCombatLost = function () {
    var g = G();
    if (g.screen === 'over') return;
    g.screen = 'over';
    EL.audio.play('lose');
    EL.render();
  };

  /* ---------- shop / event ---------- */
  function cardPrice(id) {
    var rarity = EL.CARDS[id].rarity;
    var base = rarity === 'rare' ? 150 : rarity === 'uncommon' ? 95 : 55;
    return base + randInt(-8, 12);
  }

  function openShop() {
    var g = G();
    g.shop = {
      cards: randomCardChoices(3).map(function (id) { return { id: id, price: cardPrice(id), sold: false }; }),
      relic: unownedRelics().length ? { id: pick(unownedRelics()), price: randInt(130, 170), sold: false } : null,
      potion: { id: pick(Object.keys(EL.POTIONS)), price: randInt(35, 50), sold: false },
      removePrice: 75, removed: false
    };
    g.log = '';
    g.screen = 'shop';
    EL.render();
  }

  var EVENTS = [
    { art: '⛪', title: 'The Sunken Chapel',
      text: 'A chapel bell tolls under black water. Coins glint on a drowned altar, and something down there is listening.',
      choices: [
        { label: '🙏 Pray — heal 14 HP', apply: function () { G().hp = Math.min(G().maxhp, G().hp + 14); return 'Warmth spreads through your coat. +14 HP.'; } },
        { label: '🪙 Take the offering — +65 gold, lose 6 HP', apply: function () { G().gold += 65; G().hp = Math.max(1, G().hp - 6); return 'The bell tolls once, angrily. +65 gold, −6 HP.'; } },
        { label: '🚶 Leave it be', apply: function () { return 'You climb on, dry and unblessed.'; } }
      ] },
    { art: '🪞', title: 'The Mirror Stair',
      text: 'Your reflection in the wet stone is a floor ahead of you, mouthing a warning you cannot quite read.',
      choices: [
        { label: '👁️ Study the reflection — upgrade a random card', apply: function () {
            var upgradable = G().deck.filter(function (e) { return !e.up; });
            if (!upgradable.length) return 'Every page of your ledger already shines.';
            var entry = pick(upgradable); entry.up = true;
            return EL.CARDS[entry.id].name + ' gleams anew — upgraded!';
          } },
        { label: '💥 Shatter it — gain a random card, lose 5 HP', apply: function () {
            var id = pick(EL.rewardPool()); G().deck.push({ id: id, up: false }); G().hp = Math.max(1, G().hp - 5);
            return 'Shards spell a new spell: ' + EL.CARDS[id].name + ' joins your deck. −5 HP.';
          } },
        { label: '🚶 Look away and climb', apply: function () { return 'Behind you, wet footsteps keep pace for a while.'; } }
      ] },
    { art: '🦤', title: 'The Ferryman’s Gull',
      text: 'A one-eyed gull wears a tiny brass key on a ribbon. It cocks its head at your coin purse, then at a glowing bottle.',
      choices: [
        { label: '🧪 Trade 40 gold for a random potion', apply: function () {
            if (G().gold < 40) return 'The gull laughs at your empty purse.';
            if (G().potions.length >= 2) return 'Your belt is full; the gull keeps its bottle.';
            G().gold -= 40; var id = pick(Object.keys(EL.POTIONS)); grantPotion(id);
            return 'A fair trade: ' + EL.POTIONS[id].emoji + ' ' + EL.POTIONS[id].name + '.';
          } },
        { label: '🎲 Gamble 30 gold — double or nothing', apply: function () {
            if (G().gold < 30) return 'Nothing to wager, Keeper.';
            G().gold -= 30;
            if (G().rand() < 0.5) { G().gold += 75; return 'The gull bows. +75 gold!'; }
            return 'The gull swallows your coins whole. −30 gold.';
          } },
        { label: '🚶 Shoo it away', apply: function () { return 'It circles the tower, screaming your name. Almost.'; } }
      ] },
    { art: '🌊', title: 'The Ash Tide',
      text: 'A wave of warm ash rolls through the stairwell, carrying half-burned pages from ledgers older than yours.',
      choices: [
        { label: '📖 Read the pages — gain a random card', apply: function () {
            var id = pick(EL.rewardPool()); G().deck.push({ id: id, up: false });
            return EL.CARDS[id].name + ' is copied into your ledger.';
          } },
        { label: '🔥 Warm yourself — heal 10 HP', apply: function () { G().hp = Math.min(G().maxhp, G().hp + 10); return 'Ash-warm and oddly comforting. +10 HP.'; } },
        { label: '🧿 Search the drift — maybe a relic', apply: function () {
            if (G().rand() < 0.55 && unownedRelics().length) {
              var id = pick(unownedRelics()); grantRelic(id);
              return 'Your fingers close on ' + EL.RELICS[id].emoji + ' ' + EL.RELICS[id].name + '!';
            }
            G().hp = Math.max(1, G().hp - 4);
            return 'Only embers. −4 HP.';
          } }
      ] }
  ];

  function openEvent() {
    var ev = pick(EVENTS);
    G().event = { art: ev.art, title: ev.title, text: ev.text, choices: ev.choices, resolved: null };
    G().screen = 'event';
    EL.render();
  }

  /* ---------- overlays ---------- */
  function showOverlay(name, cards) {
    var g = G();
    g.overlay = name;
    g.overlayCards = cards || [];
    EL.audio.play('click');
    EL.render();
  }
  function sortedCopy(entries) {
    return entries.slice().sort(function (a, b) {
      return EL.CARDS[a.id].name.localeCompare(EL.CARDS[b.id].name);
    });
  }

  /* ---------- input ---------- */
  function handleCardClick(idx) {
    var g = G(), c = g.combat;
    if (!c || c.busy) return;
    var entry = c.hand[idx];
    if (!entry) return;
    var card = EL.resolveCard(entry);
    if (card.cost > c.energy) { EL.logMsg('Not enough Energy for ' + card.name + ' (costs ' + card.cost + ').'); EL.render(); return; }
    if (card.target) {
      c.selected = c.selected === idx ? -1 : idx;
      c.potionArmed = -1;
      EL.audio.play('click');
      EL.render();
    } else {
      EL.combat.playCard(idx, null);
    }
  }

  function handleAction(action, arg) {
    var g = G();
    var idx = parseInt(arg, 10);
    switch (action) {
      case 'start-run':
        newRun(Math.floor(Math.random() * 1e9));
        G().screen = 'map';
        EL.audio.play('turn');
        EL.render();
        break;
      case 'enter-node': enterNode(idx); break;
      case 'leave-room': leaveRoom(); break;
      case 'card': handleCardClick(idx); break;
      case 'enemy':
        if (g.combat && g.combat.potionArmed >= 0) EL.combat.usePotion(g.combat.potionArmed, idx);
        else if (g.combat && g.combat.selected >= 0) EL.combat.playCard(g.combat.selected, idx);
        break;
      case 'end-turn': if (g.combat) EL.combat.endTurn(); break;
      case 'potion': {
        if (g.screen !== 'combat' || !g.combat || g.combat.busy) { EL.logMsg('Potions are for combat.'); break; }
        var potion = EL.POTIONS[g.potions[idx]];
        if (!potion) break;
        if (potion.target) {
          g.combat.potionArmed = g.combat.potionArmed === idx ? -1 : idx;
          g.combat.selected = -1;
          EL.render();
        } else EL.combat.usePotion(idx, null);
        break;
      }
      case 'reward-card':
        g.deck.push({ id: g.reward.cards[idx], up: false });
        EL.audio.play('card');
        leaveRoom();
        break;
      case 'reward-skip': leaveRoom(); break;
      case 'shop-card': {
        var item = g.shop.cards[idx];
        if (item && !item.sold && g.gold >= item.price) {
          g.gold -= item.price; item.sold = true;
          g.deck.push({ id: item.id, up: false });
          g.log = EL.CARDS[item.id].name + ' added to your deck.';
          EL.audio.play('coin');
        } else g.log = 'Not enough gold.';
        EL.render();
        break;
      }
      case 'shop-relic':
        if (g.shop.relic && !g.shop.relic.sold && g.gold >= g.shop.relic.price) {
          g.gold -= g.shop.relic.price; g.shop.relic.sold = true;
          grantRelic(g.shop.relic.id);
          g.log = EL.RELICS[g.shop.relic.id].name + ' is yours.';
          EL.audio.play('coin');
        } else g.log = 'Not enough gold.';
        EL.render();
        break;
      case 'shop-potion':
        if (g.shop.potion && !g.shop.potion.sold && g.gold >= g.shop.potion.price && g.potions.length < 2) {
          g.gold -= g.shop.potion.price; g.shop.potion.sold = true;
          grantPotion(g.shop.potion.id);
          g.log = EL.POTIONS[g.shop.potion.id].name + ' clipped to your belt.';
          EL.audio.play('coin');
        } else g.log = g.potions.length >= 2 ? 'Your potion belt is full (2).' : 'Not enough gold.';
        EL.render();
        break;
      case 'shop-remove':
        if (g.gold >= g.shop.removePrice && !g.shop.removed) {
          showOverlay('remove', g.deck.map(function (e, i) { return { id: e.id, up: e.up, _deckIdx: i }; }));
        } else { g.log = 'Not enough gold for removal.'; EL.render(); }
        break;
      case 'remove-card':
        if (g.deck[idx] && g.gold >= g.shop.removePrice) {
          var removed = g.deck.splice(idx, 1)[0];
          g.gold -= g.shop.removePrice;
          g.shop.removed = true;
          g.log = EL.CARDS[removed.id].name + ' burned from the ledger.';
          EL.audio.play('hit');
        }
        g.overlay = null;
        EL.render();
        break;
      case 'rest-heal':
        g.hp = Math.min(g.maxhp, g.hp + Math.floor(g.maxhp * 0.3));
        EL.audio.play('heal');
        leaveRoom();
        break;
      case 'rest-upgrade':
        showOverlay('upgrade', g.deck.map(function (e, i) { return { id: e.id, up: e.up, _deckIdx: i }; })
          .filter(function (e) { return !e.up; }));
        break;
      case 'upgrade-card':
        if (g.deck[idx] && !g.deck[idx].up) {
          g.deck[idx].up = true;
          EL.audio.play('heal');
        }
        g.overlay = null;
        leaveRoom();
        break;
      case 'event-choice': {
        var choice = g.event.choices[idx];
        if (choice && !g.event.resolved) {
          g.event.resolved = choice.apply();
          g.event.text = g.event.resolved;
          g.event.choices = [{ label: '➤ Climb on', apply: null }];
          EL.audio.play('coin');
          EL.render();
        } else if (g.event.resolved) leaveRoom();
        break;
      }
      case 'treasure-claim':
        g.gold += g.treasure.gold;
        grantRelic(g.treasure.relic);
        EL.audio.play('coin');
        leaveRoom();
        break;
      case 'show-deck': showOverlay('deck', sortedCopy(g.deck)); break;
      case 'show-draw': if (g.combat) showOverlay('draw', sortedCopy(g.combat.drawPile)); break;
      case 'show-discard': if (g.combat) showOverlay('discard', sortedCopy(g.combat.discardPile)); break;
      case 'show-map': showOverlay('map'); break;
      case 'show-help': showOverlay('help'); break;
      case 'close-overlay': g.overlay = null; EL.render(); break;
      case 'mute': EL.audio.toggleMute(); EL.render(); break;
    }
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!el) return;
    handleAction(el.getAttribute('data-action'), el.getAttribute('data-arg'));
  });

  document.addEventListener('keydown', function (ev) {
    var g = G();
    if (!g) return;
    var key = ev.key.toLowerCase();
    if (key === 'escape') {
      if (g.overlay) { g.overlay = null; EL.render(); }
      else if (g.combat) { g.combat.selected = -1; g.combat.potionArmed = -1; EL.render(); }
      return;
    }
    if (g.overlay) return;
    if (key === 'm' && g.screen !== 'title') { showOverlay('map'); return; }
    if (key === 'd' && g.screen !== 'title') { showOverlay('deck', sortedCopy(g.deck)); return; }
    if (g.screen !== 'combat' || !g.combat || g.combat.busy) return;
    if (key === 'e') { EL.combat.endTurn(); return; }
    var num = parseInt(key, 10);
    if (num >= 1 && num <= 9) handleCardClick(num - 1);
  });

  /* ---------- screenshot presets (real renders of this same code) ---------- */
  function markPathTo(targetFloor) {
    var g = G();
    var node = g.map.floors[0][1] || g.map.floors[0][0];
    node.visited = true;
    while (node.floor < targetFloor) {
      var nextId = node.next[Math.floor(node.next.length / 2)];
      node = g.map.byId[nextId];
      node.visited = true;
    }
    g.currentNodeId = node.id;
    g.floor = node.floor;
    return node;
  }

  function midRunState() {
    var g = newRun(20261213);
    g.hp = 54; g.maxhp = 75; g.gold = 137;
    g.deck = [
      { id: 'ledger_strike', up: true }, { id: 'ledger_strike', up: false },
      { id: 'ledger_strike', up: false }, { id: 'ash_guard', up: true },
      { id: 'ash_guard', up: false }, { id: 'ash_guard', up: false },
      { id: 'kindle', up: false }, { id: 'flare_burst', up: false },
      { id: 'beacon_wall', up: false }, { id: 'twin_sparks', up: false },
      { id: 'second_wind', up: false }, { id: 'venom_ink', up: true },
      { id: 'cinder_rain', up: false }, { id: 'salt_circle', up: false },
      { id: 'furnace_heart', up: false }, { id: 'oil_slick', up: false }
    ];
    g.relics = ['ember_charm', 'iron_wick'];
    g.potions = ['fire_flask', 'ward_brew'];
    return g;
  }

  function setupShot(kind) {
    var g = midRunState();
    if (kind === 'map') {
      markPathTo(4);
      g.screen = 'map';
      EL.render();
      return;
    }
    if (kind === 'reward') {
      markPathTo(5);
      g.gold = 183;
      g.reward = { gold: 46, relic: 'gull_feather', potion: 'surge_tonic',
        cards: ['pyre_offering', 'furnace_heart', 'cinder_rain'] };
      g.relics.push('gull_feather');
      g.screen = 'reward';
      EL.render();
      return;
    }
    if (kind === 'boss') {
      markPathTo(9);
      g.hp = 48;
      EL.combat.startCombat(['vesper_keeper', 'mist_wisp'], 'boss');
      var c = g.combat;
      c.hand = [
        { id: 'pyre_offering', up: false }, { id: 'beacon_wall', up: true },
        { id: 'storm_lantern', up: false }, { id: 'mend_wick', up: false },
        { id: 'soul_ledger', up: false }
      ];
      c.drawPile = g.deck.slice(0, 8);
      c.discardPile = g.deck.slice(8, 11);
      c.exhaustPile = [{ id: 'kindle', up: false }];
      c.energy = 3; c.block = 12; c.turn = 4;
      c.status.strength = 2;
      c.enemies[0].hp = 112; c.enemies[0].maxhp = 150;
      c.enemies[0].intent = { kind: 'charge', amount: 26 };
      c.enemies[0].status.burn = 3;
      c.enemies[1].hp = 17;
      c.enemies[1].intent = { kind: 'attack', amount: 9, hits: 1 };
      EL.logMsg('Vesper is charging a devastating blow — Block up or end it now!');
      EL.render();
      return;
    }
    // default: cover combat — hand, energy, intents, piles and mini-map
    markPathTo(5);
    EL.combat.startCombat(['barnacle_brute', 'rust_acolyte', 'gull_shade'], 'battle');
    var combat = g.combat;
    combat.hand = [
      { id: 'flare_burst', up: false }, { id: 'beacon_wall', up: false },
      { id: 'twin_sparks', up: false }, { id: 'second_wind', up: false },
      { id: 'venom_ink', up: true }
    ];
    combat.drawPile = g.deck.slice(0, 9);
    combat.discardPile = g.deck.slice(9, 13);
    combat.exhaustPile = [{ id: 'kindle', up: false }];
    combat.energy = 2; combat.maxEnergy = 3; combat.block = 9; combat.turn = 3;
    combat.status.strength = 1;
    combat.enemies[0].hp = 38; combat.enemies[0].maxhp = 52;
    combat.enemies[0].intent = { kind: 'attack', amount: 12, hits: 1 };
    combat.enemies[0].status.burn = 2;
    combat.enemies[1].hp = 31; combat.enemies[1].maxhp = 44;
    combat.enemies[1].intent = { kind: 'buff', amount: 2 };
    combat.enemies[1].status.vuln = 1;
    combat.enemies[2].hp = 19; combat.enemies[2].maxhp = 26;
    combat.enemies[2].intent = { kind: 'attack', amount: 5, hits: 2 };
    combat.enemies[2].status.weak = 1;
    EL.logMsg('Turn 3 — Barnacle Brute will hit for 12. Block, burn, or burst it down?');
    EL.render();
  }

  /* ---------- boot ---------- */
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  if (shot) {
    setupShot(shot);
  } else {
    var seedParam = params.get('seed');
    newRun(seedParam ? parseInt(seedParam, 36) || 1 : Math.floor(Math.random() * 1e9));
    EL.render();
  }
})();
