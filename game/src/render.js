/* EMBER LEDGER — all rendering: title, map, combat (with the room mini-map
   strip), reward, shop, rest, event, treasure, overlays and end screens.
   Pure DOM + CSS + inline SVG; every screen re-renders from EL.G and user
   input flows back through data-action attributes handled in main.js. */
(function () {
  'use strict';
  var EL = window.EL;
  var app = null;
  var pendingFloaters = [];
  var pendingFlashes = [];
  var pendingBanner = null;

  function G() { return EL.G; }

  function cardHTML(entry, opts) {
    opts = opts || {};
    var card = EL.resolveCard(entry);
    var cls = 'card ' + card.type + (opts.staticCard ? ' static' : '') +
      (opts.selected ? ' selected' : '') + (opts.unplayable ? ' unplayable' : '');
    var style = opts.style ? ' style="' + opts.style + '"' : '';
    var action = opts.action ? ' data-action="' + opts.action + '" data-arg="' + opts.arg + '"' : '';
    return '<div class="' + cls + '"' + style + action + ' title="' + card.name + '">' +
      '<div class="cost">' + card.cost + '</div>' +
      '<div class="cname">' + card.name + '</div>' +
      '<div class="cart">' + card.emoji + '</div>' +
      '<div class="ctype">' + card.type + (card.exhaustSelf ? ' · exhaust' : '') + '</div>' +
      '<div class="ctext">' + card.text + '</div>' +
      (opts.key ? '<div class="key">[' + opts.key + ']</div>' : '') +
      (opts.price !== undefined ? '<div class="price">🪙 ' + opts.price + '</div>' : '') +
      '</div>';
  }

  function statusChips(status, isPlayer) {
    var chips = [];
    if (status.strength) chips.push('💪 STR ' + status.strength);
    if (status.dex) chips.push('🤸 DEX ' + status.dex);
    if (status.burn) chips.push('🔥 Burn ' + status.burn);
    if (status.poison) chips.push('☠️ Poison ' + status.poison);
    if (status.vuln) chips.push('💔 Vuln ' + status.vuln);
    if (status.weak) chips.push('🪶 Weak ' + status.weak);
    if (isPlayer && status.regen) chips.push('💚 Regen ' + status.regen);
    return chips.map(function (c) { return '<span class="st">' + c + '</span>'; }).join('');
  }

  function topbarHTML() {
    var g = G();
    var hpPct = Math.max(0, Math.round(100 * g.hp / g.maxhp));
    var relics = g.relics.map(function (id) {
      var r = EL.RELICS[id];
      return '<span class="relic-chip" title="' + r.name + ': ' + r.text + '">' + r.emoji + ' ' + r.name + '</span>';
    }).join('');
    var potions = g.potions.map(function (id, i) {
      var p = EL.POTIONS[id];
      var armed = g.combat && g.combat.potionArmed === i;
      return '<button class="potion-btn' + (armed ? ' armed' : '') + '" data-action="potion" data-arg="' + i +
        '" title="' + p.name + ': ' + p.text + '">' + p.emoji + '</button>';
    }).join('');
    return '<div class="topbar">' +
      '<span class="brand">🗼 EMBER LEDGER</span>' +
      '<span class="hpwrap">❤️ <span class="hpbar"><div style="width:' + hpPct + '%"></div></span> ' + g.hp + '/' + g.maxhp + '</span>' +
      '<span class="stat">🪙 ' + g.gold + '</span>' +
      '<span class="stat">Floor ' + Math.max(1, g.floor) + '/9</span>' +
      '<button class="icon-btn" data-action="show-deck" title="View your deck (D)">🂠 Deck ' + g.deck.length + '</button>' +
      '<span class="relics">' + relics + '</span>' + potions +
      '<span class="spacer"></span>' +
      '<span class="seed-tag">seed ' + g.seedLabel + '</span>' +
      '<button class="icon-btn" data-action="show-map" title="Map (M)">🗺️ Map</button>' +
      '<button class="icon-btn" data-action="show-help" title="Help">?</button>' +
      '<button class="icon-btn" data-action="mute" title="Sound on/off">' + (EL.audio.isMuted() ? '🔇' : '🔊') + '</button>' +
      '</div>';
  }

  function mapSVG(map, mini) {
    var lines = '';
    map.nodes.forEach(function (node) {
      node.next.forEach(function (nextId) {
        var up = map.byId[nextId];
        var done = node.visited && up.visited;
        lines += '<line x1="' + node.x * 100 + '" y1="' + floorY(node.floor) + '" x2="' + up.x * 100 +
          '" y2="' + floorY(up.floor) + '" stroke="' + (done ? '#ffb257' : '#2f6b72') +
          '" stroke-width="' + (mini ? 1.6 : 0.55) + '" stroke-dasharray="' + (done ? '0' : '2 1.6') + '" vector-effect="non-scaling-stroke"/>';
      });
    });
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + '</svg>';
  }
  function floorY(floor) { return 94 - (floor - 1) * 11; }

  function mapNodesHTML(map, clickable) {
    var g = G();
    var available = clickable ? EL.availableNodes(map, g.currentNodeId) : [];
    return map.nodes.map(function (node) {
      var cls = 'map-node' + (node.type === 'boss' ? ' boss' : '') +
        (node.visited ? ' visited' : '') +
        (node.id === g.currentNodeId ? ' current' : '') +
        (available.indexOf(node.id) !== -1 ? ' available' : '');
      var action = available.indexOf(node.id) !== -1
        ? ' data-action="enter-node" data-arg="' + node.id + '"' : '';
      return '<div class="' + cls + '" style="left:' + node.x * 100 + '%;top:' + floorY(node.floor) + '%"' + action +
        ' title="Floor ' + node.floor + ': ' + EL.NODE_LABELS[node.type] + '">' +
        EL.NODE_ICONS[node.type] +
        (node.type === 'boss' ? '<span class="nlabel">BOSS · Floor 9</span>' : '') + '</div>';
    }).join('');
  }

  function minimapHTML() {
    var g = G();
    var nodes = g.map.nodes.map(function (node) {
      var cls = 'mini-node' + (node.type === 'boss' ? ' boss' : '') +
        (node.visited ? ' visited' : '') + (node.id === g.currentNodeId ? ' current' : '');
      return '<div class="' + cls + '" style="left:' + node.x * 100 + '%;top:' + floorY(node.floor) + '%" title="Floor ' +
        node.floor + ': ' + EL.NODE_LABELS[node.type] + '">' + EL.NODE_ICONS[node.type] + '</div>';
    }).join('');
    return '<div class="minimap"><h3>🗺️ THE CLIMB</h3>' +
      '<div class="mini-map-wrap">' + mapSVG(g.map, true) + nodes + '</div>' +
      '<div class="legend">⚔️ Battle · 💀 Elite<br>🔥 Rest · 🛒 Shop<br>❓ Event · 🎁 Treasure<br>🗼 Boss ends the run</div></div>';
  }

  function titleHTML() {
    var g = G();
    return '<div class="center-screen">' +
      '<div class="lighthouse">🗼</div>' +
      '<h1 class="title">EMBER LEDGER</h1>' +
      '<p class="subtitle">You are the Keeper of a lighthouse adrift over an ash sea. ' +
      'Climb <b>9 floors</b> of haunted rooms, build your deck of ledger-spells, ' +
      'read every enemy intent — and face <b>Vesper, the Drowned Keeper</b> at the crown.</p>' +
      '<button class="big-btn" data-action="start-run">🔥 Begin the Climb</button>' +
      '<div class="howto">' +
      '<div><b>⚡ Energy</b><br>3 per turn. Click a card, then click a glowing enemy. Keys 1–5 play cards, E ends turn.</div>' +
      '<div><b>👁️ Intents</b><br>The badge over each enemy shows its next move: ⚔ attack, 🛡 defend, ⬆ buff, ⬇ hex.</div>' +
      '<div><b>🗺️ The Map</b><br>Choose your path floor by floor: battles, elites, rests, shops, events — boss on floor 9.</div>' +
      '</div>' +
      '<span class="seed-tag">run seed ' + g.seedLabel + ' · keyboard + mouse · works fully offline</span>' +
      '</div>';
  }

  function mapScreenHTML() {
    var g = G();
    return topbarHTML() + '<div class="map-screen">' +
      '<h2>🗺️ Choose your next room</h2>' +
      '<p>Floor ' + (g.currentNodeId === null ? 1 : Math.min(9, g.floor + 1)) +
      ' of 9 — glowing rooms are reachable. The boss waits at the crown 🗼</p>' +
      '<div class="map-wrap">' + mapSVG(g.map, false) + mapNodesHTML(g.map, true) + '</div></div>';
  }

  function enemyHTML(enemy, idx) {
    var g = G(), c = g.combat;
    var selectedCard = c.selected >= 0 ? EL.resolveCard(c.hand[c.selected]) : null;
    var targeting = (selectedCard && selectedCard.target) || c.potionArmed >= 0;
    var cls = 'enemy' + (enemy.boss ? ' boss' : '') + (enemy.hp <= 0 ? ' dead' : '') +
      (targeting && enemy.hp > 0 ? ' targetable' : '');
    var hpPct = Math.max(0, Math.round(100 * enemy.hp / enemy.maxhp));
    return '<div class="' + cls + '" data-enemy="' + idx + '" data-action="enemy" data-arg="' + idx + '">' +
      '<div><span class="' + EL.intentClass(enemy.intent) + '" title="Next move">' + EL.intentLabel(enemy.intent, enemy) + '</span></div>' +
      '<div class="sprite">' + enemy.emoji + '</div>' +
      '<div class="name">' + enemy.name + (enemy.elite ? ' 💀' : '') + '</div>' +
      '<div class="ehp"><div style="width:' + hpPct + '%"></div><span>❤️ ' + enemy.hp + '/' + enemy.maxhp +
      (enemy.block > 0 ? ' · 🛡 ' + enemy.block : '') + '</span></div>' +
      '<div class="status-row">' + statusChips(enemy.status, false) + '</div></div>';
  }

  function combatHTML() {
    var g = G(), c = g.combat;
    var hand = c.hand.map(function (entry, i) {
      var card = EL.resolveCard(entry);
      var rot = (i - (c.hand.length - 1) / 2) * 4;
      var lift = Math.abs(i - (c.hand.length - 1) / 2) * 7;
      return cardHTML(entry, {
        selected: c.selected === i,
        unplayable: card.cost > c.energy || c.busy,
        key: i + 1 <= 9 ? String(i + 1) : '',
        action: 'card', arg: i,
        style: 'transform:rotate(' + rot + 'deg) translateY(' + lift + 'px);z-index:' + (i + 1)
      });
    }).join('');
    var targetingHint = c.selected >= 0 ? '🎯 Choose a glowing enemy… (Esc to cancel)' :
      c.potionArmed >= 0 ? '🎯 Choose an enemy for the potion… (Esc to cancel)' : g.log;
    return topbarHTML() + '<div class="combat"><div class="combat-main">' + minimapHTML() +
      '<div class="arena">' +
      '<div class="keeper" data-keeper="1"><div class="sprite avatar">🧙</div>' +
      '<div class="name">The Keeper</div><div class="sub">❤️ ' + g.hp + '/' + g.maxhp + ' · Turn ' + c.turn + '</div>' +
      (c.block > 0 ? '<div class="block-badge">🛡 Block ' + c.block + '</div>' : '') +
      '<div class="status-row">' + statusChips(c.status, true) + '</div></div>' +
      '<div class="enemies">' + c.enemies.map(enemyHTML).join('') + '</div>' +
      '</div></div>' +
      '<div class="combat-log">' + targetingHint + '</div>' +
      '<div class="handbar">' +
      '<div class="energy-orb" title="Energy: spend it to play cards"><div class="num">' + c.energy + '/' + c.maxEnergy + '</div><div class="lbl">ENERGY</div></div>' +
      '<div class="pile" data-action="show-draw" title="Draw pile"><div class="stack"><div class="count">' + c.drawPile.length + '</div><div class="lbl">DRAW</div></div></div>' +
      '<div class="hand">' + hand + '</div>' +
      '<div class="pile discard" data-action="show-discard" title="Discard pile"><div class="stack"><div class="count">' + c.discardPile.length + '</div><div class="lbl">DISCARD</div></div>' +
      '<div class="lbl" style="margin-top:5px">EXHAUST ' + c.exhaustPile.length + '</div></div>' +
      '<div class="endturn"><button data-action="end-turn"' + (c.busy ? ' disabled' : '') + '>END TURN ➤</button>' +
      '<div class="hint">[E] end turn · [D] deck · [M] map</div></div>' +
      '</div></div>';
  }

  function rewardHTML() {
    var g = G(), r = g.reward;
    var cards = r.cards.map(function (id, i) {
      return cardHTML({ id: id, up: false }, { staticCard: true, action: 'reward-card', arg: i });
    }).join('');
    return topbarHTML() + '<div class="panel-screen">' +
      '<h2>🏆 Victory! +' + r.gold + ' 🪙</h2>' +
      '<p class="lede">The ash settles. Choose <b>one card</b> for your deck' +
      (r.relic ? ' — and claim the relic <b>' + EL.RELICS[r.relic].emoji + ' ' + EL.RELICS[r.relic].name + '</b>' : '') +
      (r.potion ? ' — a potion <b>' + EL.POTIONS[r.potion].emoji + ' ' + EL.POTIONS[r.potion].name + '</b> is yours too' : '') + '.</p>' +
      '<div class="choice-row">' + cards + '</div>' +
      '<button class="ghost-btn" data-action="reward-skip">Skip — take no card</button></div>';
  }

  function shopHTML() {
    var g = G(), s = g.shop;
    var cards = s.cards.map(function (item, i) {
      if (item.sold) return '<div class="shop-item"><div class="shop-tile"><div class="big">✔️</div>Sold</div></div>';
      return '<div class="shop-item">' + cardHTML({ id: item.id, up: false },
        { staticCard: true, action: 'shop-card', arg: i, price: item.price }) + '</div>';
    }).join('');
    var relicTile = s.relic && !s.relic.sold
      ? '<div class="shop-item"><div class="shop-tile" data-action="shop-relic" title="' + EL.RELICS[s.relic.id].text + '">' +
        '<div class="big">' + EL.RELICS[s.relic.id].emoji + '</div><div>' + EL.RELICS[s.relic.id].name + '</div>' +
        '<div style="font-size:13px;color:#bfe3dd">' + EL.RELICS[s.relic.id].text + '</div></div>' +
        '<button class="ghost-btn" data-action="shop-relic">Buy 🪙 ' + s.relic.price + '</button></div>'
      : '<div class="shop-item"><div class="shop-tile"><div class="big">✔️</div>Relic sold</div></div>';
    var potionTile = s.potion && !s.potion.sold
      ? '<div class="shop-item"><div class="shop-tile" data-action="shop-potion" title="' + EL.POTIONS[s.potion.id].text + '">' +
        '<div class="big">' + EL.POTIONS[s.potion.id].emoji + '</div><div>' + EL.POTIONS[s.potion.id].name + '</div>' +
        '<div style="font-size:13px;color:#bfe3dd">' + EL.POTIONS[s.potion.id].text + '</div></div>' +
        '<button class="ghost-btn" data-action="shop-potion">Buy 🪙 ' + s.potion.price + '</button></div>'
      : '<div class="shop-item"><div class="shop-tile"><div class="big">✔️</div>Potion sold</div></div>';
    return topbarHTML() + '<div class="panel-screen">' +
      '<h2>🛒 The Ferryman’s Stall</h2>' +
      '<p class="lede">“Coin for the crossing, Keeper. You have <b>🪙 ' + g.gold + '</b>.” ' + (g.log || '') + '</p>' +
      '<div class="choice-row">' + cards + relicTile + potionTile + '</div>' +
      '<div style="display:flex;gap:14px">' +
      '<button class="ghost-btn" data-action="shop-remove"' + (s.removed ? ' disabled' : '') + '>🗑️ Remove a card — 🪙 ' + s.removePrice + '</button>' +
      '<button class="big-btn" data-action="leave-room">Leave ➤</button></div></div>';
  }

  function restHTML() {
    var g = G();
    var heal = Math.floor(g.maxhp * 0.3);
    return topbarHTML() + '<div class="panel-screen">' +
      '<div class="event-art">🔥</div><h2>A Hearth Between Floors</h2>' +
      '<p class="lede">The lantern dims to a warm glow. Rest, or tend your ledger? (❤️ ' + g.hp + '/' + g.maxhp + ')</p>' +
      '<div style="display:flex;gap:18px">' +
      '<button class="big-btn" data-action="rest-heal">😴 Rest — heal ' + heal + ' HP</button>' +
      '<button class="big-btn" data-action="rest-upgrade">⬆️ Upgrade a card</button>' +
      '</div></div>';
  }

  function eventHTML() {
    var g = G(), ev = g.event;
    return topbarHTML() + '<div class="panel-screen">' +
      '<div class="event-art">' + ev.art + '</div><h2>' + ev.title + '</h2>' +
      '<p class="lede">' + ev.text + '</p>' +
      '<div class="event-choices">' + ev.choices.map(function (choice, i) {
        return '<button class="ghost-btn" data-action="event-choice" data-arg="' + i + '">' + choice.label + '</button>';
      }).join('') + '</div></div>';
  }

  function treasureHTML() {
    var g = G(), t = g.treasure;
    return topbarHTML() + '<div class="panel-screen">' +
      '<div class="event-art">🎁</div><h2>A Keeper’s Cache</h2>' +
      '<p class="lede">Inside the salt-crusted chest: <b>🪙 ' + t.gold + ' gold</b>' +
      (t.relic ? ' and the relic <b>' + EL.RELICS[t.relic].emoji + ' ' + EL.RELICS[t.relic].name + '</b> — ' + EL.RELICS[t.relic].text : '') + '.</p>' +
      '<button class="big-btn" data-action="treasure-claim">Claim it all ➤</button></div>';
  }

  function endHTML(won) {
    var g = G();
    return '<div class="center-screen">' +
      '<div class="lighthouse">' + (won ? '🌅' : '🌑') + '</div>' +
      '<h1 class="title" style="font-size:56px">' + (won ? 'THE LIGHT HOLDS' : 'THE LIGHT GOES OUT') + '</h1>' +
      '<p class="subtitle">' + (won
        ? 'Vesper dissolves into sea-foam and the ledger closes itself. Ships you will never see steer safely home tonight.'
        : 'The ash sea takes another keeper. Somewhere below, a new lantern is already being lit…') + '</p>' +
      '<div class="howto">' +
      '<div><b>Floor reached</b><br>' + g.floor + ' / 9</div>' +
      '<div><b>Deck</b><br>' + g.deck.length + ' cards · ' + g.relics.length + ' relics</div>' +
      '<div><b>Gold</b><br>🪙 ' + g.gold + ' · seed ' + g.seedLabel + '</div></div>' +
      '<button class="big-btn" data-action="start-run">🔥 New Run</button></div>';
  }

  function overlayHTML() {
    var g = G();
    if (!g.overlay) return '';
    if (g.overlay === 'map') {
      return '<div class="overlay"><h2>🗺️ The Climb — 9 Floors</h2>' +
        '<p class="lede" style="color:#bfe3dd">⚔️ Battle · 💀 Elite · 🔥 Rest · 🛒 Shop · ❓ Event · 🎁 Treasure · 🗼 Boss (floor 9, ends the run)</p>' +
        '<div class="map-wrap" style="width:min(760px,92%)">' + mapSVG(g.map, false) + mapNodesHTML(g.map, false) + '</div>' +
        '<div class="close-row"><button class="big-btn" data-action="close-overlay">Close [Esc]</button></div></div>';
    }
    if (g.overlay === 'help') {
      return '<div class="overlay"><h2>📖 How to Keep the Light</h2>' +
        '<div class="lede" style="color:#d8efe9;font-size:17px;line-height:1.65;max-width:760px;text-align:left">' +
        '• <b>Energy ⚡</b> refills to 3 each turn; cards cost the orb number in their corner.<br>' +
        '• Click a card to play it. Targeted cards then ask you to click a <b>glowing enemy</b>. Keys <b>1–5</b> select cards, <b>E</b> ends the turn, <b>D</b> deck, <b>M</b> map, <b>Esc</b> cancels.<br>' +
        '• The badge over an enemy is its <b>intent</b>: ⚔ attack (plan Block!), 🛡 defend, ⬆ buff, ⬇ hex, ✦ charging a huge hit.<br>' +
        '• <b>Block 🛡</b> absorbs damage and resets each turn. 🔥 Burn and ☠️ Poison tick every enemy turn. 💔 Vulnerable = +50% damage taken, 🪶 Weak = −25% damage dealt.<br>' +
        '• Win battles to draft 1 of 3 cards. Rests heal or upgrade, shops sell cards/relics/potions and card removal.<br>' +
        '• Climb all <b>9 floors</b> and defeat <b>Vesper 🗼</b>. If your HP hits 0, the run ends.</div>' +
        '<div class="close-row"><button class="big-btn" data-action="close-overlay">Close [Esc]</button></div></div>';
    }
    // deck-like overlays: deck / draw / discard / upgrade / remove
    var titles = { deck: '🂠 Your Deck', draw: '🂠 Draw Pile', discard: '🂠 Discard Pile',
      upgrade: '⬆️ Choose a card to upgrade', remove: '🗑️ Choose a card to remove' };
    var entries = g.overlayCards || [];
    var action = g.overlay === 'upgrade' ? 'upgrade-card' : g.overlay === 'remove' ? 'remove-card' : null;
    var cards = entries.map(function (entry, i) {
      return cardHTML(entry, { staticCard: true, action: action, arg: entry._deckIdx !== undefined ? entry._deckIdx : i });
    }).join('');
    return '<div class="overlay"><h2>' + titles[g.overlay] + ' (' + entries.length + ')</h2>' +
      '<div class="deck-grid">' + (cards || '<p style="color:#bfe3dd">Empty.</p>') + '</div>' +
      '<div class="close-row"><button class="big-btn" data-action="close-overlay">' +
      (g.overlay === 'upgrade' || g.overlay === 'remove' ? 'Back' : 'Close [Esc]') + '</button></div></div>';
  }

  function render() {
    var g = G();
    if (!app) app = document.getElementById('app');
    var html;
    switch (g.screen) {
      case 'title': html = titleHTML(); break;
      case 'map': html = mapScreenHTML(); break;
      case 'combat': html = combatHTML(); break;
      case 'reward': html = rewardHTML(); break;
      case 'shop': html = shopHTML(); break;
      case 'rest': html = restHTML(); break;
      case 'event': html = eventHTML(); break;
      case 'treasure': html = treasureHTML(); break;
      case 'win': html = endHTML(true); break;
      case 'over': html = endHTML(false); break;
      default: html = titleHTML();
    }
    app.innerHTML = html + overlayHTML();
    flushEffects();
  }

  function flushEffects() {
    pendingFlashes.forEach(function (enemy) {
      var idx = G().combat ? G().combat.enemies.indexOf(enemy) : -1;
      var el = idx >= 0 ? app.querySelector('[data-enemy="' + idx + '"]') : null;
      if (el) el.classList.add('flash');
    });
    pendingFlashes = [];
    pendingFloaters.forEach(function (f) {
      var anchor = f.enemy
        ? app.querySelector('[data-enemy="' + (G().combat ? G().combat.enemies.indexOf(f.enemy) : -1) + '"]')
        : app.querySelector('[data-keeper]');
      if (!anchor) return;
      var appRect = app.getBoundingClientRect();
      var rect = anchor.getBoundingClientRect();
      var div = document.createElement('div');
      div.className = 'floater ' + (f.cls || '');
      div.textContent = f.text;
      div.style.left = (rect.left - appRect.left + rect.width / 2 + (Math.random() * 40 - 20)) + 'px';
      div.style.top = (rect.top - appRect.top + 46) + 'px';
      app.appendChild(div);
      setTimeout(function () { if (div.parentNode) div.parentNode.removeChild(div); }, 1100);
    });
    pendingFloaters = [];
    if (pendingBanner) {
      var banner = document.createElement('div');
      banner.className = 'turn-banner';
      banner.textContent = pendingBanner;
      pendingBanner = null;
      app.appendChild(banner);
      setTimeout(function () { if (banner.parentNode) banner.parentNode.removeChild(banner); }, 1200);
    }
  }

  EL.render = render;
  EL.cardHTML = cardHTML;
  EL.logMsg = function (msg) { if (EL.G) EL.G.log = msg; };
  EL.ui = {
    banner: function (text) { pendingBanner = text; flushEffects(); },
    floaterEnemy: function (enemy, text, cls) { pendingFloaters.push({ enemy: enemy, text: text, cls: cls }); },
    floaterKeeper: function (text, cls) { pendingFloaters.push({ enemy: null, text: text, cls: cls }); },
    flashEnemy: function (enemy) { pendingFlashes.push(enemy); },
    shake: function () {
      if (!app) app = document.getElementById('app');
      app.classList.remove('shake');
      void app.offsetWidth;
      app.classList.add('shake');
    }
  };
})();
