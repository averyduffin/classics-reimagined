// Swamp Run in 3D: misty swamp, cypress trees, reeds, fireflies, hunters with lanterns.
import { start3D, models } from "../shared/board3d.js";

const SR = window.SwampRun;
const face = (dx, dy) => Math.atan2(dx, dy); // model faces +z; rotate toward (dx, dy)

start3D({
  game: window.GridGame,
  size: SR.SIZE,
  theme: { sky: "#1c2a2a", fog: "#2c3d38", water: "#1e3b36", light: "#e3ead2", lightIntensity: 2.4,
    ambient: "#a8c0b0", groundLight: "#1b2418", ambientIntensity: 1.5, highlight: "#ffcf66" },
  tile(x, y, ch) {
    if (ch === "~") return null;
    const ground = (x + y) % 2 ? "#5b5a36" : "#545331";
    if (ch === "T") return { ground, prop: models.cypress() };
    if (ch === "\"") return { ground: "#55603a", prop: models.reeds() };
    return { ground };
  },
  entities(s, screen) {
    const list = [{ id: "gate", make: models.gate, x: s.gate.x, y: s.gate.y }];
    for (const k of Object.keys(s.cups)) {
      const [x, y] = k.split(",").map(Number);
      list.push({ id: "cup" + k, make: models.cup, x, y });
    }
    SR.hunters(s).forEach((h, i) => list.push({
      id: "hunter" + i, x: h.x, y: h.y, face: face(h.dx, h.dy),
      make: () => models.person({ coat: "#7b1f1f", hat: "#2b2b2b", lantern: true })
    }));
    list.push({ id: "jim", x: s.jim.x, y: s.jim.y, fallen: screen === "lost",
      make: () => models.person({ coat: "#2e6eb5", hair: "#4e342e", skin: "#e8c8a0" }) });
    return list;
  },
  highlights(s) {
    return Object.keys(SR.litSquares(s)).map((k) => { const [x, y] = k.split(",").map(Number); return { x, y }; });
  },
  particles: [{ kind: "fog", color: "#9fb3a8", count: 40 }, { kind: "fireflies", color: "#e6ff8a", count: 30 }]
});
