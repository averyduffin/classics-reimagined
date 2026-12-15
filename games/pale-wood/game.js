/*
 * The Pale Wood — 2D drawing and wording. Rules are in logic.js; screens and input in ../shared/grid-game.js.
 * When WebGL is available, view3d.js draws the board in 3D instead of drawBoard() below.
 */
(function () {
  "use strict";

  var PW = window.PaleWood;
  var ARROWS = ["↑", "→", "↓", "←"];

  function circle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawBoard(ctx, s, C) {
    var seen = PW.seenSquares(s);
    var f = PW.FACES[PW.facing(s)];
    for (var y = 0; y < PW.SIZE; y++) {
      for (var x = 0; x < PW.SIZE; x++) {
        var g = s.terrain[y][x];
        var px = x * C, py = y * C;
        ctx.fillStyle = g === "#" ? "#2a2c33" : (x + y) % 2 ? "#c9c7b4" : "#c2c0ac";
        ctx.fillRect(px, py, C, C);
        if (seen[PW.key(x, y)]) {
          ctx.fillStyle = "rgba(120, 20, 40, 0.35)";
          ctx.fillRect(px, py, C, C);
        }
        if (g === "T") {
          ctx.fillStyle = "#e8e4d8";
          ctx.fillRect(px + C / 2 - 4, py + 6, 8, C - 10);
          circle(ctx, px + C / 2, py + 12, C / 3, "rgba(240, 238, 228, 0.9)");
        } else if (g === "D") {
          circle(ctx, px + C / 2, py + C / 2 + 4, C / 3, "#5d6b5a");
          circle(ctx, px + C / 2, py + C / 2 - 8, C / 6, "#9fb39a");
          circle(ctx, px + C / 2 + f[0] * C / 4, py + C / 2 - 8 + f[1] * C / 4, 3, "#300");
        }
      }
    }
    Object.keys(s.pages).forEach(function (k) {
      var p = k.split(",").map(Number);
      ctx.fillStyle = "#fff8e1";
      ctx.fillRect(p[0] * C + C / 2 - 8, p[1] * C + C / 2 - 10, 16, 20);
      ctx.fillStyle = "#795548";
      for (var i = 0; i < 3; i++) ctx.fillRect(p[0] * C + C / 2 - 5, p[1] * C + C / 2 - 6 + i * 5, 10, 1.5);
    });
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(s.boat.x * C + 4, s.boat.y * C + C / 2 - 6, C - 8, 14);
    var jx = s.jim.x * C + C / 2, jy = s.jim.y * C + C / 2;
    circle(ctx, jx, jy, C / 3, "#1565c0");
    circle(ctx, jx, jy - 4, C / 6, "#ffcc80");
  }

  function statusText(s) {
    var n = PW.turnsUntilTurn(s);
    return "Pages " + (s.pagesTotal - PW.pagesLeft(s)) + " / " + s.pagesTotal +
      " · The dead face " + PW.FACE_NAMES[PW.facing(s)] + " " + ARROWS[PW.facing(s)] +
      " · They turn in " + n + (n === 1 ? " move" : " moves");
  }

  GridGame.start({
    logic: PW,
    title: "The Pale Wood",
    titleLines: ["Gather the lost log pages.", "Don't let the dead see you."],
    titleColor: "#e8e4d8",
    bestKey: "paleWood.best",
    drawBoard: drawBoard,
    statusText: statusText,
    levelHint: function (s) { return "Find " + s.pagesTotal + " pages, then back to the boat."; },
    eventText: function (s) {
      var left = PW.pagesLeft(s);
      if (s.events.indexOf("page") >= 0) return left ? "A log page! " + left + " to go." : "That's every page. Back to the boat!";
      if (s.events.indexOf("turn") >= 0) return "The dead turn together. Now they face " + PW.FACE_NAMES[PW.facing(s)] + ".";
      return "";
    },
    lostTitle: function () { return "The dead saw you!"; },
    lostText: function () { return "The dead saw you."; },
    wonTitle: "You have the whole log!",
    wonText: "You found every page of the schooner's log!"
  });
})();
