/*
 * Second Star — drawing, input, screens and best score.
 * All the rules live in logic.js (the global SecondStar object).
 */
(function () {
  "use strict";

  var SS = window.SecondStar;
  var VIEW = 480;
  var CELL = VIEW / SS.SIZE;
  var BEST_KEY = "secondStar.best";
  var DIRS = ["N", "S", "E", "W"];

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

  // screen: "title" | "playing" | "levelWon" | "lost" | "gameWon"
  var screen = "title";
  var state = SS.loadLevel(0);
  var scoreBefore = 0; // total score from levels already finished
  var view3d = null; // set by view3d.js when WebGL works; then #board only shows the overlays

  // Fixed background stars, so they don't flicker between redraws.
  var sky = [];
  for (var n = 0; n < 70; n++) {
    sky.push([(n * 137.5) % VIEW, (n * 89.3 + (n % 7) * 31) % VIEW, (n % 3) * 0.5 + 0.6]);
  }

  // ---------- storage (file:// may forbid it, so never let it throw) ----------

  function loadBest() {
    try {
      return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(score) {
    try {
      window.localStorage.setItem(BEST_KEY, String(score));
    } catch (e) {
      /* the game still works, it just forgets the best score */
    }
  }

  var best = loadBest();

  // ---------- canvas setup: crisp at any devicePixelRatio ----------

  function setupCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW * dpr;
    canvas.height = VIEW * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // ---------- drawing ----------

  function cx(x) { return x * CELL + CELL / 2; }
  function cy(y) { return y * CELL + CELL / 2; }

  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function starShape(x, y, outer, inner, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? inner : outer;
      var a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawIsland(x, y) {
    var mx = cx(x);
    var my = cy(y);
    // rocky underside
    ctx.fillStyle = "#5d4037";
    ctx.beginPath();
    ctx.moveTo(mx - 20, my + 2);
    ctx.lineTo(mx + 20, my + 2);
    ctx.lineTo(mx + 4, my + 22);
    ctx.lineTo(mx - 6, my + 16);
    ctx.closePath();
    ctx.fill();
    // grassy top
    ctx.beginPath();
    ctx.ellipse(mx, my, 22, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#43a047";
    ctx.fill();
  }

  function drawRing(x, y) {
    ctx.strokeStyle = "rgba(255, 235, 130, 0.9)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(cx(x), cy(y) + 2, 25, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawThought(x, y) {
    var mx = cx(x);
    var my = cy(y) - 12;
    circle(mx, my, 11, "rgba(255, 200, 220, 0.35)");
    ctx.fillStyle = "#ff80ab";
    ctx.beginPath();
    ctx.moveTo(mx, my + 7);
    ctx.bezierCurveTo(mx - 12, my - 2, mx - 6, my - 10, mx, my - 4);
    ctx.bezierCurveTo(mx + 6, my - 10, mx + 12, my - 2, mx, my + 7);
    ctx.fill();
  }

  function drawPerson(x, y, dress, hair, small) {
    var mx = cx(x);
    var my = cy(y) - (small ? 10 : 14);
    var k = small ? 0.75 : 1;
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(mx - 8 * k, my + 14 * k);
    ctx.lineTo(mx + 8 * k, my + 14 * k);
    ctx.lineTo(mx + 4 * k, my);
    ctx.lineTo(mx - 4 * k, my);
    ctx.closePath();
    ctx.fill();
    circle(mx, my - 4 * k, 6 * k, "#ffcc80");
    ctx.fillStyle = hair;
    ctx.fillRect(mx - 6 * k, my - 11 * k, 12 * k, 4 * k);
    circle(mx - 2 * k, my - 4 * k, 1.2, "#1b1b1b");
    circle(mx + 2 * k, my - 4 * k, 1.2, "#1b1b1b");
  }

  function drawMermaid(x, y) {
    var mx = cx(x);
    var my = cy(y);
    circle(mx, my, 20, "rgba(0, 188, 212, 0.18)");
    ctx.fillStyle = "#26c6da";
    ctx.beginPath();
    ctx.moveTo(mx - 4, my - 4);
    ctx.quadraticCurveTo(mx + 10, my + 6, mx + 2, my + 16);
    ctx.lineTo(mx + 10, my + 20);
    ctx.lineTo(mx - 4, my + 20);
    ctx.quadraticCurveTo(mx - 6, my + 6, mx - 4, my - 4);
    ctx.fill();
    circle(mx - 2, my - 10, 6, "#b2ebf2");
    ctx.fillStyle = "#7e57c2";
    ctx.fillRect(mx - 9, my - 16, 6, 14); // long hair
  }

  function drawCroc(x, y) {
    var mx = cx(x);
    var my = cy(y);
    ctx.fillStyle = "#2e7d32";
    ctx.beginPath();
    ctx.ellipse(mx - 4, my, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#388e3c";
    ctx.fillRect(mx + 8, my - 5, 14, 9); // snout
    ctx.fillStyle = "#fff";
    for (var i = 0; i < 3; i++) ctx.fillRect(mx + 10 + i * 4, my + 3, 2, 3); // teeth
    circle(mx + 6, my - 6, 3, "#fff");
    circle(mx + 6, my - 6, 1.5, "#000");
    // the clock it swallowed: tick-tock
    circle(mx - 6, my, 4, "#ffd54f");
    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx - 6, my);
    ctx.lineTo(mx - 6, my - 3);
    ctx.moveTo(mx - 6, my);
    ctx.lineTo(mx - 4, my);
    ctx.stroke();
  }

  function drawBoard() {
    var s = state;
    ctx.fillStyle = "#0b1033";
    ctx.fillRect(0, 0, VIEW, VIEW);
    sky.forEach(function (p) {
      circle(p[0], p[1], p[2], "rgba(255,255,255,0.7)");
    });

    if (s.crocPath) {
      ctx.strokeStyle = "rgba(129, 199, 132, 0.35)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      s.crocPath.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(cx(p[0]), cy(p[1]) + 12);
        else ctx.lineTo(cx(p[0]), cy(p[1]) + 12);
      });
      ctx.stroke();
    }

    Object.keys(s.mermaids).forEach(function (k) {
      var p = k.split(",");
      drawMermaid(Number(p[0]), Number(p[1]));
    });
    Object.keys(s.islands).forEach(function (k) {
      var p = k.split(",");
      drawIsland(Number(p[0]), Number(p[1]));
    });
    if (screen === "playing") {
      DIRS.forEach(function (d) {
        var to = SS.landing(s, d);
        if (to) drawRing(to.x, to.y);
      });
    }
    if (s.star) {
      var open = s.boysLeft === 0;
      if (open) circle(cx(s.star.x), cy(s.star.y) - 12, 18, "rgba(255, 241, 118, 0.35)");
      starShape(cx(s.star.x), cy(s.star.y) - 12, 15, 6, open ? "#fff176" : "#8d8a6a");
    }
    Object.keys(s.thoughts).forEach(function (k) {
      var p = k.split(",");
      drawThought(Number(p[0]), Number(p[1]));
    });
    Object.keys(s.boys).forEach(function (k) {
      var p = k.split(",");
      drawPerson(Number(p[0]), Number(p[1]), "#8d6e63", "#4e342e", true);
    });
    if (s.croc) drawCroc(s.croc.x, s.croc.y);
    drawPerson(s.wendy.x, s.wendy.y, "#90caf9", "#6d4c41", false);
  }

  function overlay(title, lines) {
    ctx.fillStyle = "rgba(5, 8, 30, 0.8)";
    ctx.fillRect(0, 0, VIEW, VIEW);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff176";
    ctx.font = "bold 30px Georgia, 'Times New Roman', serif";
    ctx.fillText(title, VIEW / 2, VIEW / 2 - 20 - lines.length * 13);
    ctx.fillStyle = "#f3f6ff";
    ctx.font = "18px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    lines.forEach(function (line, i) {
      ctx.fillText(line, VIEW / 2, VIEW / 2 + 20 + i * 26 - lines.length * 13);
    });
  }

  function draw() {
    ctx.clearRect(0, 0, VIEW, VIEW);
    if (view3d) view3d.update(state, screen);
    else drawBoard();
    var total = scoreBefore + state.score;
    if (screen === "title") {
      overlay("Second Star", ["Every jump costs a memory.", "", "Press Enter or Start"]);
    } else if (screen === "levelWon") {
      overlay("Level " + (state.level + 1) + " cleared!", [
        "Score so far: " + total,
        "",
        "Press Enter for the next level"
      ]);
    } else if (screen === "lost") {
      overlay(state.events.indexOf("croc") >= 0 ? "Snap! The Crocodile!" : "You forgot the way!",
        ["", "Press R or Retry Level"]);
    } else if (screen === "gameWon") {
      overlay("Through the second star!", [
        "Final score: " + total,
        "Best score: " + best,
        "",
        "Press Enter to play again"
      ]);
    }
  }

  // ---------- HTML status and buttons ----------

  function boysText() {
    var total = state.boysSaved + state.boysLeft;
    return "Lost Boys " + state.boysSaved + "/" + total;
  }

  function updateUI(message) {
    var total = scoreBefore + state.score;
    var playing = screen === "playing";
    var text = message;
    if (!text) {
      text = "Level " + (state.level + 1) + " of " + SS.LEVELS.length + " (" + state.name + ")" +
        " · Memories " + state.memories +
        " · " + boysText() +
        " · Score " + total;
    }
    statusEl.textContent = text;
    bestEl.textContent = String(best);
    for (var i = 0; i < moveButtons.length; i++) {
      var dir = moveButtons[i].getAttribute("data-action");
      moveButtons[i].disabled = !playing || !SS.landing(state, dir);
    }
    var labels = {
      title: "Start",
      playing: "Restart Level",
      levelWon: "Next Level",
      lost: "Retry Level",
      gameWon: "Play Again"
    };
    primaryBtn.textContent = labels[screen];
  }

  // ---------- game flow ----------

  function startLevel(index, message) {
    state = SS.loadLevel(index);
    screen = "playing";
    draw();
    updateUI(message || "Level " + (index + 1) + ": " + state.name + ". Memories " + state.memories + ". " + boysText() + ".");
  }

  function newGame() {
    scoreBefore = 0;
    startLevel(0);
  }

  function retry() {
    startLevel(state.level, "Try again: level " + (state.level + 1) + ". Memories " + SS.LEVELS[state.level].memories + ".");
  }

  function nextLevel() {
    scoreBefore += state.score;
    startLevel(state.level + 1);
  }

  function primary() {
    if (screen === "title" || screen === "gameWon") newGame();
    else if (screen === "levelWon") nextLevel();
    else retry(); // "lost" or "playing"
    canvas.focus();
  }

  function act(dir) {
    if (screen !== "playing") return;
    var next = SS.step(state, dir);
    if (next === state) {
      updateUI("No island that way. Try another direction.");
      return;
    }
    state = next;
    if (window.GameSound) GameSound.react(state);
    var message = "";
    if (state.events.indexOf("boy") >= 0) message = "You found a Lost Boy! " + boysText() + ".";
    if (state.events.indexOf("thought") >= 0) message = "A lovely thought! +" + SS.THOUGHT + " memories.";
    if (state.events.indexOf("starClosed") >= 0) message = "The star won't open yet. Find every Lost Boy first!";
    if (message) message += " Memories " + state.memories + ".";

    if (state.status === "lost") {
      screen = "lost";
      message = state.events.indexOf("croc") >= 0
        ? "Snap! The Crocodile got you. Press R or Retry Level."
        : "Out of memories. You forgot the way! Press R or Retry Level.";
    } else if (state.status === "won") {
      var total = scoreBefore + state.score;
      if (state.level + 1 < SS.LEVELS.length) {
        screen = "levelWon";
        message = "Level " + (state.level + 1) + " cleared! Score " + total + ". Press Enter for the next level.";
      } else {
        scoreBefore = total;
        state.score = 0;
        if (total > best) {
          best = total;
          saveBest(best);
        }
        screen = "gameWon";
        message = "Through the second star! Final score " + total + ". Best " + best + ".";
      }
    }
    draw();
    updateUI(message);
  }

  // ---------- input ----------

  var KEYS = {
    ArrowUp: "N", ArrowDown: "S", ArrowLeft: "W", ArrowRight: "E",
    w: "N", s: "S", a: "W", d: "E", W: "N", S: "S", A: "W", D: "E"
  };

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // Only take over keys while the player is in the game area, so the rest
    // of the page still scrolls normally.
    if (!wrap.contains(document.activeElement)) return;
    if (!howto.hidden) return; // the How to play screen is open: its Play button handles Enter
    // Enter/Space on a focused button should press that button, as usual.
    if (document.activeElement.tagName === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;
    var action = KEYS[e.key];
    if (action) {
      e.preventDefault();
      act(action);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (screen !== "playing") primary();
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      if (screen === "playing" || screen === "lost") retry();
    }
  });

  for (var i = 0; i < moveButtons.length; i++) {
    moveButtons[i].addEventListener("click", function (e) {
      act(e.currentTarget.getAttribute("data-action"));
    });
  }
  primaryBtn.addEventListener("click", primary);

  // Tapping a ringed island jumps there.
  canvas.addEventListener("click", function (e) {
    canvas.focus();
    if (screen !== "playing") {
      primary();
      return;
    }
    var cell = view3d ? view3d.pick(e.clientX, e.clientY) : null;
    var r = canvas.getBoundingClientRect();
    var x = cell ? cell.x : Math.floor(((e.clientX - r.left) / r.width) * SS.SIZE);
    var y = cell ? cell.y : Math.floor(((e.clientY - r.top) / r.height) * SS.SIZE);
    for (var d = 0; d < DIRS.length; d++) {
      var to = SS.landing(state, DIRS[d]);
      if (to && to.x === x && to.y === y) {
        act(DIRS[d]);
        return;
      }
    }
    updateUI("Tap an island with a bright ring around it.");
  });

  // The "How to play" screen covers the game until Play is pressed.
  // Opening it again mid-level and pressing Play goes back to the same level.
  function closeHowto() {
    howto.hidden = true;
    if (screen === "title") newGame();
    canvas.focus();
  }
  function openHowto() {
    howto.hidden = false;
    howtoPlay.focus();
  }
  howtoPlay.addEventListener("click", closeHowto);
  howtoOpen.addEventListener("click", openHowto);

  window.addEventListener("resize", setupCanvas);

  // view3d.js (a module, loaded after this file) calls attach3D once WebGL is running.
  window.SecondStarGame = {
    attach3D: function (view) {
      view3d = view;
      wrap.classList.add("has-3d");
      draw();
    },
    state: function () { return state; },
    screen: function () { return screen; }
  };

  setupCanvas();
  updateUI("Read how to play, then press Play.");
  howtoPlay.focus();
})();
