/* The particle cloud and the scan that turns one shape into the next. */
import * as THREE from 'three';
import { RANGE, TUMOR } from './shapes.js';

/* Only the two shapes in play are bound at a time: A turns into B. */
const vertex = /* glsl */ `
  // position.x is the point's random seed; the places come from aA and aB
  attribute vec4 aA, aAN, aB, aBN; // xyz + brightness, normal + highlight
  uniform vec2 uTravel; // how far the cursors have gone: in steps, smoothly
  uniform float uFrom, uMix, uTumor, uTime, uPx, uMotion;
  varying float vAlpha, vHot;
  float travel(float mark) { return step(.05, mark) * uTravel.x + step(.05, -mark) * uTravel.y; }
  float line(float d) { return exp(-d * d / .0022); }

  void main() {
    float f = uMix, rnd = position.x;
    vec3 a = aA.xyz * RANGE, b = aB.xyz * RANGE;
    a.x += travel(aAN.x) * step(3.5, uFrom);
    b.x += travel(aBN.x) * step(2.5, uFrom) * step(uFrom, 3.5);
    float plane = mix(-1.9, 2.3, f);
    float k = smoothstep(0., .62, plane - a.x + (rnd - .5) * .3);

    vec3 p = mix(a, b, k);
    float mid = sin(k * 3.14159);
    float ang = rnd * 251.;
    p += mid * .2 * uMotion * vec3(sin(ang), cos(ang * 1.7), sin(ang * 2.3));
    p += uMotion * .006 * vec3(sin(uTime * .9 + ang), cos(uTime * .8 + ang * 1.3), 0.);

    float moving = step(.002, f) * step(f, .998);
    float glow = moving * line(a.x - plane);
    // the first scan only looks: it passes through the brain and finds the tumor
    float look = step(.002, uTumor) * step(uTumor, .998) * step(uFrom + uMix, .002);
    glow = max(glow, look * line(a.x - mix(-1.5, 1.5, uTumor)));

    float brain = step(uFrom, .5); // its tumor stays dark until the scan finds it
    float hot = mix(aAN.w * mix(1., smoothstep(.55, .8, uTumor), brain), aBN.w, k);
    float shade = mix(aA.w, aB.w, k);
    vec3 n = mix(aAN.xyz, aBN.xyz, k);

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float solid = smoothstep(.2, .8, length(n));
    vec3 vn = normalize(normalMatrix * (n + 1e-5));
    float facing = dot(vn, normalize(-mv.xyz));
    float front = mix(1., mix(.02, 1., smoothstep(-.05, .5, facing)), solid);
    // light from the upper left, so folds and panels have a bright and a dark side
    float lit = dot(vn, vec3(-.421, .748, .514));
    front *= mix(1., .3 + .95 * smoothstep(-.35, .95, lit), solid);

    float dim = 1. - .62 * smoothstep(.5, .9, uTumor) * (1. - k) * brain * (1. - hot);
    vAlpha = clamp(shade * front * dim, 0., 1.);
    float orb = step(3.5, uFrom) * k; // the closing dot is shaded like a ball, not lit up flat
    vAlpha = max(vAlpha, max(glow * .95, hot * .9 * (1. - orb)));
    vHot = clamp(max(glow, hot), 0., 1.);

    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPx * (.75 + .5 * rnd) * (1. + .45 * vHot) / -mv.z;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uInk, uAccent;
  uniform float uOpacity;
  varying float vAlpha, vHot;
  void main() {
    float d = length(gl_PointCoord - .5);
    float disc = smoothstep(.5, .3, d);
    float a = disc * vAlpha * uOpacity;
    if (a < .01) discard;
    gl_FragColor = vec4(mix(uInk, uAccent, vHot), a);
    #include <colorspace_fragment>
  }
`;

export function createCloud({ seed, shapes }) {
  const total = seed.length / 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 4, true));
  const sets = shapes.map(({ pos, nor }) => [new THREE.BufferAttribute(pos, 4, true), new THREE.BufferAttribute(nor, 4, true)]);
  let from = -1;
  function pair(i) {
    if (i === from) return;
    from = i;
    geo.setAttribute('aA', sets[i][0]); geo.setAttribute('aAN', sets[i][1]);
    geo.setAttribute('aB', sets[i + 1][0]); geo.setAttribute('aBN', sets[i + 1][1]);
    uniforms.uFrom.value = i;
  }

  const uniforms = {
    uFrom: { value: 0 }, uMix: { value: 0 }, uTumor: { value: 0 }, uTime: { value: 0 }, uPx: { value: 10 },
    uMotion: { value: 1 }, uTravel: { value: new THREE.Vector2() }, uOpacity: { value: 1 },
    uInk: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() },
  };
  pair(0);
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    defines: { RANGE: RANGE.toFixed(2) }, vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;

  const group = new THREE.Group();
  group.add(points);

  // The scan itself: a sheet of light with a bright edge.
  const sheetMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  const sheetGeo = new THREE.PlaneGeometry(1.7, 2.3);
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  sheet.add(new THREE.LineSegments(new THREE.EdgesGeometry(sheetGeo), edgeMat));
  sheet.rotation.y = Math.PI / 2;
  group.add(sheet);

  // Detection box: corner brackets around the tumor.
  const h = 0.235, c = 0.1, pts = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const o = [x * h, y * h, z * h];
    pts.push(...o, o[0] - x * c, o[1], o[2], ...o, o[0], o[1] - y * c, o[2], ...o, o[0], o[1], o[2] - z * c);
  }
  const boxGeo = new THREE.BufferGeometry();
  boxGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const boxMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  const box = new THREE.LineSegments(boxGeo, boxMat);
  box.position.set(...TUMOR);
  group.add(box);

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  return {
    group, uniforms, pair, pairs: shapes.length - 1,
    /* Draw a share of the points, a little larger to make up for the gaps. */
    setDensity(share) { geo.setDrawRange(0, Math.round(total * share)); return share ** -0.3; },
    setColors(ink, accent) {
      uniforms.uInk.value.set(ink); uniforms.uAccent.value.set(accent);
      sheetMat.color.set(accent); edgeMat.color.set(accent); boxMat.color.set(accent);
    },
    update(shape, tumor, opacity) {
      const i = Math.min(shapes.length - 2, Math.floor(shape)), f = shape - i;
      pair(i);
      uniforms.uMix.value = f; uniforms.uTumor.value = tumor; uniforms.uOpacity.value = opacity;
      const looking = shape < 0.002 && tumor > 0.002 && tumor < 0.998;
      const t = looking ? tumor : f;
      const on = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.5 * opacity * uniforms.uMotion.value;
      const show = looking || (f > 0.002 && f < 0.998);
      sheet.visible = show;
      sheet.position.x = looking ? -1.5 + 3 * tumor : -1.9 + 4.2 * f;
      sheetMat.opacity = show ? 0.055 * on : 0;
      edgeMat.opacity = show ? 0.7 * on : 0;
      const b = smooth(0.7, 0.98, tumor) * (1 - smooth(0.05, 0.3, shape));
      box.visible = b > 0.001;
      boxMat.opacity = b * opacity;
      box.scale.setScalar(1.7 - 0.7 * b);
    },
  };
}
