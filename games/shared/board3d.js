/*
 * Shared three.js board for the grid games: lighting, soft shadows, a gently moving camera,
 * smooth (hopping) movement, highlighted squares, water and drifting particles.
 *
 * Each game's view3d.js calls start3D({...}). If WebGL works, the 3D board is drawn underneath the
 * game's 2D canvas (#board), which then only shows the text overlays and takes taps and clicks.
 * If WebGL is missing (or this module can't load, e.g. when a page is opened straight from disk),
 * the game keeps its 2D board and a short note says why.
 *
 * Phone-friendly on purpose: low-poly models built in code, shared geometries and materials,
 * pixel ratio capped at 1.5, one shadow-casting light, and no drawing while the tab is hidden
 * or the board is scrolled out of view.
 */
import * as THREE from "../../vendor/three.module.js";

export { THREE };

const MAX_PIXEL_RATIO = 1.5;

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}

function showFallback(wrap) {
  wrap.classList.add("no-3d");
  const note = document.createElement("p");
  note.className = "fallback-note";
  note.textContent = "Your browser can't show the 3D board (WebGL is off), so here is the classic flat board. The game plays the same.";
  const board = document.getElementById("board");
  board.insertAdjacentElement("afterend", note);
}

// ---------- shared materials and low-poly model builders ----------

const matCache = new Map();
export function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts }));
  }
  return matCache.get(k);
}

const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

