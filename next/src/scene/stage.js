/* Ties the scene to the page: scrolling picks the shape, the theme picks the
   colours, and the dial and the buttons under it share one setting.

   Built to stay smooth on weak devices:
   - the scene follows the scroll position closely, with no long catch-up
   - it draws only when something changed, and nothing at all while covered
   - it watches its own frame times and steps the quality down when they slip */
import * as THREE from 'three';
import { createCloud } from './cloud.js';
import { CURSOR } from './shapes.js';

/* One entry per <section data-scene>. side: which half of a wide screen the
   shape sits in (-1 left, 1 right). */
const SCENES = {
  open:    { shape: 0, tumor: 0, car: 0, side: 1,    size: 1.2,  yaw: 0.42,  pitch: 0.12 },
  tumor:   { shape: 0, tumor: 1, car: 0, side: -1,   size: 1.32, yaw: -0.2,  pitch: 0.1 },
  crawler: { shape: 1, tumor: 1, car: 0, side: 1,    size: 1.05, yaw: -0.18, pitch: 0.08 },
  sql:     { shape: 2, tumor: 1, car: 0, side: -1,   size: 0.88, yaw: 0.34,  pitch: 0.06 },
  car:     { shape: 3, tumor: 1, car: 0, side: 1,    size: 0.92, yaw: -0.62, pitch: 0.2 },
  dash:    { shape: 3, tumor: 1, car: 1, side: 0,    size: 0.92, yaw: 1.57,  pitch: 0.06 },
  cursor:  { shape: 4, tumor: 1, car: 0, side: -1,   size: 1.05, yaw: 0.3,   pitch: 0.1 },
  end:     { shape: 5, tumor: 1, car: 0, side: 1,    size: 1.0,  yaw: 0,     pitch: 0 },
};

/* points: share of the particles. res: share of the screen's sharpness.
   idle: keep drifting while nobody touches the page. */
const TIERS = [
  { points: 1,    res: 1,    idle: true },
  { points: 0.85, res: 0.85, idle: true },
  { points: 0.65, res: 0.72, idle: true },
  { points: 0.4,  res: 0.58, idle: false },
];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const idle = (ms = 1500) => new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(r, { timeout: ms }) : setTimeout(r, 60)));

function buildInWorker(count) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./shapes.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { resolve(e.data); w.terminate(); };
    w.onerror = (e) => { reject(new Error(e.message || 'shape worker failed')); w.terminate(); };
    w.postMessage(count);
  });
}

