import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bellWave, tollBell, walkerFigure } from '../../shapes/ambient-bell-wave-freezes-crowd.ts';

const duration = 3.2;
const BELL_X = 0;
const BELL_Y = 2.6;
const WAVE_START = 0.1;
const WAVE_R0 = 0.42;
const WAVE_MAX_UV = 0.9;
const RING_GAP = 0.52;
const RELEASE_SPAN = 0.8;
type Controls = 'walkers' | 'span' | 'figure' | 'stride' | 'rings' | 'waveSpeed' | 'waveWidth' | 'reach' | 'hold'
  | 'bellSize' | 'frostSize';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => ease.smooth(unit(x));

interface Walker {
  x0: number;
  dir: number;
  ground: number;
  z: number;
  row: number;
  size: number;
  pace: number;
  phase: number;
  swing: number;
  coat: number;
  build: number;
  freezeAt: number;
  freezeX: number;
  chestY: number;
  rot: number;
}

function build(fx: Fx<Controls>) {
  const { walkers, span, figure, stride, rings, waveSpeed, waveWidth, reach, hold, bellSize, frostSize } =
    fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const strength = Math.sqrt(fx.intensity);
  const sizeK = Math.min(1.25, strength);
  const countScale = Math.sqrt(Math.min(2, Math.max(0.5, fx.intensity)));
  const total = Math.min(12, Math.max(3, Math.round(walkers * countScale)));
  const ringCount = Math.max(1, Math.min(4, Math.round(calm ? Math.min(2, rings) : rings)));
  const reachNow = Math.max(WAVE_R0 + 0.5, reach);
  const quad = reachNow / WAVE_MAX_UV;
  const motion = calm ? 0.45 : 1;
  const nearN = Math.ceil(total / 2);
  const farN = total - nearN;
  const waveLife = Math.max(0.12, (reachNow - WAVE_R0) / waveSpeed);

  const people: Walker[] = [];
  for (const far of [false, true]) {
    const nRow = far ? farN : nearN;
    const ground = far ? 0.02 : -0.85;
    const rowScale = far ? 0.88 : 1;
    const dir = far ? -1 : 1;
    for (let i = 0; i < nRow; i++) {
      const slot = nRow > 1 ? (i + 0.5) / nRow * 2 - 1 : 0;
      const x0 = slot * span * 0.78 + fx.rand.range(-0.08, 0.08) * span;
      const size = figure * rowScale * sizeK * fx.rand.range(0.92, 1.08);
      const pace = (0.45 + 0.85 * stride) * motion * fx.rand.range(0.9, 1.1);
      const phase = fx.rand.range(0, TAU);
      const chestY = ground + 1.05 * size;
      const waveEnd = WAVE_START + waveLife;
      let tf = WAVE_START;
      let xf = x0;
      for (let it = 0; it < 4; it++) {
        const dist = Math.hypot(xf - BELL_X, chestY - BELL_Y);
        tf = Math.min(waveEnd, WAVE_START + Math.max(0, dist - WAVE_R0) / waveSpeed);
        xf = x0 + dir * pace * tf;
      }
      people.push({
        x0, dir, ground, z: (far ? -0.82 : 0.82) + ((i % 2) * 2 - 1) * 0.16, row: far ? 1 : 0, size, pace, phase,
        swing: stride * (calm ? 0.6 : 1), coat: fx.rand.range(0.02, 0.14),
        build: fx.rand.range(0.92, 1.08), freezeAt: tf, freezeX: xf, chestY, rot: fx.rand.range(0, TAU),
      });
    }
  }

  const freezeMax = people.length > 0 ? Math.max(...people.map(p => p.freezeAt)) : WAVE_START;
  const resume = freezeMax + hold * Math.max(0.1, duration - RELEASE_SPAN - freezeMax);
  const fadeStart = duration - 0.72;
  const cadenceBase = 1.35 + 0.4 * stride;

  // Bell hangs above the street and tolls as the rings leave it.
  const bellWorld = bellSize * sizeK;
  const bellScale = (t: number) => bellWorld * smooth(t / 0.18) * (1 - smooth((t - (duration - 0.52)) / 0.46));
  const swingAt = (t: number) => {
    const t0 = Math.max(0, t - WAVE_START);
    return 0.2 * Math.sin(TAU * 0.95 * t0) * Math.exp(-0.22 * t0) * smooth(t / 0.18);
  };
  const clapperAt = (t: number) => {
    const appears = smooth(t / 0.2) * (1 - smooth((t - (duration - 0.55)) / 0.4));
    return -0.3 * Math.sin(TAU * (t - WAVE_START) / (RING_GAP * 2)) * appears;
  };
  fx.shape(tollBell, {
    name: 'bell', facing: 'upright', dur: duration, pos: [BELL_X, BELL_Y, 0],
    size: (u) => bellScale(u * duration),
    rot: (u) => swingAt(u * duration),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: { clapper: (u) => clapperAt(u * duration) },
  });

  // Expanding sound waves from the bell.
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const uvWidth = (waveWidth * Math.min(1.35, strength)) / quad;
  if (calm) {
    const calmWorld = 1.45;
    const calmSize = calmWorld / WAVE_MAX_UV;
    const calmWidth = (waveWidth * 0.55 * Math.min(1.35, strength)) / calmSize;
    fx.shape(bellWave, {
      name: 'waves', facing: 'upright', at: WAVE_START, dur: 0.95, pos: [BELL_X, BELL_Y, -0.18], size: calmSize,
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
      alpha: flat ? 1 : (u) => 0.75 * smooth(u / 0.25) * (1 - smooth((u - 0.45) / 0.55)),
      p: {
        radius: (u) => (WAVE_R0 + (calmWorld - WAVE_R0) * u) / calmSize,
        width: flat ? (u) => calmWidth * smooth(u / 0.15) * (1 - ease.in(unit((u - 0.5) / 0.5))) : calmWidth,
      },
    });
  } else {
    for (let i = 0; i < ringCount; i++) {
      const at = WAVE_START + i * RING_GAP;
      const color = i === 0 ? 'primary' : i === 1 ? 'accent' : i === 2 ? 'secondary' : 'primary';
      const color2 = i === 0 ? 'core' : i === 1 ? 'core' : i === 2 ? 'core' : 'accent';
      const color3 = i === 0 ? 'secondary' : i === 1 ? 'primary' : i === 2 ? 'accent' : 'secondary';
      const zWave = (i - (ringCount - 1) / 2) * 0.48;
      fx.shape(bellWave, {
        name: 'waves', facing: 'upright', at, dur: waveLife, pos: [BELL_X, BELL_Y, zWave], size: quad,
        color, color2, color3, glow: soft ? 0.45 : 0,
        alpha: flat ? 1 : (u) => smooth(u / 0.12) * (1 - smooth((u - 0.68) / 0.32)),
        p: {
          radius: (u) => (WAVE_R0 + (reachNow - WAVE_R0) * u) / quad,
          width: flat ? (u) => uvWidth * smooth(u / 0.08) * (1 - ease.in(unit((u - 0.56) / 0.44))) : uvWidth,
        },
      });
    }
  }

  // Walking pedestrians, stopped mid-step as the first wave reaches them.
  const enterDur = 0.16;
  for (const w of people) {
    const clock = (t: number) => Math.min(t, w.freezeAt) + Math.max(0, t - resume);
    const xAt = (t: number) => w.x0 + w.dir * w.pace * clock(t);
    const posY = w.ground + 0.928 * w.size;
    const cadence = TAU * w.pace / cadenceBase;
    const sparkScale = (frostSize * sizeK) / w.size;
    const sparkAt = (t: number) => {
      const flash = smooth((t - w.freezeAt) / 0.12) * (1 - smooth((t - w.freezeAt - 0.16) / 0.38));
      const crest = 0.78 * smooth((t - w.freezeAt) / 0.16) * (1 - smooth((t - (resume - 0.04)) / 0.3));
      return Math.min(0.46, sparkScale * Math.max(flash, crest));
    };
    fx.shape(walkerFigure, {
      name: 'walkers', facing: 'upright', dur: duration,
      pos: (u) => [xAt(u * duration), posY, w.z],
      size: (u) => {
        const t = u * duration;
        return w.size * smooth(t / enterDur) * (1 - smooth((t - fadeStart) / 0.62));
      },
      color: w.row === 0 ? 'primary' : 'secondary',
      color2: w.row === 0 ? 'secondary' : 'primary',
      color3: 'accent', glow: 0,
      p: {
        facing: w.dir, phase: (u) => w.phase + cadence * clock(u * duration),
        swing: w.swing, coat: w.coat, build: w.build,
        spark: (u) => sparkAt(u * duration), sparkRot: w.rot,
      },
    });
  }

  fx.sound('chime', { at: WAVE_START, pitch: 0.8, volume: 0.7 });
  if (ringCount > 1) fx.sound('chime', { at: WAVE_START + RING_GAP, pitch: 0.9, volume: 0.4 });
  if (ringCount > 2) fx.sound('chime', { at: WAVE_START + 2 * RING_GAP, pitch: 0.98, volume: 0.28 });
  fx.sound('sparkle', { at: freezeMax, pitch: 1.25, volume: 0.3 });
  fx.sound('whoosh', { at: resume, pitch: 1.2, volume: 0.22 });
  fx.signal('freeze', WAVE_START);
  fx.signal('resume', resume);
}

