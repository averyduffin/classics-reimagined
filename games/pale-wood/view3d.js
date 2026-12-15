// The Pale Wood in 3D: white trees, grey light, falling ash, and the dead all turning together.
import { start3D, models } from "../shared/board3d.js";

const PW = window.PaleWood;
const ANGLE = [Math.PI, Math.PI / 2, 0, -Math.PI / 2]; // N E S W as a turn of a model that faces +z

start3D({
  game: window.GridGame,
  size: PW.SIZE,
  theme: { sky: "#3a3d46", fog: "#6b6e76", water: "#2b3340", light: "#e9e7f0", lightIntensity: 1.4,
    ambient: "#d8d6e0", groundLight: "#2a2a30", ambientIntensity: 1.0, highlight: "#c2185b" },
  tile(x, y, ch) {
    if (ch === "#") return null;
    const ground = (x + y) % 2 ? "#b3b1a2" : "#aaa898";
    if (ch === "T") return { ground, prop: models.paleTree() };
    return { ground };
  },
  entities(s, screen) {
    const list = [{ id: "boat", make: () => models.boat("#5d4037"), x: s.boat.x, y: s.boat.y }];
    for (const k of Object.keys(s.pages)) {
      const [x, y] = k.split(",").map(Number);
      list.push({ id: "page" + k, make: models.page, x, y });
    }
    const f = ANGLE[PW.facing(s)];
    s.dead.forEach((d, i) => list.push({
      id: "dead" + i, x: d.x, y: d.y, face: f,
      make: () => models.person({ coat: "#4f5b4c", skin: "#9fb39a", legs: "#3b3f38", eyes: "#ff5252", glowEyes: true })
    }));
    list.push({ id: "jim", x: s.jim.x, y: s.jim.y, fallen: screen === "lost",
      make: () => models.person({ coat: "#2e6eb5", hair: "#4e342e", skin: "#e8c8a0" }) });
    return list;
  },
  highlights(s) {
    return Object.keys(PW.seenSquares(s)).map((k) => { const [x, y] = k.split(",").map(Number); return { x, y }; });
  },
  particles: [{ kind: "ash", color: "#f2f0ea", count: 70 }, { kind: "fog", color: "#d0d0d8", count: 30 }]
});
