import * as THREE from "../vendor/three.module.min.js";

const TAU = Math.PI * 2;

const PALETTE = {
  rose: [0.95, 0.62, 0.74],
  petal: [0.84, 0.36, 0.52],
  cream: [0.97, 0.93, 0.87],
  gold: [0.95, 0.78, 0.46],
  mint: [0.55, 0.89, 0.73],
  leaf: [0.2, 0.62, 0.43],
};

function pick(arr) {
  return arr[(Math.random() * arr.length) | 0];
}

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

/* ---------- shapes ---------- */

function peonyPoint(out, col) {
  const r0 = Math.random();
  if (r0 < 0.08) {
    // stamen cluster
    const a = Math.random() * TAU;
    const rr = Math.pow(Math.random(), 0.6) * 0.32;
    out[0] = Math.cos(a) * rr;
    out[1] = Math.sin(a) * rr;
    out[2] = 0.25 + Math.random() * 0.18;
    col.push(...PALETTE.gold);
    return;
  }
  const layer = Math.min(5, Math.floor(Math.pow(Math.random(), 0.75) * 6));
  const petals = 5 + (layer % 2);
  const rot = layer * 0.63;
  const theta = Math.random() * TAU;
  const R = 0.5 + layer * 0.3;
  const lobe = Math.pow(Math.abs(Math.cos((petals * (theta + rot)) / 2)), 0.55);
  const rmax = R * (0.32 + 0.68 * lobe);
  const edge = Math.random() < 0.55;
  const r = edge ? rmax * (0.9 + Math.random() * 0.1) : rmax * Math.sqrt(Math.random());
  out[0] = Math.cos(theta) * r;
  out[1] = Math.sin(theta) * r;
  out[2] = 0.32 * r * r - layer * 0.08 + gauss() * 0.03 + 0.1 * Math.sin(theta * petals) * (r / R);
  if (layer < 2) col.push(...pick([PALETTE.cream, PALETTE.rose]));
  else if (layer < 4) col.push(...pick([PALETTE.rose, PALETTE.rose, PALETTE.petal]));
  else col.push(...pick([PALETTE.petal, PALETTE.rose, PALETTE.mint]));
}

function helixPoint(out, col) {
  const len = 5.4;
  const x = (Math.random() * 2 - 1) * len;
  const t = x * 1.55;
  const rad = 0.72;
  const r = Math.random();
  if (r < 0.7) {
    const strand = Math.random() < 0.5 ? 0 : Math.PI;
    out[0] = x;
    out[1] = Math.cos(t + strand) * rad + gauss() * 0.035;
    out[2] = Math.sin(t + strand) * rad + gauss() * 0.035;
    col.push(...(strand === 0 ? PALETTE.mint : PALETTE.rose));
  } else {
    const step = 0.26;
    const xs = Math.round(x / step) * step;
    const ts = xs * 1.55;
    const u = Math.random();
    const y1 = Math.cos(ts) * rad;
    const z1 = Math.sin(ts) * rad;
    out[0] = xs + gauss() * 0.01;
    out[1] = y1 + (-2 * y1) * u;
    out[2] = z1 + (-2 * z1) * u;
    col.push(...pick([PALETTE.cream, PALETTE.gold]));
  }
}

const ARCS = [];
function buildArcs(n) {
  ARCS.length = 0;
  const hubs = [];
  for (let i = 0; i < 26; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * TAU;
    const s = Math.sqrt(1 - u * u);
    hubs.push(new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)));
  }
  for (let i = 0; i < n; i++) {
    const a = pick(hubs);
    let b = pick(hubs);
    if (a === b) b = hubs[(hubs.indexOf(a) + 3) % hubs.length];
    ARCS.push([a, b]);
  }
  return hubs;
}

let HUBS = [];
function globePoint(out, col) {
  const R = 1.85;
  const r = Math.random();
  if (r < 0.62) {
    // fibonacci-ish random surface
    const u = Math.random() * 2 - 1;
    const a = Math.random() * TAU;
    const s = Math.sqrt(1 - u * u);
    out[0] = s * Math.cos(a) * R;
    out[1] = u * R;
    out[2] = s * Math.sin(a) * R;
    col.push(...pick([PALETTE.leaf, PALETTE.mint, PALETTE.mint]));
  } else if (r < 0.9) {
    // connection arcs between pharmacy hubs
    const [a, b] = pick(ARCS);
    const t = Math.random();
    const v = new THREE.Vector3().copy(a).lerp(b, t).normalize();
    const lift = 1 + Math.sin(Math.PI * t) * 0.22;
    out[0] = v.x * R * lift;
    out[1] = v.y * R * lift;
    out[2] = v.z * R * lift;
    col.push(...pick([PALETTE.rose, PALETTE.cream]));
  } else {
    // glowing hubs
    const h = pick(HUBS);
    out[0] = h.x * R + gauss() * 0.05;
    out[1] = h.y * R + gauss() * 0.05;
    out[2] = h.z * R + gauss() * 0.05;
    col.push(...PALETTE.gold);
  }
}

