import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { lightPool, wheatBed } from '../../shapes/harvester-headlight-pan.ts';

type Control = 'sweep' | 'spread' | 'height' | 'rows' | 'stalks' | 'chaff' | 'sway' | 'panTime';

/** 3 s: a whole number of drawings at 15 and 12 frames a second, so the stepped themes end cleanly. */
const DURATION = 3;
const FIELD_HW = 3.15;
const FIELD_HD = 0.95;
const FIELD_Y = -0.45;
const FIELD_D = 1.9;
const HULL_X = -2.42;
const PAN_START = 0.06;

/** Side profile [right, up] of a combine harvester facing right: rear wheel, big front wheel, header with reel, cab. */
const HULL_PROFILE: [number, number][] = [
  // Rear wheel lower arc.
  [-0.688, 0.132], [-0.629, 0.047], [-0.5, 0.0], [-0.371, 0.047], [-0.312, 0.132],
  // Chassis underside between the wheels.
  [-0.24, 0.24], [0.0, 0.24],
  // Front wheel lower arc.
  [-0.029, 0.237], [0.12, 0.043], [0.28, 0.0], [0.44, 0.043], [0.589, 0.237],
  // Header bar and cutter tip.
  [0.63, 0.2], [1.22, 0.2], [1.27, 0.34], [1.21, 0.46],
  // Reel drum on the header.
  [1.05, 0.52], [0.99, 0.61], [0.86, 0.66], [0.73, 0.61], [0.67, 0.52],
  // Cab front, windscreen, roof and cab back.
  [0.56, 0.5], [0.56, 0.62], [0.46, 1.06], [0.4, 1.16], [0.04, 1.16], [-0.1, 0.96],
  // Body top and rear.
  [-0.34, 0.8], [-0.66, 0.72], [-0.72, 0.58], [-0.7, 0.3],
];

