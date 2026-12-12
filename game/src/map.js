/* EMBER LEDGER — branching run map: 9 floors of rooms over an ash sea,
   ending in the boss at the lighthouse crown. Nodes carry x (0..1 across)
   and floor (1..9); edges point to the next floor up. */
(function () {
  'use strict';

  var NODE_ICONS = {
    battle: '⚔️', elite: '💀', rest: '🔥', shop: '🛒',
    event: '❓', treasure: '🎁', boss: '🗼'
  };
  var NODE_LABELS = {
    battle: 'Battle', elite: 'Elite', rest: 'Rest', shop: 'Shop',
    event: 'Event', treasure: 'Treasure', boss: 'BOSS'
  };

  function pickType(rand, floor) {
    if (floor === 1) return 'battle';
    if (floor === 5) return rand() < 0.6 ? 'treasure' : 'rest';
    if (floor === 8) return rand() < 0.55 ? 'rest' : 'shop';
    var r = rand();
    if (floor >= 4 && r < 0.14) return 'elite';
    if (r < 0.52) return 'battle';
    if (r < 0.66) return 'event';
    if (r < 0.78) return 'rest';
    if (r < 0.9) return 'shop';
    return 'treasure';
  }

  /* Build the map with the run's seeded rand() so a seed always climbs
     the same tower. Returns { nodes, byId }. */
  function generateMap(rand) {
    var nodes = [];
    var byId = {};
    var floors = [];
    var id = 0;
    for (var floor = 1; floor <= 9; floor++) {
      var row = [];
      var count = floor === 9 ? 1 : (floor === 1 ? 3 : 2 + Math.floor(rand() * 3)); // 2..4
      for (var i = 0; i < count; i++) {
        var x = count === 1 ? 0.5 : 0.14 + (0.72 * i) / (count - 1) + (rand() - 0.5) * 0.07;
        var node = {
          id: id++, floor: floor, x: Math.max(0.06, Math.min(0.94, x)),
          type: floor === 9 ? 'boss' : pickType(rand, floor),
          next: [], visited: false
        };
        row.push(node); nodes.push(node); byId[node.id] = node;
      }
      floors.push(row);
    }
    // Wire edges upward: each node links to its nearest neighbours above,
    // and every upper node is guaranteed at least one incoming edge.
    for (var f = 0; f < floors.length - 1; f++) {
      var lower = floors[f], upper = floors[f + 1];
      lower.forEach(function (node) {
        var sorted = upper.slice().sort(function (a, b) {
          return Math.abs(a.x - node.x) - Math.abs(b.x - node.x);
        });
        node.next.push(sorted[0].id);
        if (sorted[1] && rand() < 0.55) node.next.push(sorted[1].id);
      });
      upper.forEach(function (up) {
        var hasIncoming = lower.some(function (n) { return n.next.indexOf(up.id) !== -1; });
        if (!hasIncoming) {
          var nearest = lower.slice().sort(function (a, b) {
            return Math.abs(a.x - up.x) - Math.abs(b.x - up.x);
          })[0];
          nearest.next.push(up.id);
        }
      });
    }
    return { nodes: nodes, byId: byId, floors: floors };
  }

  /* Which nodes the keeper may step to right now. */
  function availableNodes(map, currentId) {
    if (currentId === null || currentId === undefined) {
      return map.floors[0].map(function (n) { return n.id; });
    }
    return map.byId[currentId].next.slice();
  }

  window.EL = window.EL || {};
  window.EL.NODE_ICONS = NODE_ICONS;
  window.EL.NODE_LABELS = NODE_LABELS;
  window.EL.generateMap = generateMap;
  window.EL.availableNodes = availableNodes;
})();
