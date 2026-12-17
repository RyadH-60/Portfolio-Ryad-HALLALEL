/* SCÈNE 3D : câbles et switch qui deviennent un cadenas (Three.js dessine, GSAP branche les câbles) */
import * as THREE from "./vendor/three.js";
import gsap from "./vendor/gsap.js";
const { RoundedBoxGeometry, RoomEnvironment } = THREE;

const N = 8, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

/* Crée la scène. progress() renvoie 0 (câbles branchés) à 1 (cadenas). */
export function createScene(box, { progress, start = 0, still = false, light = false, onPlug = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !light;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  box.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env; scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-3, 6, 6); key.castShadow = !light;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .06;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 });
  const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(5, 2, -4);
  scene.add(key, rim);
  const root = new THREE.Group(); scene.add(root);

  /* --- Le boîtier : switch, puis corps du cadenas --- */
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: .48, metalness: .1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x061113, roughness: .8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .8, roughness: .35 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 5, .07), bodyMat);
  body.castShadow = body.receiveShadow = true;
  root.add(body);
  const SW = [4.5, .92, 1.7], LK = [2.35, 1.75, .8], Y0 = -1.05;
  const ports = new THREE.Group(); root.add(ports);
  const px = i => (i - (N - 1) / 2) * .5, leds = [];
  for (let i = 0; i < N; i++) {
    const hole = new THREE.Mesh(new RoundedBoxGeometry(.34, .32, .06, 2, .025), dark); hole.position.set(px(i), -.06, 0);
    const pins = new THREE.Mesh(new THREE.BoxGeometry(.2, .03, .02), gold); pins.position.set(px(i), .06, .03);
    const led = new THREE.Mesh(new THREE.BoxGeometry(.09, .035, .02), new THREE.MeshStandardMaterial({ color: 0x3b4d50, roughness: .5 }));
    led.position.set(px(i), .22, .012);
    leds.push(led); ports.add(hole, pins, led);
  }
  const keyhole = new THREE.Group(); root.add(keyhole);
  const plateMat = new THREE.MeshStandardMaterial({ roughness: .4, metalness: .05 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .12, 48), plateMat); plate.rotation.x = Math.PI / 2; plate.castShadow = true;
  const kh = new THREE.Shape(); kh.absarc(0, .08, .11, -.9, Math.PI + .9, false); kh.lineTo(-.1, -.22); kh.lineTo(.1, -.22); kh.closePath();
  const hole = new THREE.Mesh(new THREE.ShapeGeometry(kh, 24), dark); hole.position.z = .062;
  keyhole.add(plate, hole);

  /* --- Les câbles : tubes recalculés à chaque image --- */
  const S = light ? 84 : 130, R = light ? 9 : 14, rad = .086;
  const uSignal = { value: new THREE.Color() };
  const cables = Array.from({ length: N }, (_, i) => {
    const g = new THREE.BufferGeometry(), nV = (S + 1) * (R + 1), idx = [];
    const pos = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const nor = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const sig = new THREE.BufferAttribute(new Float32Array(nV), 1).setUsage(THREE.DynamicDrawUsage);
    for (let a = 0; a < S; a++) for (let b = 0; b < R; b++) { const p = a * (R + 1) + b, q = p + R + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    g.setIndex(idx); g.setAttribute("position", pos); g.setAttribute("normal", nor); g.setAttribute("aSig", sig);
    const mat = new THREE.MeshStandardMaterial({ roughness: .42 });
    mat.onBeforeCompile = s => {
      s.uniforms.uSignal = uSignal;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSig;varying float vSig;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSig=aSig;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uSignal;varying float vSig;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uSignal,vSig);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uSignal*vSig*.55;");
    };
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; root.add(m);
    return { m, pos, nor, sig, mat, plug: 0, speed: .085 + (i * 37 % 10) * .006, phase: (i * .377) % 1 };
  });
  const plugMat = new THREE.MeshPhysicalMaterial({ color: 0xe9f4f4, roughness: .18, transparent: true, opacity: .78 });
  const plugs = cables.map(() => { const g = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(.27, .24, .42, 2, .03), plugMat); b.castShadow = true;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(.1, .03, .34), plugMat); clip.position.set(0, .15, .04); clip.rotation.x = -.12; g.add(b, clip); root.add(g); return g; });

  /* --- Les deux formes --- */
  const P = Array.from({ length: S + 1 }, () => new THREE.Vector3());
  const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3();
  const bez = (o, t, a, b, c, d) => { const k = 1 - t; return o.set(...[0, 1, 2].map(j => k * k * k * a[j] + 3 * k * k * t * b[j] + 3 * k * t * t * c[j] + t * t * t * d[j])); };
  function flow(o, i, u, t, plug) {              // u = 0 côté port, 1 hors de l'écran
    const c = i - (N - 1) / 2, x = px(i), y = Y0 - .06, z = SW[2] / 2 + .36, out = 1 - plug;
    const a = [x + c * .22 * out, y + .75 * out, z + 1.5 * out];
    bez(o, u, a, [a[0] + c * .1, a[1] - .25 + .2 * out, a[2] + 1.75], [c * .62 + .5, 1.35 + Math.abs(c) * .1, 2.1 - i * .12], [2.1 + c * .95, 5.6, -1.4 - i * .16]);
    const w = ss(u * 2.2) * (1 + out * .6);
    o.x += Math.sin(u * 5.2 - t * .55 + i * .55) * .3 * w;
    o.y += Math.sin(u * 4.1 - t * .42 + i * .4) * .17 * w;
    o.z += Math.cos(u * 4.6 - t * .48 + i * .7) * .26 * w;
    return o;
  }
  function lock(o, i, u) {
    const top = Y0 + .3 + LK[1] / 2;
    if (i < 3) {                                 // 3 câbles forment l'anse
      const r = .76 + (i - 1) * rad * 2.02, leg = .62, L = leg * 2 + Math.PI * r + .5; let s = u * L;
      const l = leg + .25;
      if (s < l) return o.set(r, top - .25 + s, 0);
      s -= l; if (s < Math.PI * r) return o.set(Math.cos(s / r) * r, top + leg + Math.sin(s / r) * r, 0);
      return o.set(-r, top + leg - (s - Math.PI * r), 0);
    }                                            // 5 câbles s'enroulent autour du corps
    const k = i - 3, r = .24, hx = LK[0] / 2 + rad * .8 - r, hz = LK[2] / 2 + rad * .8 - r, q = Math.PI * r / 2, y = Y0 + .3 + (k - 2) * .335;
    let s = u * (4 * hx + 4 * hz + 4 * q + .02);      // départ au milieu de l'arrière
    for (const [l, cx, cz, a0, dx, dz] of [[hx, 0, -hz - r, 0, 1, 0], [q, hx, -hz, -Math.PI / 2], [2 * hz, hx + r, -hz, 0, 0, 1], [q, hx, hz, 0], [2 * hx, hx, hz + r, 0, -1, 0], [q, -hx, hz, Math.PI / 2], [2 * hz, -hx - r, hz, 0, 0, -1], [q, -hx, -hz, Math.PI], [hx + .05, -hx, -hz - r, 0, 1, 0]]) {
      if (s <= l) return dx === undefined ? o.set(cx + Math.cos(a0 + s / r) * r, y, cz + Math.sin(a0 + s / r) * r) : o.set(cx + dx * s, y, cz + dz * s);
      s -= l;
    }
    return o.set(0, y, -hz - r);
  }
  function cable(c, i, t, p) {
    for (let a = 0; a <= S; a++) {
      const u = a / S, m = ss(p * 1.55 - u * .22 - (i % 4) * .05);
      flow(A, i, u, t, c.plug); lock(B, i, u);
      P[a].lerpVectors(A, B, m);
      P[a].z += Math.sin(m * Math.PI) * .9;      // passe devant le boîtier au lieu de le traverser
    }
    // Pendant la transformation, on lisse la courbe pour éviter les plis
    const mid = Math.sin(clamp(p) * Math.PI), passes = Math.round(mid * 26);
    for (let n = 0; n < passes; n++) for (let a = 1; a < S; a++) { P[a].x += ((P[a - 1].x + P[a + 1].x) / 2 - P[a].x) * .8; P[a].y += ((P[a - 1].y + P[a + 1].y) / 2 - P[a].y) * .8; P[a].z += ((P[a - 1].z + P[a + 1].z) / 2 - P[a].z) * .8; }
    const head = 1.15 - ((t * c.speed + c.phase) % 1) * 1.35, on = clamp(c.plug * 4 - 3);
    Nn.set(0, 0, 1);
    for (let a = 0; a <= S; a++) {
      T.subVectors(P[Math.min(S, a + 1)], P[Math.max(0, a - 1)]).normalize();
      Nn.addScaledVector(T, -Nn.dot(T)); if (Nn.lengthSq() < 1e-5) Nn.set(T.y, -T.x, 0); Nn.normalize(); Bn.crossVectors(T, Nn);
      const d = (a / S - head) / .035, g = Math.exp(-d * d) * on, r = rad * (1 + g * .32);
      for (let b = 0; b <= R; b++) {
        const an = b / R * TAU, cs = Math.cos(an), sn = Math.sin(an), k = a * (R + 1) + b;
        const nx = Nn.x * cs + Bn.x * sn, ny = Nn.y * cs + Bn.y * sn, nz = Nn.z * cs + Bn.z * sn;
        c.pos.setXYZ(k, P[a].x + nx * r, P[a].y + ny * r, P[a].z + nz * r); c.nor.setXYZ(k, nx, ny, nz); c.sig.setX(k, g);
      }
    }
    c.pos.needsUpdate = c.nor.needsUpdate = c.sig.needsUpdate = true;
    const g = plugs[i], s = 1 - ss(p * 3.5);
    g.visible = s > .01; g.scale.setScalar(s); g.position.copy(P[0]); T.subVectors(P[0], P[2]).normalize();
    g.lookAt(root.localToWorld(A.copy(P[0]).sub(T))); g.position.addScaledVector(T, .06);
  }

  /* --- Couleurs lues dans le CSS du site --- */
  const ledOn = new THREE.Color();
  function colors() {
    const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim();
    const main = new THREE.Color(v("--cable")), alt = new THREE.Color(v("--cable-2"));
    cables.forEach((c, i) => c.mat.color.copy(main).lerp(alt, [0, .55, .2, 1, .1, .7, .35, .9][i]));
    bodyMat.color.set(v("--boitier")); uSignal.value.set(v("--signal")); plateMat.color.set(v("--signal")); ledOn.set(v("--signal"));
    if (still) draw();
  }

  /* --- Boucle --- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }; let t = 0, last = 0, cur = start, visible = true;
  function draw() {
    const p = still ? start : cur, m = ss(p * 1.25 - .1);
    const z = k => SW[k] + (LK[k] - SW[k]) * m;
    body.scale.set(z(0), z(1), z(2)); body.position.y = Y0 + .3 * m;
    ports.position.set(0, Y0, SW[2] / 2 + .005); const ps = 1 - ss(p * 3); ports.visible = ps > .01; ports.scale.set(1, ps, ps);
    const ks = ss(p * 2.4 - 1.35); keyhole.visible = ks > .01; keyhole.scale.setScalar(Math.max(ks, .001)); keyhole.position.set(0, Y0 + .3, LK[2] / 2 + rad * 2);
    leds.forEach((l, i) => l.material.emissive.copy(ledOn).multiplyScalar(clamp(cables[i].plug * 6 - 5) * .9));
    cables.forEach((c, i) => cable(c, i, t, p));
    root.rotation.y = -.42 * (1 - m) - .32 * m + mouse.x * .12 + Math.sin(t * .25) * .03;
    root.rotation.x = .2 * (1 - m) + .1 * m + mouse.y * .06;
    root.position.x = cam.aspect > .85 ? .42 * (1 - m) : .1; root.position.y = -.1 - .12 * m; root.scale.setScalar(1 + .12 * m);
    renderer.render(scene, cam);
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t += dt;
    const k = 1 - Math.exp(-dt * 5); cur += (progress() - cur) * k;
    mouse.x += (mouse.tx - mouse.x) * k * .6; mouse.y += (mouse.ty - mouse.y) * k * .6;
    draw();
  }
  function size() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.5 : 2)); renderer.setSize(w, h);
    cam.aspect = w / h; cam.position.set(0, .35, Math.max(11.8, 9.8 / cam.aspect)); cam.lookAt(0, .1, 0); cam.updateProjectionMatrix(); draw();
  }
  const run = () => renderer.setAnimationLoop(!still && visible && !document.hidden ? frame : null);
  const ro = new ResizeObserver(size); ro.observe(box);
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; last = performance.now(); run(); }); io.observe(box);
  document.addEventListener("visibilitychange", run);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  if (still || start) cables.forEach(c => c.plug = 1);
  else cables.forEach((c, i) => gsap.to(c, { plug: 1, duration: 1.25, delay: .5 + [3, 4, 2, 5, 1, 6, 0, 7].indexOf(i) * .17, ease: "power3.inOut", onComplete: onPlug }));
  colors(); size(); run();
  return { colors, set(v, time) { cur = v; if (time != null) t = time; draw(); }, canvas: renderer.domElement };
}
