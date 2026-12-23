import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reliefRake } from '../../shapes/ambient-relief.ts';

type Param =
  | 'shape'
  | 'softness'
  | 'opacity'
  | 'length'
  | 'lightAngle'
  | 'angleSpeed'
  | 'sway'
  | 'drift'
  | 'count'
  | 'flicker'
  | 'size'
  | 'rows'
  | 'groove'
  | 'beamWidth'
  | 'rest'
  | 'dust'
  | 'glint';

/** Seconds the sun takes to slide in and the shadows to lengthen; the standing light starts then. */
const RISE = 1.4;

/**
 * Cast shadows in raking light. `calm` is the reduced-motion version: the same light, already risen, with no slide,
 * no breathing, no swing or flicker and no drifting dust.
 */
function rake(fx: Fx<Param>, calm: boolean): void {
  const { size, length, groove, beamWidth, rest, glint, softness, opacity } = fx.p;
  const shape = Math.round(fx.p.shape);
  const cols = Math.round(fx.p.count);
  const rows = Math.round(fx.p.rows);
  const ang = -(fx.p.lightAngle * Math.PI) / 180;
  const angSpd = calm ? 0 : fx.p.angleSpeed;
  const sway = calm ? 0 : fx.p.sway;
  const drift = calm ? 0 : fx.p.drift;
  const flicker = calm ? 0 : fx.p.flicker;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const base = { cols, rows, gap: groove, ang, angSpd, sway, drift, flicker, soft: softness };
  const modeOf = (layerMode: number): number => shape * 4 + layerMode;
  const breathe = (u: number): number => (calm ? 1 : 0.92 + 0.08 * Math.sin(TAU * u + phase));
  const rise = calm ? 0.05 : RISE;
  const edgeAlpha = 0.55 + 0.45 * opacity;

  // ---- the cast shadow on the receiving floor: lengthens as the light rises, then holds with live motion.
  fx.shape(reliefRake, {
    name: 'shadow', space: 'ground', loop: false, dur: rise, size, color: 'secondary', alpha: opacity,
    p: { ...base, mode: modeOf(0), tOff: 0, len: (u) => length * ease.smooth(u) * 0.92 },
  });
  fx.shape(reliefRake, {
    name: 'shadow', space: 'ground', at: rise, size, color: 'secondary', alpha: opacity,
    close: { alpha: fall(0) },
    p: { ...base, mode: modeOf(0), tOff: rise, len: (u) => length * 0.92 * breathe(u) },
  });
  // ---- the lit edge each caster turns toward the light.
  fx.shape(reliefRake, {
    name: 'edge', space: 'ground', loop: false, dur: rise, size, color: 'core', alpha: edgeAlpha,
    p: { ...base, mode: modeOf(1), tOff: 0, len: (u) => length * ease.smooth(u) * 0.92, edge: (u) => glint * ease.smooth(u) },
  });
  fx.shape(reliefRake, {
    name: 'edge', space: 'ground', at: rise, size, color: 'core', alpha: edgeAlpha,
    close: { alpha: fall(0) },
    p: { ...base, mode: modeOf(1), tOff: rise, len: (u) => length * 0.92 * breathe(u), edge: glint },
  });
  // ---- the light band itself: slides across the surface to where it rests, and breathes or sways there.
  fx.shape(reliefRake, {
    name: 'light', space: 'ground', loop: false, dur: rise, size, color: 'accent', alpha: ramp(0.2, 1, ease.out),
    p: { ...base, mode: modeOf(2), tOff: 0, edge: beamWidth, sweep: ramp(-2.4, rest, ease.outCubic) },
  });
  fx.shape(reliefRake, {
    name: 'light', space: 'ground', at: rise, size, color: 'accent', alpha: 1,
    close: { alpha: keys([0, 1], [0.15, 0]) },
    p: { ...base, mode: modeOf(2), tOff: rise, edge: beamWidth, sweep: (u) => rest + (calm ? 0 : 0.12 * Math.sin(TAU * u)) },
  });
  // The light clears the lintel when the effect is stopped: the band slides out across the floor.
  fx.shape(reliefRake, {
    name: 'light', space: 'ground', when: 'stop', dur: 0.4, size, color: 'accent', alpha: keys([0, 0], [0.15, 1], [0.75, 0.85], [1, 0]),
    p: { ...base, mode: modeOf(2), tOff: rise, angSpd: 0, sway: 0, edge: beamWidth, sweep: ramp(rest, 2.4, ease.in) },
  });

  // ---- dust motes turning in the air above the lit surface.
  if (fx.p.dust >= 1) {
    fx.sprites({
      name: 'dust', space: 'ground', sprite: 'mote', rate: fx.p.dust * k, life: [1, 1.5],
      from: { shape: 'box', w: size * 1.2, h: size * 1.2 },
      dir: Math.PI / 2, spread: 3, speed: [0.05, 0.25], gravity: -0.12, drag: 1,
      size: [0.08, 0.16], sizeOver: ramp(0.6, 1),
      alphaOver: keys([0, 0], [0.3, 0.8], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.6,
      depthOffset: (p) => 0.12 + p.r[3] * size * 0.42 + 0.18 * p.u,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }
  fx.light({ name: 'light', color: 'accent', radius: 2.2 * size, intensity: keys([0, 0], [0.5, 0.8], [1, 0.6]), dur: 3 });
  fx.sound('sweep', { volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.east-african',
  title: 'Raking sun on carved wood',
  category: 'ambient',
  kind: 'shadow',
  objects: [],
  use: 'Moving cast shadows on a surface: raking sun across carved relief panels by default, or parallel bands, silhouettes and passing cloud blobs that lengthen, drift, swing or flicker with a virtual light.',
  find: {
    en: ['raking light', 'carved door', 'relief', 'sunrise on wood', 'panel shadows', 'swahili door', 'zanzibar door', 'sunbeam', 'morning light', 'cast shadow', 'passing cloud', 'swinging lamp', 'flicker bars', 'shadow puppet'],
    zh: ['斜射光', '雕花门', '浮雕', '晨光', '木门阴影', '光束', '投影', '云影', '摇晃灯光', '皮影'],
  },
  events: ['objective', 'ambient.dust'],
  timing: 'sustained',
  duration: 3,
  release: 0.6,
  extent: 2.4,
  extentMax: 4.5,
  elemental: true,
  params: {
    shape: { default: 2, min: 0, max: 3, about: 'Shadow shape (rounded): 0 is parallel bands or bars, 1 is a cast silhouette puppet, 2 is carved panel edge shadows, 3 is passing cloud blobs.' },
    softness: { default: 0.25, min: 0, max: 1, about: 'Penumbra edge softness of the cast shadow: 0 is razor crisp, 1 is a wide hazy blur.' },
    opacity: { default: 0.82, min: 0.25, max: 1, about: 'Strength and darkness of the cast shadow and its lit edge.' },
    length: { default: 0.8, min: 0.2, max: 1, about: 'How far the cast shadow stretches across the surface, from short to full reach.' },
    lightAngle: { default: 40, min: 10, max: 170, about: 'Direction of the virtual light in degrees: 10 casts shadows right, 90 straight down, 170 left.' },
    angleSpeed: { default: 0, min: -1, max: 1, about: 'Continuous rotation speed of the virtual light in radians per second; 0 holds steady.' },
    sway: { default: 0, min: 0, max: 1, about: 'Pendulum swing of the virtual light and cast shadows, as from a hanging lamp; 0 for steady.' },
    drift: { default: 0, min: -1, max: 1, about: 'How fast the shadow pattern slides across the surface; 0 holds in place, negative reverses.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of shadow casters: panel columns in edge shape, bars in band, figures in silhouette or cloud lobes in blob.' },
    flicker: { default: 0, min: 0, max: 1, about: 'Unsteady light flicker pulsing shadow darkness and lit edges; 0 for steady light.' },
    size: { default: 2.4, min: 1.2, max: 4.5, about: 'Half the width and height of the shadow field, in units.' },
    rows: { default: 3, min: 1, max: 6, about: 'Raised panel rows down the field in carved edge shape.' },
    groove: { default: 0.25, min: 0.12, max: 0.45, about: 'Width of the gaps between panels or bars, as a share of each cell.' },
    beamWidth: { default: 0.45, min: 0.2, max: 0.9, about: 'Width of the band of light that crosses the field.' },
    rest: { default: 0.1, min: -0.7, max: 0.7, about: 'Where the band of light comes to rest, from one side of the field to the other.' },
    dust: { default: 12, min: 0, max: 24, about: 'Motes of dust turning in the light each second; 0 for none.' },
    glint: { default: 0.7, min: 0.2, max: 1, about: 'How bright and wide the lit edge of each shadow caster is.' },
  },
  variants: {
    noon: { about: 'High sun: short shadows straight down the grooves and a wide, pale band.', params: { lightAngle: 75, length: 0.4, beamWidth: 0.8 } },
    dawn: { about: 'Low gold sun: long sideways shadows that gradually sweep under a narrow warm beam.', colors: ['#ffb347', '#a3481c', '#ffe3a6'], params: { lightAngle: 12, length: 1, angleSpeed: 0.22, beamWidth: 0.25, dust: 16 } },
    deep: { about: 'Heavily carved door: wide grooves, many small panels and deep shadows.', params: { count: 5, rows: 5, groove: 0.4, length: 1, glint: 1 } },
    moonlit: { about: 'Cold night light on the same carving, with no dust.', colors: ['#9ec5ff', '#2c3f8c', '#e8f2ff'], params: { glint: 0.4, beamWidth: 0.6 }, parts: { dust: { off: true } } },
    sandGrooves: {
      about: 'A narrow sweep of pale gold reveals parallel furrows in raked sand.',
      colors: ['#deb278', '#9c702e', '#ffda84', '#fff0cd'],
      parts: { edge: { off: true } },
      speed: 0.75,
      params: { count: 1, rows: 6, lightAngle: 61, length: 0.88, groove: 0.14, beamWidth: 0.4, rest: 0.29, dust: 3 },
    },
    firelight: {
      about: 'Orange firelight sways and flickers across parallel wooden plank bars as embers drift through the glow.',
      colors: ['#ff650e', '#54180b', '#ff750d', '#ffb639'],
      intensity: 1.2,
      speed: 1.65,
      params: { shape: 0, count: 4, lightAngle: 34, length: 0.9, groove: 0.16, glint: 0.47, beamWidth: 0.55, rest: 0.14, sway: 0.35, flicker: 0.78, dust: 9 },
    },
    strawLattice: {
      about: 'A diagonal diamond lattice of wooden spars casts crisp shadows across warm sunlit straw.',
      colors: ['#dfa942', '#7a4517', '#eec14a', '#f7dd8c'],
      params: { size: 1.65, count: 4, rows: 4, lightAngle: 45, length: 1, groove: 0.22, glint: 0.9, beamWidth: 0.55, rest: 0.05, dust: 8 },
      parts: {
        shadow: { rotation: 0.7854 },
        edge: { rotation: 0.7854 },
        light: { rotation: 0.7854 },
      },
    },
    dampTimber: {
      about: 'Cool morning light creeps across wet timber planks as deep damp shadows darken the grain.',
      colors: ['#7a4f2d', '#4d2e18', '#d4c3a8', '#ebe5d8'],
      speed: 0.7,
      params: { count: 1, rows: 5, lightAngle: 28, length: 1, groove: 0.14, glint: 0.45, beamWidth: 0.6, rest: 0.12, dust: 5 },
    },
    poreShadows: {
      about: 'A slanted beam of light slides across tiny surface pores, stretching their shadows long.',
      colors: ['#c99e76', '#3d2616', '#f2d2a2', '#fff3dc'],
      params: { count: 6, rows: 6, lightAngle: 22, length: 1, groove: 0.45, beamWidth: 0.32, rest: 0.15, glint: 0.3, dust: 4 },
    },
    passingCloud: {
      about: 'Soft cloud shadows drift steadily across sunlit ground with faint silver edges.',
      colors: ['#8fb6d9', '#4c668f', '#dbe9f7', '#f5f9ff'],
      params: { shape: 3, softness: 0.82, opacity: 0.78, length: 0.85, lightAngle: 35, drift: 0.55, count: 3, beamWidth: 0.75, glint: 0.35, dust: 0 },
    },
    swingingLamp: {
      about: 'A hanging lantern swings overhead, sweeping cast shadow bars back and forth with a gentle flicker.',
      colors: ['#ffc266', '#3d2414', '#ffe1a8', '#fff7e0'],
      params: { shape: 0, softness: 0.14, opacity: 0.94, length: 0.72, lightAngle: 68, sway: 0.85, flicker: 0.42, count: 4, beamWidth: 0.52, dust: 10 },
    },
    puppet: {
      about: 'A crisp cast shadow silhouette sways and gestures across a warmly lit stage.',
      colors: ['#f5a442', '#3a2247', '#ffd485', '#fff4d6'],
      params: { shape: 1, softness: 0.08, opacity: 0.96, length: 0.88, lightAngle: 72, sway: 0.62, flicker: 0.25, count: 1, beamWidth: 0.65, glint: 0.75, dust: 6 },
    },
  },
  source: 'east-african/raking-sun-on-teak',
  build(fx) {
    rake(fx, false);
  },
  reduced(fx) {
    rake(fx, true);
  },
});
