/*
 * Swamp Run: The Road to St. Augustine — game rules (Kidnapped and Zombies).
 *
 * Pure logic only: no DOM. game.js draws the state; Node tests load this file with require().
 *
 * Jim and Rory are running through the Georgia swamps. Hunters walk fixed patrols with a
 * lantern that lights the 3 squares in front of them. Every step, the Black Rot climbs a little;
 * a freely given cup pushes it back down. Reach the town gate.
 *
 * Map legend (10 rows of 10 characters):
 *   ~  deep water (blocked)     T  cypress tree (blocked, stops lantern light)
 *   .  mud                      "  reeds (hunters' lanterns can't see you here)
 *   J  start                    G  St. Augustine's gate (goal)
 *   U  a freely given cup (the Rot goes back to 0)
 * Hunters are listed separately: each walks its path forward, then back, one square per turn,
 * and looks toward the square it will step into next.
 *
 * To add a level: add it to LEVELS, then check it can be won with  node tests/solve-swamp-run.js
 */

var SwampRun = (function () {
  "use strict";

  var SIZE = 10;
  var SIGHT = 3;

  var LEVELS = [
    {
      name: "The Wreck",
      rotMax: 18,
      map: [
        "~~~~~~~~~~",
        "~J..~~...~",
        "~.T.\"\"..T~",
        "~...\"\"...~",
        "~~~.TT.~~~",
        "~.......\"~",
        "~.T~~~..\"~",
        "~.\"\"\"..T.~",
        "~...T...G~",
        "~~~~~~~~~~"
      ],
      hunters: [
        { path: [[1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]] }
      ]
    },
    {
      name: "The Long Marsh",
      rotMax: 16,
      map: [
        "~~~~~~~~~~",
        "~J.\"...T.~",
        "~..\"T....~",
        "~~.\"..~~.~",
        "~.....~U.~",
        "~.T~\"\"...~",
        "~..~\"\"T..~",
        "~.....\"\".~",
        "~T..~..\"G~",
        "~~~~~~~~~~"
      ],
      hunters: [
        { path: [[4, 1], [5, 1], [6, 1], [6, 2], [7, 2], [8, 2]] },
        { path: [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4]] },
        { path: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]] }
      ]
    },
    {
      name: "The Gate Road",
      rotMax: 14,
      map: [
        "~~~~~~~~~~",
        "~G..T..\"\"~",
        "~...~..\"\"~",
        "~.T.~~..T~",
        "~\"\"....U.~",
        "~\"\"~T~...~",
        "~....~.T.~",
        "~.T....\"\"~",
        "~...~~.\"J~",
        "~~~~~~~~~~"
      ],
      hunters: [
        { path: [[1, 3], [1, 2], [2, 2], [3, 2], [3, 3], [3, 4], [4, 4], [5, 4], [6, 4]] },
        { path: [[1, 6], [2, 6], [3, 6], [4, 6], [4, 7], [5, 7], [6, 7]] },
        { path: [[6, 1], [6, 2], [6, 3], [7, 3]] }
      ]
    }
  ];

  var DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  function key(x, y) { return x + "," + y; }

  function terrainAt(state, x, y) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return "~";
    return state.terrain[y][x];
  }

  function walkable(state, x, y) {
    var t = terrainAt(state, x, y);
    return t !== "~" && t !== "T";
  }

  // Where hunter h stands at its patrol step i (forward, then back: 0 1 2 .. n-1 n-2 .. 1 0 1 ..).
  function patrolIndex(len, i) {
    if (len === 1) return 0;
    var period = 2 * (len - 1);
    var k = i % period;
    return k < len ? k : period - k;
  }

  function hunterAt(path, t) {
    var p = path[patrolIndex(path.length, t)];
    return { x: p[0], y: p[1] };
  }

  // A hunter looks toward the square it will step into next.
  function hunterFacing(path, t) {
    var a = hunterAt(path, t);
    var b = hunterAt(path, t + 1);
    var dx = Math.sign(b.x - a.x);
    var dy = Math.sign(b.y - a.y);
    if (dx === 0 && dy === 0) return { dx: 0, dy: 1 };
    return { dx: dx, dy: dy };
  }

  // Squares lit by hunters' lanterns at turn t (trees stop the light; water does not).
  function litSquares(state, t) {
    var lit = {};
    state.hunters.forEach(function (h) {
      var at = hunterAt(h.path, t);
      var f = hunterFacing(h.path, t);
      for (var i = 1; i <= SIGHT; i++) {
        var x = at.x + f.dx * i;
        var y = at.y + f.dy * i;
        var g = terrainAt(state, x, y);
        if (g === "T" || x < 0 || y < 0 || x >= SIZE || y >= SIZE) break;
        lit[key(x, y)] = true;
      }
    });
    return lit;
  }

  function hunters(state) {
    return state.hunters.map(function (h) {
      var at = hunterAt(h.path, state.turn);
      var f = hunterFacing(h.path, state.turn);
      return { x: at.x, y: at.y, dx: f.dx, dy: f.dy };
    });
  }

  function loadLevel(index) {
    var level = LEVELS[index];
    var state = {
      level: index,
      name: level.name,
      rotMax: level.rotMax,
      rot: 0,
      turn: 0,
      moves: 0,
      terrain: [],
      cups: {},
      hunters: level.hunters.map(function (h) { return { path: h.path }; }),
      jim: null,
      gate: null,
      status: "playing",
      events: []
    };
    for (var y = 0; y < SIZE; y++) {
      var row = level.map[y];
      var out = [];
      for (var x = 0; x < SIZE; x++) {
        var c = row[x];
        if (c === "J") { state.jim = { x: x, y: y }; c = "."; }
        else if (c === "G") { state.gate = { x: x, y: y }; c = "."; }
        else if (c === "U") { state.cups[key(x, y)] = true; c = "."; }
        out.push(c);
      }
      state.terrain.push(out);
    }
    return state;
  }

  function caught(state) {
    var j = state.jim;
    var hs = hunters(state);
    for (var i = 0; i < hs.length; i++) if (hs[i].x === j.x && hs[i].y === j.y) return true;
    if (terrainAt(state, j.x, j.y) === "\"") return false;
    return !!litSquares(state, state.turn)[key(j.x, j.y)];
  }

  // action: "N" | "S" | "E" | "W" | "wait". Returns a new state, or the same state if nothing happens.
  function step(state, action) {
    if (state.status !== "playing") return state;
    var nx = state.jim.x;
    var ny = state.jim.y;
    if (action !== "wait") {
      var d = DIRS[action];
      if (!d) return state;
      nx += d[0];
      ny += d[1];
      if (!walkable(state, nx, ny)) return state;
    }
    var s = {
      level: state.level, name: state.name, rotMax: state.rotMax, rot: state.rot + 1,
      turn: state.turn, moves: state.moves + 1, terrain: state.terrain,
      cups: Object.assign({}, state.cups), hunters: state.hunters,
      jim: { x: nx, y: ny }, gate: state.gate, status: "playing", events: []
    };
    // Walking straight into a hunter.
    var before = hunters(state);
    for (var i = 0; i < before.length; i++) {
      if (before[i].x === nx && before[i].y === ny) {
        s.status = "lost";
        s.events.push("caught");
        return s;
      }
    }
    var k = key(nx, ny);
    if (s.cups[k]) {
      delete s.cups[k];
      s.rot = 0;
      s.events.push("cup");
    }
    if (nx === s.gate.x && ny === s.gate.y) {
      s.status = "won";
      s.events.push("gate");
      return s;
    }
    s.turn = state.turn + 1;
    if (caught(s)) {
      s.status = "lost";
      s.events.push("caught");
    } else if (s.rot >= s.rotMax) {
      s.status = "lost";
      s.events.push("rot");
    } else if (terrainAt(s, nx, ny) === "\"" && litSquares(s, s.turn)[k]) {
      s.events.push("hidden");
    }
    return s;
  }

  return {
    SIZE: SIZE,
    SIGHT: SIGHT,
    LEVELS: LEVELS,
    loadLevel: loadLevel,
    step: step,
    hunters: hunters,
    litSquares: function (state) { return litSquares(state, state.turn); },
    patrolIndex: patrolIndex,
    key: key
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = SwampRun;