/** Shared builder: `calm` is the reduced-motion version, panning slowly over a narrower swath. */
function harvesterBeams(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { sweep, spread, height, rows, stalks, chaff, sway, panTime } = fx.p as Record<Control, number>;
    const smooth = (t: number) => ease.smooth(clamp01(t));
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const seed = fx.rand.next();
    const panRange = sweep * (calm ? 0.45 : 1);
    const motion = calm ? 0.3 : 1;

    /** Headlight aimed at the field at layer time u: swings from the left edge to the right. */
    const panX = (u: number): number => {
      const e = ease.inOut(clamp01((u - PAN_START) / panTime));
      return panRange * (2 * e - 1);
    };
    const panAt = (t: number): number => panX(t / DURATION);
    const bedScale = (u: number): number => smooth(u / 0.1) * smooth((0.9 - u) / 0.12);
    const glowOn = (u: number): number => smooth(u / 0.08) * smooth((0.9 - u) / 0.12);
    const beamOn = (u: number): number => smooth(u / 0.07) * smooth((0.88 - u) / 0.11);
    const beamSep = spread * 0.32;
    const lampR = 0.16;
    const lamps: [number, number, number][] = [
      [HULL_X + 0.5, height + 0.02, -0.16],
      [HULL_X + 0.46, height + 0.09, 0.14],
    ];
    const fieldW = FIELD_HW * 1.94;
    // Flat themes enlarge small marks on their own; keep the stalks from swelling into a thicket.
    const markScale = flat ? 0.62 : 1;

    // ---- 1. The wheat bed on the ground: furrows and stubble, with the lit swath sliding across them.
    fx.shape(wheatBed, {
      name: 'wheat', space: 'ground', pos: [0, FIELD_Y],
      size: [(u) => FIELD_HW * bedScale(u), (u) => FIELD_HD * bedScale(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        panX: (u) => panX(u) / FIELD_HW,
        litW: (spread * 1.55) / FIELD_HW,
        rows: Math.max(1, Math.round(rows)),
        seed,
        lit: (u) => beamOn(u),
      },
    });

    // ---- 2. Standing wheat filling the field in space: stalks across the rows, swaying in the night air.
    // One draw call for the whole crop; `depth` spreads the stalks through the field and the rows sway together.
    fx.field({
      name: 'wheat', sprite: 'mote',
      count: Math.max(1, Math.round(stalks * fx.intensity * (flat ? 0.55 : 1))),
      life: [2.75, 3], from: { shape: 'box', w: fieldW, h: 0.86, at: [0, 0.5] }, depth: FIELD_D,
      speed: [0.02, 0.08], drag: 0.6,
      flow: { strength: 0.16 * sway * motion, scale: 0.42, scroll: 0.9 },
      size: [0.04 * markScale, 0.07 * markScale], aspect: [3.2, 4.8], rot: [Math.PI / 2 - 0.2, Math.PI / 2 + 0.2],
      alphaOver: keys([0, 0], [0.07, 1], [0.82, 1], [1, 0]),
      color: 'primary', glow: soft ? 0.28 : 0.04,
    });

    // ---- 3. Ripe heads that flare hot as the beams cross them.
    fx.sprites({
      name: 'wheat', sprite: 'mote', count: Math.max(6, Math.round(stalks * 0.022 * fx.intensity)),
      life: [2.7, 3], from: { shape: 'box', w: fieldW * 0.98, h: 0.78, at: [0, 0.5] },
      depth: FIELD_D, depthOffset: 0,
      speed: [0.02, 0.08], drag: 0.6,
      wobble: calm ? undefined : { amp: 0.025, freq: 1.3 },
      size: [0.046 * markScale, 0.072 * markScale], aspect: [2.6, 3.8], rot: [Math.PI / 2 - 0.14, Math.PI / 2 + 0.14],
      sizeOver: keys([0, 0.7], [0.12, 1], [0.84, 1], [1, 0.8]),
      alphaOver: keys([0, 0], [0.06, 1], [0.8, 1], [0.97, 0]),
      color: 'core', glow: soft ? 0.9 : 0.1,
      each(p) {
        const t = p.age;
        const dx = (p.x - panAt(t)) / (spread * 2.1);
        const lit = Math.exp(-dx * dx * 1.4) * beamOn(t / DURATION);
        p.alpha *= 0.1 + 0.9 * lit;
        p.size *= 0.62 + 0.85 * lit;
      },
    });

    // ---- 4. The pool of light thrown on the wheat floor, sliding with the beams.
    fx.shape(lightPool, {
      name: 'pool', space: 'ground', pos: (u) => [panX(u), 0.04],
      size: [(u) => spread * 1.55 * glowOn(u), (u) => spread * 0.82 * glowOn(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.42 : 0.04,
      p: { rows: Math.max(1, Math.round(rows * 1.3)), seed },
    });

    // ---- 5. Twin headlight beams from the machine onto the field, in space.
    for (let i = 0; i < 2; i += 1) {
      const [lx, ly, lz] = lamps[i] as [number, number, number];
      const side = i === 0 ? -1 : 1;
      fx.ribbon({
        name: 'beams', segments: 12,
        path: (s, u) => {
          const tx = panX(u) + beamSep * side;
          return [lerp(lx, tx, s), lerp(ly, 0.07, s) + 0.09 * Math.sin(Math.PI * s), lerp(lz, -0.05, s)];
        },
        head: 1,
        tail: keys([0, 0], [0.86, 0], [0.98, 1]),
        width: (u) => 2.1 * spread * beamOn(u),
        taper: (s) => 0.05 + 0.95 * s ** 1.35,
        color: ['core', 'accent', 'primary'], alpha: soft ? 0.84 : 1, glow: soft ? 0.58 : 0.12,
      });
    }
    fx.light({
      name: 'beams', color: 'primary', pos: [0, 0.5, -0.05],
      radius: 2.2 + spread * 2, intensity: (u) => glowOn(u) * 1.1,
    });

    // ---- 6. The harvester itself: a solid extruded combine profile facing the field (object).
    fx.mesh({
      name: 'harvester',
      geometry: { kind: 'extrude', outline: HULL_PROFILE, depth: 0.55 },
      pos: [HULL_X, 0, 0], size: 1,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.7, emissive: 0.18,
      alpha: keys([0, 0], [0.09, 1], [0.86, 1], [0.98, 0]),
      fallback: 'none',
    });

    // ---- 7. Lamp lenses burning at the front of the cab.
    for (let i = 0; i < 2; i += 1) {
      const [lx, ly, lz] = lamps[i] as [number, number, number];
      fx.shape(disc, {
        name: 'beams', pos: [lx, ly, lz], size: (u) => lampR * glowOn(u),
        color: 'primary', color2: 'core', glow: soft ? 0.95 : 0.15,
        p: { radius: 0.75, hole: -0.1 },
      });
    }

    // ---- 8. Chaff and dust drifting through the beams, flaring where the light catches them.
    fx.sprites({
      name: 'chaff', sprite: 'mote', count: Math.max(1, Math.round(chaff * fx.intensity)),
      at: 0.02, emit: 1.5, life: [1, 1.4],
      from: { shape: 'box', w: fieldW * 0.88, h: 0.8, at: [0, 0.52] },
      depth: FIELD_D, depthOffset: 0,
      speed: [0.04, 0.26], gravity: 0.16, drag: 0.75,
      wobble: calm ? undefined : { amp: 0.045, freq: 1.5 },
      size: [0.028 * markScale, 0.052 * markScale], aspect: [1.4, 2.6], rot: [0, Math.PI * 2], spin: [-1.2, 1.2],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.76, 0.9], [1, 0.2]),
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 1], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: soft ? 0.85 : 0.06,
      each(p) {
        const t = p.age + 0.02;
        const dx = (p.x - panAt(t)) / (spread * 1.9);
        const dz = p.z / (spread * 1.25);
        const lit = Math.exp(-dx * dx * 1.5 - dz * dz * 1.3) * beamOn(t / DURATION);
        p.alpha *= 0.08 + 0.92 * lit;
        p.size *= 0.66 + 0.9 * lit;
      },
    });

    fx.sound('hum', { volume: 0.14, pitch: 0.62 });
    fx.sound('sweep', { at: DURATION * (PAN_START + panTime * 0.5), volume: 0.24, pitch: 0.55 });
  };
}

