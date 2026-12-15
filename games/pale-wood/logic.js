/*
 * The Pale Wood — game rules (The Ebb-Tide and Zombies).
 *
 * Pure logic only: no DOM. game.js draws the state; Node tests load this file with require().
 *
 * The dead stand among the pale trees, all facing the same way. They never walk, but every few
 * turns they all turn together (north, east, south, west, and round again). Each one sees in a
 * straight line until a tree or another of the dead blocks the view. Gather the schooner's lost
 * log pages and get back to the boat without ending a turn where the dead can see you.
 * The boat is always safe: you can hide in it.
 *
 * Map legend (10 rows of 10 characters):
 *   #  the island's edge / cliffs (blocked)    T  pale tree (blocked, blocks sight)
 *   .  pale grass                              D  one of the dead (blocked, sees in a line)
 *   B  the boat (start, and where you finish)  P  a lost log page
 *
 * Each level sets which way the dead face first ("face": 0 N, 1 E, 2 S, 3 W) and how many
 * turns pass between turns ("every").
 *
 * To add a level: add it to LEVELS, then check it with  node tests/solve-pale-wood.js
 */

var PaleWood = (function () {
  "use strict";

  var SIZE = 10;
  var FACES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  var FACE_NAMES = ["north", "east", "south", "west"];

  var LEVELS = [
    {
      name: "The Landing Stage",
      face: 0,
      every: 4,
      map: [
        "##########",
        "#..T..P..#",
        "#.T...T..#",
        "#...D....#",
        "#.T....T.#",
        "#P...T...#",
        "#..T...D.#",
        "#....T...#",
        "#..B..T..#",
        "##########"
      ]
    },
    {
      name: "The Congregation",
      face: 1,
      every: 3,
      map: [
        "##########",
        "#P..T...P#",
        "#.D...T..#",
        "#..T.D...#",
        "#T.......#",
        "#...T..D.#",
        "#.D...T..#",
        "#..T.....#",
        "#P...B..T#",
        "##########"
      ]
    },
    {
      name: "The Gardener's Grove",
      face: 2,
      every: 3,
      map: [
        "##########",
        "#.P.T.D..#",
        "#D....T.P#",
        "#..T.D...#",
        "#.T...T.D#",
        "#P..D....#",
        "#..T..T..#",
        "#.D...D.T#",
        "#T..B...P#",
        "##########"
      ]
    }
  ];

  var DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  function key(x, y) { return x + "," + y; }

  function tile(state, x, y) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return "#";
    return state.terrain[y][x];
  }

  // Which way the dead face after `turn` turns.
  function facing(state, turn) {
    return (state.face0 + Math.floor(turn / state.every)) % 4;
  }

  // Turns left before the dead turn again (1 = they turn after your next move).
  function turnsUntilTurn(state) {
    return state.every - (state.turn % state.every);
  }

  function seenSquares(state, turn) {
    var f = FACES[facing(state, turn)];
    var seen = {};
    state.dead.forEach(function (d) {
      var x = d.x + f[0];
      var y = d.y + f[1];
      while (tile(state, x, y) === ".") {
        seen[key(x, y)] = true;
        x += f[0];
        y += f[1];
      }
    });
    return seen;
  }

  function loadLevel(index) {
    var level = LEVELS[index];
    var state = {
      level: index,
      name: level.name,
      face0: level.face,
      every: level.every,
      turn: 0,
      moves: 0,
      terrain: [],
      dead: [],
      pages: {},
      pagesTotal: 0,
      jim: null,
      boat: null,
      status: "playing",
      events: []
    };
    for (var y = 0; y < SIZE; y++) {
      var out = [];
      for (var x = 0; x < SIZE; x++) {
        var c = level.map[y][x];
        if (c === "B") { state.jim = { x: x, y: y }; state.boat = { x: x, y: y }; c = "."; }
        else if (c === "P") { state.pages[key(x, y)] = true; state.pagesTotal++; c = "."; }
        else if (c === "D") state.dead.push({ x: x, y: y });
        out.push(c);
      }
      state.terrain.push(out);
    }
    return state;
  }

  function pagesLeft(state) {
    return Object.keys(state.pages).length;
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
      if (tile(state, nx, ny) !== ".") return state;
    }
    var s = {
      level: state.level, name: state.name, face0: state.face0, every: state.every,
      turn: state.turn + 1, moves: state.moves + 1, terrain: state.terrain, dead: state.dead,
      pages: Object.assign({}, state.pages), pagesTotal: state.pagesTotal,
      jim: { x: nx, y: ny }, boat: state.boat, status: "playing", events: []
    };
    var k = key(nx, ny);
    if (s.pages[k]) {
      delete s.pages[k];
      s.events.push("page");
    }
    if (facing(s, s.turn) !== facing(state, state.turn)) s.events.push("turn");
    if (nx === s.boat.x && ny === s.boat.y && pagesLeft(s) === 0) {
      s.status = "won";
      s.events.push("boat");
      return s;
    }
    var inBoat = nx === s.boat.x && ny === s.boat.y; // you can hide in the boat
    if (!inBoat && seenSquares(s, s.turn)[k]) {
      s.status = "lost";
      s.events.push("seen");
    }
    return s;
  }

  return {
    SIZE: SIZE,
    FACES: FACES,
    FACE_NAMES: FACE_NAMES,
    LEVELS: LEVELS,
    loadLevel: loadLevel,
    step: step,
    facing: function (state) { return facing(state, state.turn); },
    turnsUntilTurn: turnsUntilTurn,
    seenSquares: function (state) { return seenSquares(state, state.turn); },
    pagesLeft: pagesLeft,
    key: key
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = PaleWood;
