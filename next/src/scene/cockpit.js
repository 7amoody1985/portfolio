/* The dashboard inside the car: two screens and the dial that drives them.
   A generic interior, with no manufacturer's marks. Units are roughly metres,
   with the driver's eye near the origin looking down -z. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const CLUSTER = { x: -0.3, y: -0.1, z: -1.0, w: 0.64, h: 0.216 };
const SCREEN = { x: 0.35, y: -0.1, z: -0.97, w: 0.56, h: 0.21 };
const DIAL = { x: 0.4, y: -0.375, z: -0.72 };

function canvasTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { g: c.getContext('2d'), t, w, h };
}

function wrap(g, text, x, y, max, lh, lines) {
  let line = '', n = 0;
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > max && line) {
      g.fillText(line, x, y + n * lh); line = word; n += 1;
      if (n === lines) return;
    } else line = next;
  }
  g.fillText(line, x, y + n * lh);
}

export function createCockpit(renderer, stops, onReady) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const mats = [];
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ transparent: true, ...o }); mats.push(m); return m; };
  // big matt surfaces use the cheap shading model; only metal and gloss need reflections
  const matt = (o) => { const m = new THREE.MeshLambertMaterial({ transparent: true, ...o }); mats.push(m); return m; };
  const basic = (o) => { const m = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, ...o }); mats.push(m); return m; };
  const leather = matt({ color: '#191d1d' });
  const soft = matt({ color: '#0f1212' });
  const gloss = std({ color: '#050506', roughness: 0.34, metalness: 0.2 });
  const metal = std({ color: '#b9bdc4', roughness: 0.28, metalness: 1 });
  const darkMetal = std({ color: '#4a4d53', roughness: 0.38, metalness: 1 });
  const accent = basic({ color: '#ffa733' });

  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  };

  /* Dash: one side profile pulled across the car (shape x is distance ahead) */
  const s = new THREE.Shape();
  s.moveTo(2.1, -0.06);
  s.lineTo(1.35, 0.0);
  s.quadraticCurveTo(1.13, 0.025, 1.08, -0.05);
  s.lineTo(1.05, -0.235);
  s.quadraticCurveTo(0.96, -0.25, 0.93, -0.275);
  s.quadraticCurveTo(0.905, -0.3, 0.93, -0.36);
  s.lineTo(1.02, -0.52);
  s.lineTo(1.02, -1.1);
  s.lineTo(2.1, -1.1);
  const dashGeo = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false, curveSegments: 14 });
  dashGeo.translate(0, 0, -1.6);
  add(dashGeo, leather).rotation.y = Math.PI / 2;
  // trim line and ambient light along the shelf
  add(new THREE.BoxGeometry(3.2, 0.008, 0.008), darkMetal, 0, -0.262, -0.934);
  add(new THREE.BoxGeometry(3.2, 0.0035, 0.004), accent, 0, -0.27, -0.928);

  /* Air vents under the centre screen */
  add(new RoundedBoxGeometry(0.5, 0.062, 0.03, 3, 0.012), gloss, 0.36, -0.325, -0.905);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.47, 0.003, 0.03), darkMetal, 0.36, -0.303 - i * 0.0145, -0.893);

  /* Screens */
  const panel = (o, map, turn) => {
    const g = new THREE.Group();
    g.position.set(o.x, o.y, o.z); g.rotation.set(-0.06, turn, 0);
    add(new RoundedBoxGeometry(o.w + 0.03, o.h + 0.03, 0.028, 4, 0.012), gloss, 0, 0, -0.016, g);
    const face = add(new THREE.PlaneGeometry(o.w, o.h), basic({ map }), 0, 0, 0.0005, g);
    scene.add(g);
    return face;
  };
  const clusterDrawn = canvasTexture(1280, 432);
  const menu = canvasTexture(1280, 480);
  const clusterFace = panel(CLUSTER, clusterDrawn.t, 0.06);
  const screenFace = panel(SCREEN, menu.t, -0.17);

  const images = {};
  const loader = new THREE.TextureLoader();
  stops.forEach((stop) => {
    if (!stop.cluster) return;
    loader.load(`/cluster/${stop.cluster}.webp`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      t.repeat.y = 0.9; t.offset.y = 0.1; // the car draws its own strip along the bottom
      images[stop.cluster] = t;
      renderer.initTexture(t); // upload now, not on the first turn of the dial
      if (stops[index] === stop) { paint(); onReady(); }
    });
  });

  /* Steering wheel: only the top of it is in view */
  const wheel = new THREE.Group();
  wheel.position.set(CLUSTER.x, -0.455, -0.7); wheel.rotation.x = -0.42;
  add(new THREE.TorusGeometry(0.205, 0.0165, 20, 90), leather, 0, 0, 0, wheel);
  add(new RoundedBoxGeometry(0.15, 0.11, 0.05, 4, 0.024), soft, 0, -0.01, -0.015, wheel);
  for (const side of [-1, 1]) {
    add(new RoundedBoxGeometry(0.12, 0.032, 0.02, 3, 0.009), soft, side * 0.13, 0.004, -0.008, wheel);
    add(new RoundedBoxGeometry(0.06, 0.004, 0.022, 2, 0.002), darkMetal, side * 0.115, -0.016, -0.006, wheel);
  }
  scene.add(wheel);

  /* Console and dial */
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(DIAL.x, DIAL.y, DIAL.z); consoleGroup.rotation.x = 0.34;
  add(new RoundedBoxGeometry(0.36, 0.16, 0.62, 5, 0.03), leather, 0, -0.105, 0.06, consoleGroup);
  add(new RoundedBoxGeometry(0.29, 0.012, 0.4, 4, 0.006), gloss, 0, -0.024, 0.05, consoleGroup);
  const key = matt({ color: '#1f2424' });
  for (let i = 0; i < 4; i++) add(new RoundedBoxGeometry(0.03, 0.007, 0.05, 2, 0.003), key, (i < 2 ? -0.112 : 0.112), -0.016, (i % 2 ? 0.035 : -0.035), consoleGroup);
  add(new THREE.CylinderGeometry(0.077, 0.082, 0.01, 72), darkMetal, 0, -0.014, 0, consoleGroup);
  const ring = add(new THREE.TorusGeometry(0.0715, 0.0022, 10, 90), accent, 0, -0.008, 0, consoleGroup);
  ring.rotation.x = Math.PI / 2;

  const dial = new THREE.Group();
  const teeth = 72, knurl = new THREE.Shape();
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2, r = i % 2 ? 0.0615 : 0.0592;
    if (i) knurl.lineTo(Math.cos(a) * r, Math.sin(a) * r); else knurl.moveTo(r, 0);
  }
  const knurlGeo = new THREE.ExtrudeGeometry(knurl, { depth: 0.03, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0025, bevelSegments: 2 });
  add(knurlGeo, metal, 0, -0.004, 0, dial).rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(0.054, 0.056, 0.004, 72), gloss, 0, 0.0295, 0, dial);
  add(new THREE.TorusGeometry(0.0545, 0.0012, 8, 80), metal, 0, 0.0315, 0, dial).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.0035, 0.0015, 0.018), accent, 0, 0.0322, -0.04, dial);
  consoleGroup.add(dial);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 20), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.01; consoleGroup.add(hit);
  scene.add(consoleGroup);

  /* Windscreen frame */
  for (const side of [-1, 1]) {
    const p = add(new RoundedBoxGeometry(0.075, 1.5, 0.09, 3, 0.02), soft, side * 1.28, 0.42, -1.12);
    p.rotation.z = side * 0.4; p.rotation.x = -0.5;
  }

  /* The road ahead, in the same particles as the rest of the page */
  const n = 7000, pos = new Float32Array(n * 3), lane = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const kind = Math.random(), z = -Math.random() * 60;
    let x, y = -1.15;
    if (kind < 0.16) { x = (Math.random() < 0.5 ? -1.9 : 1.9) + (Math.random() - 0.5) * 0.07; lane[i] = 1; }
    else {
      const side = Math.random() < 0.5 ? -1 : 1;
      const o = 3 + Math.random() ** 1.6 * 24; x = side * o;
      y += (0.5 + 0.5 * Math.sin(x * 0.55 + Math.sin(z * 0.21))) * (0.5 + 0.5 * Math.sin(z * 0.4189 * 0.5)) * Math.min(1, (o - 3) / 9) * 3.4;
    }
    pos.set([x, y, z], i * 3);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  roadGeo.setAttribute('aLane', new THREE.BufferAttribute(lane, 1));
  const roadU = { uTime: { value: 0 }, uPx: { value: 4 }, uOpacity: { value: 0 }, uInk: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() } };
  const road = new THREE.Points(roadGeo, new THREE.ShaderMaterial({
    uniforms: roadU, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aLane; uniform float uTime, uPx; varying float vA, vL;
      void main() {
        vec3 p = position; p.z = mod(p.z + uTime * 5., 60.) - 60.;
        float dash = step(.45, fract(position.z / 5.));
        vL = aLane; vA = smoothstep(-60., -30., p.z) * mix(.55, dash, aLane);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPx * mix(1., 1.5, aLane) * 9. / -mv.z, 1.2, uPx * 2.2);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uAccent; uniform float uOpacity; varying float vA, vL;
      void main() {
        float a = smoothstep(.5, .3, length(gl_PointCoord - .5)) * vA * uOpacity;
        if (a < .01) discard;
        gl_FragColor = vec4(mix(uInk, uAccent, vL), a);
        #include <colorspace_fragment>
      }`,
  }));
  road.frustumCulled = false; road.renderOrder = -1;
  scene.add(road);

  /* Light: a little from the sky, the rest from the screens */
  scene.add(new THREE.HemisphereLight('#dbe6e4', '#1a1712', 0.75));
  const sky = new THREE.DirectionalLight('#dbe6e4', 0.9); sky.position.set(0.4, 1.4, -1.2); scene.add(sky);
  const clusterLight = new THREE.PointLight('#ff9a4d', 0.5, 1.6, 1.6); clusterLight.position.set(CLUSTER.x, -0.12, -0.8); scene.add(clusterLight);
  const screenLight = new THREE.PointLight('#cfe3df', 0.32, 1.6, 1.6); screenLight.position.set(SCREEN.x, -0.12, -0.8); scene.add(screenLight);

  /* ---- What the screens show ------------------------------------------- */
  let shown = -1, index = 0, angle = 0, focus = 0, accentHex = '#ffa733';
  const apps = [...new Set(stops.map((x) => x.app))];

  function paintMenu() {
    const { g, t, w, h } = menu, stop = stops[index];
    g.fillStyle = '#081011'; g.fillRect(0, 0, w, h);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    apps.forEach((name, i) => {
      const y = 82 + i * 122, on = name === stop.app;
      if (on) { g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.roundRect(28, y - 40, 410, 104, 16); g.fill(); g.fillStyle = accentHex; g.fillRect(28, y - 18, 6, 60); }
      g.fillStyle = on ? '#fff' : '#8b919c'; g.font = '600 40px "Space Grotesk", sans-serif'; g.fillText(name, 62, y + 26);
    });
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(474, 42, 2, h - 84);
    const same = stops.filter((x) => x.app === stop.app);
    if (same.length > 1) same.forEach((x, i) => {
      const y = 98 + i * 98, on = x === stop;
      g.strokeStyle = on ? accentHex : '#555c68'; g.lineWidth = 5; g.beginPath(); g.arc(536, y - 13, 15, 0, 7); g.stroke();
      if (on) { g.fillStyle = accentHex; g.beginPath(); g.arc(536, y - 13, 7, 0, 7); g.fill(); }
      g.fillStyle = on ? '#fff' : '#a2a8b4'; g.font = `${on ? 600 : 400} 42px "Space Grotesk", sans-serif`; g.fillText(x.name, 576, y);
    });
    else {
      g.fillStyle = '#fff'; g.font = '800 54px Archivo, sans-serif'; wrap(g, stop.screen[0], 516, 108, w - 560, 60, 2);
      g.fillStyle = '#b7bdc8'; g.font = '400 36px "Space Grotesk", sans-serif'; wrap(g, stop.screen[1], 516, 248, w - 560, 50, 4);
    }
    t.needsUpdate = true;
  }

  function paintCluster() {
    const { g, t, w, h } = clusterDrawn, id = stops[index].id;
    g.fillStyle = '#040506'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (id === 'carlink') {
      g.strokeStyle = accentHex; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(410, 330); g.lineTo(410, 215); g.quadraticCurveTo(410, 160, 465, 160); g.lineTo(545, 160); g.stroke();
      g.beginPath(); g.moveTo(505, 108); g.lineTo(560, 160); g.lineTo(505, 212); g.stroke();
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '800 104px Archivo, sans-serif'; g.fillText('250 m', 630, 218);
      g.fillStyle = '#aab2bf'; g.font = '500 40px "Space Grotesk", sans-serif'; g.fillText('Turn right', 634, 280);
      g.fillStyle = '#7d8591'; g.font = '400 30px "Space Grotesk", sans-serif'; g.fillText('Example turn', 634, 330);
    } else {
      g.fillStyle = '#fff'; g.font = '800 150px Archivo, sans-serif'; g.fillText('P', w / 2, 250);
      g.fillStyle = '#aab2bf'; g.font = '500 38px "Space Grotesk", sans-serif'; g.fillText('Picture when parked, sound only while driving', w / 2, 335);
    }
    t.needsUpdate = true;
  }

  function paint() {
    const stop = stops[index], img = stop.cluster && images[stop.cluster];
    if (!stop.cluster) paintCluster();
    clusterFace.material.map = img || clusterDrawn.t;
    clusterLight.color.set(stop.glow);
    paintMenu();
  }
  paint();

  const ray = new THREE.Raycaster();

  return {
    scene, camera,
    get index() { return index; },
    setStop(i) { index = i; paint(); },
    repaint: paint,
    setColors(ink, acc) {
      roadU.uInk.value.set(ink); roadU.uAccent.value.set(acc);
      accentHex = acc; accent.color.set(acc); paint();
    },
    hits(x, y) { ray.setFromCamera(new THREE.Vector2(x, y), camera); return ray.intersectObject(hit).length > 0; },
    /* c: 0 outside the car, 1 seated. Returns true while the dial still turns. */
    update(c, dt, time, aspect, px, look, still, share) {
      const target = -index * (Math.PI / 6);
      const step = still ? 1 : 1 - Math.exp(-dt * 11);
      angle += (target - angle) * step;
      dial.rotation.y = angle;

      const o = Math.min(1, Math.max(0, (c - 0.45) / 0.4));
      if (o !== shown) { shown = o; mats.forEach((m) => { m.opacity = o; m.depthWrite = o > 0.5; m.transparent = o < 1; }); }
      roadGeo.setDrawRange(0, Math.round(n * share)); roadU.uOpacity.value = o * 0.9; roadU.uTime.value = time; roadU.uPx.value = px;

      // Wide screens see the whole dash. Tall ones look at one screen at a time.
      const tall = aspect < 0.95;
      const wantFocus = tall ? (stops[index].cluster || stops[index].id === 'carlink' ? CLUSTER.x : SCREEN.x) : 0.03;
      focus += (wantFocus - focus) * (still || c < 0.5 ? 1 : 1 - Math.exp(-dt * 5));
      const hTan = tall ? 0.36 : 0.76;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(hTan / aspect));
      if (!tall) camera.fov = Math.min(68, Math.max(46, camera.fov));
      camera.aspect = aspect;
      consoleGroup.position.x = tall ? focus : DIAL.x;
      consoleGroup.position.y = tall ? -0.43 : DIAL.y;
      wheel.visible = !tall;
      const back = (1 - Math.min(1, Math.max(0, (c - 0.4) / 0.6))) ** 2;
      camera.position.set(focus * (tall ? 1 : 0.6) + look.x * 0.025, 0.13 + look.y * 0.012 + back * 0.08, 0.04 + back * 0.8);
      camera.lookAt(focus, tall ? -0.13 : -0.135, -1);
      camera.updateProjectionMatrix();
      return Math.abs(target - angle) > 0.002 || Math.abs(wantFocus - focus) > 0.001;
    },
  };
}
