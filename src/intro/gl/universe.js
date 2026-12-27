import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { CameraRail } from './path.js';
import { vinylMaterial, glowMaterial, beamMaterial, photoMaterial, chapterLight } from './materials.js';
import { textSprite, radial, GOLD, MAGENTA, VIOLET } from './textures.js';
import { WORDS, STATIONS, MOMENTS, SCENE_SWITCH, TOTAL, YEARS, WALL, range, smooth, easeInOut, easeIn, clamp, lerp } from '../core/timeline.js';
import { ALBUMS, SINGLES } from '../data/catalog.js';
import { GALLERY, TIMELINE } from '../data/content.js';

// Scene B — inside the record. One long flight down -Z through four chapters.

const [W_ORIGIN, W_SOUND, W_LEGACY, W_STAGE] = WORDS;
const ST = STATIONS;
const YEAR_Z = (i) => -186 - i * 8; // where the camera rests for each year; its picture hangs YEAR_AHEAD further on
const YEAR_AHEAD = 15;
const coarse = matchMedia('(pointer: coarse)').matches;

const PALETTE = [
  { u: SCENE_SWITCH, deep: '#1b0b27', haze: '#d9a441', haze2: '#5b31c9' },
  { u: W_SOUND.u[0], deep: '#150b32', haze: '#d12e7b', haze2: '#5b31c9' },
  { u: W_LEGACY.u[0], deep: '#110906', haze: '#a8741c', haze2: '#4a1d5c' },
  { u: W_STAGE.u[0], deep: '#170512', haze: '#a82460', haze2: '#6a1830' },
];

const NOISE_GLSL = /* glsl */ `
  float h(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }`;

