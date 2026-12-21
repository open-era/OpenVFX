import { defineEffect, keys, TAU, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wallCore, wallEcho, wallWash } from '../../shapes/quickening-wall-beat.ts';

type Knob = 'beats' | 'quicken' | 'width' | 'height' | 'softness' | 'swell' | 'ripple' | 'thickness' | 'motes' | 'drift';

const SPAN = 0.84;

function draw(fx: Fx<Knob>, calm: boolean) {
  const p = fx.p;
  const dur = fx.duration;
  const beats = Math.max(2, Math.round(p.beats));
  const quick = Math.max(1, p.quicken);
  // The tempo ramps from 1x to `quick`x across the beat span, so the gaps between beats keep shortening.
  const a = 0.5 * (quick - 1);
  const F1 = 1 + a;
  const F = (s: number) => s + a * s * s;
  // Rise of the beat coordinate: integer values mark beat peaks.
  const pulseRaw = (u: number) => {
    const s = Math.min(1, Math.max(0, u / SPAN));
    const x = (F(s) / F1) * (beats - 1);
    const wave = 0.5 + 0.5 * Math.cos(TAU * x);
    return Math.pow(wave, calm ? 1.35 : 2.2);
  };
  // The play settles to nothing after the last beat.
  const tail = keys([0, 1], [SPAN, 1], [0.9, 0.42], [0.985, 0], [1, 0]);
  const fade = (u: number) => tail(Math.min(1, Math.max(0, u)));
  const swell = p.swell * (calm ? 0.45 : 1);
  const beatTime = (k: number) => {
    const y = beats > 1 ? k / (beats - 1) : 0;
    const s = a <= 1e-6 ? y : (-1 + Math.sqrt(1 + 4 * a * y * F1)) / (2 * a);
    return s * SPAN * dur;
  };
  const tilt = fx.rand.range(-0.035, 0.035);

  // 1. The soft wash of light sitting on the wall.
  fx.shape(wallWash, {
    name: 'wash',
    size: [p.width, p.height],
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.18,
    alpha: u => fade(u) * (0.86 + 0.14 * pulseRaw(u)),
    p: {
      beat: u => 1 - swell * (1 - pulseRaw(u)),
      soft: p.softness,
      mottle: 0.55,
    },
  });

  // 2. The hot heart of the light at the middle of the wall.
  const cw = p.width * 0.38;
  const ch = p.height * 0.52;
  fx.shape(wallCore, {
    name: 'core',
    size: [u => cw * (0.78 + 0.22 * pulseRaw(u)), u => ch * (0.78 + 0.22 * pulseRaw(u))],
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.72,
    alpha: u => fade(u) * (0.24 + 0.76 * pulseRaw(u)),
    p: { beat: u => pulseRaw(u), slim: 0.55, glint: 0.55 },
  });

  // 3. An oval echo ring runs out across the wall from each beat.
  const reach = (0.55 + 0.42 * p.ripple) * (calm ? 0.82 : 1);
  const echoW = p.width * 1.02;
  const echoH = p.height * 1.02;
  const echoBase = dur * 0.24;
  const endTime = dur * 0.985;
  for (let k = 0; k < beats; k++) {
    const at = beatTime(k);
    const len = Math.min(echoBase, Math.max(0.12, endTime - at));
    fx.shape(wallEcho, {
      name: 'echo',
      at, dur: len,
      size: [echoW, echoH],
      rot: tilt,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: 0.55,
      alpha: keys([0, 0], [0.06, 1], [0.9, 1], [1, 0]),
      p: {
        radius: u => 0.15 + (reach - 0.15) * ease.outCubic(u),
        width: u => p.thickness * keys([0, 0.72], [0.16, 1], [0.62, 0.58], [0.96, 0.12], [1, 0.04])(u),
        rough: 0.35,
      },
    });
  }

  // 4. Dust motes drifting up through the light, lifted by its beats.
  const drift = p.drift * (calm ? 0.6 : 1);
  const motes = Math.max(1, Math.round(p.motes * fx.intensity));
  fx.sprites({
    name: 'motes', sprite: 'mote',
    count: motes, emit: dur * 0.68,
    life: [dur * 0.12, dur * 0.26],
    from: { shape: 'box', w: p.width * 1.4, h: p.height * 1.25 },
    dir: Math.PI / 2, spread: 1.0,
    speed: [0.04 * drift, 0.22 * drift],
    gravity: -0.62 * drift, drag: 0.85,
    wobble: { amp: 0.07, freq: 1.8 },
    size: [0.06, 0.125],
    sizeOver: keys([0, 0.55], [0.3, 1], [1, 0.32]),
    alphaOver: keys([0, 0], [0.22, 1], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: 0.9,
  });

  // A torch-like light for hosts with real lighting, beating in time with the wall.
  fx.light({
    name: 'wash',
    color: 'primary',
    radius: p.width * 0.9,
    intensity: u => fx.intensity * fade(u) * (0.28 + 0.72 * pulseRaw(u)),
  });

  // Sounds quicken and rise in pitch with the beats.
  for (let k = 0; k < beats; k++) {
    const rise = beats > 1 ? k / (beats - 1) : 0;
    fx.sound('tick', { at: beatTime(k), pitch: 0.78 + 0.62 * rise, volume: 0.15 + 0.12 * rise });
  }
  fx.sound('chime', { at: beatTime(beats - 1), pitch: 0.86 + 0.2 * (quick - 1) / 5, volume: 0.26 });
  if (!calm) fx.feel({ at: beatTime(beats - 1), shake: 0.08, zoom: 0.015 });
}

export default defineEffect({
  id: 'light.quickening-wall-beat',
  title: 'Quickening wall light beat',
  category: 'light',
  use: 'Place on a wall to turn a soft wash of light into an accelerating heartbeat of light before a threat arrives.',
  find: {
    en: ['quickening soft wall light beat', 'soft wall light pulsing faster', 'accelerating wall glow beat', 'quickening heartbeat light on a wall'],
    zh: ['墙面柔光脉冲加快', '越来越快的墙面心跳光', '柔光壁灯加速闪烁', '墙面光斑加速脉动'],
  },
  events: ['attack.warning', 'enemy.alert'],
  timing: 'once',
  duration: 3.3,
  extent: 2.1,
  extentMax: 2.75,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    beats: { default: 6, min: 3, max: 10, about: 'Number of beats of light across the play, rounded to a whole beat.' },
    quicken: { default: 3.6, min: 1, max: 6, about: 'How much faster the beat gets by the last pulse; 1 keeps an even tempo.' },
    width: { default: 1.9, min: 1.2, max: 2.6, about: 'Half-width of the wash of light on the wall.' },
    height: { default: 1.4, min: 0.9, max: 1.9, about: 'Half-height of the wash of light on the wall.' },
    softness: { default: 0.55, min: 0.15, max: 1, about: 'How feathered the edge of the light is, from crisp to very soft.' },
    swell: { default: 0.78, min: 0.2, max: 1, about: 'How much each beat brightens and swells the wash and the heart.' },
    ripple: { default: 1.2, min: 0.55, max: 1.4, about: 'How far the oval echo rings travel out across the wall.' },
    thickness: { default: 0.15, min: 0.06, max: 0.24, about: 'Width of the oval echo rings in the wall light shape.' },
    motes: { default: 16, min: 4, max: 40, about: 'Number of dust motes lifted through the light.' },
    drift: { default: 0.55, min: 0.15, max: 1.2, about: 'How briskly the dust motes drift upward through the light.' },
  },
  variants: {
    evenWash: {
      about: 'A calm blue wash beats at a steady even tempo.',
      colors: ['#6fd6ff', '#2b5ec2', '#e9fbff', '#ffffff'],
      params: { quicken: 1, beats: 5, width: 1.75, height: 1.3, softness: 0.42, swell: 0.7, ripple: 0.9, thickness: 0.13, motes: 12, drift: 0.45 },
    },
    enrage: {
      about: 'A hot red wall blazes and quickens quickly to signal an enraged boss.',
      colors: ['#ff4a33', '#8c1a3d', '#ffb84d', '#fff4d0'],
      params: { beats: 9, quicken: 5, width: 2.05, height: 1.5, softness: 0.5, swell: 1, ripple: 1.32, thickness: 0.19, motes: 28, drift: 0.9 },
    },
    paleWard: {
      about: 'A small pale gold ward breathes gently with only a few drifting motes.',
      colors: ['#ffe6a6', '#b97b3a', '#fffbe8', '#ffffff'],
      params: { beats: 4, quicken: 1.8, width: 1.35, height: 1.05, softness: 0.9, swell: 0.55, ripple: 0.75, thickness: 0.1, motes: 8, drift: 0.3 },
    },
    wideRipple: {
      about: 'A broad violet wash sends slow wide rings across a large wall.',
      colors: ['#c39cff', '#5a3fb0', '#f1e6ff', '#ffffff'],
      params: { beats: 7, quicken: 2.6, width: 2.45, height: 1.75, softness: 0.98, swell: 0.85, ripple: 1.4, thickness: 0.07, motes: 34, drift: 0.7 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
