// The 3D stack in the hero. Bundled to js/scene.js, see src/README.md.
import {
  ACESFilmicToneMapping, BoxGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, ExtrudeGeometry,
  Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, VSMShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Shape, SphereGeometry, SRGBColorSpace,
  TextureLoader, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 4.4, D = 2.7;
const { lerp, damp, clamp } = MathUtils;

const metal = new MeshStandardMaterial({ color: 0x9fa4aa, metalness: 0.8, roughness: 0.38 });
const pale = new MeshStandardMaterial({ color: 0xf1f2f3, metalness: 0.1, roughness: 0.5 });
const dark = new MeshStandardMaterial({ color: 0x17181a, metalness: 0.45, roughness: 0.42 });
const orange = new MeshStandardMaterial({ color: 0xff4f00, metalness: 0.05, roughness: 0.42 });
const glow = new MeshBasicMaterial({ color: 0xff5a10 });

function slab(w, d, h, r, material) {
  const s = new Shape(), x = w / 2, y = d / 2, b = 0.025;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new ExtrudeGeometry(s, {
    depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 4, curveSegments: 14,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b, 0); // the slab sits on y = 0
  return cast(new Mesh(g, material));
}
function cast(mesh) { mesh.castShadow = mesh.receiveShadow = true; return mesh; }
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

function text(words, width, height, colour) {
  const c = document.createElement('canvas');
  c.height = 128; c.width = Math.round(128 * width / height);
  const x = c.getContext('2d');
  x.fillStyle = colour; x.font = '500 84px Geist, sans-serif'; x.textBaseline = 'middle';
  x.fillText(words, 0, 68);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const label = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true }));
  label.rotation.x = -Math.PI / 2;
  return label;
}
function screws(parent, y) {
  const head = new CylinderGeometry(0.05, 0.05, 0.02, 24), slot = new BoxGeometry(0.066, 0.006, 0.014);
  for (const [x, z, turn] of [[-2.08, 0, 0.5], [2.08, 0, 1.9], [-0.75, -1.22, 1.1], [0.75, -1.22, 2.6]]) {
    put(parent, cast(new Mesh(head, metal)), x, y + 0.01, z);
    put(parent, new Mesh(slot, dark), x, y + 0.021, z).rotation.y = turn;
  }
}

// Joins the still parts of a layer into one mesh per material, for fewer draw calls
function join(group) {
  for (const material of [metal, pale, dark, orange]) {
    const parts = group.children.filter((m) => m.material === material);
    if (parts.length < 2) continue;
    const geometry = mergeGeometries(parts.map((m) => {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      return g.applyMatrix4(m.matrix);
    }));
    group.remove(...parts);
    group.add(cast(new Mesh(geometry, material)));
  }
}

