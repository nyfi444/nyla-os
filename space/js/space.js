// The solar system: a sun for the vault, a planet per top-level folder, notes orbiting as moons,
// links drawn as light between them. Exposes a small API for the overlay in main.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as SH from './shaders.js';

// [surface, bands, glow]
export const PALETTES = [
  ['#ffb36b', '#ff5d8f', '#ffd29a'], ['#7cc8ff', '#2f4dff', '#a8ddff'], ['#c79bff', '#5b2dff', '#dcc0ff'],
  ['#6bffd2', '#16809a', '#a5ffe6'], ['#ff8fd8', '#9a2dff', '#ffbfeb'], ['#ffe28a', '#e0782a', '#fff2c0'],
  ['#8affa1', '#1f8a5e', '#c4ffd2'], ['#ff7a6b', '#7d1f3e', '#ffb0a4'], ['#a8b8ff', '#3f43a0', '#d4dcff'],
  ['#ffc4a8', '#c9467f', '#ffe2d4'], ['#7af0ff', '#4f26b8', '#bdf9ff'], ['#f0e6ff', '#7f739e', '#ffffff'],
];

function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const gauss = rnd => (rnd() + rnd() + rnd() - 1.5) / 1.5;
const col = h => new THREE.Color(h);

function glowTexture(stops = [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, s]) => grd.addColorStop(o, s)); g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function nebulaTexture(rnd) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 256 + gauss(rnd) * 120, y = 256 + gauss(rnd) * 120, r = 60 + rnd() * 170;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.08})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  }
  return new THREE.CanvasTexture(c);
}