/* ---------- shaders ---------- */

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform vec2 uMouse;
  uniform float uAspect;
  uniform float uPixelRatio;
  uniform float uSize;
  attribute vec3 aHelix;
  attribute vec3 aGlobe;
  attribute vec3 aColorA;
  attribute vec3 aColorB;
  attribute vec3 aColorC;
  attribute vec4 aRand;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float m1 = clamp(uMorph, 0.0, 1.0);
    float m2 = clamp(uMorph - 1.0, 0.0, 1.0);
    float d = aRand.x * 0.4;
    float s1 = smoothstep(d, d + 0.6, m1);
    float s2 = smoothstep(d, d + 0.6, m2);

    vec3 p = mix(position, aHelix, s1);
    p = mix(p, aGlobe, s2);

    float turb = sin(3.14159 * s1) + sin(3.14159 * s2);
    p += (aRand.yzw - 0.5) * turb * 1.4;

    float t = uTime * (0.35 + aRand.y * 0.4);
    p += vec3(sin(t + aRand.z * 6.283), cos(t * 0.9 + aRand.w * 6.283), sin(t * 0.7 + aRand.y * 6.283)) * 0.035;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;

    vec2 ndc = clip.xy / clip.w;
    vec2 diff = ndc - uMouse;
    diff.x *= uAspect;
    float dist = length(diff);
    float force = smoothstep(0.32, 0.0, dist);
    vec2 dir = normalize(diff + vec2(1e-5));
    dir.x /= uAspect;
    clip.xy += dir * force * 0.09 * clip.w;

    gl_Position = clip;

    float size = uSize * (0.45 + aRand.x * 0.9) * (1.0 + force * 1.4);
    gl_PointSize = size * uPixelRatio / -mv.z;

    vec3 c = mix(aColorA, aColorB, s1);
    vColor = mix(c, aColorC, s2) + force * 0.25;
    vAlpha = 0.55 + aRand.w * 0.45;
  }
`;

const fragment = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = pow(smoothstep(0.5, 0.0, d), 1.7);
    gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
  }
`;

/* ---------- scenes ---------- */

const SCENES = {
  hero:     { morph: 0, x: 2.15, y: 0.05, scale: 1.0, opacity: 1.0, spin: [0, 0, 0.07], base: [-0.42, 0.18, 0] },
  science:  { morph: 1, x: 0, y: -0.75, scale: 1.0, opacity: 0.42, spin: [0.38, 0, 0], base: [0, 0, 0.18] },
  product:  { morph: 1, x: 0, y: 0, scale: 1.25, opacity: 0.2, spin: [0.3, 0, 0], base: [0, 0, -0.2] },
  network:  { morph: 2, x: -2.35, y: 0, scale: 1.0, opacity: 1.0, spin: [0, 0.16, 0], base: [0.32, 0, 0.12] },
  partners: { morph: 2, x: 0, y: 0, scale: 1.7, opacity: 0.22, spin: [0, 0.08, 0], base: [0.3, 0, 0] },
  founder:  { morph: 0, x: 0, y: 0, scale: 1.2, opacity: 0.17, spin: [0, 0, 0.04], base: [-0.25, 0, 0] },
  contact:  { morph: 0, x: -2.6, y: -0.2, scale: 0.95, opacity: 0.6, spin: [0, 0, 0.06], base: [-0.4, 0.2, 0] },
  page:     { morph: 0, x: 2.4, y: 0, scale: 0.95, opacity: 0.75, spin: [0, 0, 0.06], base: [-0.42, 0.18, 0] },
  pageGlobe:{ morph: 2, x: 2.4, y: 0, scale: 0.9, opacity: 0.7, spin: [0, 0.14, 0], base: [0.32, 0, 0.12] },
};