function mesh(g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

export const models = {
  // A person, about 0.8 tall. opts: coat, skin, hair, hat, reaching (zombie arms), lantern, scale
  person(opts = {}) {
    const g = new THREE.Group();
    const coat = mat(opts.coat || "#1565c0");
    const skin = mat(opts.skin || "#ffcc80");
    const legs = mat(opts.legs || "#3e2723");
    g.add(mesh(geo("leg", () => new THREE.BoxGeometry(0.1, 0.28, 0.1)), legs, -0.08, 0.14, 0));
    g.add(mesh(geo("leg", null), legs, 0.08, 0.14, 0));
    g.add(mesh(geo("body", () => new THREE.CylinderGeometry(0.15, 0.2, 0.36, 6)), coat, 0, 0.45, 0));
    const head = mesh(geo("head", () => new THREE.IcosahedronGeometry(0.15, 0)), skin, 0, 0.75, 0);
    g.add(head);
    if (opts.hair) g.add(mesh(geo("hair", () => new THREE.CylinderGeometry(0.15, 0.16, 0.08, 6)), mat(opts.hair), 0, 0.86, 0));
    if (opts.hat) {
      g.add(mesh(geo("brim", () => new THREE.CylinderGeometry(0.24, 0.24, 0.03, 8)), mat(opts.hat), 0, 0.87, 0));
      g.add(mesh(geo("crown", () => new THREE.CylinderGeometry(0.12, 0.15, 0.14, 6)), mat(opts.hat), 0, 0.95, 0));
    }
    const arm = geo("arm", () => new THREE.BoxGeometry(0.08, 0.08, 0.3));
    for (const side of [-1, 1]) {
      const a = mesh(arm, opts.reaching ? skin : coat, side * 0.2, opts.reaching ? 0.55 : 0.45, opts.reaching ? 0.2 : 0);
      if (!opts.reaching) a.rotation.x = Math.PI / 2;
      g.add(a);
    }
    // eyes, on the +z side (the way the person faces)
    const eye = geo("eye", () => new THREE.SphereGeometry(0.025, 4, 3));
    const eyeMat = mat(opts.eyes || "#1b1b1b", opts.glowEyes ? { emissive: opts.eyes, emissiveIntensity: 1.5 } : {});
    g.add(mesh(eye, eyeMat, -0.06, 0.78, 0.13), mesh(eye, eyeMat, 0.06, 0.78, 0.13));
    if (opts.lantern) {
      const l = mesh(geo("lantern", () => new THREE.BoxGeometry(0.1, 0.14, 0.1)), mat("#ffd54f", { emissive: "#ffb300", emissiveIntensity: 2 }), 0.22, 0.42, 0.22);
      l.castShadow = false;
      g.add(l);
      const light = new THREE.PointLight("#ffcc66", 1.6, 3.2, 1.5);
      light.position.set(0.22, 0.5, 0.4);
      g.add(light);
    }
    g.scale.setScalar(opts.scale || 1.2);
    return g;
  },

  palm() {
    const g = new THREE.Group();
    const trunk = mesh(geo("palmTrunk", () => new THREE.CylinderGeometry(0.05, 0.09, 0.9, 5)), mat("#7a4a21"), 0.05, 0.45, 0);
    trunk.rotation.z = -0.12;
    g.add(trunk);
    const leaf = geo("palmLeaf", () => new THREE.ConeGeometry(0.12, 0.6, 3));
    for (let i = 0; i < 5; i++) {
      const l = mesh(leaf, mat(i % 2 ? "#2e7d32" : "#43a047"), 0.1, 0.9, 0);
      l.rotation.z = Math.PI / 2.4;
      l.rotation.y = (i / 5) * Math.PI * 2;
      l.position.x = 0.1 + Math.cos(-l.rotation.y) * 0.22;
      l.position.z = Math.sin(-l.rotation.y) * 0.22;
      g.add(l);
    }
    return g;
  },

  rock(color = "#8a8a8a") {
    const r = mesh(geo("rock", () => new THREE.DodecahedronGeometry(0.36, 0)), mat(color), 0, 0.22, 0);
    r.scale.set(1, 0.7, 0.9);
    return r;
  },

  cypress() {
    const g = new THREE.Group();
    g.add(mesh(geo("cypTrunk", () => new THREE.CylinderGeometry(0.06, 0.16, 0.5, 5)), mat("#4a3523"), 0, 0.25, 0));
    const cone = geo("cypCone", () => new THREE.ConeGeometry(0.34, 0.7, 6));
    g.add(mesh(cone, mat("#2f4a2a"), 0, 0.7, 0));
    const top = mesh(cone, mat("#3b5a33"), 0, 1.0, 0);
    top.scale.setScalar(0.7);
    g.add(top);
    // hanging moss
    const moss = geo("moss", () => new THREE.ConeGeometry(0.05, 0.35, 3));
    for (let i = 0; i < 3; i++) {
      const m = mesh(moss, mat("#8d9b6a"), Math.cos(i * 2.1) * 0.25, 0.42, Math.sin(i * 2.1) * 0.25);
      m.rotation.x = Math.PI;
      g.add(m);
    }
    return g;
  },

  reeds() {
    const g = new THREE.Group();
    const blade = geo("reed", () => new THREE.ConeGeometry(0.035, 0.6, 3));
    for (let i = 0; i < 9; i++) {
      const r = mesh(blade, mat(i % 3 ? "#9bab5a" : "#c2b56b"), (Math.sin(i * 7.3) * 0.33), 0.3, (Math.cos(i * 3.7) * 0.33));
      r.rotation.z = Math.sin(i) * 0.15;
      r.castShadow = false;
      g.add(r);
    }
    g.userData.sway = true;
    return g;
  },

  paleTree() {
    const g = new THREE.Group();
    g.add(mesh(geo("paleTrunk", () => new THREE.CylinderGeometry(0.06, 0.1, 1.0, 5)), mat("#e8e4d8"), 0, 0.5, 0));
    const crown = geo("paleCrown", () => new THREE.IcosahedronGeometry(0.38, 0));
    g.add(mesh(crown, mat("#f1efe6"), 0, 1.05, 0));
    const c2 = mesh(crown, mat("#d9d6c8"), 0.15, 0.9, 0.1);
    c2.scale.setScalar(0.6);
    g.add(c2);
    return g;
  },

  chest(scale = 1) {
    const g = new THREE.Group();
    g.add(mesh(geo("chestBox", () => new THREE.BoxGeometry(0.5, 0.3, 0.34)), mat("#6d4c41"), 0, 0.15, 0));
    g.add(mesh(geo("chestLid", () => new THREE.CylinderGeometry(0.17, 0.17, 0.5, 6, 1, false, 0, Math.PI)), mat("#8d6e63"), 0, 0.3, 0));
    g.children[1].rotation.z = Math.PI / 2;
    g.add(mesh(geo("chestLock", () => new THREE.BoxGeometry(0.08, 0.1, 0.04)), mat("#ffca28", { metalness: 0.6, roughness: 0.3 }), 0, 0.25, 0.18));
    g.scale.setScalar(scale);
    return g;
  },

  coin() {
    const c = mesh(geo("coin", () => new THREE.CylinderGeometry(0.19, 0.19, 0.05, 10)), mat("#ffc107", { metalness: 0.5, roughness: 0.3, emissive: "#b8860b", emissiveIntensity: 0.9 }), 0, 0.3, 0);
    c.rotation.x = Math.PI / 2;
    const g = new THREE.Group();
    g.add(c);
    g.userData.spin = true;
    return g;
  },

  cheese() {
    const c = mesh(geo("cheese", () => new THREE.CylinderGeometry(0.22, 0.22, 0.18, 3)), mat("#fbc02d"), 0, 0.1, 0);
    const g = new THREE.Group();
    g.add(c);
    g.userData.spin = true;
    return g;
  },

  bones() {
    const g = new THREE.Group();
    const bone = geo("bone", () => new THREE.CylinderGeometry(0.03, 0.03, 0.55, 4));
    const white = mat("#f5f1e6");
    for (const r of [0.7, -0.7]) {
      const b = mesh(bone, white, 0, 0.05, 0);
      b.rotation.z = Math.PI / 2;
      b.rotation.y = r;
      g.add(b);
    }
    g.add(mesh(geo("skull", () => new THREE.IcosahedronGeometry(0.13, 0)), white, 0, 0.15, 0));
    return g;
  },

  boat(color = "#8d5a2b") {
    const g = new THREE.Group();
    const hull = mesh(geo("hull", () => new THREE.CylinderGeometry(0.4, 0.4, 0.8, 6, 1, false, Math.PI / 2, Math.PI)), mat(color), 0, 0.18, 0);
    hull.rotation.x = Math.PI / 2;
    hull.rotation.z = Math.PI;
    hull.scale.set(1, 1, 0.5);
    g.add(hull);
    g.add(mesh(geo("mast", () => new THREE.CylinderGeometry(0.025, 0.025, 0.8, 4)), mat("#5d3a1a"), 0, 0.55, 0));
    const sail = mesh(geo("sail", () => new THREE.PlaneGeometry(0.4, 0.45)), mat("#f5ecd7", { side: THREE.DoubleSide }), 0, 0.62, 0.02);
    g.add(sail);
    return g;
  },

  cup() {
    const g = new THREE.Group();
    g.add(mesh(geo("cup", () => new THREE.CylinderGeometry(0.12, 0.09, 0.22, 8)), mat("#cfd8dc", { metalness: 0.7, roughness: 0.3 }), 0, 0.16, 0));
    g.add(mesh(geo("cupTop", () => new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8)), mat("#b71c1c", { emissive: "#5a0000" }), 0, 0.27, 0));
    const glow = new THREE.PointLight("#ffe0b2", 0.8, 1.6);
    glow.position.y = 0.5;
    g.add(glow);
    g.userData.bob = true;
    return g;
  },

  gate() {
    const g = new THREE.Group();
    const post = geo("gatePost", () => new THREE.BoxGeometry(0.14, 1.0, 0.14));
    const wood = mat("#6d4c41");
    g.add(mesh(post, wood, -0.36, 0.5, 0), mesh(post, wood, 0.36, 0.5, 0));
    g.add(mesh(geo("gateTop", () => new THREE.BoxGeometry(0.95, 0.14, 0.18)), wood, 0, 1.0, 0));
    const flame = mesh(geo("flame", () => new THREE.OctahedronGeometry(0.08, 0)), mat("#ffb300", { emissive: "#ff8f00", emissiveIntensity: 2 }), 0, 1.15, 0);
    flame.castShadow = false;
    g.add(flame);
    const light = new THREE.PointLight("#ffb74d", 2, 4, 1.5);
    light.position.y = 1.2;
    g.add(light);
    return g;
  },

  page() {
    const g = new THREE.Group();
    const p = mesh(geo("page", () => new THREE.PlaneGeometry(0.42, 0.54)), mat("#fff8e1", { side: THREE.DoubleSide, emissive: "#ffe082", emissiveIntensity: 0.6 }), 0, 0.5, 0);
    p.rotation.x = -0.4;
    g.add(p);
    const glow = new THREE.PointLight("#ffe9a8", 0.9, 1.8);
    glow.position.y = 0.6;
    g.add(glow);
    g.userData.bob = true;
    g.userData.spin = true;
    return g;
  }
};

