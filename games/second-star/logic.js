/*
 * Second Star: Memory Jumps — game rules.
 *
 * Pure logic only: no DOM, no canvas, no storage. game.js draws the state and
 * feeds player actions into step(). Node tests load this same file via require().
 *
 * Wendy flies between the floating islands of the Never. A jump goes N, S, E or W
 * and lands on the NEAREST island in that direction. Every jump costs one memory.
 * Lovely thoughts give memories back. Pick up every Lost Boy, then land on the
 * second star. Run out of memories first, or meet the Crocodile, and you lose.
 *
 * Map legend (each level is 9 rows of 9 characters):
 *   .  the void (you fly over it, you can't stop on it)
 *   o  floating island          W  Wendy starts here (an island)
 *   *  the second star (island) L  Lost Boy waiting on an island
 *   t  lovely thought on an island (+THOUGHT memories)
 *   m  void-mermaid: you can't fly past her, so that jump is not allowed
 * The Crocodile is not in the map: `croc` is the list of squares it swims along,
 * back and forth, one square after each of Wendy's jumps.
 *
 * To add a level: add an object to LEVELS below, then check it can be won with
 *   node tests/solve-second-star.js <level number>
 */

var SecondStar = (function () {
  "use strict";

  var SIZE = 9;
  var THOUGHT = 3;

  var LEVELS = [
    {
      name: "Over New London",
      memories: 6,
      croc: null,
      map: [
        ".........",
        ".W...o...",
        ".........",
        ".o...L.o.",
        ".........",
        ".t...o.*.",
        ".........",
        ".o.....o.",
        "........."
      ]
    },
    {
      name: "The Floating Islands",
      memories: 7,
      croc: null,
      map: [
        "o...o...L",
        ".........",
        "W.m.o.t.o",
        ".........",
        "o...L...o",
        "....m....",
        "t.o.o...*",
        ".........",
        "o.......o"
      ]
    },
    {
      name: "Crocodile Waters",
      memories: 9,
      croc: [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4]],
      map: [
        "W...o...L",
        ".........",
        "o.t.o...o",
        "....m....",
        "o.o.o.o.o",
        ".........",
        "L...o.t.o",
        "......m..",
        "o...o...*"
      ]
    }
  ];

  var DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  function key(x, y) {
    return x + "," + y;
  }

  function loadLevel(index) {
    var lvl = LEVELS[index];
    var s = {
      level: index,
      name: lvl.name,
      islands: {},
      thoughts: {},
      boys: {},
      mermaids: {},
      boysLeft: 0,
      boysSaved: 0,
      wendy: null,
      star: null,
      memories: lvl.memories,
      jumps: 0,
      crocPath: lvl.croc,
      crocIndex: 0,
      crocDir: 1,
      croc: lvl.croc ? { x: lvl.croc[0][0], y: lvl.croc[0][1] } : null,
      status: "playing",
      events: [],
      score: 0
    };
    for (var y = 0; y < SIZE; y++) {
      for (var x = 0; x < SIZE; x++) {
        var c = lvl.map[y][x];
        var k = key(x, y);
        if (c === "m") s.mermaids[k] = true;
        if (c === "." || c === "m") continue;
        s.islands[k] = true;
        if (c === "W") s.wendy = { x: x, y: y };
        if (c === "*") s.star = { x: x, y: y };
        if (c === "t") s.thoughts[k] = true;
        if (c === "L") {
          s.boys[k] = true;
          s.boysLeft++;
        }
      }
    }
    return s;
  }

  function clone(s) {
    var c = {};
    for (var k in s) c[k] = s[k];
    c.thoughts = Object.assign({}, s.thoughts);
    c.boys = Object.assign({}, s.boys);
    c.wendy = { x: s.wendy.x, y: s.wendy.y };
    c.croc = s.croc ? { x: s.croc.x, y: s.croc.y } : null;
    c.events = [];
    return c;
  }

  // Where a jump in direction dir would land, or null if there is no island
  // that way (or a void-mermaid is in the way).
  function landing(s, dir) {
    var d = DIRS[dir];
    if (!d) return null;
    var x = s.wendy.x + d[0];
    var y = s.wendy.y + d[1];
    while (x >= 0 && y >= 0 && x < SIZE && y < SIZE) {
      var k = key(x, y);
      if (s.mermaids[k]) return null;
      if (s.islands[k]) return { x: x, y: y };
      x += d[0];
      y += d[1];
    }
    return null;
  }

  function crocAt(s, x, y) {
    return !!s.croc && s.croc.x === x && s.croc.y === y;
  }

  function moveCroc(s) {
    if (!s.crocPath || s.crocPath.length < 2) return;
    var i = s.crocIndex + s.crocDir;
    if (i < 0 || i >= s.crocPath.length) {
      s.crocDir = -s.crocDir;
      i = s.crocIndex + s.crocDir;
    }
    s.crocIndex = i;
    s.croc = { x: s.crocPath[i][0], y: s.crocPath[i][1] };
  }

  function finalScore(s) {
    return s.boysSaved * 50 + s.memories * 10 + 100;
  }

  // Returns a NEW state, or the SAME state object if the jump is not allowed.
  function step(state, dir) {
    if (state.status !== "playing") return state;
    var to = landing(state, dir);
    if (!to) return state;

    var s = clone(state);
    s.wendy = to;
    s.jumps++;
    s.memories--;
    s.events.push("jump");
    var k = key(to.x, to.y);

    if (crocAt(s, to.x, to.y)) {
      s.status = "lost";
      s.events.push("croc");
      return s;
    }
    if (s.thoughts[k]) {
      delete s.thoughts[k];
      s.memories += THOUGHT;
      s.events.push("thought");
    }
    if (s.boys[k]) {
      delete s.boys[k];
      s.boysLeft--;
      s.boysSaved++;
      s.events.push("boy");
    }
    if (s.star && to.x === s.star.x && to.y === s.star.y) {
      if (s.boysLeft === 0) {
        s.status = "won";
        s.events.push("won");
        s.score = finalScore(s);
        return s;
      }
      s.events.push("starClosed");
    }

    moveCroc(s);
    if (crocAt(s, s.wendy.x, s.wendy.y)) {
      s.status = "lost";
      s.events.push("croc");
      return s;
    }
    if (s.memories <= 0) {
      s.status = "lost";
      s.events.push("forgot");
    }
    return s;
  }

  return {
    SIZE: SIZE,
    THOUGHT: THOUGHT,
    LEVELS: LEVELS,
    loadLevel: loadLevel,
    landing: landing,
    step: step
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = SecondStar;