function interfaceLayer(texture) {
  const g = new Group();
  g.add(slab(W, D, 0.13, 0.17, dark));
  const screen = new Mesh(new PlaneGeometry(4.12, 4.12 * 9 / 16), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.rotation.x = -Math.PI / 2;
  put(g, screen, 0, 0.134, 0);
  // The next picture fades in on this one, then moves to the screen below
  const next = new Mesh(screen.geometry, new MeshBasicMaterial({ map: texture, toneMapped: false, transparent: true, opacity: 0 }));
  next.rotation.x = -Math.PI / 2;
  next.visible = false;
  put(g, next, 0, 0.138, 0);
  put(g, new Mesh(new CylinderGeometry(0.018, 0.018, 0.004, 16), metal), 0, 0.132, -1.235);
  return { group: g, screen, next };
}

function servicesLayer(pulses) {
  const g = new Group(), top = 0.1;
  g.add(slab(W, D, top, 0.17, metal));
  const chip = (x, z, w, d, m = dark, h = 0.15) => put(g, slab(w, d, h, 0.05, m), x, top, z);
  chip(0, 0, 1.0, 1.0, dark, 0.17);
  put(g, slab(0.52, 0.52, 0.03, 0.04, orange), 0, top + 0.17, 0);
  put(g, text('Services', 1.1, 0.15, '#1b1d1f'), -1.3, top + 0.004, 1.2);
  screws(g, top);
  const nodes = [[-1.55, -0.75], [-1.55, 0.75], [1.55, -0.75], [1.55, 0.75]];
  nodes.forEach(([x, z], i) => chip(x, z, 0.8, 0.56, i % 2 ? pale : dark));
  chip(0, -1.02, 0.7, 0.3, pale, 0.09);
  chip(0, 1.02, 0.7, 0.3, pale, 0.09);
  const trace = (x, z, w, d) => { const t = new Mesh(new BoxGeometry(w, 0.012, d), dark); put(g, t, x, top + 0.005, z); };
  nodes.forEach(([x, z]) => {
    const s = Math.sign(x), k = Math.sign(z);
    for (const o of [-0.09, 0, 0.09]) {
      const turn = s * (0.86 + o * k), zi = k * 0.27 + o, zo = z + o;
      trace((s * 0.5 + turn) / 2, zi, Math.abs(turn - s * 0.5) + 0.02, 0.02);
      trace(turn, (zi + zo) / 2, 0.02, Math.abs(zo - zi) + 0.02);
      trace((turn + s * 1.15) / 2, zo, Math.abs(s * 1.15 - turn) + 0.02, 0.02);
    }
    const dot = new Mesh(new SphereGeometry(0.038, 12, 8), glow);
    g.add(dot);
    pulses.push({ dot, y: top + 0.025, path: [[s * 0.5, k * 0.27], [s * 0.86, k * 0.27], [s * 0.86, z], [s * 1.15, z]] });
  });
  return g;
}

function dataLayer() {
  const g = new Group(), top = 0.1;
  g.add(slab(W, D, top, 0.17, metal));
  put(g, text('Data and AI', 1.1, 0.15, '#1b1d1f'), -1.3, top + 0.004, 1.2);
  screws(g, top);
  const disc = new CylinderGeometry(0.36, 0.36, 0.075, 48);
  const ring = new TorusGeometry(0.352, 0.014, 8, 48).rotateX(Math.PI / 2);
  [[-1.5, 3, pale], [-0.5, 3, dark], [0.5, 3, pale], [1.5, 2, dark]].forEach(([x, n, m], i) => {
    for (const z of [-0.62, 0.62]) {
      const count = z > 0 ? n : 5 - n;
      for (let j = 0; j < count; j++) put(g, cast(new Mesh(disc, m)), x, top + 0.04 + j * 0.092, z);
      if (z > 0 && i % 2) put(g, new Mesh(ring, orange), x, top + count * 0.092 - 0.012, z);
    }
  });
  return g;
}

function baseLayer() {
  const g = new Group(), h = 0.3;
  g.add(slab(W, D, h, 0.17, dark));
  for (let i = 0; i < 15; i++) put(g, slab(0.07, 1.5, 0.03, 0.03, metal), -1.75 + i * 0.25, h, -0.3);
  put(g, text('Md Abu Sayum Anik', 2.4, 0.3, '#d9dbde'), -0.72, h + 0.004, 0.95);
  put(g, new Mesh(new CylinderGeometry(0.06, 0.06, 0.03, 24), glow), 1.8, h + 0.01, 0.95);
  for (const [x, w] of [[-1.45, 0.34], [-0.98, 0.34], [-0.5, 0.36]]) {
    put(g, new Mesh(new BoxGeometry(w, 0.13, 0.02), metal), x, 0.15, D / 2);
    put(g, new Mesh(new BoxGeometry(w - 0.05, 0.08, 0.024), dark), x, 0.15, D / 2);
  }
  return g;
}

function along(path, t) {
  const len = path.slice(1).map((p, i) => Math.abs(p[0] - path[i][0]) + Math.abs(p[1] - path[i][1]));
  let d = t * len.reduce((a, b) => a + b);
  for (let i = 0; i < len.length; i++) {
    if (d <= len[i] || i === len.length - 1) {
      const k = Math.min(1, d / len[i]);
      return [lerp(path[i][0], path[i + 1][0], k), lerp(path[i][1], path[i + 1][1], k)];
    }
    d -= len[i];
  }
}

/**
 * getState() returns
 *   open     0..1, how far the layers are apart
 *   focus    index of the layer to bring forward, or -1
 *   show     0..1, how far the camera has turned to face the screen
 *   project  index of the picture on the screen
 */
export async function start(canvas, screenUrls, getState) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

  const loading = [], pictures = [];
  const load = (i) => (loading[i] ??= new TextureLoader().loadAsync(screenUrls[i]).then(async (t) => {
    await t.image.decode();
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    // Fill the 16:9 screen from the top of the picture
    const ratio = t.image.width / t.image.height / (16 / 9);
    if (ratio > 1) { t.repeat.x = 1 / ratio; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = ratio; t.offset.y = 1 - ratio; }
    renderer.initTexture(t); // upload now, not in the middle of a scroll
    pictures[i] = t;
    if (ready && still.matches) draw(0);
  }));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let ready = false;
  await load(0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(-4, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.blurSamples = 12;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  scene.add(sun);

  const pulses = [];
  const display = interfaceLayer(pictures[0]);
  const layers = [display.group, servicesLayer(pulses), dataLayer(), baseLayer()];
  layers.forEach(join);
  const model = new Group();
  model.add(...layers);
  scene.add(model);
  const rodGeometry = new CylinderGeometry(0.035, 0.035, 1, 16);
  const rods = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
    const rod = cast(new Mesh(rodGeometry, metal));
    return put(model, rod, x * (W / 2 - 0.17), 0, z * (D / 2 - 0.17));
  });
  const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new PerspectiveCamera(26, 1, 0.1, 80);
  const direction = new Vector3(0, 0.66, 1).normalize();
  const slide = [0, 0, 0, 0];
  let show = getState().show, open = getState().open, yaw = 0, spin = 0, tilt = 0, aimX = 0, aimY = 0, drag = null;
  let visible = true, frame = 0, last = 0, time = 0, width = 0, height = 0;

  function changePicture(project, dt) {
    const { screen, next } = display, wanted = pictures[project];
    if (next.visible) {
      next.material.opacity = dt ? Math.min(1, next.material.opacity + dt * 3.5) : 1;
      if (next.material.opacity === 1) { screen.material.map = next.material.map; next.visible = false; }
    } else if (wanted && wanted !== screen.material.map) {
      if (!dt) { screen.material.map = wanted; return; }
      next.material.map = wanted; next.material.opacity = 0; next.visible = true;
    }
  }
  function draw(dt) {
    const state = getState(), ease = (a, b, k) => (dt ? damp(a, b, k, dt) : b);
    show = ease(show, state.show, 4);
    if (state.show > 0) load(state.project).catch(() => {});
    changePicture(state.project, dt);
    open = ease(open, state.open, 5);
    if (!drag) spin = ease(spin, 0, 1.6);
    yaw = ease(yaw, aimX * 0.16, 4);
    tilt = ease(tilt, aimY * 0.05, 4);
    const gap = lerp(0.44, 1.12, open);
    layers.forEach((layer, i) => {
      slide[i] = ease(slide[i], state.focus === i ? 1 : 0, 5);
      // The screen lifts, the layers below slide out like drawers
      layer.position.set(0, (3 - i) * gap + (i < 3 ? 0.08 : 0) + (i ? 0 : slide[i] * 0.3), i ? slide[i] * 0.55 : 0);
    });
    const topY = layers[0].position.y;
    rods.forEach((rod) => { rod.scale.y = topY; rod.position.y = topY / 2; });
    model.rotation.y = lerp(-0.52, -0.2, show) + yaw * (1 - show * 0.5) + spin;
    pulses.forEach((p, i) => {
      const [x, z] = along(p.path, (time * 0.45 + i * 0.27) % 1);
      p.dot.position.set(x, p.y, z);
    });
    // Fit the model to the canvas, whatever its shape
    const aspect = width / height, half = Math.tan(MathUtils.degToRad(13));
    const distance = Math.max(2.6 / (half * aspect), lerp(2, 2.6, open) / half) + lerp(2.2, 1.1, show);
    direction.set(0, lerp(0.7, 1.75, show) + tilt, 1).normalize();
    camera.position.copy(direction).multiplyScalar(distance);
    const aimAt = lerp(topY / 2, topY * 0.75, show);
    camera.position.y += aimAt;
    camera.lookAt(0, aimAt, 0);
    renderer.render(scene, camera);
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; time += dt;
    draw(dt);
    frame = requestAnimationFrame(loop);
  }
  function run() {
    cancelAnimationFrame(frame);
    if (still.matches) { if (visible) draw(0); return; }
    if (visible && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw(0);
  }
  ready = true;
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  addEventListener('scroll', () => { if (still.matches && visible) draw(0); }, { passive: true });
  addEventListener('pointermove', (e) => {
    if (drag) { spin = clamp(drag.spin + (e.clientX - drag.x) * 0.008, -2.4, 2.4); if (still.matches) draw(0); }
    else if (e.pointerType === 'mouse') { aimX = e.clientX / innerWidth * 2 - 1; aimY = e.clientY / innerHeight * 2 - 1; }
  }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { drag = { x: e.clientX, spin }; canvas.classList.add('held'); } });
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { drag = null; canvas.classList.remove('held'); });
  canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('ready'));
  canvas.addEventListener('webglcontextrestored', () => { resize(); canvas.classList.add('ready'); });
  run();
  // Fetch the other pictures one at a time, so that none has to load in the middle of a scroll
  (async () => {
    for (let i = 1; i < screenUrls.length; i++) {
      await load(i).catch(() => {});
      await new Promise((next) => setTimeout(next, 120));
    }
  })();
}