// ---------- particles: a soft round dot texture drawn once ----------

let dotTexture = null;
function dot() {
  if (dotTexture) return dotTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  dotTexture = new THREE.CanvasTexture(c);
  return dotTexture;
}

// kind: "fog" (big, slow, low), "fireflies" (small, blinking), "sparkle" (rising), "ash" (falling)
function makeParticles(kind, color, count, span) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * span;
    pos[i * 3 + 1] = kind === "fog" ? 0.2 + Math.random() * 0.6 : Math.random() * 2.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * span;
    seed[i] = Math.random() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({
    color, map: dot(), transparent: true, depthWrite: false,
    size: kind === "fog" ? 2.6 : kind === "fireflies" ? 0.18 : 0.12,
    opacity: kind === "fog" ? 0.13 : 0.9,
    blending: kind === "fog" ? THREE.NormalBlending : THREE.AdditiveBlending
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.userData = { kind, seed, span };
  return p;
}

function moveParticles(p, t, dt) {
  const { kind, seed, span } = p.userData;
  const a = p.geometry.attributes.position;
  const half = span / 2;
  for (let i = 0; i < seed.length; i++) {
    let x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const s = seed[i];
    if (kind === "fog") { x += dt * 0.15; z += Math.sin(t * 0.2 + s) * dt * 0.05; }
    else if (kind === "fireflies") { x += Math.sin(t * 0.7 + s) * dt * 0.3; y = 0.4 + Math.sin(t * 0.5 + s) * 0.35 + (s % 1); z += Math.cos(t * 0.6 + s) * dt * 0.3; }
    else if (kind === "sparkle") { y += dt * 0.35; x += Math.sin(t + s) * dt * 0.1; if (y > 3) y = 0; }
    else if (kind === "ash") { y -= dt * 0.25; x += Math.sin(t * 0.5 + s) * dt * 0.2; if (y < 0) y = 3; }
    if (x > half) x -= span;
    if (z > half) z -= span; else if (z < -half) z += span;
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
  if (kind === "fireflies") p.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;
}

// ---------- the board ----------

/*
 * opts:
 *   game      object with attach3D(view), state(), screen() (GridGame or a game's own object)
 *   size      squares per side
 *   theme     { sky, fog, ground: [color, color], light, ambient, water }
 *   tile(x, y, ch, state)       -> { ground: color | null (null = water/no ground), height?, prop?: Object3D }
 *   entities(state, screen)     -> [{ id, make: () => Object3D, x, y, face?: radians, lift?, fallen? }]
 *   highlights(state, screen)   -> [{ x, y }]   (lit/seen squares), with theme.highlight colour
 *   particles [{ kind, color, count }]
 *   terrainKey(state)           -> any value that changes when the map must be rebuilt (default: state.terrain)
 */
export function start3D(opts) {
  const wrap = document.querySelector(".game-wrap");
  const board = document.getElementById("board");
  if (!opts.game || !opts.game.attach3D) return null;
  if (!webglAvailable()) { showFallback(wrap); return null; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  } catch (e) {
    showFallback(wrap);
    return null;
  }
  const N = opts.size;
  const theme = opts.theme;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Stack the 3D canvas under the 2D one.
  const stack = document.createElement("div");
  stack.className = "board-stack";
  board.parentNode.insertBefore(stack, board);
  stack.appendChild(renderer.domElement);
  stack.appendChild(board);
  renderer.domElement.className = "board-3d";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.fog || theme.sky, N * 1.7, N * 3.4);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const camBase = new THREE.Vector3(0, N * 1.08, N * 0.78);
  const lookAt = new THREE.Vector3(0, 0, 0.45);

  scene.add(new THREE.HemisphereLight(theme.ambient || "#fff4e0", theme.groundLight || "#3a3020", theme.ambientIntensity ?? 1.1));
  const sun = new THREE.DirectionalLight(theme.light || "#fff1d6", theme.lightIntensity ?? 2.2);
  sun.position.set(-N * 0.5, N * 1.2, N * 0.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -N * 0.75;
  sc.right = sc.top = N * 0.75;
  sc.near = 1;
  sc.far = N * 4;
  sun.shadow.bias = -0.0015;
  scene.add(sun);

  // Water (or void) under everything, gently waving.
  let water = null;
  if (theme.water) {
    const wg = new THREE.PlaneGeometry(N * 3, N * 3, 30, 30);
    wg.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.35, metalness: 0.1, flatShading: true }));
    water.position.y = -0.18;
    water.receiveShadow = true;
    water.userData.base = Float32Array.from(wg.attributes.position.array);
    scene.add(water);
  }

  const cellPos = (x, y) => new THREE.Vector3(x - N / 2 + 0.5, 0, y - N / 2 + 0.5);

  // Static map: one instanced mesh for all ground squares, plus props.
  let terrain = new THREE.Group();
  scene.add(terrain);
  let terrainKey = null;
  const swayers = [];

  function buildTerrain(state) {
    scene.remove(terrain);
    terrain = new THREE.Group();
    swayers.length = 0;
    const ground = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), N * N);
    ground.receiveShadow = true;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let n = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = opts.tile(x, y, state.terrain ? state.terrain[y][x] : null, state) || {};
        const p = cellPos(x, y);
        if (t.ground) {
          const h = t.height ?? 0.3;
          // tiny height jitter makes the ground look hand-made
          const jitter = ((x * 7 + y * 13) % 5) * 0.012;
          m.makeScale(1, h + jitter, 1).setPosition(p.x, (h + jitter) / 2 - h, p.z);
          ground.setMatrixAt(n, m);
          ground.setColorAt(n, c.set(t.ground));
          n++;
        }
        if (t.prop) {
          t.prop.position.add(p);
          t.prop.rotation.y += ((x * 31 + y * 17) % 7) * 0.4;
          if (t.prop.userData.sway) swayers.push(t.prop);
          terrain.add(t.prop);
        }
      }
    }
    ground.count = n;
    terrain.add(ground);
    scene.add(terrain);
  }

  // Highlighted squares (lantern light, the dead's gaze...)
  const hiMax = N * N;
  const hi = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: theme.highlight || "#ffd54f", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
    hiMax
  );
  hi.count = 0;
  hi.position.y = 0.06; // just above the tallest ground jitter
  scene.add(hi);

  function setHighlights(cells) {
    const m = new THREE.Matrix4();
    hi.count = Math.min(cells.length, hiMax);
    for (let i = 0; i < hi.count; i++) {
      const p = cellPos(cells[i].x, cells[i].y);
      m.makeTranslation(p.x, 0, p.z);
      hi.setMatrixAt(i, m);
    }
    hi.instanceMatrix.needsUpdate = true;
  }

  // Moving things: created on first sight, glide to new squares, removed when gone.
  const things = new Map();
  function syncEntities(list) {
    const keep = new Set();
    for (const e of list) {
      keep.add(e.id);
      let t = things.get(e.id);
      const target = cellPos(e.x, e.y);
      if (!t || t.kind !== (e.kind || e.id)) {
        if (t) scene.remove(t.obj);
        const obj = e.make();
        obj.position.copy(target);
        obj.rotation.y = e.face || 0;
        scene.add(obj);
        t = { obj, kind: e.kind || e.id, target, from: target.clone(), face: e.face || 0, lift: e.lift || 0, fallen: false, born: performance.now() };
        things.set(e.id, t);
      }
      if (!t.target.equals(target)) t.from = t.obj.position.clone().setY(0);
      t.target = target;
      t.face = e.face ?? t.face;
      t.lift = e.lift || 0;
      t.fallen = !!e.fallen;
    }
    for (const [id, t] of things) {
      if (!keep.has(id)) { scene.remove(t.obj); things.delete(id); }
    }
  }

  const particles = (opts.particles || []).map((p) => {
    const pts = makeParticles(p.kind, p.color, p.count, N + 4);
    scene.add(pts);
    return pts;
  });

  // ---------- sizing, picking, the loop ----------

  function resize() {
    const w = board.clientWidth;
    const h = board.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(board);
  resize();

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function pick(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: Math.floor(hit.x + N / 2), y: Math.floor(hit.z + N / 2) };
  }

  // Screen position of a square's centre (used by the browser check to tap squares).
  function cellToClient(x, y) {
    const v = cellPos(x, y).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  let running = false;
  let visible = true;
  let last = performance.now();
  let shake = 0;

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now / 1000;

    // camera: slow drift, plus a little shake when you're caught
    shake = Math.max(0, shake - dt * 1.5);
    camera.position.copy(camBase);
    camera.position.x += Math.sin(t * 0.13) * 0.25 + (Math.random() - 0.5) * shake * 0.3;
    camera.position.z += Math.cos(t * 0.11) * 0.15;
    camera.position.y += (Math.random() - 0.5) * shake * 0.3;
    camera.lookAt(lookAt);

    const k = 1 - Math.exp(-dt * 14);
    for (const th of things.values()) {
      const o = th.obj;
      o.position.x += (th.target.x - o.position.x) * k;
      o.position.z += (th.target.z - o.position.z) * k;
      const total = Math.max(th.from.distanceTo(th.target), 1e-6);
      const left = Math.hypot(th.target.x - o.position.x, th.target.z - o.position.z);
      const d = Math.min(left / total, 1);
      const hop = total > 1e-3 && left > 0.01 ? 4 * d * (1 - d) * 0.35 : 0;
      let bob = 0;
      if (o.userData.bob) bob = Math.sin(t * 2.5 + o.id) * 0.08 + 0.05;
      o.position.y = th.lift + hop + bob;
      if (o.userData.spin) o.rotation.y += dt * 1.6;
      else {
        let da = th.face - o.rotation.y;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        o.rotation.y += da * k;
      }
      const fall = th.fallen ? Math.PI / 2 : 0;
      o.rotation.x += (fall - o.rotation.x) * k * 0.6;
    }
    for (const s of swayers) s.rotation.z = Math.sin(t * 1.3 + s.position.x) * 0.06;
    hi.material.opacity = 0.42 + Math.sin(t * 3) * 0.1;
    if (water) {
      const a = water.geometry.attributes.position;
      const base = water.userData.base;
      for (let i = 0; i < a.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        a.setY(i, Math.sin(x * 0.9 + t * 1.2) * 0.05 + Math.cos(z * 0.8 + t) * 0.05);
      }
      a.needsUpdate = true;
    }
    for (const p of particles) moveParticles(p, t, dt);
    if (opts.onFrame) opts.onFrame(t, dt);
    renderer.render(scene, camera);
  }

  function setRunning() {
    const should = visible && !document.hidden;
    if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    else if (!should) running = false;
  }
  document.addEventListener("visibilitychange", setRunning);
  new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; setRunning(); }).observe(stack);

  let lastScreen = null;
  const view = {
    update(state, screen) {
      const key = opts.terrainKey ? opts.terrainKey(state) : state.terrain;
      if (opts.beforeUpdate) opts.beforeUpdate(state, screen);
      if (key !== terrainKey) { terrainKey = key; buildTerrain(state); }
      syncEntities(opts.entities(state, screen));
      setHighlights(opts.highlights ? opts.highlights(state, screen) : []);
      if (screen === "lost" && lastScreen !== "lost") shake = 1;
      lastScreen = screen;
    },
    pick,
    cellToClient,
    isRunning: () => running,
    renderer,
    scene
  };
  window.__board3d = view; // handy for the browser check and for poking around in devtools
  opts.game.attach3D(view);
  setRunning();
  return view;
}
