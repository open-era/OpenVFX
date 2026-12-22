import { defineEffect, keys } from '../../core/index.ts';
import { stormBank } from '../../shapes/storm-eye.ts';
import { stormEyePocket } from '../../shapes/weather-storm-eye-depth.ts';

const turn = 2 * Math.PI;
const period = 6;

function cyclone(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], quiet: boolean) {
  const p = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const eye = p.radius! * scale;
  const depth = p.depth! * scale;
  const size = eye + depth * 1.17;
  const arms = Math.round(p.arms!);
  const start = fx.rand.range(0, 1) * turn;
  const phase = (u: number) => quiet ? 0 : turn * u;
  const clear = keys([0, 1], [0.18, 0.92], [0.74, 0], [1, 0]);
  const fade = keys([0, 1], [0.38, 0.9], [0.73, 0], [1, 0]);
  const opacity = quiet && fx.look.solid === 0 ? 0.48 : 1;

  // 3D-first: the cloud deck is a ring of three thick cloud volumes standing in space around the clear eye,
  // behind the storm-bank artwork that stays the flat drawing (pinned upright so it turns with the camera).
  const sectors = 3;
  const halfWedge = Math.PI / sectors;
  const centreR = size / 2 + eye / 4;
  const halfH = size / 2 - eye / 4;
  const halfW = Math.sin(halfWedge) * size * 0.97;
  for (let i = 0; i < sectors; i++) {
    const angle = turn * i / sectors;
    const rot = angle - Math.PI / 2;
    const cx = centreR * Math.cos(angle);
    const cy = centreR * Math.sin(angle);
    const z = depth * 0.3 * Math.sin(angle);
    fx.volume({
      name: 'clouds', material: 'water', fallback: stormEyePocket, dur: period,
      size: [halfW, halfH] as const, pos: [cx, cy, z], rot,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: quiet ? 0 : 0.06, alpha: opacity, close: { alpha: fade },
      thickness: 0.5, density: 1.3, turbulence: 1.2, flow: 0.55,
    });
  }
  fx.shape(stormBank, {
    name: 'clouds', dur: period, size, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: quiet ? 0 : 0.06, alpha: opacity, close: { p: { cover: clear }, alpha: fade },
    pos: [0, 0, 0.5], facing: [0, 0, 1],
    p: { eye: eye / size, reach: depth / size, phase, arms, curl: p.curl!, roughness: p.roughness!, cover: 1 },
  });

  // Offset, overlapping lips describe the inner wall without painting inside the eye.
  const crests = 5;
  for (let i = 0; i < crests; i++) {
    const a = start + turn * i / crests;
    const span = fx.rand.range(1.32, 1.66);
    const w = depth * p.lip! * (0.7 + 0.3 * fx.rand.range(0, 1));
    fx.ribbon({
      name: 'eyewall', dur: period, color: ['primary', 'core', 'accent'], glow: 0.24,
      width: w, alpha: opacity, taper: s => Math.sin(Math.PI * s) ** 0.65, close: { size: clear, alpha: fade },
      path(s, u) {
        const t = a + span * s - phase(u) * 2;
        const r = eye + w * (0.52 * Math.sin(Math.PI * s) ** 0.65 + 0.42 * (1 - s) ** 3 + 0.045);
        // Real depth: each crest rides a tilted, rippling 3D ring around the eye.
        const z = depth * (0.5 * Math.sin(t) + 0.09 * Math.sin(2 * t + i * 1.7)) + (i - 2) * depth * 0.07;
        return [Math.cos(t) * r, Math.sin(t) * r, z];
      },
    });
  }

  // Short streaks run faster than the cloud mass, following the same inward curl.
  const n = Math.max(3, Math.round(p.streaks! * fx.intensity * (quiet ? 0.5 : 1)));
  for (let i = 0; i < n; i++) {
    const a = start + turn * (i + fx.rand.range(0, 1)) / n;
    const lane = 0.24 + fx.rand.range(0, 1) * 0.64;
    const length = p.length! * (0.42 + fx.rand.range(0, 1) * 0.58);
    const width = depth * fx.rand.range(0.031, 0.064);
    const laps = 2 + i % 2;
    fx.ribbon({
      name: 'squalls', dur: period, color: i % 3 ? 'accent' : 'core', glow: 0.32,
      width: u => width * (0.75 + 0.25 * Math.cos(a + phase(u) * laps)),
      alpha: opacity, taper: s => Math.sin(Math.PI * s), close: { size: keys([0, 1], [0.5, 0], [1, 0]), alpha: fade },
      path(s, u) {
        const t = a - phase(u) * laps + length * s;
        const r = eye + depth * (lane - 0.14 * s * length);
        // Real depth: the squall streaks wind in and out around the column on their own lanes.
        const z = depth * (0.48 * Math.sin(t + 1.7 * i) + 0.5 * (lane - 0.56));
        return [Math.cos(t) * r, Math.sin(t) * r, z];
      },
    });
  }
  fx.sound('rain', { loop: true });
}

