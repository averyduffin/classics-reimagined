/*
 * Shared sound for every game: short effects and a quiet background loop, all made in code with
 * the Web Audio API (no audio files, so nothing to download and it works offline).
 *
 * A game page loads this before its game.js and calls
 *   GameSound.init({ ambient: "waves" | "swamp" | "wind" | "night" | "none" })
 * and, after every move, GameSound.react(state) — it picks a sound from state.status and state.events.
 *
 * Sound starts only after the first tap or key press (browsers block it before that), stops while the
 * tab is hidden, and the Sound on/off button remembers its setting in localStorage ("sound.muted").
 * Without Web Audio (old browsers, tests in Node) every call quietly does nothing.
 */
var GameSound = (function () {
  "use strict";

  var AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var ambientKind = "none";
  var ambientOn = false;
  var timers = [];
  var muted = loadMuted();
  var button = null;

  function loadMuted() {
    try { return window.localStorage.getItem("sound.muted") === "1"; } catch (e) { return false; }
  }
  function saveMuted() {
    try { window.localStorage.setItem("sound.muted", muted ? "1" : "0"); } catch (e) { /* file:// may forbid it */ }
  }

  // Create (or wake) the audio context. Only works inside a user gesture the first time.
  function unlock() {
    if (!AC || muted) return;
    if (!ctx) {
      try { ctx = new AC(); } catch (e) { AC = null; return; }
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended" && !document.hidden) ctx.resume();
    if (!ambientOn) startAmbient();
  }

  // ---------- building blocks ----------
  function tone(freq, start, dur, opts) {
    opts = opts || {};
    var t = ctx.currentTime + start;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    var vol = opts.vol || 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(opts.out || master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(start, dur, opts) {
    opts = opts || {};
    var t = ctx.currentTime + start;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = opts.filter || "bandpass";
    f.frequency.setValueAtTime(opts.freq || 1000, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    f.Q.value = opts.q || 1;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.2, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ---------- effects ----------
  var SOUNDS = {
    step: function () { noise(0, 0.07, { freq: 700, q: 2, vol: 0.12 }); },
    flip: function () { noise(0, 0.05, { freq: 2500, q: 3, vol: 0.12 }); tone(900, 0, 0.05, { vol: 0.05 }); },
    pickup: function () { tone(880, 0, 0.12, { type: "triangle" }); tone(1320, 0.08, 0.2, { type: "triangle" }); },
    sparkle: function () {
      [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, i * 0.06, 0.25, { vol: 0.12, type: "triangle" }); });
    },
    jump: function () { noise(0, 0.3, { freq: 400, to: 2400, q: 1.5, vol: 0.15 }); tone(500, 0, 0.25, { to: 900, vol: 0.06 }); },
    crunch: function () { noise(0, 0.25, { filter: "lowpass", freq: 900, to: 200, vol: 0.4 }); tone(110, 0, 0.2, { type: "square", to: 60, vol: 0.1 }); },
    creak: function () { tone(140, 0, 0.6, { type: "sawtooth", to: 95, vol: 0.06 }); tone(147, 0.05, 0.5, { type: "sawtooth", to: 110, vol: 0.04 }); },
    bloop: function () { tone(330, 0, 0.18, { to: 220, vol: 0.18 }); },
    miss: function () { tone(392, 0, 0.15, { type: "triangle", vol: 0.15 }); tone(311, 0.12, 0.25, { type: "triangle", vol: 0.15 }); },
    win: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, i === 3 ? 0.6 : 0.18, { type: "triangle", vol: 0.2 }); });
    },
    lose: function () {
      [392, 330, 262, 196].forEach(function (f, i) { tone(f, i * 0.16, i === 3 ? 0.6 : 0.2, { type: "triangle", vol: 0.18 }); });
    }
  };

  // Which effect each game event makes. The first match in this order wins.
  var EVENT_SOUNDS = [
    ["crash", "crunch"], ["chest", "sparkle"], ["cheese", "sparkle"], ["hold", "sparkle"], ["thought", "sparkle"],
    ["coin", "pickup"], ["page", "pickup"], ["cup", "pickup"], ["boy", "pickup"], ["match", "pickup"],
    ["turn", "creak"], ["starClosed", "bloop"], ["miss", "miss"], ["jump", "jump"], ["flip", "flip"]
  ];

  function play(name) {
    if (!ctx || muted || !SOUNDS[name]) return;
    if (ctx.state === "suspended") ctx.resume();
    try { SOUNDS[name](); } catch (e) { /* never let sound break a game */ }
  }

  function soundFor(state) {
    if (!state) return "step";
    if (state.status === "won") return "win";
    if (state.status === "lost") return "lose";
    var ev = state.events || [];
    for (var i = 0; i < EVENT_SOUNDS.length; i++) {
      if (ev.indexOf(EVENT_SOUNDS[i][0]) >= 0) return EVENT_SOUNDS[i][1];
    }
    return "step";
  }

  function react(state) {
    unlock();
    play(soundFor(state));
  }

  // ---------- background ----------
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function startAmbient() {
    if (!ctx || muted || ambientKind === "none" || ambientOn) return;
    ambientOn = true;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var f = ctx.createBiquadFilter();
    var g = ctx.createGain();
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    var base = { waves: [500, 0.05, 0.11], swamp: [300, 0.03, 0.02], wind: [700, 0.035, 0.07], night: [1800, 0.012, 0.04] }[ambientKind];
    f.type = "lowpass";
    f.frequency.value = base[0];
    g.gain.value = base[1];
    lfo.frequency.value = base[2]; // slow swell: waves rolling in, wind gusting
    lfoGain.gain.value = base[1] * 0.8;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start();
    lfo.start();

    // Small sounds now and then on top of the hum.
    function sprinkle() {
      if (!ambientOn) return;
      if (ctx.state === "running") {
        if (ambientKind === "swamp") { tone(95 + Math.random() * 40, 0, 0.12, { type: "square", to: 70, vol: 0.03 }); tone(100 + Math.random() * 40, 0.16, 0.12, { type: "square", to: 70, vol: 0.03 }); }
        else if (ambientKind === "night") tone(1800 + Math.random() * 1400, 0, 0.5, { vol: 0.02 });
        else if (ambientKind === "wind") tone(220 + Math.random() * 80, 0, 1.2, { vol: 0.008, type: "triangle" });
      }
      later(2500 + Math.random() * 4000, sprinkle);
    }
    if (ambientKind !== "waves") later(1500, sprinkle);
  }

  // ---------- on/off button ----------
  function label() {
    if (!button) return;
    button.textContent = muted ? "Sound: off" : "Sound: on";
    button.setAttribute("aria-pressed", muted ? "false" : "true");
  }

  function toggle() {
    muted = !muted;
    saveMuted();
    if (muted && ctx) ctx.suspend();
    else unlock();
    label();
  }

  function init(opts) {
    ambientKind = (opts && opts.ambient) || "none";
    if (!AC || typeof document === "undefined") return;
    var row = document.querySelector(".howto-again");
    if (row) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "howto-link sound-toggle";
      button.id = "sound-toggle";
      button.addEventListener("click", toggle);
      row.appendChild(document.createTextNode(" · "));
      row.appendChild(button);
      label();
    }
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.hidden) ctx.suspend();
      else if (!muted) ctx.resume();
    });
  }

  return { init: init, react: react, play: play, soundFor: soundFor, isMuted: function () { return muted; } };
})();

if (typeof module !== "undefined") module.exports = GameSound;
