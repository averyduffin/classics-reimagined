/*
 * Zombie Island: The Hunt for Flint's Treasure — game rules.
 *
 * Pure logic only: no DOM, no canvas, no storage. game.js draws the state and
 * feeds player actions into step(). Node tests load this same file via require().
 *
 * Map legend (each level is 12 rows of 12 characters):
 *   ~  sea (blocked)          T  palm tree (blocked)    R  rock (blocked)
 *   .  sand                   B  jolly-boat (Jim starts and must finish here)
 *   X  Flint's treasure chest $  piece of eight (coin)  C  Ben Gunn's cheese
 *   Z  zombie pirate (stands on sand)
 *
 * To add a level: add an object to LEVELS below, then check it can be won with
 *   node tests/solve.js <level number>
 */

var ZombieIsland = (function () {
  "use strict";

  var SIZE = 12;

  var LEVELS = [
    {
      name: "The Landing",
      par: 25,
      map: [
        "~~~~~~~~~~~~",
        "~..........~",
        "~.T..$...T.~",
        "~....RR....~",
        "~.$......Z.~",
        "~..T....T..~",
        "~.....$....~",
        "~.R..T...R.~",
        "~...$....X.~",
        "~.Z...T....~",
        "~....B.C...~",
        "~~~~~~~~~~~~"
      ]
    },
    {
      name: "Skeleton Island",
      par: 50,
      map: [
        "~~~~~~~~~~~~",
        "~.Z....T..X~",
        "~..T.$..R..~",
        "~.R....T...~",
        "~...TT...$.~",
        "~.$.....Z..~",
        "~..R..T....~",
        "~....$..TR.~",
        "~.T.....C..~",
        "~...R..T...~",
        "~B.......Z.~",
        "~~~~~~~~~~~~"
      ]
    },
    {
      name: "Flint's Stockade",
      par: 30,
      map: [
        "~~~~~~~~~~~~",
        "~Z...T....Z~",
        "~..$...R...~",
        "~.T..RR..T.~",
        "~...T.X.T..~",
        "~.$.R...R$.~",
        "~Z..T...T..~",
        "~....T.T...~",
        "~.R..$...R.~",
        "~..T..C.T..~",
        "~Z....B...Z~",
        "~~~~~~~~~~~~"
      ]
    }
  ];

  var DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  function key(x, y) {
    return x + "," + y;
  }

  // Build the starting state for a level (0-based index).
  function loadLevel(index) {
    var level = LEVELS[index];
    var terrain = [];
    var state = {
      level: index,
      name: level.name,
      par: level.par,
      terrain: terrain,
      boat: null,
      jim: null,
      zombies: [],
      bones: {},
      coins: {},
      chest: null,
      cheese: null,
      hasChest: false,
      cheeseHeld: 0,
      frozen: false,
      coinsTaken: 0,
      moves: 0,
      score: 0,
      status: "playing",
      events: []
    };
    for (var y = 0; y < SIZE; y++) {
      var row = level.map[y];
      if (!row || row.length !== SIZE) {
        throw new Error("Level " + (index + 1) + " row " + y + " must be " + SIZE + " characters");
      }
      var cells = [];
      for (var x = 0; x < SIZE; x++) {
        var ch = row.charAt(x);
        var ground = ".";
        if (ch === "~" || ch === "T" || ch === "R") ground = ch;
        else if (ch === "B") { ground = "B"; state.boat = { x: x, y: y }; state.jim = { x: x, y: y }; }
        else if (ch === "X") state.chest = { x: x, y: y };
        else if (ch === "$") state.coins[key(x, y)] = true;
        else if (ch === "C") state.cheese = { x: x, y: y };
        else if (ch === "Z") state.zombies.push({ x: x, y: y });
        else if (ch !== ".") throw new Error("Unknown map character '" + ch + "' in level " + (index + 1));
        cells.push(ground);
      }
      terrain.push(cells);
    }
    if (!state.boat) throw new Error("Level " + (index + 1) + " has no boat (B)");
    if (!state.chest) throw new Error("Level " + (index + 1) + " has no chest (X)");
    return state;
  }

  function inBounds(x, y) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  }

  // Sea, trees, rocks and bone piles block everyone.
  function isBlocked(state, x, y) {
    if (!inBounds(x, y)) return true;
    var g = state.terrain[y][x];
    return g === "~" || g === "T" || g === "R" || state.bones[key(x, y)] === true;
  }

  function zombieAt(state, x, y) {
    for (var i = 0; i < state.zombies.length; i++) {
      if (state.zombies[i].x === x && state.zombies[i].y === y) return true;
    }
    return false;
  }

  function copyState(s) {
    return {
      level: s.level,
      name: s.name,
      par: s.par,
      terrain: s.terrain, // never changes, safe to share
      boat: s.boat,
      jim: { x: s.jim.x, y: s.jim.y },
      zombies: s.zombies.map(function (z) { return { x: z.x, y: z.y }; }),
      bones: Object.assign({}, s.bones),
      coins: Object.assign({}, s.coins),
      chest: s.chest,
      cheese: s.cheese,
      hasChest: s.hasChest,
      cheeseHeld: s.cheeseHeld,
      frozen: s.frozen,
      coinsTaken: s.coinsTaken,
      moves: s.moves,
      score: s.score,
      status: s.status,
      events: []
    };
  }

  // Where one zombie wants to go: along the longer axis first, then the other,
  // otherwise stay put. Ties go horizontal first.
  function zombieTarget(state, z) {
    var dx = state.jim.x - z.x;
    var dy = state.jim.y - z.y;
    var sx = dx === 0 ? 0 : dx > 0 ? 1 : -1;
    var sy = dy === 0 ? 0 : dy > 0 ? 1 : -1;
    var tries = Math.abs(dx) >= Math.abs(dy)
      ? [[sx, 0], [0, sy]]
      : [[0, sy], [sx, 0]];
    for (var i = 0; i < tries.length; i++) {
      var t = tries[i];
      if (t[0] === 0 && t[1] === 0) continue;
      var nx = z.x + t[0];
      var ny = z.y + t[1];
      if (!isBlocked(state, nx, ny)) return { x: nx, y: ny };
    }
    return { x: z.x, y: z.y };
  }

  function moveZombies(s) {
    var targets = s.zombies.map(function (z) { return zombieTarget(s, z); });
    var counts = {};
    targets.forEach(function (t) {
      var k = key(t.x, t.y);
      counts[k] = (counts[k] || 0) + 1;
    });
    var survivors = [];
    targets.forEach(function (t) {
      var k = key(t.x, t.y);
      if (counts[k] > 1) {
        if (!s.bones[k]) s.events.push("crash");
        s.bones[k] = true;
      } else {
        survivors.push(t);
      }
    });
    s.zombies = survivors;
  }

  function levelBonus(s) {
    return 100 + Math.max(0, s.par - s.moves) * 5;
  }

  /*
   * Apply one player action and return a NEW state (the old one is untouched).
   * Actions: "N", "S", "E", "W", "wait", "hold".
   * A blocked move, or "hold" with no cheese, returns the same state object:
   * no turn passes.
   */
  function step(state, action) {
    if (state.status !== "playing") return state;

    if (action === "hold") {
      if (state.cheeseHeld < 1 || state.frozen) return state;
      var h = copyState(state);
      h.cheeseHeld -= 1;
      h.frozen = true;
      h.events.push("hold");
      return h;
    }

    var nx = state.jim.x;
    var ny = state.jim.y;
    if (action !== "wait") {
      var d = DIRS[action];
      if (!d) return state;
      nx += d[0];
      ny += d[1];
      if (isBlocked(state, nx, ny)) return state;
    }

    var s = copyState(state);
    s.moves += 1;
    s.jim = { x: nx, y: ny };

    if (zombieAt(s, nx, ny)) {
      s.status = "lost";
      s.events.push("lost");
      return s;
    }

    var k = key(nx, ny);
    if (s.coins[k]) {
      delete s.coins[k];
      s.coinsTaken += 1;
      s.score += 10;
      s.events.push("coin");
    }
    if (s.chest && !s.hasChest && s.chest.x === nx && s.chest.y === ny) {
      s.hasChest = true;
      s.chest = null;
      s.events.push("chest");
    }
    if (s.cheese && s.cheese.x === nx && s.cheese.y === ny) {
      s.cheese = null;
      s.cheeseHeld += 1;
      s.events.push("cheese");
    }
    if (s.hasChest && nx === s.boat.x && ny === s.boat.y) {
      s.score += levelBonus(s);
      s.status = "won";
      s.events.push("won");
      return s;
    }

    if (s.frozen) {
      s.frozen = false;
    } else {
      moveZombies(s);
    }

    // Caught, or two zombies crashed together right on top of Jim.
    if (zombieAt(s, s.jim.x, s.jim.y) || s.bones[key(s.jim.x, s.jim.y)]) {
      s.status = "lost";
      s.events.push("lost");
    }
    return s;
  }

  return {
    SIZE: SIZE,
    LEVELS: LEVELS,
    loadLevel: loadLevel,
    step: step,
    isBlocked: isBlocked,
    zombieTarget: zombieTarget
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ZombieIsland;
