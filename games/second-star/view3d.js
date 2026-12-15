// Second Star in 3D: floating islands in the Never, drifting stardust, a glowing second star.
import { start3D, models, mat, THREE } from "../shared/board3d.js";

const SS = window.SecondStar;
const keyXY = (k) => k.split(",").map(Number);

function island(x, y) {
  const g = new THREE.Group();
  const under = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.9, 6), mat("#6d5a7a"));
  under.rotation.x = Math.PI;
  under.position.y = -0.75;
  under.castShadow = true;
  g.add(under);
  // a little grass tuft or crystal on some islands
  if ((x * 5 + y * 3) % 3 === 0) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mat("#b39ddb", { emissive: "#7e57c2", emissiveIntensity: 0.8 }));
    c.position.set(0.3, 0.1, -0.3);
    g.add(c);
  }
  return g;
}

function star(open) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0),
    mat(open ? "#fff176" : "#8d8a6a", { emissive: open ? "#ffd54f" : "#2a2818", emissiveIntensity: open ? 2.5 : 0.5 }));
  s.position.y = 0.75;
  s.scale.set(1, 1.3, 1);
  g.add(s);
  if (open) {
    const l = new THREE.PointLight("#fff59d", 3, 4, 1.4);
    l.position.y = 0.9;
    g.add(l);
  }
  g.userData.spin = true;
  return g;
}

function thought() {
  const g = new THREE.Group();
  const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), mat("#f48fb1", { emissive: "#ec407a", emissiveIntensity: 1.2 }));
  h.position.y = 0.45;
  g.add(h);
  g.userData.bob = true;
  return g;
}

function mermaid() {
  const g = models.person({ coat: "#26a69a", skin: "#80cbc4", legs: "#00695c", eyes: "#e0f7fa", glowEyes: true });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 5), mat("#00897b"));
  tail.rotation.x = Math.PI;
  tail.position.y = 0.05;
  g.add(tail);
  g.userData.bob = true;
  return g;
}

function croc() {
  const g = new THREE.Group();
  const green = mat("#558b2f");
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.8), green);
  body.position.y = 0.15;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.35), green);
  snout.position.set(0, 0.14, 0.55);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 4), green);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.14, -0.62);
  const eye = mat("#ffeb3b", { emissive: "#fbc02d", emissiveIntensity: 1.5 });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 4, 3), eye);
  const e2 = e1.clone();
  e1.position.set(-0.09, 0.28, 0.3);
  e2.position.set(0.09, 0.28, 0.3);
  for (const m of [body, snout, tail]) m.castShadow = true;
  g.add(body, snout, tail, e1, e2);
  g.userData.bob = true;
  return g;
}

let prevCroc = null;

start3D({
  game: window.SecondStarGame,
  size: SS.SIZE,
  theme: { sky: "#0b1033", fog: "#1a1f4a", light: "#cfd8ff", lightIntensity: 2.0,
    ambient: "#b0b8ff", groundLight: "#201040", ambientIntensity: 1.3, highlight: "#fff59d" },
  terrainKey: (s) => s.level, // islands never change within a level
  tile(x, y, ch, s) {
    if (!s.islands[x + "," + y]) return null;
    return { ground: (x + y) % 2 ? "#7cb342" : "#8bc34a", height: 0.3, prop: island(x, y) };
  },
  entities(s, screen) {
    const list = [];
    for (const k of Object.keys(s.mermaids)) { const [x, y] = keyXY(k); list.push({ id: "mermaid" + k, make: mermaid, x, y, lift: -0.1 }); }
    for (const k of Object.keys(s.thoughts)) { const [x, y] = keyXY(k); list.push({ id: "thought" + k, make: thought, x, y }); }
    for (const k of Object.keys(s.boys)) {
      const [x, y] = keyXY(k);
      list.push({ id: "boy" + k, make: () => models.person({ coat: "#8d6e63", hair: "#4e342e", scale: 0.85 }), x, y });
    }
    if (s.star) {
      const open = s.boysLeft === 0;
      list.push({ id: "star", kind: open ? "star-open" : "star", make: () => star(open), x: s.star.x, y: s.star.y });
    }
    if (s.croc) {
      const from = prevCroc || s.croc;
      const face = from.x === s.croc.x && from.y === s.croc.y ? Math.PI / 2 : Math.atan2(s.croc.x - from.x, s.croc.y - from.y);
      prevCroc = { x: s.croc.x, y: s.croc.y };
      list.push({ id: "croc", make: croc, x: s.croc.x, y: s.croc.y, face });
    } else prevCroc = null;
    list.push({ id: "wendy", x: s.wendy.x, y: s.wendy.y, fallen: screen === "lost",
      make: () => models.person({ coat: "#90caf9", hair: "#6d4c41", legs: "#e3f2fd" }) });
    return list;
  },
  highlights(s, screen) {
    if (screen !== "playing") return [];
    return ["N", "S", "E", "W"].map((d) => SS.landing(s, d)).filter(Boolean);
  },
  particles: [{ kind: "sparkle", color: "#ffffff", count: 90 }, { kind: "fireflies", color: "#b388ff", count: 25 }]
});
