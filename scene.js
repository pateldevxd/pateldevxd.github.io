// Hero background: a neural network globe turning slowly behind the portrait, with signals running along its links.
import * as THREE from 'three';

const hero = document.querySelector('.hero');
const photo = document.querySelector('.me');
const canvas = document.querySelector('.scene');
const toggle = document.querySelector('#motion');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

try { start(); } catch (e) { canvas.remove(); toggle.remove(); console.warn('3D background is off:', e); }

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene(), globe = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(32, 1, 10, 9000);
  scene.add(globe);

  // Points spread evenly over a sphere, with a little depth
  const sphere = (n, depth) => [...Array(n)].map((_, i) => {
    const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(1 - Math.random() * depth);
  });
  const nodes = sphere(420, .16), dust = sphere(4902, .03);
  const links = new Set();
  nodes.forEach((p, i) => nodes.map((q, j) => [p.distanceToSquared(q), j]).sort((a, b) => a[0] - b[0]).slice(1, 5)
    .forEach(([, j]) => links.add(Math.min(i, j) + ',' + Math.max(i, j))));

  const uniforms = { time: { value: 0 }, grow: { value: still ? 1 : 0 }, size: { value: 1 }, radius: { value: 1 } };
  const common = `
    uniform float time, grow, size, radius; varying float vFade;
    vec4 place(vec3 p) {
      float wave = sin(p.x * 3.1 + time * .5) * sin(p.y * 2.7 - time * .4) * sin(p.z * 3.3 + time * .3);
      float e = 1. - pow(1. - grow, 3.);
      vec4 v = modelViewMatrix * vec4(p * (1. + wave * .09) * mix(1.7, 1., e), 1.);
      float front = (v.z - modelViewMatrix[3].z) / radius;
      vFade = mix(.16, 1., smoothstep(-1., .9, front)) * e;
      return v;
    }`;
  const shade = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, vertexShader: common + vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const build = (pts, extra = {}) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    for (const k in extra) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(extra[k]), 1));
    return g;
  };
  const dot = (scale, color, alpha) => shade(
    `attribute float seed; varying float vGlow;
     void main() { vec4 v = place(position); gl_Position = projectionMatrix * v;
       vGlow = pow(.5 + .5 * sin(time * 1.3 + seed * 40.), 6.);
       gl_PointSize = size * ${scale} * (1. + vGlow * .5); }`,
    `varying float vFade, vGlow;
     void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .25, d);
       gl_FragColor = vec4(mix(${color}, vec3(1., .78, .64), vGlow), a * vFade * ${alpha}); }`);
  const seeds = n => [...Array(n)].map(Math.random);

  globe.add(new THREE.Points(build(dust, { seed: seeds(dust.length) }), dot('1.7', 'vec3(.78,.81,.86)', '.42')));
  globe.add(new THREE.Points(build(nodes, { seed: seeds(nodes.length) }), dot('5.', 'vec3(.95,.96,1.)', '.95')));

  const ends = [], along = [], seed = [];
  for (const l of links) { const [i, j] = l.split(','), s = Math.random(); ends.push(nodes[i], nodes[j]); along.push(0, 1); seed.push(s, s); }
  globe.add(new THREE.LineSegments(build(ends, { along, seed }), shade(
    `attribute float along, seed; varying float vAlong, vSeed;
     void main() { vAlong = along; vSeed = seed; gl_Position = projectionMatrix * place(position); }`,
    `uniform float time; varying float vFade, vAlong, vSeed;
     void main() { float head = fract(time * (.1 + vSeed * .08) + vSeed * 17.) * 3.;
       float pulse = smoothstep(.3, 0., abs(vAlong - head)) ;
       gl_FragColor = vec4(mix(vec3(.72,.76,.82), vec3(1.,.72,.55), pulse), vFade * (.26 + pulse * .74)); }`)));
  globe.children.forEach(o => o.frustumCulled = false);

  let tx = 0, ty = 0, px = 0, py = 0;
  function draw(dt) {
    uniforms.time.value += dt; uniforms.grow.value = Math.min(1, uniforms.grow.value + dt / 2.2);
    px += (tx - px) * .05; py += (ty - py) * .05;
    globe.rotation.set(.22 + py * .16, uniforms.time.value * .09 + px * .3, .12);
    renderer.render(scene, camera);
  }
  function resize() {
    const H = hero.getBoundingClientRect(), R = photo.getBoundingClientRect(), ratio = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(ratio); renderer.setSize(H.width, H.height, false);
    const x = R.left + R.width * .5 - H.left - H.width / 2, y = H.height / 2 - (R.top + R.height * .46 - H.top);
    const dist = H.height / 2 / Math.tan(camera.fov * Math.PI / 360);
    camera.aspect = H.width / H.height; camera.far = dist * 4;
    camera.position.set(x, y, dist); camera.setViewOffset(H.width, H.height, -x, y, H.width, H.height);
    const radius = R.width * .47;
    globe.position.set(x, y, -radius); globe.scale.setScalar(radius * 1.12);
    uniforms.radius.value = radius * 1.12; uniforms.size.value = ratio * Math.max(.75, R.width / 640);
    draw(0);
  }

  let visible = true, playing = !still, last = 0, id = 0;
  const loop = now => { id = 0; draw(Math.min((now - last) / 1000, .05)); last = now; run(); };
  const run = () => { if (!id && playing && visible) id = requestAnimationFrame(loop); };
  const label = () => { toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation'); toggle.dataset.on = playing; };
  toggle.addEventListener('click', () => { playing = !playing; last = performance.now(); label(); run(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); run(); }).observe(hero);
  new ResizeObserver(resize).observe(hero);
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } });
  resize(); toggle.hidden = false; label(); last = performance.now(); run();
}