export async function createUniverse({ envMap, tex, assets, renderer }) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.environmentIntensity = 1.0;
  scene.fog = new THREE.FogExp2('#12081a', 0.0105);
  scene.background = new THREE.Color('#07040a');
  const clickables = [];
  const disposables = [];

  // ── sky: nebula baked once into a cube map, tinted per zone every frame ────────
  const noiseRT = new THREE.WebGLCubeRenderTarget(256);
  {
    const bake = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 48, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `${NOISE_GLSL}
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float c1 = fbm(d * 2.4), c2 = fbm(d * 5.0);
          gl_FragColor = vec4(smoothstep(.35, .95, c1) * (.55 + .45 * c2), smoothstep(.45, 1., c2), 0., 1.);
        }`,
    });
    bake.add(new THREE.Mesh(geo, mat));
    new THREE.CubeCamera(0.1, 20, noiseRT).update(renderer, bake);
    geo.dispose();
    mat.dispose();
  }
  disposables.push(noiseRT);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: noiseRT.texture }, uDeep: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() },
      uHaze2: { value: new THREE.Color() }, uEnergy: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform samplerCube uNoise; uniform float uEnergy; uniform vec3 uDeep, uHaze, uHaze2; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec2 nz = textureCube(uNoise, d).rg;
        float ahead = smoothstep(-.2, 1., -d.z);
        vec3 col = uDeep;
        col += uHaze * nz.x * .34 * (0.7 + ahead * .6) * (1. + uEnergy * .8);
        col += uHaze2 * nz.y * .22;
        col += uHaze * pow(max(-d.z, 0.), 24.) * .25;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // ── stars ────────────────────────────────────────────────────────────────────
  const STARS = coarse ? 1800 : 6000;
  const sPos = new Float32Array(STARS * 3), sCol = new Float32Array(STARS * 3), sSeed = new Float32Array(STARS);
  const palette = [new THREE.Color('#fff4e0'), new THREE.Color(GOLD), new THREE.Color(MAGENTA), new THREE.Color('#b9a6ff')];
  for (let i = 0; i < STARS; i++) {
    const r = 14 + Math.pow(Math.random(), 0.7) * 150, a = Math.random() * Math.PI * 2;
    sPos.set([Math.cos(a) * r, Math.sin(a) * r * 0.75, 40 - Math.random() * 980], i * 3);
    const c = palette[Math.random() < 0.72 ? 0 : Math.random() < 0.6 ? 1 : Math.random() < 0.6 ? 2 : 3];
    sCol.set([c.r, c.g, c.b], i * 3);
    sSeed[i] = Math.random();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  starGeo.setAttribute('seed', new THREE.BufferAttribute(sSeed, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uHigh: { value: 0 }, uSpeed: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float seed; uniform float uTime, uPx, uHigh, uSpeed; varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float tw = .55 + .45 * sin(uTime * (1. + seed * 3.) + seed * 40.);
        gl_PointSize = (1.2 + seed * 2.6) * uPx * (1. + uHigh * 1.4) * (90. / -mv.z) * (1. + uSpeed * .6);
        gl_PointSize = clamp(gl_PointSize, 0., 14. * uPx);
        vA = tw * smoothstep(900., 120., -mv.z) * smoothstep(0., 6., -mv.z);
        vC = color;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float s = smoothstep(.5, 0., d); gl_FragColor = vec4(vC * (s * s * 1.6) * vA, 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  // ── camera-rig lights (light whatever is in front of us) ─────────────────────
  scene.add(new THREE.AmbientLight('#2a1838', 1.0));
  const rigKey = new THREE.PointLight('#ffd08a', 900, 0, 2);
  const rigRim = new THREE.PointLight(MAGENTA, 700, 0, 2);
  const rigFill = new THREE.PointLight(VIOLET, 400, 0, 2);
  scene.add(rigKey, rigRim, rigFill);

  // ── 1 · the groove tunnel ─────────────────────────────────────────────────────
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const grooveMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBass: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uBass, uFade; varying vec2 vUv;
      void main(){
        float ry = vUv.y * 260.;
        float rings = pow(.5 + .5 * sin(ry + uTime * 5.), 14.);
        rings = mix(0.15, rings, 1.0 - smoothstep(0.8, 2.5, fwidth(ry)));   // band-limited: no moiré
        float spokes = .55 + .45 * sin(vUv.x * 6.2831 * 18. + uTime * .5);
        float flow = .5 + .5 * sin(vUv.y * 24. - uTime * 2.4);
        vec3 gold = vec3(.85, .64, .26), mag = vec3(.82, .18, .48);
        vec3 col = mix(gold, mag, flow) * rings * spokes * (.12 + uBass * .45);
        float ends = smoothstep(0., .08, vUv.y) * smoothstep(1., .85, vUv.y);
        gl_FragColor = vec4(col * ends * uFade, 1.);
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const groove = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 84, 64, 1, true), grooveMat);
  groove.rotation.x = Math.PI / 2;
  groove.position.z = -36;
  tunnel.add(groove);
  const rings = [];
  const ringCols = [GOLD, MAGENTA, '#f3d58a', VIOLET];
  for (let i = 0; i < 19; i++) {
    const r = 6.2 + (i % 3) * 0.5;
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, i % 4 === 0 ? 0.07 : 0.035, 8, 128), glowMaterial(ringCols[i % 4], 0.5));
    m.position.z = -4 - i * 3.9;
    rings.push(m);
    tunnel.add(m);
  }
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(15, 0.16, 8, 160), glowMaterial(MAGENTA, 1));
  exitRing.position.z = -82;
  tunnel.add(exitRing);
  let pulseZ = -1e4, lastBeat = 0;

  // ── 2 · the chapter words: black-mirror faces, gold edges, walls cut like a record's groove ──
  const font = new FontLoader().parse(assets.fontAnton);
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: '#0b0710', metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.2,
    iridescence: 0.55, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 650], envMapIntensity: 1.8,
  });
  // the studio still mirrors in the faces, but the camera's own lamps don't: up close they were loose green and blue dots
  faceMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular *= smoothstep(14.0, 34.0, length(vViewPosition)) * 0.5;
      clearcoatSpecularDirect *= smoothstep(14.0, 34.0, length(vViewPosition)) * 0.5;`);
  };
  faceMat.customProgramCacheKey = () => 'mirror-face';
  const geoCache = new Map();
  const words = WORDS.map((w) => buildWord(font, w, faceMat, geoCache));
  words.forEach((w) => scene.add(w.group));

  // a soft shadow behind each print and sleeve, so it reads as an object hanging in the light
  const shadowTex = radial('rgba(3,1,8,0.82)');
  function castShadow(m, w, h) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.32, h * 1.32), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
    sh.position.set(w * 0.07, -h * 0.1, -0.4);
    m.add(sh);
    m.userData.shadow = sh;
  }

  // ── 3 · ORIGIN — floating memories + the golden timeline rail ─────────────────
  const gallery = new THREE.Group();
  scene.add(gallery);
  // right of the path (story cards live on the left), closer and bigger so each print gets its moment
  const galleryLayout = [[4.6, 0.9, -169, -0.3], [9.6, -0.9, -176, -0.42]];
  // finished prints: the photo on a paper mat with a deeper bottom margin, its caption printed on the mat
  const MAT = 0.3, MAT_BOTTOM = 1.05;
  const inkLabel = (text, width) => {
    const map = textSprite(text.toUpperCase(), { font: '"Archivo", sans-serif', weight: 700, size: 66, color: '#3a2f24' }).material.map;
    return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  };
  function makePrint({ src, caption, w: rw = 1, h: rh = 1 }, h) {
    const w = h * rw / rh;
    const W = w + MAT * 2, H = h + MAT + MAT_BOTTOM;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), photoMaterial(tex(src), { print: { mat: MAT, bottom: MAT_BOTTOM }, size: [W, H] }));
    const cap = inkLabel(caption, Math.min(W * 0.92, 6));
    cap.position.set(0, -H / 2 + MAT_BOTTOM / 2, 0.01);
    cap.renderOrder = 1; // drawn after its print, never under it
    m.add(cap);
    castShadow(m, W, H);
    m.userData.cap = cap;
    return m;
  }
  const galleryMats = GALLERY.map((g, i) => {
    const [x, y, z, ry] = galleryLayout[i];
    const m = makePrint(g, 5.2);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    Object.assign(m.userData, { baseY: y, seed: i * 1.7 });
    gallery.add(m);
    return m;
  });

  // the years: one picture per entry hung along a golden line, each exactly where the camera rests
  // while that entry's text is up (YEARS drives both), its year standing over it
  const story = new THREE.Group();
  scene.add(story);
  const railPts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    railPts.push(new THREE.Vector3(6 + Math.sin(t * 9) * 0.9, -4.1 + Math.cos(t * 7) * 0.3, lerp(YEAR_Z(0) + 12, YEAR_Z(TIMELINE.length - 1) - YEAR_AHEAD - 8, t)));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const railMat = glowMaterial(GOLD, 0.95);
  const railTube = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 240, 0.04, 8), railMat);
  story.add(railTube);
  const haloTex = radial('rgba(217,164,65,0.9)');
  const years = TIMELINE.map((item, i) => {
    const z = YEAR_Z(i) - YEAR_AHEAD;
    const g = new THREE.Group();
    const t = range(z, railPts[0].z, railPts[24].z), p = railCurve.getPoint(t);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 24), glowMaterial('#ffd98a', 0.6));
    core.position.copy(p);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.copy(p).add(new THREE.Vector3(0, 0, -0.4));
    const { art } = item;
    let pic;
    if (art.caption) pic = makePrint(art, art.w > art.h ? 4.2 : 5);
    else {
      pic = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), photoMaterial(tex(art.src), { sleeve: true }));
      castShadow(pic, 5.6, 5.6);
    }
    pic.position.set(6.7, -1.3, z);
    pic.rotation.y = -0.2;
    pic.rotation.z = (i % 2 ? 1 : -1) * 0.025;
    const label = textSprite(item.year, { size: 380, color: '#ede4d3' });
    label.position.set(6.5, 3.05, z + 1);
    label.scale.set(6.8, 3.4, 1);
    label.renderOrder = 2;
    g.add(core, halo, pic, label);
    story.add(g);
    return { g, core, halo, pic, label };
  });

  // ── 4 · SOUND — EQ halo around the word, a helix of singles, the album carousel ──
  const EQ_BARS = 128;
  const eq = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1, 0.2), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }), EQ_BARS);
  eq.position.z = WORDS[1].z - 3;
  const eqColor = new THREE.Color();
  for (let i = 0; i < EQ_BARS; i++) {
    eqColor.set(GOLD).lerp(new THREE.Color(MAGENTA), Math.abs(Math.sin((i / EQ_BARS) * Math.PI)));
    eq.setColorAt(i, eqColor.multiplyScalar(1.5));
  }
  scene.add(eq);
  const eqDummy = new THREE.Object3D();
  const EQ_R = 17;

  const singles = new THREE.Group();
  scene.add(singles);
  const singleMeshes = SINGLES.filter((s) => s.slug !== 'bet-on-her').map((s, i) => {
    const size = 2.6 + (i % 3) * 0.35;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), photoMaterial(tex(s.cover), { sleeve: true }));
    castShadow(m, size, size);
    // a helix the camera flies down the axis of
    const a = i * 0.78 + 0.6;
    m.position.set(Math.cos(a) * 7.2, Math.sin(a) * 4.8, -336 - i * 1.5);
    m.lookAt(0, 0, m.position.z + 8);
    m.userData = { ...m.userData, baseY: m.position.y, seed: i * 2.3, track: s, hover: 0 };
    clickables.push(m);
    singles.add(m);
    return m;
  });
  const hero = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), photoMaterial(tex('/intro/img/covers/bet-on-her-cover.webp'), { sleeve: true }));
  castShadow(hero, 6.4, 6.4);
  // left of the path: the SOUND cards trail on the right
  hero.position.set(-6.2, 0.4, -371);
  hero.rotation.y = 0.32;
  hero.userData = { ...hero.userData, baseY: 0.4, seed: 1, track: SINGLES.find((s) => s.slug === 'bet-on-her'), hover: 0 };
  clickables.push(hero);
  scene.add(hero);

  const CAROUSEL_Z = -404, CAROUSEL_R = 13;
  const carousel = new THREE.Group();
  carousel.position.set(0, 0.2, CAROUSEL_Z);
  scene.add(carousel);
  const sleeves = ALBUMS.map((a, i) => {
    const holder = new THREE.Group();
    carousel.add(holder);
    const coverTex = tex(a.cover);
    const sleeve = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), photoMaterial(coverTex, { sleeve: true }));
    sleeve.position.z = 0.05;
    const recMat = vinylMaterial(coverTex, { labelR: 0.36, tint: a.tone, lightAngle: 1.2, fade: true });
    const rec = new THREE.Mesh(new THREE.CircleGeometry(1, 96), recMat); // vinyl shader works on a unit disc
    rec.scale.setScalar(2.85);
    rec.position.set(0, 0, -0.05);
    holder.add(rec, sleeve);
    sleeve.userData = { album: a, hover: 0, index: i };
    clickables.push(sleeve);
    return { holder, sleeve, rec, recMat, album: a, index: i };
  });
  let carouselR = CAROUSEL_R;
  const layoutCarousel = (r) => {
    carouselR = r;
    sleeves.forEach(({ holder, index }) => {
      const ang = (index / ALBUMS.length) * Math.PI * 2;
      holder.position.set(Math.sin(ang) * r, 0, Math.cos(ang) * r);
      holder.rotation.y = ang;
    });
  };
  layoutCarousel(CAROUSEL_R);

  // ── 5 · LEGACY — the gold coin, the ISM, the screening room ───────────────────
  const coinTex = tex('/intro/img/brand/cap-coin.webp');
  const coinFace = new THREE.MeshStandardMaterial({ map: coinTex, metalness: 0.75, roughness: 0.32, emissive: '#ffffff', emissiveMap: coinTex, emissiveIntensity: 0.18, transparent: true });
  const coinEdge = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.25 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.36, 96), [coinEdge, coinFace, coinFace]);
  const coinGroup = new THREE.Group();
  coin.rotation.x = Math.PI / 2;
  coinGroup.add(coin);
  coinGroup.position.set(5.8, 0.6, -522);
  coinGroup.userData = { spin: 0 };
  coin.userData = { onClick: () => { coinGroup.userData.spin += Math.PI * 4; }, hover: 0 };
  clickables.push(coin);
  scene.add(coinGroup);
  const coinGlow = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: radial('rgba(217,164,65,0.45)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  coinGlow.position.set(5.8, 0.6, -526);
  scene.add(coinGlow);

  const ismTitle = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: tex('/intro/img/ism/title.webp'), transparent: true, depthWrite: false, toneMapped: false }));
  ismTitle.position.set(6.6, 1.2, -549);
  ismTitle.rotation.y = -0.25;
  scene.add(ismTitle);

  const holoSrc = ['/intro/img/ism/nft-art-of-ism.webp', '/intro/img/ism/nft-limitless.webp'];
  const holoLayout = [[14.4, 2.7, -533, -0.45], [13.8, -2.9, -531, -0.4]];
  const holos = holoSrc.map((src, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), photoMaterial(tex(src), { holo: 1, rim: i % 2 ? MAGENTA : GOLD }));
    const [x, y, z, ry] = holoLayout[i];
    m.position.set(x, y, z); m.rotation.y = ry;
    m.userData = { baseY: y, seed: i * 3.1, hover: 0, href: 'https://opensea.io/mrcap1/created' };
    clickables.push(m);
    scene.add(m);
    return m;
  });

  // floating cinema screen — the Limitless video (desktop only), letterbox bars cropped away
  const allowVideo = !coarse && !navigator.connection?.saveData;
  const video = document.createElement('video');
  Object.assign(video, { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'none' });
  const videoTex = new THREE.VideoTexture(video);
  videoTex.colorSpace = THREE.SRGBColorSpace;
  const posterTex = tex('/intro/img/videos/nojd0u9jBr0.jpg');
  posterTex.repeat.set(1, 0.75); posterTex.offset.set(0, 0.125); // 4:3 thumbnail → 16:9 picture
  const screenMat = new THREE.MeshBasicMaterial({ map: posterTex, color: '#d6d6d6', transparent: true, opacity: 0 });
  video.addEventListener('loadedmetadata', () => {
    // crop baked-in bars: keep the 16:9 picture from whatever frame the file uses
    const ar = video.videoWidth / video.videoHeight, keep = Math.min(1, ar / (16 / 9));
    videoTex.repeat.set(1, keep); videoTex.offset.set(0, (1 - keep) / 2);
  }, { once: true });
  video.addEventListener('playing', () => { screenMat.map = videoTex; screenMat.needsUpdate = true; }, { once: true });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 7.2), screenMat);
  screen.position.set(13, 1.2, -568);
  screen.rotation.y = -0.75;
  screen.userData = { hover: 0, video: 'nojd0u9jBr0' };
  clickables.push(screen);
  const screenFrame = new THREE.Mesh(new THREE.PlaneGeometry(12.94, 7.4), glowMaterial(GOLD, 0.7));
  screenFrame.position.copy(screen.position).add(new THREE.Vector3(0.05, 0, -0.05));
  screenFrame.rotation.y = screen.rotation.y;
  scene.add(screenFrame, screen);
  let videoArmed = false, videoWant = false;

  // ── 6 · STAGE — a spinning record for a floor, beams on the beat, merch in the light ──
  const stage = new THREE.Group();
  scene.add(stage);
  const floorMat = vinylMaterial(null, { labelR: 0.05, tint: GOLD, tint2: MAGENTA, lightAngle: 0.4 });
  const stageFloor = new THREE.Mesh(new THREE.CircleGeometry(1, 256), floorMat);
  stageFloor.scale.setScalar(70);
  stageFloor.rotation.x = -Math.PI / 2;
  stageFloor.position.set(0, -6.5, -730);
  stage.add(stageFloor);
  const beams = [];
  const beamCols = [GOLD, MAGENTA, '#ffffff', VIOLET, GOLD, MAGENTA, '#f3d58a', MAGENTA];
  for (let i = 0; i < 8; i++) {
    const m = beamMaterial(beamCols[i], 0.5);
    m.side = THREE.FrontSide;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 4.2, 30, 32, 1, true), m);
    b.geometry.translate(0, -15, 0);
    b.position.set(-21 + i * 6, 16, -672 - (i % 3) * 18);
    b.userData = { seed: i * 1.37, i };
    beams.push(b);
    stage.add(b);
  }
  // one merch moment: the SPC snapback centre stage with the record behind it, two more pieces at its sides
  const merch = new THREE.Group();
  stage.add(merch);
  const merchGlow = new THREE.Mesh(new THREE.PlaneGeometry(26, 17), new THREE.MeshBasicMaterial({ map: radial('rgba(243,213,138,0.55)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  merchGlow.position.set(0, 0, -704);
  merch.add(merchGlow);
  const merchMeshes = [
    { src: 'spc-snapback', w: 5.3, ar: 683 / 675, at: [0, 0.65], tall: [0, 2.3] },
    { src: 'trapu-hoodie', w: 5, ar: 800 / 577, at: [-7.1, 0.2], tall: [-1.8, -1.75] },
    { src: 'spc-bucket', w: 4.3, ar: 700 / 505, at: [6.9, 0.1], tall: [1.95, -1.9] },
  ].map(({ src, w, ar, at, tall }, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / ar), photoMaterial(tex(`/intro/img/merch/${src}.webp`), { cutout: 1, rim: '#ffd28a' }));
    m.material.depthWrite = false;
    m.position.z = -698 - (i ? 1.5 : 0);
    m.renderOrder = i ? 1 : 2;
    m.userData = { at, tall, baseY: 0, seed: i * 2.1, href: '/merch', hover: 0 };
    clickables.push(m);
    merch.add(m);
    return m;
  });
  const finaleMat = vinylMaterial(assets.label, { labelR: 0.34, lightAngle: 1.1 });
  const finale = new THREE.Mesh(new THREE.CircleGeometry(1, 200), finaleMat);
  finale.scale.setScalar(17);
  finale.position.set(0, 3, -785);
  stage.add(finale);
  const finaleGlow = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.MeshBasicMaterial({ map: radial('rgba(217,140,65,0.42)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  finaleGlow.position.set(0, 3, -790);
  stage.add(finaleGlow);

  // ── camera rail ───────────────────────────────────────────────────────────────
  const rail = new CameraRail([]);
  let portrait = false;
  function buildRail(aspect) {
    portrait = aspect < 0.9;
    const fov = portrait ? 60 : 44;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    // phones: words stand vertical and run up the tall frame (≈2× bigger than fitting the width)
    words.forEach((w) => { w.group.rotation.z = portrait ? Math.PI / 2 : 0; });
    const fill = (w) => Math.max(18, portrait ? w.width / (0.92 * 2 * tan) : w.width / (0.92 * 2 * tan * aspect));
    const [o, s, l, st] = words;
    const k = [];
    // `hold` makes the camera linger on a station card, then whip to the next one
    const key = (u, p, t, f = fov, hold = 0) => k.push({ u, p, t, fov: f, hold });

    // tunnel: the first stretch is seen through the opening groove, before the switch
    key(MOMENTS.portal[0], [0, 0, 3], [0, 0, -50], fov + 10);
    key(SCENE_SWITCH, [0, 0, -5], [0, 0, -60], fov + 4);
    key(ST.stepInside[1] - 0.45, [0, 0.1, -32], [0, 0, -100]);
    // ORIGIN — through the O
    passThrough(o, fill(o));
    // gallery drift + timeline
    key(mid(ST.who), portrait ? [1.6, 0.3, -154] : [-0.6, 0.4, -155], portrait ? [4.2, 0.3, -184] : [2.5, 0, -185], fov, 0.75);
    // the years: rest on each one, then move on
    TIMELINE.forEach((_, i) => key(YEARS.at(i, TIMELINE.length), [0.3, 0.3, YEAR_Z(i)], [3.2, -0.2, YEAR_Z(i) - 26], fov, 0.8));
    // SOUND — through the O, inside the EQ halo
    passThrough(s, fill(s));
    key(mid(ST.latest), portrait ? [-3.4, 0.3, -355] : [0.6, 0.3, -353], portrait ? [-6, 0.4, -383] : [-3.0, 0.2, -383], fov, 0.75);
    // the wall: the front sleeve fills the space between the top bar and the album's title, on any screen
    const H = innerHeight, top = portrait ? 74 : 88, foot = portrait ? 268 : 236;
    const share = clamp((H - top - foot) / H, 0.38, 0.56);
    const dist = Math.max(portrait ? 12.2 : 0, 6 / (share * 2 * tan));
    const drop = (0.5 - (top + (H - top - foot) / 2) / H) * dist * 2 * tan; // how far above centre it sits
    const wallZ = CAROUSEL_Z + (portrait ? 9 : CAROUSEL_R) + dist;
    key(ST.wall[0] + 0.12, [0, 0.2 - drop, wallZ + 2.5], [0, 0.2 - drop, CAROUSEL_Z]);
    key(ST.wall[1] - 0.1, [0, 0.2 - drop, wallZ], [0, 0.2 - drop, CAROUSEL_Z]);
    // LEGACY — letters part around us
    passThrough(l, fill(l));
    key(mid(ST.first), portrait ? [3.2, 0.4, -503] : [-0.6, 0.4, -502], portrait ? [6.4, 0.5, -530] : [3.8, 0.3, -530], fov, 0.75);
    key(mid(ST.book), portrait ? [3.6, 0.6, -528] : [-0.4, 0.5, -526], portrait ? [7.6, 1.0, -556] : [3.8, 0.6, -554], fov, 0.75);
    key(mid(ST.screening), portrait ? [2.6, 0.8, -545] : [-2.4, 0.5, -548], portrait ? [13, 1.0, -568] : [10, 1.2, -572], fov, 0.75);
    // STAGE — the curtain rises
    passThrough(st, fill(st));
    key(mid(ST.booking), [0.8, 0.8, -663], [-1.5, 0.3, -693], fov, 0.75);
    key(mid(ST.merch), [0, 0.6, -683], [0, 0.4, -710], fov, 0.75);
    key(ST.outro[0] + 0.45, [0, 2.2, -712], [0, 3, -785]);
    key(TOTAL, [0, 2.8, -730], [0, 3, -785], fov - 4);
    rail.set(k);
    layoutCarousel(portrait ? 9 : CAROUSEL_R);
    // phones look straight at the years and stack the merch: cap on top, two pieces under it
    story.position.set(portrait ? -4.7 : 0, portrait ? 1.75 : 0, 0);
    years.forEach((n) => (n.label.visible = !portrait)); // on phones the sheet already carries the year
    ismTitle.scale.setScalar(portrait ? 1 : 1.35);
    merchMeshes.forEach((m) => {
      const [x, y] = portrait ? m.userData.tall : m.userData.at;
      m.position.x = x;
      m.userData.baseY = y;
      m.userData.size = portrait ? (m === merchMeshes[0] ? 0.95 : 0.7) : 1;
    });

    function passThrough(w, dFill) {
      const [uAppear, uFill, uPass, uDone] = w.def.u;
      const z = w.def.z;
      // rotate the threading target with the word on phones
      const [tx, ty] = portrait ? [-w.target[1], w.target[0]] : w.target;
      key(uAppear, [0, 0.3, z + dFill + 38], [0, 0, z - 20]);
      // hold the whole word: centred, or on phones between the top bar and the tagline's band
      const H = innerHeight, share = portrait ? (H - 220) / H : 0.767;
      const d = Math.max((dFill * 0.92) / share, portrait ? 0 : w.height / (0.44 * 2 * tan)); // short words stay clear of their tagline
      const y = portrait ? -((0.5 * H - 66 - (H - 220) / 2) / H) * 2 * tan * d : 0;
      key(uFill, [0, y + 0.2, z + d], [0, y, z]);
      key(lerp(uFill, uPass, 0.72), [tx * 0.9, ty * 0.9, z + dFill * 0.28], [tx, ty, z - 20]);
      key(uPass, [tx, ty, z - w.depth * 0.5], [tx, ty, z - 30]);
      key(uDone, [tx * 0.5, ty * 0.5 + 0.2, z - 12], [0, 0, z - 40]);
    }
  }
  buildRail(innerWidth / innerHeight);

  // ── per-frame ─────────────────────────────────────────────────────────────────
  const cA = new THREE.Color(), cB = new THREE.Color();
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
  let lastCamZ = 0, speed = 0;

  function update(u, time, dt, audio, camera, still = false) {
    // zone palette
    let i = 0;
    while (i < PALETTE.length - 1 && u > PALETTE[i + 1].u) i++;
    const pA = PALETTE[i], pB = PALETTE[Math.min(i + 1, PALETTE.length - 1)];
    const f = pA === pB ? 0 : smooth(clamp((u - pB.u + 1.2) / 1.2));
    skyMat.uniforms.uDeep.value.copy(cA.set(pA.deep)).lerp(cB.set(pB.deep), f);
    skyMat.uniforms.uHaze.value.copy(cA.set(pA.haze)).lerp(cB.set(pB.haze), f);
    skyMat.uniforms.uHaze2.value.copy(cA.set(pA.haze2)).lerp(cB.set(pB.haze2), f);
    chapterLight.value.copy(skyMat.uniforms.uHaze.value);
    scene.fog.color.copy(skyMat.uniforms.uDeep.value).multiplyScalar(0.7);
    skyMat.uniforms.uEnergy.value = audio.energy;
    sky.position.copy(camera.position);
    sky.rotation.y = time * 0.004;

    if (dt > 0) speed += (Math.abs(camera.position.z - lastCamZ) / dt - speed) * 0.08; else speed *= 0.9;
    lastCamZ = camera.position.z;
    starMat.uniforms.uTime.value = time;
    starMat.uniforms.uPx.value = renderer.getPixelRatio();
    starMat.uniforms.uHigh.value = audio.high;
    starMat.uniforms.uSpeed.value = clamp(speed / 60) + audio.kick * 0.4;

    // rig lights ride just ahead of the camera — and back off near the words (no hot spots on chrome)
    let nearWord = 0;
    for (const w of WORDS) nearWord = Math.max(nearWord, smooth(range(u, w.u[0] - 0.4, w.u[0])) * (1 - smooth(range(u, w.u[3], w.u[3] + 0.4))));
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, camera.up).normalize();
    rigKey.position.copy(camera.position).addScaledVector(fwd, 10).addScaledVector(right, -9).add(tmp.set(0, 7, 0));
    rigRim.position.copy(camera.position).addScaledVector(fwd, 16).addScaledVector(right, 11).add(tmp.set(0, -2, 0));
    rigFill.position.copy(camera.position).addScaledVector(fwd, 4).add(tmp.set(0, -8, 0));
    const dim = 1 - 0.97 * nearWord;
    rigKey.intensity = (900 + audio.bass * 900) * dim;
    // the coin's chrome would flare pink with the rim light right beside it
    const offCoin = smooth(clamp((rigRim.position.distanceTo(coinGroup.position) - 6) / 18));
    rigRim.intensity = 700 * dim * (0.08 + 0.92 * offCoin);
    rigFill.intensity = 400 * (1 - 0.7 * nearWord);

    // tunnel — a shockwave races down the rings on every kick
    const tunnelOn = u < W_ORIGIN.u[1];
    tunnel.visible = tunnelOn;
    if (tunnelOn) {
      grooveMat.uniforms.uTime.value = time;
      grooveMat.uniforms.uBass.value = 0.25 + audio.bass;
      if (audio.beat !== lastBeat) { lastBeat = audio.beat; pulseZ = camera.position.z; }
      pulseZ -= 60 * dt;
      rings.forEach((r, j) => {
        const wave = Math.exp(-Math.pow((r.position.z - pulseZ) / 3, 2));
        r.material.opacity = 0.5 + 1.5 * wave;
        r.scale.setScalar(1 + audio.bass * 0.05 + wave * 0.08 + Math.sin(time * 1.4 + j) * 0.015);
        r.rotation.z = time * 0.1 * (j % 2 ? 1 : -1);
      });
      exitRing.scale.setScalar(1 + audio.bass * 0.1);
    }

    // words
    words.forEach((w) => animateWord(w, u, time, audio));

    // gallery
    const gOn = u > W_ORIGIN.u[1] && u < ST.timeline[0] + 0.3;
    const gOut = 1 - smooth(range(u, ST.who[1] - 0.2, ST.timeline[0] + 0.1));
    gallery.visible = gOn;
    if (gOn) galleryMats.forEach((m) => {
      m.position.y = m.userData.baseY + Math.sin(time * 0.6 + m.userData.seed) * 0.25;
      m.rotation.z = Math.sin(time * 0.4 + m.userData.seed) * 0.02;
      const o = distFade(m, camera, 70, 6) * gOut;
      m.material.uniforms.uOpacity.value = o;
      m.material.uniforms.uDevelop.value = smooth(clamp((46 - m.position.distanceTo(camera.position)) / 22));
      m.userData.cap.material.opacity = o;
      m.userData.shadow.material.opacity = o * 0.6;
      m.visible = o > 0.003;
    });

    // the years: only the one the text is on shows, and it turns over at the same instant the text does
    const [y0, y1] = ST.timeline;
    const lineK = smooth(range(u, y0 - 0.2, y0 + 0.2)) * (1 - smooth(range(u, y1 - 0.4, y1 - 0.16)));
    story.visible = lineK > 0.003;
    if (story.visible) {
      railMat.opacity = 0.95 * lineK;
      const x = YEARS.pos(u, years.length);
      years.forEach((n, i) => {
        const off = x - i - 0.5; // the first and the last leave with the line, not with a turn-over
        const act = ((i === 0 && off < 0) || (i === years.length - 1 && off > 0) ? 1 : smooth(clamp((0.5 - Math.abs(off)) / 0.24))) * lineK;
        n.g.visible = act > 0.003;
        if (!n.g.visible) return;
        n.g.position.y = Math.sin(time * 0.6 + i * 2.1) * 0.12 + (1 - act) * -0.6;
        n.core.scale.setScalar(Math.min(1.5, 1 + act * 0.5 + audio.bass * 0.2));
        n.halo.scale.setScalar(0.6 + act * 1.2);
        n.halo.material.opacity = 0.8 * act;
        n.label.material.opacity = act;
        const { uOpacity, uDevelop } = n.pic.material.uniforms;
        uOpacity.value = act;
        uDevelop.value = act;
        n.pic.userData.shadow.material.opacity = act * 0.6;
        if (n.pic.userData.cap) n.pic.userData.cap.material.opacity = act;
      });
    }

    // EQ halo — frames SOUND and you fly through it
    const eqK = smooth(range(u, W_SOUND.u[0], W_SOUND.u[0] + 0.35)) * (1 - smooth(range(u, W_SOUND.u[3], W_SOUND.u[3] + 0.4)));
    eq.visible = eqK > 0.003;
    if (eq.visible) {
      eq.material.opacity = eqK;
      const bins = audio.bins;
      for (let j = 0; j < EQ_BARS; j++) {
        const a = (j / EQ_BARS) * Math.PI * 2;
        const mirror = j < EQ_BARS / 2 ? j : EQ_BARS - 1 - j;
        const v = bins ? bins[2 + mirror * 2] / 255 : 0.12 + 0.08 * Math.sin(time * 2 + j * 0.4);
        const hgt = 0.3 + v * 6.5;
        eqDummy.position.set(Math.cos(a) * (EQ_R + hgt / 2), Math.sin(a) * (EQ_R + hgt / 2), 0);
        eqDummy.rotation.set(0, 0, a - Math.PI / 2);
        eqDummy.scale.set(1, hgt, 1);
        eqDummy.updateMatrix();
        eq.setMatrixAt(j, eqDummy.matrix);
      }
      eq.instanceMatrix.needsUpdate = true;
      eq.rotation.z = time * 0.05;
    }

    // singles helix + the latest drop
    const sOn = u > W_SOUND.u[0] + 0.3 && u < ST.wall[0] + 0.3;
    const sOut = 1 - smooth(range(u, ST.latest[1] - 0.2, ST.wall[0] + 0.1));
    singles.visible = sOn; hero.visible = sOn;
    if (sOn) {
      singleMeshes.forEach((m) => {
        m.position.y = m.userData.baseY + Math.sin(time * 0.7 + m.userData.seed) * 0.3;
        const o = distFade(m, camera, 60, 3) * sOut;
        m.material.uniforms.uOpacity.value = o;
        m.userData.shadow.material.opacity = o * 0.55;
        m.visible = o > 0.003;
        hoverUniform(m, dt);
      });
      hero.position.y = 0.4 + Math.sin(time * 0.8) * 0.2;
      hero.material.uniforms.uOpacity.value = distFade(hero, camera, 70, 4) * sOut;
      hero.userData.shadow.material.opacity = hero.material.uniforms.uOpacity.value * 0.6;
      hoverUniform(hero, dt);
    }

    // album carousel — scroll turns the wheel; the front album is reported to the UI
    // it fades in over the last single and lifts out of the way before the camera flies on
    const cIn = smooth(range(u, ST.latest[1] - 0.15, ST.wall[0] + 0.25)), cOut = range(u, ST.wall[1] - 0.3, ST.wall[1] - 0.06);
    const cK = cIn * (1 - smooth(cOut));
    const cOn = cK > 0.003;
    carousel.visible = cOn;
    let front = Math.round(carouselWheel(u)); // right even once the wall has gone, so its title never flips on the way out
    if (cOn) {
      const wheel = carouselWheel(u);
      carousel.rotation.y = -(wheel / ALBUMS.length) * Math.PI * 2;
      carousel.position.y = 0.2 + easeIn(cOut) * 9;
      const slide = portrait ? 1.15 : 2.4;
      sleeves.forEach((s, j) => {
        const isFront = j === front;
        s.rec.position.x += ((isFront ? slide : 0.6) + s.sleeve.userData.hover * 0.8 - s.rec.position.x) * Math.min(1, Math.max(dt, 1 / 60) * 5);
        s.rec.rotation.z -= dt * (isFront ? 3.49 : 0.8);
        s.recMat.uniforms.uRot.value = -s.rec.rotation.z;
        s.recMat.uniforms.uTime.value = time;
        s.recMat.uniforms.uOpacity.value = s.sleeve.material.uniforms.uOpacity.value = cK;
        s.recMat.uniforms.uBass.value = isFront ? audio.bass : 0;
        s.recMat.uniforms.uGlow.value = isFront ? 0.15 + audio.kick * 0.5 : 0;
        hoverUniform(s.sleeve, dt);
      });
    }

    // legacy
    const lOn = u > W_LEGACY.u[0] + 0.3 && u < W_STAGE.u[0] + 0.1;
    coinGroup.visible = coinGlow.visible = ismTitle.visible = lOn;
    holos.forEach((h) => (h.visible = lOn));
    if (lOn) {
      coinGroup.userData.spin *= 0.96;
      coinGroup.rotation.y = time * 0.6 + u * 1.4 + (Math.PI * 4 - coinGroup.userData.spin);
      coinGroup.position.y = 0.6 + Math.sin(time * 0.9) * 0.3;
      coinFace.emissiveIntensity = 0.15 + audio.energy * 0.35;
      coinGlow.material.opacity = 0.7 + audio.bass * 0.5;
      coinFace.opacity = 1;
      ismTitle.position.y = 1.2 + Math.sin(time * 0.7) * 0.2;
      ismTitle.material.opacity = smooth(range(u, ST.first[1] - 0.3, ST.book[0] + 0.25)) * (1 - smooth(range(u, ST.book[1] - 0.3, ST.screening[0] + 0.05)));
      holos.forEach((h) => {
        h.position.y = h.userData.baseY + Math.sin(time * 0.6 + h.userData.seed) * 0.3;
        h.material.uniforms.uTime.value = time;
        const o = distFade(h, camera, 60, 4);
        h.material.uniforms.uOpacity.value = o;
        h.visible = o > 0.003;
        hoverUniform(h, dt);
      });
    }
    // the screening-room screen only exists while its station is up
    const sv = smooth(range(u, ST.book[1] - 0.15, ST.screening[0] + 0.3)) * (1 - smooth(range(u, ST.screening[1] - 0.3, ST.screening[1])));
    screen.visible = screenFrame.visible = sv > 0.003;
    screenMat.opacity = sv;
    screenFrame.material.opacity = sv * (0.35 + audio.bass * 0.5 + screen.userData.hover * 0.3);
    hoverUniformBasic(screen, dt);
    if (allowVideo && !videoArmed && u > ST.book[0]) { videoArmed = true; video.src = '/video/limitless-music-video.mp4'; }
    const want = allowVideo && videoArmed && !still && sv > 0.02;
    if (want !== videoWant) {
      videoWant = want;
      if (want) video.play().catch(() => { videoArmed = false; });
      else video.pause();
    }

    // stage
    const stOn = u > ST.screening[1] - 0.1;
    const stK = smooth(range(u, ST.screening[1] - 0.1, W_STAGE.u[0] + 0.3));
    stage.visible = stOn;
    if (stOn) {
      stageFloor.rotation.z -= dt * 0.08;
      floorMat.uniforms.uRot.value = -stageFloor.rotation.z;
      floorMat.uniforms.uTime.value = time;
      floorMat.uniforms.uBass.value = audio.bass;
      floorMat.uniforms.uGlow.value = 0.12 + audio.kick * 0.6;
      beams.forEach((b) => {
        const s = b.userData.seed;
        b.rotation.z = Math.sin(time * 0.45 + s) * 0.55;
        b.rotation.x = Math.cos(time * 0.35 + s * 2) * 0.3;
        b.material.uniforms.uTime.value = time;
        b.material.uniforms.uStrength.value = (0.4 + audio.bass * 0.5 + audio.kick * 0.4) * stK;
        b.material.uniforms.uColor.value.set(beamCols[(b.userData.i + audio.beat) % beamCols.length]);
      });
      // the merch comes up as its station does and is gone before the camera flies on to the record
      const [m0, m1] = ST.merch;
      merch.visible = u > m0 - 0.1 && u < m1 + 0.1;
      merchMeshes.forEach((m, i) => {
        const inK = smooth(range(u, m0 + i * 0.06, m0 + 0.3 + i * 0.06)), outK = smooth(range(u, m1 - 0.3, m1));
        m.position.y = m.userData.baseY + Math.sin(time * 0.8 + m.userData.seed) * 0.16 - (1 - inK) * 1.6 + outK * 1.2;
        m.rotation.y = Math.sin(time * 0.5 + m.userData.seed) * 0.16;
        m.scale.setScalar(m.userData.size * (1 + m.userData.hover * 0.06));
        m.material.uniforms.uOpacity.value = inK * (1 - outK);
        hoverUniform(m, dt);
      });
      merchGlow.material.opacity = smooth(range(u, m0, m0 + 0.35)) * (1 - smooth(range(u, m1 - 0.3, m1))) * (0.8 + audio.bass * 0.4);
      finale.rotation.z -= dt * 0.6;
      finaleMat.uniforms.uRot.value = -finale.rotation.z;
      finaleMat.uniforms.uTime.value = time;
      finaleMat.uniforms.uBass.value = audio.bass;
      finaleMat.uniforms.uGlow.value = 0.25 + range(u, ST.outro[0], TOTAL) * 0.6 + audio.kick * 0.4;
      finaleGlow.material.opacity = 0.6 + audio.energy * 0.6;
    }

    return { frontAlbum: front, speed: clamp(speed / 60) };
  }

  function dispose() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    videoTex.dispose();
    disposables.forEach((d) => d.dispose());
  }

  return { scene, rail, buildRail, update, clickables, dispose };
}

// ── helpers ──────────────────────────────────────────────────────────────────────

// Album wall: scroll is split into one segment per album; each album holds dead-centre
// for the first 75% of its segment, then the wheel turns to the next.
export function carouselWheel(u) {
  const n = ALBUMS.length;
  const s = WALL.pos(u, n);
  const k = Math.min(n - 1, Math.floor(s));
  return k >= n - 1 ? n - 1 : k + smooth(clamp((s - k - 0.75) / 0.25));
}
export const uForAlbum = (k) => WALL.at(k, ALBUMS.length);
const mid = ([a, b]) => (a + b) / 2;

const KERN = { GA: 0.8, AC: 0.3 }; // Anton pairs that collide once extruded

// The letters' walls: dark bronze cut with fine glowing grooves, gold only at the front and back edges.
// Flying through a letter reads as passing inside the record, never as a flat wall of orange.
const EDGE = 2.0; // the bevels start this far from a letter's middle
function wallMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.3, emissive: '#ffb54a', emissiveIntensity: 1, transparent: true });
  const glow = (m.userData.glow = { value: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDepth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = position.z;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDepth; uniform float uGlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float edgeK = smoothstep(${EDGE.toFixed(1)}, ${(EDGE + 0.2).toFixed(1)}, abs(vDepth));
        float nearK = smoothstep(3.0, 14.0, length(vViewPosition)); // beside the lens an edge is no longer a line but a slab: let it go dark
        diffuseColor.rgb *= mix(0.1, 0.12 + 0.88 * nearK, edgeK);`)
      .replace('#include <emissivemap_fragment>', `
        float gr = vDepth * 21.0;
        float line = pow(0.5 + 0.5 * sin(gr), 9.0);
        line = mix(0.26, line, 1.0 - smoothstep(0.8, 2.4, fwidth(gr)));
        float trim = smoothstep(${(EDGE + 0.55).toFixed(2)}, ${(EDGE + 0.2).toFixed(1)}, vDepth) * step(0.0, vDepth) * (0.03 + 1.5 * nearK);
        totalEmissiveRadiance *= mix(line * (0.35 + 0.65 * smoothstep(-2.4, 2.0, vDepth)), trim, edgeK) * uGlow;`);
  };
  m.customProgramCacheKey = () => 'groove-wall';
  return m;
}

