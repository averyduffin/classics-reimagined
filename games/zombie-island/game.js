/*
 * Zombie Island — drawing, input, screens and best score.
 * All the rules live in logic.js (the global ZombieIsland object).
 */
(function () {
  "use strict";

  var ZI = window.ZombieIsland;
  var VIEW = 480;
  var CELL = VIEW / ZI.SIZE;
  var BEST_KEY = "zombieIsland.best";

  var canvas = document.getElementById("board");
  var ctx = canvas.getContext("2d");
  var statusEl = document.getElementById("status");
  var primaryBtn = document.getElementById("primary");
  var holdBtn = document.getElementById("hold");
  var cheeseCountEl = document.getElementById("cheese-count");
  var bestEl = document.getElementById("best");
  var wrap = document.querySelector(".game-wrap");
  var moveButtons = document.querySelectorAll(".controls [data-action]");
  var howto = document.getElementById("howto");
  var howtoPlay = document.getElementById("howto-play");
  var howtoOpen = document.getElementById("howto-open");

  // screen: "title" | "playing" | "levelWon" | "lost" | "gameWon"
  var screen = "title";
  var state = ZI.loadLevel(0);
  var scoreBefore = 0; // total score from levels already finished
  var view3d = null; // set by view3d.js when WebGL works; then #board only shows the overlays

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

  function drawTerrain(x, y, g) {
    var px = x * CELL;
    var py = y * CELL;
    if (g === "~") {
      ctx.fillStyle = "#1f6f8b";
      ctx.fillRect(px, py, CELL, CELL);
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 22);
      ctx.quadraticCurveTo(px + 14, py + 16, px + 20, py + 22);
      ctx.quadraticCurveTo(px + 26, py + 28, px + 32, py + 22);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = (x + y) % 2 ? "#e9d39b" : "#e3cb8f";
    ctx.fillRect(px, py, CELL, CELL);
    if (g === "T") {
      ctx.fillStyle = "#7a4a21";
      ctx.fillRect(cx(x) - 3, cy(y), 6, CELL / 2 - 2);
      circle(cx(x), cy(y) - 2, 13, "#2e7d32");
      circle(cx(x) - 6, cy(y) - 6, 7, "#43a047");
    } else if (g === "R") {
      ctx.fillStyle = "#7d7d7d";
      ctx.beginPath();
      ctx.moveTo(px + 5, py + CELL - 6);
      ctx.lineTo(px + 10, py + 10);
      ctx.lineTo(px + 24, py + 6);
      ctx.lineTo(px + CELL - 5, py + 16);
      ctx.lineTo(px + CELL - 6, py + CELL - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#a0a0a0";
      ctx.fillRect(px + 12, py + 12, 8, 5);
    } else if (g === "B") {
      ctx.fillStyle = "#8d5a2b";
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 18);
      ctx.lineTo(px + CELL - 3, py + 18);
      ctx.lineTo(px + CELL - 10, py + CELL - 6);
      ctx.lineTo(px + 10, py + CELL - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#5d3a1a";
      ctx.fillRect(px + 6, py + 18, CELL - 12, 3);
    }
  }

  function drawBones(x, y) {
    ctx.strokeStyle = "#f5f1e6";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx(x) - 11, cy(y) - 9);
    ctx.lineTo(cx(x) + 11, cy(y) + 9);
    ctx.moveTo(cx(x) + 11, cy(y) - 9);
    ctx.lineTo(cx(x) - 11, cy(y) + 9);
    ctx.stroke();
    circle(cx(x), cy(y) - 4, 8, "#f5f1e6");
    circle(cx(x) - 3, cy(y) - 5, 2, "#333");
    circle(cx(x) + 3, cy(y) - 5, 2, "#333");
  }

  function drawCoin(x, y) {
    circle(cx(x), cy(y), 8, "#c99700");
    circle(cx(x), cy(y), 6, "#ffd54f");
  }

  function drawChest(px, py, scale) {
    var w = 26 * scale;
    var h = 18 * scale;
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(px - w / 2, py - h / 2, w, h);
    ctx.fillStyle = "#8d6e63";
    ctx.fillRect(px - w / 2, py - h / 2, w, h * 0.4);
    ctx.fillStyle = "#ffca28";
    ctx.fillRect(px - 3 * scale, py - 2 * scale, 6 * scale, 6 * scale);
  }

  function drawCheese(x, y) {
    ctx.fillStyle = "#fbc02d";
    ctx.beginPath();
    ctx.moveTo(cx(x) - 11, cy(y) + 8);
    ctx.lineTo(cx(x) + 11, cy(y) + 8);
    ctx.lineTo(cx(x) + 11, cy(y) - 2);
    ctx.lineTo(cx(x) - 11, cy(y) - 8);
    ctx.closePath();
    ctx.fill();
    circle(cx(x) + 4, cy(y) + 2, 2, "#f57f17");
    circle(cx(x) - 4, cy(y) + 3, 1.5, "#f57f17");
  }

  function drawPerson(x, y, coat, face, zombie) {
    var mx = cx(x);
    var my = cy(y);
    ctx.fillStyle = coat;
    ctx.fillRect(mx - 8, my - 2, 16, 15);
    circle(mx, my - 8, 8, face);
    if (zombie) {
      ctx.strokeStyle = "#1b1b1b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      [-3, 3].forEach(function (dx) {
        ctx.moveTo(mx + dx - 2, my - 11);
        ctx.lineTo(mx + dx + 2, my - 7);
        ctx.moveTo(mx + dx + 2, my - 11);
        ctx.lineTo(mx + dx - 2, my - 7);
      });
      ctx.stroke();
      // arms reaching forward
      ctx.fillStyle = face;
      ctx.fillRect(mx - 13, my, 5, 3);
      ctx.fillRect(mx + 8, my, 5, 3);
    } else {
      circle(mx - 3, my - 9, 1.5, "#1b1b1b");
      circle(mx + 3, my - 9, 1.5, "#1b1b1b");
      ctx.fillStyle = "#3e2723";
      ctx.fillRect(mx - 8, my - 16, 16, 4); // hair
    }
  }

  function drawBoard() {
    var s = state;
    for (var y = 0; y < ZI.SIZE; y++) {
      for (var x = 0; x < ZI.SIZE; x++) drawTerrain(x, y, s.terrain[y][x]);
    }
    Object.keys(s.coins).forEach(function (k) {
      var p = k.split(",");
      drawCoin(Number(p[0]), Number(p[1]));
    });
    Object.keys(s.bones).forEach(function (k) {
      var p = k.split(",");
      drawBones(Number(p[0]), Number(p[1]));
    });
    if (s.chest) drawChest(cx(s.chest.x), cy(s.chest.y), 1);
    if (s.cheese) drawCheese(s.cheese.x, s.cheese.y);
    s.zombies.forEach(function (z) {
      drawPerson(z.x, z.y, s.frozen ? "#6a7b6a" : "#4e6b3a", "#9ccc65", true);
    });
    drawPerson(s.jim.x, s.jim.y, "#1565c0", "#ffcc80", false);
    if (s.hasChest) drawChest(cx(s.jim.x) + 10, cy(s.jim.y) + 10, 0.5);
  }

  function overlay(title, lines) {
    ctx.fillStyle = "rgba(20, 12, 4, 0.78)";
    ctx.fillRect(0, 0, VIEW, VIEW);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd54f";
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
    else drawBoard();
    var total = scoreBefore + state.score;
    if (screen === "title") {
      overlay("Zombie Island", [
        "Grab Flint's treasure and get back",
        "to the jolly-boat before the dead get you.",
        "",
        "Press Enter or Start"
      ]);
    } else if (screen === "levelWon") {
      overlay("Level " + (state.level + 1) + " cleared!", [
        "Score so far: " + total,
        "",
        "Press Enter for the next level"
      ]);
    } else if (screen === "lost") {
      overlay("The dead got you!", ["", "Press R or Retry Level"]);
    } else if (screen === "gameWon") {
      overlay("You escaped Treasure Island!", [
        "Final score: " + total,
        "Best score: " + best,
        "",
        "Press Enter to play again"
      ]);
    }
  }

  // ---------- HTML status and buttons ----------

  function updateUI(message) {
    var total = scoreBefore + state.score;
    var playing = screen === "playing";
    var text = message;
    if (!text) {
      text = "Level " + (state.level + 1) + " of " + ZI.LEVELS.length + " (" + state.name + ")" +
        " · Moves " + state.moves + " / par " + state.par +
        " · Coins " + state.coinsTaken +
        " · Score " + total +
        (state.hasChest ? " · Got the chest! Back to the boat!" : "");
    }
    statusEl.textContent = text;
    cheeseCountEl.textContent = String(state.cheeseHeld);
    bestEl.textContent = String(best);

    for (var i = 0; i < moveButtons.length; i++) moveButtons[i].disabled = !playing;
    holdBtn.disabled = !playing || state.cheeseHeld < 1 || state.frozen;

    var labels = {
      title: "Start",
      playing: "Retry Level",
      levelWon: "Next Level",
      lost: "Retry Level",
      gameWon: "Play Again"
    };
    primaryBtn.textContent = labels[screen];
  }

  // ---------- game flow ----------

  function startLevel(index, message) {
    state = ZI.loadLevel(index);
    screen = "playing";
    draw();
    updateUI(message || "Level " + (index + 1) + ": " + state.name + ". Find the chest!");
  }

  function newGame() {
    scoreBefore = 0;
    startLevel(0);
  }

  function retry() {
    startLevel(state.level, "Try again: level " + (state.level + 1) + ".");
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

  function act(action) {
    if (screen !== "playing") return;
    var next = ZI.step(state, action);
    if (next === state) {
      if (action === "hold") updateUI(state.cheeseHeld ? "Already holding still." : "No cheese yet. Find Ben Gunn's cheese first.");
      return;
    }
    state = next;
    if (window.GameSound) GameSound.react(state);
    var message = "";
    if (state.events.indexOf("hold") >= 0) message = "Ben Gunn's cheese! The zombies hold still for your next move.";
    if (state.events.indexOf("crash") >= 0) message = "Crunch! Two zombies crashed into a pile of bones.";
    if (state.events.indexOf("coin") >= 0) message = "A piece of eight! +10.";
    if (state.events.indexOf("cheese") >= 0) message = "You found Ben Gunn's cheese. Press H to make the zombies hold still once.";
    if (state.events.indexOf("chest") >= 0) message = "You've got Flint's treasure! Now run for the boat!";

    if (state.status === "lost") {
      screen = "lost";
      message = "The dead got you! Press R or Retry Level.";
    } else if (state.status === "won") {
      var total = scoreBefore + state.score;
      if (state.level + 1 < ZI.LEVELS.length) {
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
        message = "You escaped Treasure Island! Final score " + total + ". Best " + best + ".";
      }
    }
    draw();
    updateUI(message);
  }

  // ---------- input ----------

  var KEYS = {
    ArrowUp: "N", ArrowDown: "S", ArrowLeft: "W", ArrowRight: "E",
    w: "N", s: "S", a: "W", d: "E", W: "N", S: "S", A: "W", D: "E",
    " ": "wait", ".": "wait", h: "hold", H: "hold"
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
  // Tap the board: step one square toward where you tapped (tap Jim himself to wait).
  canvas.addEventListener("click", function (e) {
    canvas.focus();
    if (screen !== "playing") { primary(); return; }
    if (!howto.hidden) return;
    var cell = view3d && view3d.pick ? view3d.pick(e.clientX, e.clientY) : null;
    if (!cell) {
      var r = canvas.getBoundingClientRect();
      cell = { x: Math.floor((e.clientX - r.left) / r.width * ZI.SIZE), y: Math.floor((e.clientY - r.top) / r.height * ZI.SIZE) };
    }
    var dx = cell.x - state.jim.x;
    var dy = cell.y - state.jim.y;
    if (dx === 0 && dy === 0) act("wait");
    else if (Math.abs(dx) >= Math.abs(dy)) act(dx > 0 ? "E" : "W");
    else act(dy > 0 ? "S" : "N");
  });

  // view3d.js (a module, loaded after this file) calls attach3D once WebGL is running.
  window.ZombieIslandGame = {
    attach3D: function (view) {
      view3d = view;
      wrap.classList.add("has-3d");
      draw();
    },
    state: function () { return state; },
    screen: function () { return screen; }
  };

  window.addEventListener("resize", setupCanvas);

  setupCanvas();
  updateUI("Read how to play, then press Play.");
  howtoPlay.focus();
})();
