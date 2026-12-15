/*
 * Halcyon Hotel — cards, input, screens and best score.
 * All the rules live in logic.js (the global HalcyonHotel object).
 * The cards are real <button>s, so touch, mouse, keyboard and screen readers all work.
 */
(function () {
  "use strict";

  var HH = window.HalcyonHotel;
  var BEST_KEY = "halcyonHotel.best";
  var HIDE_DELAY = 900; // ms a wrong pair stays visible

  // One small picture per keepsake (64×64 viewBox, shapes only).
  var PICTURES = {
    star: '<polygon points="32,4 39,24 60,24 43,37 49,58 32,45 15,58 21,37 4,24 25,24" fill="#f9a825"/>',
    acorn: '<ellipse cx="32" cy="40" rx="14" ry="17" fill="#a1662f"/><path d="M14 30 Q32 10 50 30 Z" fill="#5d4037"/><rect x="30" y="8" width="4" height="10" fill="#5d4037"/>',
    hat: '<rect x="20" y="10" width="24" height="34" fill="#212121"/><rect x="10" y="42" width="44" height="7" rx="3" fill="#212121"/><rect x="20" y="36" width="24" height="5" fill="#c62828"/>',
    bear: '<circle cx="18" cy="16" r="8" fill="#8d6e63"/><circle cx="46" cy="16" r="8" fill="#8d6e63"/><circle cx="32" cy="30" r="18" fill="#a1887f"/><ellipse cx="32" cy="37" rx="8" ry="6" fill="#d7ccc8"/><circle cx="25" cy="26" r="2.5" fill="#212121"/><circle cx="39" cy="26" r="2.5" fill="#212121"/><circle cx="32" cy="35" r="2.5" fill="#212121"/><ellipse cx="32" cy="56" rx="14" ry="7" fill="#a1887f"/>',
    window: '<rect x="12" y="6" width="40" height="52" rx="18" fill="#1a237e"/><rect x="12" y="6" width="40" height="52" rx="18" fill="none" stroke="#795548" stroke-width="5"/><line x1="32" y1="8" x2="32" y2="58" stroke="#795548" stroke-width="4"/><line x1="12" y1="32" x2="52" y2="32" stroke="#795548" stroke-width="4"/><circle cx="22" cy="20" r="2.5" fill="#fff59d"/><circle cx="42" cy="44" r="2" fill="#fff59d"/>',
    umbrella: '<path d="M6 30 Q32 0 58 30 Z" fill="#6a1b9a"/><line x1="32" y1="30" x2="32" y2="52" stroke="#424242" stroke-width="4"/><path d="M32 52 Q32 60 24 58" fill="none" stroke="#424242" stroke-width="4"/>',
    key: '<circle cx="18" cy="32" r="11" fill="none" stroke="#c49000" stroke-width="6"/><rect x="28" y="29" width="30" height="6" fill="#c49000"/><rect x="48" y="35" width="5" height="10" fill="#c49000"/><rect x="40" y="35" width="5" height="7" fill="#c49000"/>',
    moon: '<path d="M40 8 A24 24 0 1 0 56 44 A20 20 0 0 1 40 8 Z" fill="#f9a825"/>',
    clock: '<circle cx="32" cy="32" r="24" fill="#fff8e1" stroke="#5d4037" stroke-width="5"/><line x1="32" y1="32" x2="32" y2="16" stroke="#212121" stroke-width="4"/><line x1="32" y1="32" x2="43" y2="38" stroke="#212121" stroke-width="3"/>',
    candle: '<rect x="24" y="26" width="16" height="30" fill="#fff3e0" stroke="#bcaaa4" stroke-width="2"/><path d="M32 6 Q40 16 32 24 Q24 16 32 6 Z" fill="#ff9800"/><line x1="32" y1="22" x2="32" y2="27" stroke="#424242" stroke-width="2"/>'
  };

  var cardsEl = document.getElementById("cards");
  var floorNameEl = document.getElementById("floor-name");
  var meterEl = document.getElementById("meter-fill");
  var bannerEl = document.getElementById("banner");
  var bannerTitle = document.getElementById("banner-title");
  var bannerText = document.getElementById("banner-text");
  var statusEl = document.getElementById("status");
  var primaryBtn = document.getElementById("primary");
  var bestEl = document.getElementById("best");
  var wrap = document.querySelector(".game-wrap");
  var howto = document.getElementById("howto");
  var howtoPlay = document.getElementById("howto-play");
  var howtoOpen = document.getElementById("howto-open");

  // screen: "title" | "playing" | "floorWon" | "lost" | "gameWon"
  var screen = "title";
  var state = HH.loadFloor(0, newSeed());
  var scoreBefore = 0; // total score from floors already finished
  var hideTimer = null;

  function newSeed() {
    return Math.floor(Math.random() * 4294967296);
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

  // ---------- drawing ----------

  function buildCards() {
    cardsEl.innerHTML = "";
    cardsEl.style.gridTemplateColumns = "repeat(" + state.cols + ", 1fr)";
    state.cards.forEach(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "card-btn";
      b.setAttribute("data-index", String(i));
      b.addEventListener("click", function () {
        pick(i);
      });
      cardsEl.appendChild(b);
    });
  }

  function renderCards() {
    var buttons = cardsEl.children;
    state.cards.forEach(function (card, i) {
      var b = buttons[i];
      var n = i + 1;
      var shown = card.up || card.matched;
      var thing = HH.keepsake(card.face);
      b.className = "card-btn" + (card.matched ? " matched" : card.up ? " up" : "");
      b.disabled = screen !== "playing" || card.matched;
      if (shown) {
        b.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true">' + PICTURES[card.face] + "</svg><span>" + thing.name + "</span>";
        b.setAttribute("aria-label", "Card " + n + ": " + thing.name + (card.matched ? ", matched" : ""));
      } else {
        b.innerHTML = '<span class="back" aria-hidden="true">H</span>';
        b.setAttribute("aria-label", "Card " + n + ", face down");
      }
    });
  }

  function render(message) {
    var f = HH.FLOORS[state.floor];
    var total = scoreBefore + state.score;
    floorNameEl.textContent = "Floor " + (state.floor + 1) + " of " + HH.FLOORS.length + ": " + state.name;
    meterEl.style.width = Math.max(0, (state.remembering / f.remembering) * 100) + "%";
    renderCards();

    var banner = null;
    if (screen === "floorWon") banner = ["Floor " + (state.floor + 1) + " cleared!", "Score so far: " + total + ". Press Next Floor."];
    else if (screen === "lost") banner = ["You forgot why you came...", "Hold on to home and try this floor again."];
    else if (screen === "gameWon") banner = ["You remembered!", "Final score " + total + ". Best " + best + ". Now go and find John."];
    bannerEl.hidden = !banner;
    if (banner) {
      bannerTitle.textContent = banner[0];
      bannerText.textContent = banner[1];
    }

    statusEl.textContent = message || ("Floor " + (state.floor + 1) + " · Pairs left " + state.pairsLeft +
      " · Remembering " + state.remembering + " · Score " + total);
    bestEl.textContent = String(best);
    var labels = {
      title: "Start",
      playing: "Restart Floor",
      floorWon: "Next Floor",
      lost: "Retry Floor",
      gameWon: "Play Again"
    };
    primaryBtn.textContent = labels[screen];
  }

  // ---------- game flow ----------

  function startFloor(index, message) {
    clearTimeout(hideTimer);
    state = HH.loadFloor(index, newSeed());
    screen = "playing";
    buildCards();
    render(message || "Floor " + (index + 1) + ": " + state.name + ". Find the pairs!");
    cardsEl.children[0].focus();
  }

  function newGame() {
    scoreBefore = 0;
    startFloor(0);
  }

  function retry() {
    startFloor(state.floor, "Try again: floor " + (state.floor + 1) + ". The cards are shuffled.");
  }

  function nextFloor() {
    scoreBefore += state.score;
    startFloor(state.floor + 1);
  }

  function primary() {
    if (screen === "title" || screen === "gameWon") newGame();
    else if (screen === "floorWon") nextFloor();
    else retry(); // "lost" or "playing"
  }

  function pick(i) {
    if (screen !== "playing") return;
    var next = HH.flip(state, i);
    if (next === state) return;
    clearTimeout(hideTimer);
    state = next;
    if (window.GameSound) GameSound.react(state);
    var message = "";
    if (state.events.indexOf("match") >= 0) message = "A match! " + HH.keepsake(state.cards[i].face).name + ". Pairs left " + state.pairsLeft + ".";
    if (state.events.indexOf("miss") >= 0) {
      message = "Not a pair. The Halcyon makes you forget a little. Remembering " + state.remembering + ".";
      hideTimer = setTimeout(function () {
        state = HH.hide(state);
        render();
      }, HIDE_DELAY);
    }

    if (state.status === "lost") {
      clearTimeout(hideTimer);
      screen = "lost";
      message = "You forgot why you came. Press Retry Floor.";
    } else if (state.status === "won") {
      var total = scoreBefore + state.score;
      if (state.floor + 1 < HH.FLOORS.length) {
        screen = "floorWon";
        message = "Floor " + (state.floor + 1) + " cleared! Score " + total + ". Press Next Floor.";
      } else {
        scoreBefore = total;
        state.score = 0;
        if (total > best) {
          best = total;
          saveBest(best);
        }
        screen = "gameWon";
        message = "You remembered! Final score " + total + ". Best " + best + ".";
      }
    }
    render(message);
    if (screen !== "playing") primaryBtn.focus();
  }

  // ---------- input ----------

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!wrap.contains(document.activeElement) || !howto.hidden) return;
    if ((e.key === "r" || e.key === "R") && (screen === "playing" || screen === "lost")) {
      e.preventDefault();
      retry();
    }
  });

  primaryBtn.addEventListener("click", primary);

  // The "How to play" screen covers the game until Play is pressed.
  // Opening it again mid-floor and pressing Play goes back to the same floor.
  function closeHowto() {
    howto.hidden = true;
    if (screen === "title") newGame();
    else if (cardsEl.children[0]) cardsEl.children[0].focus();
  }
  function openHowto() {
    howto.hidden = false;
    howtoPlay.focus();
  }
  howtoPlay.addEventListener("click", closeHowto);
  howtoOpen.addEventListener("click", openHowto);

  buildCards();
  render("Read how to play, then press Play.");
  howtoPlay.focus();
})();