function buildWord(font, def, faceProto, cache) {
  const faceMat = faceProto.clone(); // each word fades in on its own
  faceMat.onBeforeCompile = faceProto.onBeforeCompile;
  faceMat.customProgramCacheKey = faceProto.customProgramCacheKey;
  faceMat.transparent = true;
  const sideMat = wallMaterial();
  const size = 12, depth = 4.2, tracking = 0.9;
  const group = new THREE.Group();
  const scale = size / font.data.resolution;
  const letters = [];
  let x = 0, maxH = 0, prev = '';
  for (const ch of def.word) {
    const glyph = font.data.glyphs[ch];
    x += KERN[prev + ch] ?? 0;
    let entry = cache.get(ch);
    if (!entry) {
      const geo = new TextGeometry(ch, {
        font, size, depth, curveSegments: 6,
        bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.22, bevelSegments: 3,
      });
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const c = new THREE.Vector3((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2);
      geo.translate(-c.x, -c.y, -c.z);
      entry = { geo, c, w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y };
      cache.set(ch, entry);
    }
    // groups from ExtrudeGeometry: 0 = faces (caps), 1 = walls + bevel
    const mesh = new THREE.Mesh(entry.geo, [faceMat, sideMat]);
    letters.push({ mesh, ch, x: x + entry.c.x, y: entry.c.y, w: entry.w });
    maxH = Math.max(maxH, entry.h);
    x += glyph.ha * scale + tracking;
    prev = ch;
  }
  const width = x - tracking;
  letters.forEach((l, i) => {
    l.home = new THREE.Vector3(l.x - width / 2, l.y - maxH / 2, 0);
    l.mesh.position.copy(l.home);
    l.side = i < letters.length / 2 ? -1 : 1;
    l.order = i;
    group.add(l.mesh);
  });
  group.position.z = def.z;
  // where the camera threads the word
  let target = [0, 0], threaded = null;
  if (def.through.length === 1) {
    threaded = letters.find((q) => q.ch === def.through);
    target = [threaded.home.x, threaded.home.y];
    // the threaded letter gets its own gold that ignites as we punch through
    threaded.slotMat = wallMaterial();
    threaded.mesh.material = [faceMat, threaded.slotMat];
    letters.forEach((l) => { l.rel = Math.sign(l.order - threaded.order); });
  }
  return { group, letters, def, width, height: maxH, depth, target, threaded, mats: [faceMat, sideMat, threaded?.slotMat].filter(Boolean) };
}

function animateWord(w, u, time, audio) {
  const [uAppear, uFill, uPass, uDone] = w.def.u;
  // a word only shows up once the station before it has left the screen
  const k = smooth(range(u, uAppear - 0.05, uAppear + 0.22));
  w.group.visible = k > 0.003 && u < uDone + 0.5;
  if (!w.group.visible) return;
  for (const m of w.mats) {
    m.opacity = k;
    if (m.userData.glow) m.userData.glow.value = 0.35 + audio.kick * 0.9;
  }
  const n = w.letters.length;
  if (w.def.through === 'split') {
    const s = easeInOut(range(u, uPass - 0.36, uPass + 0.08));
    w.letters.forEach((l) => {
      const outward = Math.abs(l.order - (n - 1) / 2) + 0.5;
      l.mesh.position.set(l.home.x + l.side * s * (6 + outward * 5), l.home.y + Math.sin(l.order * 1.3) * s * 3, l.home.z + s * 4);
      l.mesh.rotation.y = -l.side * s * 0.9;
    });
  } else if (w.def.through === 'rise') {
    w.letters.forEach((l) => {
      const s = easeInOut(range(u, uPass - 0.46 + l.order * 0.045, uPass + 0.03 + l.order * 0.045));
      l.mesh.position.set(l.home.x, l.home.y + s * 22, l.home.z);
      l.mesh.rotation.x = -s * 0.6;
    });
  } else {
    // iris open: the threaded letter swells into a glowing gold slot while its neighbours slide aside
    const near = smooth(range(u, uFill, uPass));
    const bins = w.def.id === 'sound' ? audio.bins : null;
    w.letters.forEach((l) => {
      const eqLift = bins ? (bins[3 + l.order * 9] / 255) * 0.5 : 0; // SOUND is the equalizer
      if (l === w.threaded) {
        l.mesh.scale.set(1 + near * 0.9, (1 + near * 0.9) * (1 + eqLift), 1);
        l.slotMat.userData.glow.value = 0.35 + near * 1.5 + audio.kick * 0.9;
        l.mesh.position.set(l.home.x, l.home.y, l.home.z);
      } else {
        l.mesh.scale.set(1, 1 + eqLift, 1);
        l.mesh.position.set(l.home.x + (l.rel || 0) * near * 6, l.home.y + Math.sin(time * 0.8 + l.order) * 0.08, l.home.z);
      }
    });
  }
}

function distFade(mesh, camera, far, near) {
  const d = mesh.position.distanceTo(camera.position);
  const behind = mesh.position.z > camera.position.z + 2 ? 0 : 1;
  return smooth(clamp((far - d) / 25)) * smooth(clamp((d - near) / 4)) * behind;
}

function hoverUniform(m, dt) {
  const u = m.material.uniforms;
  if (!u) return;
  u.uHover.value += ((m.userData.hovered ? 1 : 0) - u.uHover.value) * Math.min(1, Math.max(dt, 1 / 60) * 8);
  m.userData.hover = u.uHover.value;
}

function hoverUniformBasic(m, dt) {
  m.userData.hover += ((m.userData.hovered ? 1 : 0) - m.userData.hover) * Math.min(1, Math.max(dt, 1 / 60) * 8);
}
