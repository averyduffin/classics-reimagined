/*
 * Swamp Run — 2D drawing and wording. Rules are in logic.js; screens and input in ../shared/grid-game.js.
 * When WebGL is available, view3d.js draws the board in 3D instead of drawBoard() below.
 */
(function () {
  "use strict";

  var SR = window.SwampRun;

  function circle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawBoard(ctx, s, C) {
    var lit = SR.litSquares(s);
    for (var y = 0; y < SR.SIZE; y++) {
      for (var x = 0; x < SR.SIZE; x++) {
        var g = s.terrain[y][x];
        var px = x * C, py = y * C;
        ctx.fillStyle = g === "~" ? "#21453f" : (x + y) % 2 ? "#5b5a36" : "#56552f";
        ctx.fillRect(px, py, C, C);
        if (g === "\"") {
          ctx.strokeStyle = "#a5b86a";
          ctx.lineWidth = 3;
          for (var i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(px + 8 + i * 9, py + C - 4);
            ctx.lineTo(px + 5 + i * 10, py + 8);
            ctx.stroke();
          }
        } else if (g === "T") {
          ctx.fillStyle = "#4a3523";
          ctx.fillRect(px + C / 2 - 4, py + C / 2, 8, C / 2 - 3);
          circle(ctx, px + C / 2, py + C / 2 - 3, C / 2.6, "#33502e");
        }
        if (lit[SR.key(x, y)]) {
          ctx.fillStyle = "rgba(255, 214, 102, 0.38)";
          ctx.fillRect(px, py, C, C);
        }
      }
    }
    Object.keys(s.cups).forEach(function (k) {
      var p = k.split(",").map(Number);
      ctx.fillStyle = "#e0e0e0";
      ctx.fillRect(p[0] * C + C / 2 - 8, p[1] * C + C / 2 - 8, 16, 16);
      ctx.fillStyle = "#b71c1c";
      ctx.fillRect(p[0] * C + C / 2 - 6, p[1] * C + C / 2 - 6, 12, 5);
    });
    // the gate
    ctx.fillStyle = "#8d6e63";
    ctx.fillRect(s.gate.x * C + 4, s.gate.y * C + 4, C - 8, C - 8);
    ctx.fillStyle = "#ffd54f";
    ctx.fillRect(s.gate.x * C + C / 2 - 3, s.gate.y * C + 8, 6, C - 16);
    SR.hunters(s).forEach(function (h) {
      var mx = h.x * C + C / 2, my = h.y * C + C / 2;
      circle(ctx, mx, my, C / 3, "#7b1f1f");
      circle(ctx, mx + h.dx * C / 4, my + h.dy * C / 4, 5, "#ffd54f");
    });
    var jx = s.jim.x * C + C / 2, jy = s.jim.y * C + C / 2;
    circle(ctx, jx, jy, C / 3, "#1565c0");
    circle(ctx, jx, jy - 4, C / 6, "#ffcc80");
  }

  GridGame.start({
    logic: SR,
    title: "Swamp Run",
    titleLines: ["Slip past the hunters and reach", "the gate of St. Augustine."],
    bestKey: "swampRun.best",
    drawBoard: drawBoard,
    statusText: function (s) { return "Rot " + s.rot + " / " + s.rotMax; },
    levelHint: function () { return "Reach the gate. Stay out of the lantern light."; },
    eventText: function (s) {
      if (s.events.indexOf("cup") >= 0) return "A cup, freely given. The Rot falls back to 0.";
      if (s.events.indexOf("hidden") >= 0) return "The lantern sweeps the reeds... and misses you.";
      return "";
    },
    lostTitle: function (s) { return s.events.indexOf("rot") >= 0 ? "The Rot climbed too high!" : "The hunters saw you!"; },
    lostText: function (s) { return s.events.indexOf("rot") >= 0 ? "The Rot climbed too high. Find a cup sooner." : "A hunter's lantern found you."; },
    wonTitle: "You reached St. Augustine!",
    wonText: "You and Rory reached St. Augustine!",
    afterUpdate: function (s) {
      var bar = document.getElementById("rot-bar");
      if (bar) bar.value = s.rot / s.rotMax;
    }
  });
})();
