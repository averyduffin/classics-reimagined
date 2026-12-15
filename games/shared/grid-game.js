/*
 * Shared screens, input and best score for the turn-based grid games (Swamp Run, The Pale Wood).
 *
 * A game page loads its logic.js, then this file, then its own game.js, which calls
 *   GridGame.start({ logic, title, bestKey, drawBoard, statusText, eventText, ... })
 *
 * The logic object must have SIZE, LEVELS, loadLevel(i) and step(state, action), and states
 * must have level, moves, status ("playing" | "won" | "lost") and events.
 *
 * The board is drawn in 2D on #board. If a 3D view attaches itself (see board3d.js), it draws
 * the board instead and #board only shows the text overlays on top.
 */
var GridGame = (function () {
  "use strict";

  var VIEW = 480;
  var api = { start: start, attach3D: null };

  function start(opts) {
    var L = opts.logic;
    var CELL = VIEW / L.SIZE;

    var canvas = document.getElementById("board");
    var ctx = canvas.getContext("2d");
    var statusEl = document.getElementById("status");
    var primaryBtn = document.getElementById("primary");
    var bestEl = document.getElementById("best");
    var wrap = document.querySelector(".game-wrap");
    var moveButtons = document.querySelectorAll(".controls [data-action]");
    var howto = document.getElementById("howto");
    var howtoPlay = document.getElementById("howto-play");
    var howtoOpen = document.getElementById("howto-open");

    var screen = "title"; // "title" | "playing" | "levelWon" | "lost" | "gameWon"
    var state = L.loadLevel(0);
    var movesBefore = 0; // moves used on levels already cleared
    var view3d = null;

    function loadBest() {
      try { return Number(window.localStorage.getItem(opts.bestKey)) || 0; } catch (e) { return 0; }
    }
    function saveBest(n) {
      try { window.localStorage.setItem(opts.bestKey, String(n)); } catch (e) { /* file:// may forbid it */ }
    }
    var best = loadBest(); // fewest total moves for a full win; 0 = none yet

    function setupCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = VIEW * dpr;
      canvas.height = VIEW * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function overlay(title, lines) {
      ctx.fillStyle = "rgba(10, 10, 14, 0.72)";
      ctx.fillRect(0, 0, VIEW, VIEW);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = opts.titleColor || "#ffd54f";
      ctx.font = "bold 30px Georgia, 'Times New Roman', serif";
      ctx.fillText(title, VIEW / 2, VIEW / 2 - 20 - lines.length * 13);
      ctx.fillStyle = "#fdf6e3";
      ctx.font = "18px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      lines.forEach(function (line, i) {
        ctx.fillText(line, VIEW / 2, VIEW / 2 + 20 + i * 26 - lines.length * 13);
      });
    }

    function draw() {
      ctx.clearRect(0, 0, VIEW, VIEW);
      if (view3d) view3d.update(state, screen);
      else opts.drawBoard(ctx, state, CELL);
      var total = movesBefore + state.moves;
      if (screen === "title") overlay(opts.title, opts.titleLines.concat(["", "Press Enter or Start"]));
      else if (screen === "levelWon") overlay("Level " + (state.level + 1) + " cleared!", ["Moves so far: " + total, "", "Press Enter for the next level"]);
      else if (screen === "lost") overlay(opts.lostTitle(state), ["", "Press R or Retry Level"]);
      else if (screen === "gameWon") overlay(opts.wonTitle, ["Total moves: " + total, "Best (fewest): " + best, "", "Press Enter to play again"]);
    }

    function updateUI(message) {
      statusEl.textContent = message || ("Level " + (state.level + 1) + " of " + L.LEVELS.length +
        " (" + state.name + ") · Moves " + state.moves + " · " + opts.statusText(state));
      if (bestEl) bestEl.textContent = best ? String(best) : "none yet";
      var playing = screen === "playing";
      for (var i = 0; i < moveButtons.length; i++) moveButtons[i].disabled = !playing;
      primaryBtn.textContent = { title: "Start", playing: "Retry Level", levelWon: "Next Level", lost: "Retry Level", gameWon: "Play Again" }[screen];
      if (opts.afterUpdate) opts.afterUpdate(state, screen);
    }

    function startLevel(index, message) {
      state = L.loadLevel(index);
      screen = "playing";
      draw();
      updateUI(message || "Level " + (index + 1) + ": " + state.name + ". " + opts.levelHint(state));
    }
    function newGame() { movesBefore = 0; startLevel(0); }
    function retry() { startLevel(state.level, "Try again: level " + (state.level + 1) + "."); }
    function nextLevel() { movesBefore += state.moves; startLevel(state.level + 1); }

    function primary() {
      if (screen === "title" || screen === "gameWon") newGame();
      else if (screen === "levelWon") nextLevel();
      else retry();
      canvas.focus();
    }

    function act(action) {
      if (screen !== "playing") return;
      var next = L.step(state, action);
      if (next === state) return;
      state = next;
      if (window.GameSound) GameSound.react(state);
      var message = opts.eventText(state) || "";
      if (state.status === "lost") {
        screen = "lost";
        message = opts.lostText(state) + " Press R or Retry Level.";
      } else if (state.status === "won") {
        var total = movesBefore + state.moves;
        if (state.level + 1 < L.LEVELS.length) {
          screen = "levelWon";
          message = "Level " + (state.level + 1) + " cleared in " + state.moves + " moves! Press Enter for the next level.";
        } else {
          movesBefore = total;
          state.moves = 0;
          if (!best || total < best) { best = total; saveBest(best); }
          screen = "gameWon";
          message = opts.wonText + " Total moves " + total + ". Best " + best + ".";
        }
      }
      draw();
      updateUI(message);
    }

    // ---------- input ----------
    var KEYS = {
      ArrowUp: "N", ArrowDown: "S", ArrowLeft: "W", ArrowRight: "E",
      w: "N", s: "S", a: "W", d: "E", W: "N", S: "S", A: "W", D: "E", " ": "wait", ".": "wait"
    };

    document.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (!wrap.contains(document.activeElement)) return;
      if (!howto.hidden) return;
      if (document.activeElement.tagName === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;
      var action = KEYS[e.key];
      if (action) { e.preventDefault(); act(action); }
      else if (e.key === "Enter") { e.preventDefault(); if (screen !== "playing") primary(); }
      else if (e.key === "r" || e.key === "R") { e.preventDefault(); if (screen === "playing" || screen === "lost") retry(); }
    });

    for (var i = 0; i < moveButtons.length; i++) {
      moveButtons[i].addEventListener("click", function (e) { act(e.currentTarget.getAttribute("data-action")); });
    }
    primaryBtn.addEventListener("click", primary);

    // Tap the board: step one square toward where you tapped (tap Jim himself to wait).
    canvas.addEventListener("click", function (e) {
      canvas.focus();
      if (screen !== "playing") { primary(); return; }
      var cell = view3d && view3d.pick ? view3d.pick(e.clientX, e.clientY) : null;
      if (!cell) {
        var r = canvas.getBoundingClientRect();
        cell = { x: Math.floor((e.clientX - r.left) / r.width * L.SIZE), y: Math.floor((e.clientY - r.top) / r.height * L.SIZE) };
      }
      var dx = cell.x - state.jim.x;
      var dy = cell.y - state.jim.y;
      if (dx === 0 && dy === 0) act("wait");
      else if (Math.abs(dx) >= Math.abs(dy)) act(dx > 0 ? "E" : "W");
      else act(dy > 0 ? "S" : "N");
    });

    howtoPlay.addEventListener("click", function () {
      howto.hidden = true;
      if (screen === "title") newGame();
      canvas.focus();
    });
    howtoOpen.addEventListener("click", function () {
      howto.hidden = false;
      howtoPlay.focus();
    });

    window.addEventListener("resize", setupCanvas);

    // A 3D view (board3d.js) calls this once it has WebGL running.
    api.attach3D = function (view) {
      view3d = view;
      wrap.classList.add("has-3d");
      draw();
    };
    api.state = function () { return state; };
    api.screen = function () { return screen; };

    setupCanvas();
    updateUI("Read how to play, then press Play.");
    howtoPlay.focus();
  }

  return api;
})();
