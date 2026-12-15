// Zombie Island in 3D: sandy island, palms and rocks, the sea, sparkle over the treasure.
import { start3D, models } from "../shared/board3d.js";

const ZI = window.ZombieIsland;
const toward = (from, to) => Math.atan2(to.x - from.x, to.y - from.y); // models face +z

start3D({
  game: window.ZombieIslandGame,
  size: ZI.SIZE,
  theme: { sky: "#8fc9e8", fog: "#a9d6ec", water: "#1f6f8b", light: "#fff1d6", lightIntensity: 2.6,
    ambient: "#fff4e0", groundLight: "#5a4a30", ambientIntensity: 1.3 },
  tile(x, y, ch) {
    if (ch === "~") return null;
    const ground = (x + y) % 2 ? "#e9d39b" : "#e0c88a";
    if (ch === "T") return { ground, prop: models.palm() };
    if (ch === "R") return { ground, prop: models.rock() };
    if (ch === "B") return { ground: "#d8bf80", prop: models.boat() };
    return { ground };
  },
  entities(s, screen) {
    const list = [];
    for (const k of Object.keys(s.coins)) {
      const [x, y] = k.split(",").map(Number);
      list.push({ id: "coin" + k, make: models.coin, x, y });
    }
    for (const k of Object.keys(s.bones)) {
      const [x, y] = k.split(",").map(Number);
      list.push({ id: "bones" + k, make: models.bones, x, y });
    }
    if (s.chest) list.push({ id: "chest", make: () => models.chest(1.2), x: s.chest.x, y: s.chest.y });
    if (s.cheese) list.push({ id: "cheese", make: models.cheese, x: s.cheese.x, y: s.cheese.y });
    s.zombies.forEach((z, i) => list.push({
      id: "zombie" + i, kind: s.frozen ? "zombie-frozen" : "zombie", x: z.x, y: z.y, face: toward(z, s.jim),
      make: () => models.person({ coat: s.frozen ? "#6a7b6a" : "#4e6b3a", skin: "#9ccc65", legs: "#33402a",
        reaching: true, eyes: "#d50000", glowEyes: !s.frozen })
    }));
    list.push({ id: "jim", x: s.jim.x, y: s.jim.y, fallen: screen === "lost",
      make: () => models.person({ coat: "#1565c0", hair: "#3e2723" }) });
    if (s.hasChest) list.push({ id: "carried", make: () => models.chest(0.6), x: s.jim.x, y: s.jim.y, lift: 1.12 });
    return list;
  },
  particles: [{ kind: "sparkle", color: "#fff3b0", count: 40 }, { kind: "fog", color: "#ffffff", count: 14 }]
});
