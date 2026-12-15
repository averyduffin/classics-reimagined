/*
 * Halcyon Hotel: Don't Forget — game rules.
 *
 * Pure logic only: no DOM, no storage. game.js draws the state and feeds the
 * player's card picks into flip(). Node tests load this same file via require().
 *
 * Wendy climbs the floors of the Halcyon, a stranded star-liner hotel where
 * children forget home. Each floor is a grid of face-down cards: pairs of
 * keepsakes from home. Turn two cards over; if they match, they stay up.
 * If not, the Halcyon makes Wendy forget a little (one "remembering" is lost).
 * Match every pair on all floors to win. Forget everything and you lose the floor.
 *
 * To add a floor: add an object to FLOORS below (pairs * 2 must equal cols * rows,
 * and pairs must not be more than KEEPSAKES.length).
 */

var HalcyonHotel = (function () {
  "use strict";

  // Keepsakes from home. game.js has a picture for each id.
  var KEEPSAKES = [
    { id: "star", name: "Second star" },
    { id: "acorn", name: "Acorn button" },
    { id: "hat", name: "John's top hat" },
    { id: "bear", name: "Michael's teddy" },
    { id: "window", name: "Nursery window" },
    { id: "umbrella", name: "Umbrella" },
    { id: "key", name: "Front-door key" },
    { id: "moon", name: "Moon" },
    { id: "clock", name: "Clock" },
    { id: "candle", name: "Night candle" }
  ];

  var FLOORS = [
    { name: "The Grand Lobby", cols: 4, rows: 3, pairs: 6, remembering: 8 },
    { name: "The Waterslide Deck", cols: 4, rows: 4, pairs: 8, remembering: 10 },
    { name: "The Drowned Ballroom", cols: 5, rows: 4, pairs: 10, remembering: 14 }
  ];

  // Small seeded random number generator (mulberry32), so tests can repeat a deal.
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function deal(pairs, seed) {
    var faces = [];
    for (var i = 0; i < pairs; i++) faces.push(KEEPSAKES[i].id, KEEPSAKES[i].id);
    var rand = rng(seed);
    for (var j = faces.length - 1; j > 0; j--) {
      var k = Math.floor(rand() * (j + 1));
      var t = faces[j];
      faces[j] = faces[k];
      faces[k] = t;
    }
    return faces;
  }

  function loadFloor(index, seed) {
    var f = FLOORS[index];
    var faces = deal(f.pairs, seed);
    return {
      floor: index,
      name: f.name,
      cols: f.cols,
      rows: f.rows,
      cards: faces.map(function (face) {
        return { face: face, up: false, matched: false };
      }),
      open: [],          // indexes of face-up, unmatched cards (0, 1 or 2)
      remembering: f.remembering,
      pairsLeft: f.pairs,
      turns: 0,
      status: "playing", // "playing" | "won" | "lost"
      events: [],
      score: 0
    };
  }

  function clone(s) {
    var c = {};
    for (var k in s) c[k] = s[k];
    c.cards = s.cards.map(function (card) {
      return { face: card.face, up: card.up, matched: card.matched };
    });
    c.open = s.open.slice();
    c.events = [];
    return c;
  }

  // Turn back a wrong pair (game.js calls this after a short pause).
  // Returns the SAME state if there is nothing to turn back.
  function hide(state) {
    if (state.open.length < 2) return state;
    var s = clone(state);
    s.open.forEach(function (i) {
      s.cards[i].up = false;
    });
    s.open = [];
    return s;
  }

  // Turn card i over. Returns a NEW state, or the SAME state if that pick does nothing.
  function flip(state, i) {
    if (state.status !== "playing") return state;
    var card = state.cards[i];
    if (!card || card.matched || card.up) return state;

    // A wrong pair still showing is turned back first.
    var hidden = hide(state);
    var s = hidden === state ? clone(state) : hidden;
    s.cards[i].up = true;
    s.open.push(i);
    s.events.push("flip");
    if (s.open.length < 2) return s;

    s.turns++;
    var a = s.cards[s.open[0]];
    var b = s.cards[s.open[1]];
    if (a.face === b.face) {
      a.matched = b.matched = true;
      s.open = [];
      s.pairsLeft--;
      s.events.push("match");
      if (s.pairsLeft === 0) {
        s.status = "won";
        s.events.push("won");
        s.score = 100 + s.remembering * 10;
      }
    } else {
      s.remembering--;
      s.events.push("miss");
      if (s.remembering <= 0) {
        s.status = "lost";
        s.events.push("lost");
      }
    }
    return s;
  }

  function keepsake(id) {
    for (var i = 0; i < KEEPSAKES.length; i++) if (KEEPSAKES[i].id === id) return KEEPSAKES[i];
    return null;
  }

  return {
    KEEPSAKES: KEEPSAKES,
    FLOORS: FLOORS,
    deal: deal,
    loadFloor: loadFloor,
    flip: flip,
    hide: hide,
    keepsake: keepsake
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = HalcyonHotel;