export function createSpace(host, labelHost, data, hooks = {}) {
  const rnd = mulberry32(20261130);
  const W = () => innerWidth, H = () => innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#02030a');
  const camera = new THREE.PerspectiveCamera(52, W() / H(), 0.5, 30000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.minDistance = 6; controls.maxDistance = 9000; controls.rotateSpeed = 0.5;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.85, 0.6, 0.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const timeU = { value: 0 };
  const cutU = { value: 1.01 };

  // ---------- Planets ----------
  const groups = new Map();
  data.notes.forEach((n, i) => { if (!groups.has(n.planet)) groups.set(n.planet, []); groups.get(n.planet).push(i); });
  const loose = groups.get('Loose notes') || []; groups.delete('Loose notes');
  const names = [...groups.keys()].sort();

  const SUN_R = 34;
  const planets = [];
  let orbitR = SUN_R * 3.2;
  names.forEach((name, pi) => {
    const idx = groups.get(name), n = idx.length;
    const pal = PALETTES[pi % PALETTES.length];
    const pr = 3.2 + Math.sqrt(n) * 0.95;
    const hasRing = n >= 40;
    const inner = pr * (hasRing ? 2.7 : 1.9);
    const extent = inner + pr * (1.2 + Math.sqrt(n) * 0.16);
    orbitR += extent + (pi ? 70 : 0);
    const p = {
      name, label: name.replace(/^\d+\s+/, ''), num: (name.match(/^\d+/) || [''])[0], idx, pal, pr, extent, inner,
      r: orbitR, theta0: rnd() * Math.PI * 2, omega: 150 / Math.pow(orbitR, 1.5),
      inc: (rnd() - 0.5) * 0.14, tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * 0.5, 0, (rnd() - .5) * 0.5)),
      pos: new THREE.Vector3(), group: new THREE.Group(),
    };
    orbitR += extent;

    const mat = new THREE.ShaderMaterial({ ...SH.planet,
      uniforms: { uA: { value: col(pal[0]) }, uB: { value: col(pal[1]) }, uC: { value: col(pal[2]) }, uSeed: { value: rnd() * 50 }, uTime: timeU } });
    p.mesh = new THREE.Mesh(new THREE.SphereGeometry(pr, 64, 48), mat);
    p.mesh.rotation.z = (rnd() - 0.5) * 0.6;
    p.group.add(p.mesh);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,255,255,.5)'], [0.35, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]),
      color: col(pal[2]), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    halo.scale.setScalar(pr * 4.5); p.group.add(halo);

    if (hasRing) {
      const rIn = pr * 1.45, rOut = pr * 2.35;
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 160, 1), new THREE.ShaderMaterial({ ...SH.ring,
        uniforms: { uA: { value: col(pal[0]) }, uC: { value: col(pal[2]) }, uIn: { value: rIn }, uOut: { value: rOut }, uSeed: { value: rnd() * 9 } },
        transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      ringMesh.quaternion.copy(p.tilt).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
      p.group.add(ringMesh);
    }
    scene.add(p.group);

    const pts = [];
    for (let k = 0; k <= 256; k++) { const a = k / 256 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * p.r, 0, Math.sin(a) * p.r)); }
    const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: col(pal[0]), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
    orbit.rotation.x = p.inc; scene.add(orbit);
    planets.push(p);
  });
  const maxR = orbitR;

  // ---------- Sun ----------
  const sunGroup = new THREE.Group();
  sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), new THREE.ShaderMaterial({ ...SH.sun, uniforms: { uTime: timeU } })));
  [[SUN_R * 7, '#ffb070', 0.7], [SUN_R * 22, '#ff6fae', 0.22], [SUN_R * 50, '#7a5cff', 0.12]].forEach(([s, c, o]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col(c), blending: THREE.AdditiveBlending, transparent: true, opacity: o, depthWrite: false }));
    sp.scale.setScalar(s); sunGroup.add(sp);
  });
  scene.add(sunGroup);

  // ---------- Stars + nebulae ----------
  {
    const N = 9000, pos = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N), ph = new Float32Array(N);
    const tints = ['#ffffff', '#cfd8ff', '#ffe6c9', '#e3ccff', '#bff4ff'].map(col);
    for (let i = 0; i < N; i++) {
      const v = new THREE.Vector3(gauss(rnd), gauss(rnd) * 0.6, gauss(rnd)).normalize().multiplyScalar(9000 + rnd() * 9000);
      pos.set([v.x, v.y, v.z], i * 3);
      const t = tints[(rnd() * tints.length) | 0], b = 0.35 + rnd() * 0.65; c.set([t.r * b, t.g * b, t.b * b], i * 3);
      s[i] = rnd() < 0.03 ? 3 + rnd() * 3 : 0.8 + rnd() * 1.6; ph[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ ...SH.stars, uniforms: { uTime: timeU }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

    const neb = nebulaTexture(rnd);
    ['#7b3dff', '#ff4fa3', '#1fb5c9', '#3d5bff', '#ff7a4f', '#b04fff', '#2fd6a0'].forEach((h, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: neb, color: col(h), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.07 + rnd() * 0.06, depthWrite: false }));
      const a = i / 7 * Math.PI * 2 + rnd();
      sp.position.set(Math.cos(a) * (3500 + rnd() * 3000), (rnd() - 0.5) * 3000, Math.sin(a) * (3500 + rnd() * 3000));
      sp.scale.setScalar(5000 + rnd() * 5000); sp.material.rotation = rnd() * 6; scene.add(sp);
    });
  }

  // ---------- Notes ----------
  const N = data.notes.length;
  const deg = new Uint16Array(N); data.links.forEach(([a, b]) => { deg[a]++; deg[b]++; });
  const times = data.notes.map(n => n.ctime); const tMin = Math.min(...times), tMax = Math.max(...times);
  const born = new Float32Array(N); data.notes.forEach((n, i) => { born[i] = (n.ctime - tMin) / Math.max(1, tMax - tMin); });
  const orb = data.notes.map(() => null);
  const nColor = new Float32Array(N * 3), nSize = new Float32Array(N), nDim = new Float32Array(N).fill(1);
  const planetOf = new Int16Array(N).fill(-1);

  planets.forEach((p, pi) => {
    const regions = [...new Set(p.idx.map(i => data.notes[i].region))].sort();
    p.regions = regions;
    p.idx.forEach(i => {
      const reg = regions.indexOf(data.notes[i].region);
      const base = col(p.pal[rnd() < 0.6 ? 2 : 0]).offsetHSL((reg - regions.length / 2) * 0.025, 0, (rnd() - 0.5) * 0.1);
      nColor.set([base.r, base.g, base.b], i * 3);
      const r = p.inner + Math.pow(rnd(), 0.8) * (p.extent - p.inner);
      const sector = regions.length > 1 ? (reg / regions.length) * Math.PI * 2 : 0;
      const spread = regions.length > 1 ? (Math.PI * 2 / regions.length) * 0.8 : Math.PI * 2;
      orb[i] = { r, phi: sector + rnd() * spread, w: 0.22 * Math.pow(p.inner / r, 1.5), y: gauss(rnd) * p.pr * 0.28, tilt: p.tilt };
      planetOf[i] = pi;
    });
  });
  loose.forEach((i, k) => {
    nColor.set([1, 0.85, 0.65], i * 3);
    orb[i] = { r: SUN_R * 1.7 + k * 4, phi: rnd() * 6.28, w: 0.3, y: gauss(rnd) * 4, tilt: new THREE.Quaternion() };
  });
  data.notes.forEach((n, i) => { nSize[i] = 1.6 + Math.log2(1 + n.words) / 3.2 + Math.sqrt(deg[i]) * 0.3; });

  const nPos = new Float32Array(N * 3);
  const noteGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(nPos, 3).setUsage(THREE.DynamicDrawUsage);
  const dimAttr = new THREE.BufferAttribute(nDim, 1).setUsage(THREE.DynamicDrawUsage);
  noteGeo.setAttribute('position', posAttr); noteGeo.setAttribute('aColor', new THREE.BufferAttribute(nColor, 3));
  noteGeo.setAttribute('aSize', new THREE.BufferAttribute(nSize, 1)); noteGeo.setAttribute('aBorn', new THREE.BufferAttribute(born, 1));
  noteGeo.setAttribute('aDim', dimAttr);
  const scaleU = { value: H() * 0.75 };
  const notePoints = new THREE.Points(noteGeo, new THREE.ShaderMaterial({ ...SH.notes, uniforms: { uScale: scaleU, uCut: cutU },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  notePoints.frustumCulled = false; scene.add(notePoints);

  // ---------- Links ----------
  function makeLines(list, opacity) {
    const L = list.length, pos = new Float32Array(L * 6), c = new Float32Array(L * 6), b = new Float32Array(L * 2);
    list.forEach(([a, z], k) => {
      c.set(nColor.subarray(a * 3, a * 3 + 3), k * 6); c.set(nColor.subarray(z * 3, z * 3 + 3), k * 6 + 3);
      b[k * 2] = b[k * 2 + 1] = Math.max(born[a], born[z]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(c, 3)); g.setAttribute('aBorn', new THREE.BufferAttribute(b, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...SH.links, uniforms: { uCut: cutU, uOpacity: { value: opacity } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false; m.userData.list = list; scene.add(m); return m;
  }
  const same = data.links.filter(([a, b]) => planetOf[a] === planetOf[b]);
  const cross = data.links.filter(([a, b]) => planetOf[a] !== planetOf[b]);
  const intraLines = makeLines(same, 0.03);
  const crossLines = makeLines(cross, 0.014);
  let hiLines = null;

  const neighbors = Array.from({ length: N }, () => []);
  data.links.forEach(([a, b]) => { neighbors[a].push(b); neighbors[b].push(a); });

  function fillLines(m) {
    const arr = m.geometry.attributes.position.array, list = m.userData.list;
    for (let k = 0; k < list.length; k++) {
      const a = list[k][0] * 3, b = list[k][1] * 3, o = k * 6;
      arr[o] = nPos[a]; arr[o + 1] = nPos[a + 1]; arr[o + 2] = nPos[a + 2];
      arr[o + 3] = nPos[b]; arr[o + 4] = nPos[b + 1]; arr[o + 5] = nPos[b + 2];
    }
    m.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- Motion ----------
  const tmp = new THREE.Vector3();
  function placePlanet(p, t) {
    const a = p.theta0 + p.omega * t, x = Math.cos(a) * p.r, z = Math.sin(a) * p.r;
    p.pos.set(x, -z * Math.sin(p.inc), z * Math.cos(p.inc));
    p.group.position.copy(p.pos);
  }
  function placeNotes(t) {
    for (let i = 0; i < N; i++) {
      const o = orb[i], a = o.phi + o.w * t;
      tmp.set(Math.cos(a) * o.r, o.y, Math.sin(a) * o.r).applyQuaternion(o.tilt);
      if (planetOf[i] >= 0) tmp.add(planets[planetOf[i]].pos);
      nPos[i * 3] = tmp.x; nPos[i * 3 + 1] = tmp.y; nPos[i * 3 + 2] = tmp.z;
    }
    posAttr.needsUpdate = true;
  }

  // ---------- Labels ----------
  const labels = planets.map((p, pi) => {
    const el = document.createElement('div'); el.className = 'pl';
    el.innerHTML = `<small>${p.num ? p.num + ' · ' : ''}${p.idx.length} notes</small>${p.label}`;
    el.onclick = () => api.flyToPlanet(pi); labelHost.appendChild(el); return el;
  });
  const proj = new THREE.Vector3();
  function toScreen(v) {
    proj.copy(v).project(camera);
    return { x: (proj.x + 1) / 2 * W(), y: (1 - proj.y) / 2 * H(), front: proj.z < 1 };
  }
  const pxPerUnit = d => (H() / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / d;
  // Names hide behind the overlay (greeting, planet list, note reader) instead of printing over it.
  const OVERLAY = '.hero, .legend, .card:not([hidden])';
  function updateLabels() {
    const boxes = [...document.querySelectorAll(OVERLAY)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
    planets.forEach((p, pi) => {
      const s = toScreen(p.pos), d = camera.position.distanceTo(p.pos), el = labels[pi];
      if (!s.front) { el.style.opacity = 0; return; }
      const y = s.y + p.pr * pxPerUnit(d) + 8;
      const covered = boxes.some(r => s.x > r.left - 40 && s.x < r.right + 40 && y > r.top - 30 && y < r.bottom + 10);
      el.style.left = s.x + 'px'; el.style.top = y + 'px';
      el.style.opacity = d < p.extent * 0.9 || covered ? 0 : 1;
      el.style.pointerEvents = covered ? 'none' : '';
    });
  }

  // ---------- Camera flights ----------
  let follow = () => new THREE.Vector3(), flyDist = null;
  controls.addEventListener('start', () => { flyDist = null; });
  const overviewDist = maxR * 1.05;
  camera.position.set(0, maxR * 2.2, maxR * 4.2);
  flyDist = overviewDist;

  // Easing is per second, not per frame, so flights take the same time at any frame rate.
  const ease = (k, dt) => 1 - Math.pow(1 - k, dt * 60);
  function steer(dt) {
    const want = follow(), d = want.clone().sub(controls.target).multiplyScalar(ease(0.075, dt));
    controls.target.add(d); camera.position.add(d);
    if (flyDist != null) {
      const off = camera.position.clone().sub(controls.target), L = off.length(), nl = L + (flyDist - L) * ease(0.055, dt);
      off.setLength(nl); camera.position.copy(controls.target).add(off);
      if (Math.abs(nl - flyDist) < flyDist * 0.004) flyDist = null;
    }
  }

  // ---------- Picking ----------
  let hover = -1, selected = -1, down = null;
  function pick(mx, my) {
    let best = -1, bestD = 14 * 14;
    for (let i = 0; i < N; i++) {
      if (born[i] > cutU.value || nDim[i] < 0.5) continue;
      tmp.set(nPos[i * 3], nPos[i * 3 + 1], nPos[i * 3 + 2]); const s = toScreen(tmp);
      if (!s.front) continue; const dd = (s.x - mx) ** 2 + (s.y - my) ** 2;
      if (dd < bestD) { bestD = dd; best = i; }
    }
    if (best >= 0) return { note: best };
    for (let pi = 0; pi < planets.length; pi++) {
      const p = planets[pi], s = toScreen(p.pos); if (!s.front) continue;
      const rpx = p.pr * pxPerUnit(camera.position.distanceTo(p.pos));
      if ((s.x - mx) ** 2 + (s.y - my) ** 2 < Math.max(rpx, 10) ** 2) return { planet: pi };
    }
    return {};
  }
  const el = renderer.domElement;
  el.addEventListener('pointermove', e => {
    const h = pick(e.clientX, e.clientY);
    const nh = h.note ?? -1;
    if (nh !== hover) { hover = nh; if (selected < 0) setHighlight(hover); }
    el.style.cursor = h.note != null || h.planet != null ? 'pointer' : 'grab';
    hooks.onHover?.(h, e.clientX, e.clientY);
  });
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const h = pick(e.clientX, e.clientY);
    if (h.note != null) { api.select(h.note); hooks.onSelect?.(h.note); }
    else if (h.planet != null) api.flyToPlanet(h.planet);
  });
  el.addEventListener('pointerleave', () => hooks.onHover?.({}, 0, 0));

  function setHighlight(i) {
    if (hiLines) { scene.remove(hiLines); hiLines.geometry.dispose(); hiLines = null; }
    if (i < 0) return;
    hiLines = makeLines(neighbors[i].map(j => [i, j]), 0.9);
  }

  // ---------- Loop ----------
  let paused = false, simT = 0, last = performance.now(), replay = null;
  function frame(now) {
    const dt = Math.min(0.5, (now - last) / 1000); last = now;
    timeU.value += dt; if (!paused) simT += Math.min(dt, 0.05);
    planets.forEach(p => { placePlanet(p, simT); p.mesh.rotation.y += dt * 0.08; });
    placeNotes(simT);
    if (intraLines.visible) fillLines(intraLines);
    if (crossLines.visible) fillLines(crossLines);
    if (hiLines) fillLines(hiLines);
    if (replay) {
      const k = Math.min(1, (now - replay.start) / replay.ms); cutU.value = k * 1.0001;
      replay.tick?.(new Date((tMin + k * (tMax - tMin)) * 1000), born.filter(b => b <= cutU.value).length);
      if (k >= 1) { replay.done?.(); replay = null; cutU.value = 1.01; }
    }
    steer(dt); controls.update(); updateLabels();
    composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  addEventListener('resize', () => {
    camera.aspect = W() / H(); camera.updateProjectionMatrix();
    renderer.setSize(W(), H()); composer.setSize(W(), H()); scaleU.value = H() * 0.75;
  });

  const notePos = i => new THREE.Vector3(nPos[i * 3], nPos[i * 3 + 1], nPos[i * 3 + 2]);
  const api = {
    planets, neighbors, deg, planetOf,
    flyToPlanet(pi) { const p = planets[pi]; selected = -1; setHighlight(-1); follow = () => p.pos.clone(); flyDist = p.extent * 2.6; hooks.onPlanet?.(pi); },
    select(i) { selected = i; setHighlight(i); follow = () => notePos(i); flyDist = Math.max(45, (planets[planetOf[i]]?.pr || 10) * 4.5); },
    deselect() { selected = -1; setHighlight(hover); },
    overview() { selected = -1; setHighlight(-1); follow = () => new THREE.Vector3(); flyDist = overviewDist; },
    setPaused(b) { paused = b; },
    setLinks(mode) { intraLines.visible = mode === 'all'; crossLines.visible = mode !== 'none'; },
    setFilter(set) { for (let i = 0; i < N; i++) nDim[i] = !set || set.has(i) ? 1 : 0.12; dimAttr.needsUpdate = true; },
    replay(tick, done) { cutU.value = 0; replay = { start: performance.now(), ms: 14000, tick, done }; follow = () => new THREE.Vector3(); flyDist = overviewDist * 0.85; },
    colorOf(i) { return `rgb(${nColor.slice(i * 3, i * 3 + 3).map(v => Math.round(Math.min(1, v) * 255)).join(',')})`; },
  };
  return api;
}