export async function startStage({ canvas, stops, onStop }) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const query = new URLSearchParams(location.search);
  const forced = query.get('motion') === 'off'; // ?motion=off previews the still version
  let still = forced || reduce.matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const modest = small || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  const shapes = buildInWorker(small ? 20000 : 42000);
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, powerPreference: 'high-performance',
    antialias: !modest && (devicePixelRatio || 1) < 1.5,
    failIfMajorPerformanceCaveat: true, // drawn by the processor would be a slideshow; the page has a still for that
  });
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
  camera.position.z = 6;
  const cloud = createCloud(await shapes);
  scene.add(cloud.group);

  let cockpit = null, stop = 0;

  /* ---- Quality ---- */
  let tier = 0, boost = 1, dpr = 1, w = 1, h = 1;
  // a reload starts one step better than where the last visit ended, in case that was a passing hiccup
  try { tier = clamp((+sessionStorage.getItem('mdtier') || 0) - 1, 0, TIERS.length - 1); } catch {}
  if (query.has('tier')) tier = clamp(+query.get('tier') || 0, 0, TIERS.length - 1);
  tier = Math.max(tier, modest ? 1 : 0);

  function applySize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    const sharp = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(4.2e6 / (w * h)));
    dpr = Math.max(0.5, sharp * TIERS[tier].res);
    if (canvas.width === Math.floor(w * dpr) && canvas.height === Math.floor(h * dpr)) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function setTier(t) {
    tier = t; boost = cloud.setDensity(TIERS[t].points);
    try { sessionStorage.setItem('mdtier', t); } catch {}
    applySize();
  }

  // Steps down when the typical frame is late twice in a row while the page is
  // moving. Never back up, so it can't flicker between two settings.
  let times = [], since = 0, late = 0, best = 1000, quietUntil = performance.now() + 1500;
  function judge(ms, now) {
    if (now < quietUntil || ms > 250 || !document.hasFocus()) { times = []; late = 0; return; }
    if (!times.length) since = now;
    if (times.push(ms) < 10 || now - since < 450) return; // half a second, however few frames that is
    const typical = times.sort((a, b) => a - b)[Math.floor(times.length * 0.6)];
    times = [];
    best = Math.min(best, typical);
    late = typical > Math.min(21, Math.max(12.5, best * 1.5)) ? late + 1 : 0;
    if (late > 1 && tier < TIERS.length - 1) { late = 0; setTier(tier + 1); quietUntil = now + 700; }
  }

  /* ---- Page measurements ---- */
  let sections = [], cover = null;
  const coverEl = document.querySelector('[data-cover]');
  function measure() {
    applySize();
    const box = (el) => { const top = el.getBoundingClientRect().top + scrollY; return [top, top + el.offsetHeight]; };
    sections = [...document.querySelectorAll('[data-scene]')].map((el) => {
      const [top, bottom] = box(el);
      return { el, key: el.dataset.scene, from: top, to: Math.max(top, bottom - innerHeight) };
    });
    cover = coverEl ? box(coverEl) : null;
    wake();
  }

  /* Position along the list of scenes: 2.4 is 40% of the way from 2 to 3. */
  function scrollPosition() {
    const y = scrollY;
    for (let i = 0; i < sections.length; i++) {
      if (y <= sections[i].to || i === sections.length - 1) {
        if (i === 0 || y >= sections[i].from) return i;
        let a = sections[i - 1].to, b = sections[i].from;
        // where ordinary page content covers the scene, change shape behind it
        if (cover && cover[0] >= a && cover[1] <= b + 1) { a = cover[0]; b -= innerHeight * 0.4; }
        return i - 1 + ease(clamp((y - a) / (b - a) / 0.84 - 0.095));
      }
    }
    return 0;
  }

  /* ---- Theme ---- */
  let ink = '#fff', accent = '#fff';
  function readTheme() {
    const css = getComputedStyle(document.documentElement);
    ink = css.getPropertyValue('--particle').trim(); accent = css.getPropertyValue('--accent').trim();
    cloud.setColors(ink, accent); cockpit?.setColors(ink, accent);
    wake();
  }

  /* ---- Pointer ---- */
  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    aim.x = (e.clientX / innerWidth) * 2 - 1; aim.y = 1 - (e.clientY / innerHeight) * 2;
    wake();
  }, { passive: true });

  /* ---- Dial ---- */
  const dash = document.querySelector('[data-scene="dash"]');
  let drag = null, seated = 0, isSeated = false;
  function setStop(i, from) {
    const next = (i + stops.length) % stops.length;
    if (next === stop) return;
    stop = next; cockpit?.setStop(next); onStop(next, from); busyUntil = performance.now() + 900; wake();
  }
  const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
  const onDial = (e) => seated > 0.9 && cockpit && !e.target.closest('a, button') && cockpit.hits(...ndc(e));
  dash.addEventListener('pointerdown', (e) => {
    if (!onDial(e)) return;
    drag = { x: e.clientX, start: stop, moved: false };
    dash.setPointerCapture(e.pointerId); e.preventDefault();
  });
  dash.addEventListener('pointermove', (e) => {
    if (drag) {
      const steps = Math.round((e.clientX - drag.x) / 46);
      if (steps) drag.moved = true;
      setStop(drag.start + steps + stops.length * 10, 'dial');
    } else if (e.pointerType !== 'touch') dash.style.cursor = onDial(e) ? 'grab' : '';
  });
  const drop = () => { if (drag && !drag.moved) setStop(drag.start + 1, 'dial'); drag = null; };
  dash.addEventListener('pointerup', drop);
  dash.addEventListener('pointercancel', () => { drag = null; });

  /* ---- Frames ---- */
  let showing = false, at = null, raf = 0, last = 0, drawn = 0, time = 0, busyUntil = 0;
  function wake() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  function draw(dt) {
    const i = Math.min(sections.length - 2, Math.floor(at)), f = at - i;
    const A = SCENES[sections[i].key], B = SCENES[sections[i + 1].key];
    const v = (k) => mix(A[k], B[k], f);
    const car = v('car'); seated = car;
    if ((car > 0.8) !== isSeated) { isSeated = car > 0.8; dash.classList.toggle('is-seated', isSeated); }

    // Place the shape: beside the text on wide screens, above it on tall ones.
    const viewH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), viewW = viewH * camera.aspect;
    const tall = camera.aspect < 0.95;
    const fit = tall ? Math.min(0.62, viewW / 3.5) : Math.min(1, viewW / 6.2);
    const into = clamp(car / 0.62) ** 2;
    const g = cloud.group;
    g.position.set(tall ? 0 : v('side') * viewW * 0.235 * (1 - into), (tall ? viewH * 0.24 : 0) * (1 - into), into * 3.6);
    g.scale.setScalar(v('size') * fit * (1 + into * 1.4));
    const sway = still ? 0 : Math.sin(time * 0.35) * 0.16 * (1 - car);
    g.rotation.set(v('pitch') - look.y * 0.1, v('yaw') + sway + look.x * 0.28 * (1 - car), 0);

    // The cursors sweep back and forth: one glides, one is only seen now and then.
    const near = 1 - Math.abs(v('shape') - 4);
    showing = near > 0 && car < 0.5;
    if (showing) {
      const place = (t) => { const p = (t / 2.6) % 2; return (ease(p < 1 ? p : 2 - p) * 2 - 1) * CURSOR.reach; };
      const smooth = still ? 0 : place(time);
      cloud.uniforms.uTravel.value.set(Math.round((smooth / CURSOR.reach + 1) / 2 * CURSOR.steps) / CURSOR.steps * 2 * CURSOR.reach - CURSOR.reach, smooth);
    }

    cloud.uniforms.uTime.value = time;
    cloud.uniforms.uMotion.value = still ? 0 : 1;
    cloud.uniforms.uPx.value = h * dpr * (small ? 0.018 : 0.0146) * boost;
    cloud.update(v('shape'), v('tumor'), cockpit ? 1 - clamp((car - 0.3) / 0.35) : 1);

    renderer.clear();
    if (car < 0.66 || !cockpit) renderer.render(scene, camera);
    if (car > 0.44 && cockpit) {
      renderer.clearDepth();
      cockpit.update(car, dt, time, w / h, dpr * 2.1, look, still, TIERS[tier].points);
      renderer.render(cockpit.scene, cockpit.camera);
    }
  }

  function frame(now) {
    raf = 0;
    const ms = now - last; last = now;
    const target = scrollPosition();
    // Fully behind the page's ordinary content: stop until the next scroll.
    if (cover && scrollY >= cover[0] && scrollY + innerHeight <= cover[1]) { at = target; times = []; return; }

    const dt = clamp((now - drawn) / 1000, 0, 0.05);
    // Without motion the shapes switch instead of travelling.
    if (at === null || still) at = still ? Math.round(target) : target;
    else at += (target - at) * (1 - Math.exp(-dt * 20)); // just enough to round off the steps of a mouse wheel
    if (Math.abs(target - at) < 0.0004) at = target;
    const turn = still ? 0 : 1 - Math.exp(-dt * 6);
    look.x += (aim.x - look.x) * turn; look.y += (aim.y - look.y) * turn;

    if (still) { drawn = now; draw(dt); return; }
    if (at !== target || drag) busyUntil = Math.max(busyUntil, now + 250);
    const looking = Math.abs(aim.x - look.x) + Math.abs(aim.y - look.y) > 0.004;
    const busy = now < busyUntil || looking || showing; // a demo of smoothness has to be smooth itself
    if (busy) judge(ms, now);
    // The idle drift is slow: 60 or so frames a second is plenty, whatever the screen can do.
    if (busy || now - drawn > 11.5) { if (busy || TIERS[tier].idle) time += dt; drawn = now; draw(dt); }
    if (busy || TIERS[tier].idle) raf = requestAnimationFrame(frame);
  }

  const onScroll = () => { busyUntil = performance.now() + 250; wake(); };
  addEventListener('resize', measure);
  addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', () => {
    quietUntil = performance.now() + 1000;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake();
  });
  reduce.addEventListener('change', () => { still = forced || reduce.matches; at = null; wake(); });
  new ResizeObserver(measure).observe(document.body);

  /* Do first-use work now, in one corner pixel, so no scene stutters the first
     time it is scrolled to. */
  function rehearse(render) {
    renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
    render();
    renderer.setScissorTest(false);
  }
  setTier(tier); readTheme(); measure();
  rehearse(() => { for (let i = cloud.pairs - 1; i >= 0; i--) { cloud.pair(i); renderer.render(scene, camera); } });
  draw(0);

  (async () => {
    await idle();
    const { createCockpit } = await import('./cockpit.js');
    await Promise.all([document.fonts.load('800 54px Archivo'), document.fonts.load('600 40px "Space Grotesk"')]).catch(() => {});
    await idle();
    const c = createCockpit(renderer, stops, () => wake());
    c.setColors(ink, accent); c.setStop(stop);
    c.update(1, 0, 0, w / h, dpr * 2.1, look, true, 1);
    await renderer.compileAsync(c.scene, c.camera);
    await idle();
    rehearse(() => renderer.render(c.scene, c.camera));
    cockpit = c; quietUntil = performance.now() + 500; wake();
  })().catch((e) => console.warn('The dashboard could not load.', e));

  return { setStop, readTheme, get index() { return stop; }, get at() { return at; }, get tier() { return tier; }, get ready() { return !!cockpit; } };
}