export default defineEffect({
  id: 'weather.storm-eye',
  title: 'Eye of the storm',
  category: 'weather',
  use: 'Center this overhead cyclone on a sheltered spot to keep a clear, calm circle inside a storm of spiraling clouds and wind.',
  find: {
    en: ['calm clear circle inside storm', 'eye of the hurricane', 'storm eye', 'typhoon eyewall', 'cyclone safe zone', 'spiral rain bands'],
    zh: ['暴风眼', '台风眼', '风暴中心的平静区域', '飓风眼墙', '螺旋云带'],
  },
  kind: 'vortex', objects: [], events: ['weather.storm'], elemental: true,
  timing: 'loop', duration: period, release: 0.9, extent: 4.4, extentMax: 6.5,
  params: {
    radius: { default: 1.55, min: 1, max: 2.6, about: 'Radius of the clear opening in world units.' },
    depth: { default: 2.4, min: 1.5, max: 3.3, about: 'Depth of the storm outside the opening in units.' },
    arms: { default: 3, min: 2, max: 5, about: 'Number of spiral rain bands in the cloud deck.' },
    curl: { default: 2.5, min: 1.3, max: 3.7, about: 'Radians of twist from the inner wall to the outer clouds.' },
    roughness: { default: 0.32, min: 0.08, max: 0.55, about: 'How deeply scalloped the cloud edges are.' },
    lip: { default: 0.11, min: 0.065, max: 0.19, about: 'Width of the bright inner cloud crests relative to the storm depth.' },
    streaks: { default: 9, min: 4, max: 14, about: 'Number of fast wind streaks circling outside the eye.' },
    length: { default: 0.78, min: 0.32, max: 1.12, about: 'Longest sweep of a wind streak in radians.' },
  },
  variants: {
    wideShelter: { about: 'A broad refuge inside a narrow, slow-moving cloud wall.', params: { radius: 2.5, depth: 1.5, streaks: 5, arms: 2 }, speed: 0.65 },
    supercell: { about: 'A tight eye buried in a deep, fast violet thunderstorm.', params: { radius: 1, depth: 3.2, curl: 3.4, streaks: 14 }, colors: ['#7d82c9', '#33345f', '#c6dfff'], speed: 1.35 },
    dustStorm: { about: 'Broad amber dust fronts wheel around a desert shelter.', params: { arms: 4, curl: 1.4, roughness: 0.54, length: 0.91 }, colors: ['#db9147', '#894331', '#ffe7a2'] },
    kelpShelter: { about: 'A slow olive-green kelp canopy sways around a broad dappled safe zone under the water.', params: { radius: 2.3, depth: 2.1, arms: 4, curl: 3.3, roughness: 0.22, lip: 0.095, streaks: 6, length: 0.95 }, colors: ['#4a9462', '#0c3a42', '#bcdc8b', '#f0f7d9'], speed: 0.5 },
  },
  build(fx) { cyclone(fx, false); },
  reduced(fx) { cyclone(fx, true); },
});