export default defineEffect({
  id: 'ambient.bell-wave-freezes-crowd',
  title: 'Bell wave freezes walking crowd',
  category: 'ambient',
  use: 'Place at the centre of a street when a bell tolls and its expanding wave stops every pedestrian mid-step.',
  find: {
    en: ['bell wave freezes walking crowd', 'ringing bell freezes pedestrians', 'time stop by bell toll', 'crowd frozen mid stride by sound wave', 'bell toll freezes street'],
    zh: ['铃声冻结行人', '钟声波纹冻结人群', '铃响行人定格', '音波冻结走路人群', '钟声时停'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 4.38, extentMax: 6.25, center: [0, BELL_Y],
  kind: 'rings', objects: ['bell', 'walkers'],
  params: {
    walkers: { default: 7, min: 5, max: 10, about: 'Number of pedestrians walking across the street.' },
    span: { default: 2.3, min: 1.7, max: 3, about: 'Half-width of the street the crowd walks across.' },
    figure: { default: 1.1, min: 0.9, max: 1.35, about: 'Size of each pedestrian.' },
    stride: { default: 0.4, min: 0.24, max: 0.56, about: 'Swing of each leg and arm in the walk cycle.' },
    rings: { default: 3, min: 1, max: 4, about: 'Number of bell waves sent out, the first one freezing the crowd.' },
    waveSpeed: { default: 6.8, min: 4.6, max: 9.5, about: 'How fast the bell wave sweeps outward, in units per second.' },
    waveWidth: { default: 0.26, min: 0.15, max: 0.42, about: 'Thickness of the bell wave ring.' },
    reach: { default: 3.9, min: 3.6, max: 4.8, about: 'Distance the bell waves travel before fading.' },
    hold: { default: 0.76, min: 0.18, max: 0.94, about: 'Share of the pause after the wave before the crowd walks on.' },
    bellSize: { default: 0.95, min: 0.78, max: 1.15, about: 'Size of the swinging bell.' },
    frostSize: { default: 0.56, min: 0.32, max: 0.72, about: 'Size of the frost star that marks each frozen pedestrian.' },
  },
  variants: {
    quickChime: {
      about: 'A bright fast double toll with thin rings and a short freeze.',
      params: { waveSpeed: 9.2, rings: 2, waveWidth: 0.17, hold: 0.42, bellSize: 0.86 },
      speed: 1.1,
    },
    frozenStreet: {
      about: 'A packed wide street held frozen for nearly the whole play by a thick slow wave.',
      colors: ['#8fe8ff', '#2e6f9e', '#ffe9a6', '#fff7dc'],
      params: { walkers: 10, span: 2.9, waveSpeed: 4.9, rings: 3, waveWidth: 0.4, hold: 0.92, figure: 1.2 },
      speed: 0.88,
    },
    singleToll: {
      about: 'One broad heavy wave from a large bell with a long-held frozen crowd.',
      colors: ['#ffd36b', '#a35b1f', '#ff7a3d', '#fff3cf'],
      params: { rings: 1, waveSpeed: 4.8, waveWidth: 0.4, reach: 4.7, bellSize: 1.12, hold: 0.82, frostSize: 0.64 },
    },
    midnightToll: {
      about: 'A slow violet toll that drops a large pale wave over a dense dark street.',
      colors: ['#7b5cff', '#2c1b6e', '#ffd56b', '#fff4c9'],
      params: { rings: 4, waveSpeed: 5.4, waveWidth: 0.34, bellSize: 1.15, figure: 1.3, frostSize: 0.68 },
      speed: 0.92,
    },
  },
  build,
  reduced: build,
});
