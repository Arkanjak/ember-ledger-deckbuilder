/* EMBER LEDGER — enemy definitions and intent patterns.
   Each enemy cycles through its `pattern`; the next intent is always shown
   above its head so the player can plan Block and targets. */
(function () {
  'use strict';

  function atk(amount, hits) { return { kind: 'attack', amount: amount, hits: hits || 1 }; }
  function def(amount) { return { kind: 'defend', amount: amount }; }
  function buff(amount) { return { kind: 'buff', amount: amount }; }
  function debuff(what, amount) { return { kind: 'debuff', what: what, amount: amount }; }
  function charge(amount) { return { kind: 'charge', amount: amount }; }

  var ENEMIES = {
    ash_crab: { name: 'Ash Crab', emoji: '🦀', hp: 30, tier: 1,
      pattern: [atk(7), def(8), atk(9)] },
    gull_shade: { name: 'Gull Shade', emoji: '🕊️', hp: 24, tier: 1,
      pattern: [atk(5, 2), atk(8), debuff('weak', 1)] },
    mist_wisp: { name: 'Mist Wisp', emoji: '👻', hp: 22, tier: 1,
      pattern: [debuff('weak', 1), atk(9), atk(6), buff(1)] },
    tide_hound: { name: 'Tide Hound', emoji: '🐺', hp: 34, tier: 1,
      pattern: [atk(8), atk(11), def(6)] },
    barnacle_brute: { name: 'Barnacle Brute', emoji: '🦪', hp: 52, tier: 2,
      pattern: [atk(12), def(12), atk(8, 2)] },
    rust_acolyte: { name: 'Rust Acolyte', emoji: '🧟', hp: 40, tier: 2,
      pattern: [buff(2), atk(10), debuff('vuln', 1), atk(13)] },
    lantern_eater: { name: 'Lantern Eater', emoji: '🦇', hp: 44, tier: 2,
      pattern: [atk(6, 3), charge(18), atk(18)] },
    drowned_bell: { name: 'Drowned Bell', emoji: '🛎️', hp: 58, tier: 2,
      pattern: [def(14), atk(14), debuff('weak', 2)] },
    storm_warden: { name: 'Storm Warden', emoji: '🌩️', hp: 84, tier: 3, elite: true,
      pattern: [atk(13), buff(2), atk(8, 2), charge(22), atk(22)] },
    vesper_keeper: { name: 'Vesper, Drowned Keeper', emoji: '🦑', hp: 150, tier: 4, boss: true,
      pattern: [atk(14), debuff('vuln', 1), atk(9, 2), buff(2), charge(26), atk(26), def(18)] }
  };

  /* Encounter tables by floor band. Each entry is a list of enemy ids. */
  var ENCOUNTERS = {
    early: [['ash_crab'], ['gull_shade', 'mist_wisp'], ['tide_hound'], ['ash_crab', 'gull_shade']],
    mid: [['barnacle_brute'], ['rust_acolyte', 'mist_wisp'], ['lantern_eater'], ['tide_hound', 'ash_crab', 'gull_shade']],
    late: [['drowned_bell'], ['lantern_eater', 'rust_acolyte'], ['barnacle_brute', 'mist_wisp'], ['rust_acolyte', 'tide_hound']],
    elite: [['storm_warden'], ['storm_warden', 'mist_wisp']],
    boss: [['vesper_keeper']]
  };

  function intentLabel(intent, enemy) {
    var str = enemy && enemy.status ? (enemy.status.strength || 0) : 0;
    if (intent.kind === 'attack') {
      var each = intent.amount + str;
      return '🗡️ ' + each + (intent.hits > 1 ? '×' + intent.hits : '');
    }
    if (intent.kind === 'defend') return '🛡 ' + intent.amount;
    if (intent.kind === 'buff') return '⬆ STR +' + intent.amount;
    if (intent.kind === 'debuff') return intent.what === 'weak' ? '⬇ Weak' : '⬇ Vulnerable';
    if (intent.kind === 'charge') return '✦ Charging…';
    return '?';
  }

  function intentClass(intent) {
    if (intent.kind === 'attack') return 'intent';
    return 'intent ' + intent.kind;
  }

  window.EL = window.EL || {};
  window.EL.ENEMIES = ENEMIES;
  window.EL.ENCOUNTERS = ENCOUNTERS;
  window.EL.intentLabel = intentLabel;
  window.EL.intentClass = intentClass;
})();