const MOBILE = {
  hero:     { x: 0, y: -0.85, scale: 0.72, opacity: 0.6 },
  science:  { scale: 0.7, opacity: 0.35 },
  product:  { opacity: 0.15 },
  network:  { x: 0, y: 0.6, scale: 0.75, opacity: 0.6 },
  contact:  { x: 0, y: 0, opacity: 0.3 },
  page:     { x: 0, y: 0.8, scale: 0.7, opacity: 0.4 },
  pageGlobe:{ x: 0, y: 0.8, scale: 0.7, opacity: 0.4 },
};

function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

export function createParticles(canvas, opts = {}) {
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) throw new Error("WebGL unavailable");

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 6.2);

  const isSmall = () => window.innerWidth < 1024;
  const count = opts.count || (isSmall() ? 4800 : 9000);

  HUBS = buildArcs(70);

  const pos = new Float32Array(count * 3);
  const helix = new Float32Array(count * 3);
  const globe = new Float32Array(count * 3);
  const rand = new Float32Array(count * 4);
  const colA = [];
  const colB = [];
  const colC = [];
  const tmp = [0, 0, 0];

  for (let i = 0; i < count; i++) {
    peonyPoint(tmp, colA);
    pos.set(tmp, i * 3);
    helixPoint(tmp, colB);
    helix.set(tmp, i * 3);
    globePoint(tmp, colC);
    globe.set(tmp, i * 3);
    rand[i * 4] = Math.random();
    rand[i * 4 + 1] = Math.random();
    rand[i * 4 + 2] = Math.random();
    rand[i * 4 + 3] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute("aHelix", new THREE.BufferAttribute(helix, 3));
  geometry.setAttribute("aGlobe", new THREE.BufferAttribute(globe, 3));
  geometry.setAttribute("aColorA", new THREE.Float32BufferAttribute(colA, 3));
  geometry.setAttribute("aColorB", new THREE.Float32BufferAttribute(colB, 3));
  geometry.setAttribute("aColorC", new THREE.Float32BufferAttribute(colC, 3));
  geometry.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));

  const uniforms = {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) },
    uAspect: { value: 1 },
    uPixelRatio: { value: 1 },
    uSize: { value: 34 },
    uOpacity: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  const spinner = new THREE.Group();
  const holder = new THREE.Group();
  spinner.add(points);
  holder.add(spinner);
  scene.add(holder);

  const state = { morph: 0, x: 0, y: 0, scale: 1, opacity: 0 };
  let target = { ...SCENES.hero };
  let sceneName = "hero";
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false };

  function resolve(name) {
    const base = SCENES[name] || SCENES.hero;
    const mob = isSmall() ? MOBILE[name] || {} : {};
    return { ...base, ...mob };
  }

  function setScene(name) {
    sceneName = name;
    target = resolve(name);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 1.6);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uAspect.value = w / h;
    uniforms.uPixelRatio.value = pr;
    uniforms.uSize.value = w < 640 ? 26 : 34;
    target = resolve(sceneName);
  }

  function onPointer(e) {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    mouse.active = true;
  }

  function onLeave() {
    mouse.active = false;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  resize();

  const clock = new THREE.Clock();
  let raf = 0;
  let running = true;

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.0025, dt);
    const kSlow = 1 - Math.pow(0.08, dt);

    state.morph += (target.morph - state.morph) * kSlow;
    state.x += (target.x - state.x) * k;
    state.y += (target.y - state.y) * k;
    state.scale += (target.scale - state.scale) * k;
    state.opacity += (target.opacity - state.opacity) * k;

    mouse.sx += ((mouse.active ? mouse.x : 0) - mouse.sx) * k;
    mouse.sy += ((mouse.active ? mouse.y : 0) - mouse.sy) * k;

    uniforms.uTime.value = t;
    uniforms.uMorph.value = state.morph;
    uniforms.uOpacity.value = state.opacity;
    uniforms.uMouse.value.set(mouse.active ? mouse.x : 9, mouse.active ? mouse.y : 9);

    holder.position.set(state.x, state.y, 0);
    holder.scale.setScalar(state.scale);
    holder.rotation.x = -mouse.sy * 0.18;
    holder.rotation.y = mouse.sx * 0.28;

    const axes = ["x", "y", "z"];
    for (let i = 0; i < 3; i++) {
      const ax = axes[i];
      const sp = target.spin[i];
      if (sp) spinner.rotation[ax] += sp * dt;
      else spinner.rotation[ax] = lerpAngle(spinner.rotation[ax], target.base[i], kSlow * 0.9);
    }

    renderer.render(scene, camera);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!running) {
      running = true;
      clock.getDelta();
      tick();
    }
  });

  tick();

  return {
    setScene,
    get scene() {
      return sceneName;
    },
  };
}
