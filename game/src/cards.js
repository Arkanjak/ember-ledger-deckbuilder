/* EMBER LEDGER — card, relic and potion definitions.
   Cards are data-driven: combat.js interprets the effect fields below.
   `up` overrides fields for the upgraded (+) version of a card. */
(function () {
  'use strict';

  var CARDS = {
    // --- starter deck ---
    ledger_strike: { name: 'Ledger Strike', cost: 1, type: 'attack', emoji: '🗡️', rarity: 'starter', target: true,
      dmg: 6, text: 'Deal 6 damage.', up: { dmg: 9, text: 'Deal 9 damage.' } },
    ash_guard: { name: 'Ash Guard', cost: 1, type: 'skill', emoji: '🛡️', rarity: 'starter',
      block: 5, text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
    kindle: { name: 'Kindle', cost: 0, type: 'skill', emoji: '🔥', rarity: 'starter',
      energy: 1, exhaustSelf: true, text: 'Gain 1 Energy. Exhaust.', up: { energy: 2, text: 'Gain 2 Energy. Exhaust.' } },

    // --- common attacks ---
    ember_arc: { name: 'Ember Arc', cost: 1, type: 'attack', emoji: '☄️', rarity: 'common', target: true,
      dmg: 4, burn: 2, text: 'Deal 4 damage. Apply 2 Burn.', up: { dmg: 6, burn: 3, text: 'Deal 6 damage. Apply 3 Burn.' } },
    twin_sparks: { name: 'Twin Sparks', cost: 1, type: 'attack', emoji: '✨', rarity: 'common', target: true,
      dmg: 3, hits: 2, text: 'Deal 3 damage twice.', up: { dmg: 4, text: 'Deal 4 damage twice.' } },
    cinder_rain: { name: 'Cinder Rain', cost: 2, type: 'attack', emoji: '🌋', rarity: 'common',
      dmg: 5, aoe: true, burn: 1, text: 'Deal 5 damage to ALL enemies. Apply 1 Burn.', up: { dmg: 8, text: 'Deal 8 damage to ALL enemies. Apply 1 Burn.' } },
    venom_ink: { name: 'Venom Ink', cost: 1, type: 'attack', emoji: '🖋️', rarity: 'common', target: true,
      dmg: 3, poison: 4, text: 'Deal 3 damage. Apply 4 Poison.', up: { dmg: 4, poison: 6, text: 'Deal 4 damage. Apply 6 Poison.' } },
    oil_slick: { name: 'Oil Slick', cost: 1, type: 'attack', emoji: '🛢️', rarity: 'common', target: true,
      dmg: 5, vuln: 2, text: 'Deal 5 damage. Apply 2 Vulnerable.', up: { dmg: 7, vuln: 3, text: 'Deal 7 damage. Apply 3 Vulnerable.' } },
    bell_toll: { name: 'Bell Toll', cost: 2, type: 'attack', emoji: '🔔', rarity: 'uncommon', target: true,
      dmg: 14, text: 'Deal 14 damage.', up: { dmg: 19, text: 'Deal 19 damage.' } },
    flare_burst: { name: 'Flare Burst', cost: 2, type: 'attack', emoji: '💥', rarity: 'uncommon', target: true,
      dmg: 9, burn: 3, text: 'Deal 9 damage. Apply 3 Burn.', up: { dmg: 12, burn: 4, text: 'Deal 12 damage. Apply 4 Burn.' } },
    pyre_offering: { name: 'Pyre Offering', cost: 2, type: 'attack', emoji: '🪵', rarity: 'rare', target: true,
      dmg: 22, exhaustSelf: true, text: 'Deal 22 damage. Exhaust.', up: { dmg: 30, text: 'Deal 30 damage. Exhaust.' } },
    storm_lantern: { name: 'Storm Lantern', cost: 1, type: 'attack', emoji: '🏮', rarity: 'uncommon', target: true,
      dmg: 2, hits: 3, text: 'Deal 2 damage 3 times.', up: { dmg: 3, text: 'Deal 3 damage 3 times.' } },
    harpoon_line: { name: 'Harpoon Line', cost: 1, type: 'attack', emoji: '⚓', rarity: 'common', target: true,
      dmg: 7, weak: 1, text: 'Deal 7 damage. Apply 1 Weak.', up: { dmg: 10, weak: 2, text: 'Deal 10 damage. Apply 2 Weak.' } },

    // --- skills ---
    beacon_wall: { name: 'Beacon Wall', cost: 2, type: 'skill', emoji: '🧱', rarity: 'common',
      block: 13, text: 'Gain 13 Block.', up: { block: 17, text: 'Gain 17 Block.' } },
    second_wind: { name: 'Second Wind', cost: 1, type: 'skill', emoji: '🌬️', rarity: 'common',
      draw: 2, text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },
    dampen: { name: 'Dampen', cost: 1, type: 'skill', emoji: '💧', rarity: 'common', target: true,
      weak: 2, vuln: 1, text: 'Apply 2 Weak and 1 Vulnerable.', up: { weak: 3, vuln: 2, text: 'Apply 3 Weak and 2 Vulnerable.' } },
    mend_wick: { name: 'Mend the Wick', cost: 1, type: 'skill', emoji: '🕯️', rarity: 'uncommon',
      heal: 6, exhaustSelf: true, text: 'Heal 6 HP. Exhaust.', up: { heal: 10, text: 'Heal 10 HP. Exhaust.' } },
    salt_circle: { name: 'Salt Circle', cost: 1, type: 'skill', emoji: '🧂', rarity: 'uncommon',
      block: 7, draw: 1, text: 'Gain 7 Block. Draw 1 card.', up: { block: 10, draw: 1, text: 'Gain 10 Block. Draw 1 card.' } },
    soul_ledger: { name: 'Soul Ledger', cost: 0, type: 'skill', emoji: '📖', rarity: 'rare',
      draw: 3, exhaustSelf: true, text: 'Draw 3 cards. Exhaust.', up: { draw: 4, text: 'Draw 4 cards. Exhaust.' } },
    stoke: { name: 'Stoke the Fire', cost: 1, type: 'skill', emoji: '♨️', rarity: 'uncommon',
      energy: 2, exhaustSelf: true, text: 'Gain 2 Energy. Exhaust.', up: { cost: 0, text: 'Gain 2 Energy. Exhaust.' } },
    fog_veil: { name: 'Fog Veil', cost: 1, type: 'skill', emoji: '🌫️', rarity: 'common',
      block: 4, weakAll: 1, text: 'Gain 4 Block. ALL enemies gain 1 Weak.', up: { block: 7, weakAll: 2, text: 'Gain 7 Block. ALL enemies gain 2 Weak.' } },

    // --- powers ---
    furnace_heart: { name: 'Furnace Heart', cost: 2, type: 'power', emoji: '❤️‍🔥', rarity: 'rare',
      strength: 2, text: 'Gain 2 Strength.', up: { strength: 3, text: 'Gain 3 Strength.' } },
    iron_rhythm: { name: 'Iron Rhythm', cost: 1, type: 'power', emoji: '⚙️', rarity: 'uncommon',
      dex: 2, text: 'Gain 2 Dexterity (Block cards give more).', up: { dex: 3, text: 'Gain 3 Dexterity (Block cards give more).' } },
    everflame: { name: 'Everflame', cost: 2, type: 'power', emoji: '🌟', rarity: 'rare',
      regen: 3, text: 'Heal 3 HP at the start of your turn.', up: { regen: 5, text: 'Heal 5 HP at the start of your turn.' } },
    ash_choir: { name: 'Ash Choir', cost: 1, type: 'power', emoji: '🎶', rarity: 'uncommon',
      burnAllStart: 1, text: 'At the start of your turn, apply 1 Burn to ALL enemies.', up: { burnAllStart: 2, text: 'At the start of your turn, apply 2 Burn to ALL enemies.' } }
  };

  var RELICS = {
    ember_charm: { name: 'Ember Charm', emoji: '🧿', text: 'Start each combat with +1 Energy on turn 1.' },
    tide_compass: { name: 'Tide Compass', emoji: '🧭', text: 'Draw 1 extra card on turn 1 of each combat.' },
    iron_wick: { name: 'Iron Wick', emoji: '🪔', text: 'Start each combat with 8 Block.' },
    salt_locket: { name: 'Salt Locket', emoji: '🐚', text: '+10 Max HP and heal 10.' },
    brass_key: { name: 'Brass Key', emoji: '🗝️', text: 'Gain 25% more gold from battles.' },
    gull_feather: { name: 'Gull Feather', emoji: '🪶', text: 'Heal 4 HP after each battle.' },
    coal_heart: { name: 'Coal Heart', emoji: '🖤', text: 'Start each combat with 1 Strength.' },
    glass_lens: { name: 'Glass Lens', emoji: '🔎', text: 'Card rewards offer 4 choices instead of 3.' }
  };

  var POTIONS = {
    fire_flask: { name: 'Fire Flask', emoji: '🧪', target: true, text: 'Deal 14 damage to an enemy.' },
    ward_brew: { name: 'Ward Brew', emoji: '🍵', text: 'Gain 14 Block.' },
    surge_tonic: { name: 'Surge Tonic', emoji: '⚡', text: 'Gain 2 Energy.' },
    mending_draught: { name: 'Mending Draught', emoji: '💚', text: 'Heal 12 HP.' }
  };

  /* Resolve a deck entry {id, up} into a flat card definition. */
  function resolveCard(entry) {
    var base = CARDS[entry.id];
    var card = {};
    for (var k in base) card[k] = base[k];
    card.id = entry.id;
    card.up = !!entry.up;
    if (entry.up && base.up) {
      for (var u in base.up) card[u] = base.up[u];
      card.name = base.name + '+';
    }
    return card;
  }

  function starterDeck() {
    var deck = [];
    for (var i = 0; i < 5; i++) deck.push({ id: 'ledger_strike', up: false });
    for (var j = 0; j < 4; j++) deck.push({ id: 'ash_guard', up: false });
    deck.push({ id: 'kindle', up: false });
    return deck;
  }

  function rewardPool() {
    return Object.keys(CARDS).filter(function (id) { return CARDS[id].rarity !== 'starter'; });
  }

  window.EL = window.EL || {};
  window.EL.CARDS = CARDS;
  window.EL.RELICS = RELICS;
  window.EL.POTIONS = POTIONS;
  window.EL.resolveCard = resolveCard;
  window.EL.starterDeck = starterDeck;
  window.EL.rewardPool = rewardPool;
})();