export default defineEffect({
  id: 'light.harvester-headlight-pan',
  title: 'Harvester headlights across wheat',
  category: 'light',
  kind: 'lightcast',
  objects: ['wheat', 'harvester'],
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.1],
  extent: 3.2,
  extentMax: 4,
  use: 'Place over a ripening wheat field at night as a combine harvester starts up, its twin headlights panning left to right and raking the rows.',
  find: {
    en: ['harvester headlights pan across wheat', 'combine beams sweeping a wheat field at night', 'headlights raking ripe crop rows', 'farm machine lights crossing grain', 'night harvest headlights pan'],
    zh: ['收割机车灯扫过麦田', '夜间联合收割机大灯', '车灯掠过麦浪', '农田车灯扫过麦垄', '麦田车灯左右摆动'],
  },
  params: {
    sweep: { default: 1.75, min: 0.8, max: 2.4, about: 'How far to each side of the field centre the headlights swing, in units.' },
    spread: { default: 0.62, min: 0.38, max: 0.92, about: 'Half width of each beam where it lands on the wheat.' },
    height: { default: 0.8, min: 0.6, max: 1.08, about: 'Height of the headlamps above the ground.' },
    rows: { default: 6, min: 3, max: 10, about: 'Number of wheat rows across the bed.' },
    stalks: { default: 2600, min: 800, max: 3600, about: 'Standing wheat stalks filling the field.' },
    chaff: { default: 46, min: 12, max: 90, about: 'Dust and chaff flakes drifting through the beams.' },
    sway: { default: 0.55, min: 0, max: 1, about: 'How much the standing wheat sways; 0 for still wheat.' },
    panTime: { default: 0.74, min: 0.35, max: 0.8, about: 'Share of the play the beams take to pan across the field.' },
  },
  variants: {
    amberNight: {
      about: 'Warm amber beams of a combine rake low across dense gold wheat.',
      colors: ['#ffc857', '#a35f1c', '#fff0b8'],
      params: { sweep: 2, spread: 0.74, rows: 8, stalks: 3200, sway: 0.6, height: 0.86 }, speed: 0.9,
    },
    quickRake: {
      about: 'A fast, narrow pair of cold beams flicks across dry stubby rows.',
      colors: ['#9fe8ff', '#3b5cbd', '#ffe9a8'],
      params: { panTime: 0.42, sweep: 2.2, spread: 0.42, rows: 4, stalks: 1800, chaff: 26, sway: 0.3 }, speed: 1.15,
    },
    noMachine: {
      about: 'Beams from a harvester outside the frame rake the field, for games bringing their own machine.',
      colors: ['#ffd166', '#7a4a1f', '#fff3c4'],
      parts: { harvester: { off: true } },
      params: { sweep: 2.1, spread: 0.8, height: 1 },
    },
    harvestMoon: {
      about: 'Slow wide pale green-gold beams roll over tall ripe wheat in a still night.',
      colors: ['#e8f1c8', '#4a6b3c', '#ffe27a'],
      params: { sweep: 1.4, spread: 0.88, height: 1.08, rows: 9, stalks: 3400, sway: 0.92, panTime: 0.8 }, speed: 0.72,
    },
  },
  build: harvesterBeams(false),
  reduced: harvesterBeams(true),
});
