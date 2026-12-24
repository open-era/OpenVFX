import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { radarBlips, radarScope, radarSweep } from '../../shapes/tech-sonar.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'sweepSpeed' | 'trail' | 'beamWidth' | 'decay' | 'blips' | 'blipSize' | 'rings' | 'ticks';

/** One period: 3 s, a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
/** The scope's radius inside its quad, as a fraction of the quad's half-size; the rest is room for the rim's light. */
const FACE = 0.9;
const ROOM = 1 / FACE;

function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = R * ROOM * 1.04;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);
  const solid = flat ? 1 : 0;
  const turns = calm ? 1 : Math.round(fx.p.sweepSpeed);
  const trail = fx.p.trail;
  // A decay in turns: the blips and the wedge last that fraction of a turn. Faster sweeps keep it, so blips fade as
  // the arm comes round again, whatever the speed.
  const decay = fx.p.decay;
  const n = Math.max(0, Math.round(fx.p.blips));
  const close = { size: keys([0, 1], [0.5, 1], [0.85, 0]) };

  // ---- The scope: face, range rings, cross, bearing ticks and rim. It stands the whole time.
  fx.shape(radarScope, {
    name: 'scope', size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
    p: { radius: FACE, rings: Math.round(fx.p.rings), ticks: Math.round(fx.p.ticks), cross: 1, tint: 1, line: chunk, solid },
    close,
  });

  // ---- The sweep: the arm and its wedge, going round `turns` times each period.
  fx.shape(radarSweep, {
    name: 'sweep', size: quad, color: 'primary', color2: 'core', color3: 'accent', glow: 0.8,
    p: { radius: FACE, turns, trail, beam: 0.02 * chunk * fx.p.beamWidth, glow: 1, gain: 1, solid },
    close,
  });

  // ---- The returns: blips that flare as the arm passes over them and fade slowly behind it.
  if (n > 0) {
    fx.shape(radarBlips, {
      name: 'blips', size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.9,
      p: { radius: FACE, n: Math.min(8, n), turns, decay, size: 0.055 * fx.p.blipSize * chunk, gain: 1, solid },
      close,
    });
  }

  // ---- A ping: a ring that leaves the centre once each period.
  if (flat) {
    fx.shape(solidRing, {
      name: 'ping', dur: PERIOD, size: quad, color: 'primary', color2: 'accent', glow: 0,
      p: { radius: (u: number): number => FACE * ease.out(Math.min(1, u * 1.3)), width: keys([0, 0], [0.06, 0.07 * chunk], [0.7, 0.04 * chunk], [0.78, 0]) },
      close,
    });
  } else {
    fx.shape(ring, {
      name: 'ping', size: quad, color: 'primary', color2: 'accent', glow: 0.8, alpha: keys([0, 0], [0.06, 0.9], [0.75, 0], [1, 0]),
      p: { radius: (u: number): number => FACE * ease.out(Math.min(1, u * 1.3)), width: ramp(0.06, 0.015), bloom: 1 },
      close,
    });
  }
  void soft;

  fx.sound('sweep', { volume: 0.4, loop: true });
}

export default defineEffect({
  id: 'tech.sonar',
  title: 'Radar sweep',
  category: 'tech',
  kind: 'hud',
  objects: ['scope'],
  use: 'A radar, sonar or detector screen is running. Play it over the scope or map and stop it when the scan ends; returns flare as the arm passes them.',
  find: {
    en: ['radar', 'sonar', 'radar sweep', 'scanner', 'scope', 'detector', 'echolocation', 'ping', 'minimap scan', 'blip'],
    zh: ['雷达', '声呐', '扫描', '雷达扫描', '探测', '回波', '光点'],
  },
  events: ['objective', 'ui.target', 'absorb'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.4,
  extent: 1.2,
  extentMax: 2.7,
  params: {
    radius: { default: 1.1, min: 0.6, max: 2.4, about: 'Radius of the scope in units.' },
    sweepSpeed: { default: 1, min: 1, max: 4, about: 'Times the arm goes round every 3 s. Rounded to a whole number.' },
    trail: { default: 0.3, min: 0.1, max: 0.7, about: 'Length of the glowing wedge behind the arm, as a share of a full turn: 0.25 is a quarter circle.' },
    beamWidth: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the arm: 0.4 a hairline, 2.2 a broad beam.' },
    decay: { default: 0.5, min: 0.15, max: 1.2, about: 'How long a blip stays lit after the arm passes it, as a share of a turn: 0.15 a flash, 1.2 nearly a whole sweep.' },
    blips: { default: 5, min: 0, max: 8, about: 'Returns on the scope; 0 for none.' },
    blipSize: { default: 1, min: 0.5, max: 2.2, about: 'Size of the blips: 0.5 pin-points, 2.2 big contacts.' },
    rings: { default: 3, min: 1, max: 6, about: 'Range rings on the scope. Rounded to a whole number.' },
    ticks: { default: 24, min: 0, max: 72, about: 'Bearing marks round the rim; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    sonar: {
      about: 'Deep-water sonar: a slow, wide green sweep with long lingering returns.',
      colors: ['#3dff9a', '#0c8a54', '#d8ffe9'], speed: 0.8, params: { trail: 0.55, decay: 1, blipSize: 1.4, rings: 4 },
    },
    military: {
      about: 'A fast tactical scope: a thin amber arm, a short wedge and many sharp blips.',
      colors: ['#ffb02e', '#a85d00', '#fff0c8'], params: { sweepSpeed: 2, beamWidth: 0.5, trail: 0.18, blips: 8, blipSize: 0.7, decay: 0.3, ticks: 48 },
    },
    mini: {
      about: 'A small minimap scanner: a tight scope with a couple of big blips and no bearing marks.',
      params: { radius: 0.7, blips: 3, blipSize: 1.6, ticks: 0, rings: 2 },
    },
    alarm: {
      about: 'A red warning scope: a quick sweep, fat contacts and long afterglow.',
      colors: ['#ff3b3b', '#8a1010', '#ffd4c8'], params: { sweepSpeed: 3, blips: 7, blipSize: 1.8, decay: 0.9, beamWidth: 1.8 },
    },
    bare: {
      about: 'Only the arm and its wedge over the game\'s own picture: no rings, no bearing marks.',
      params: { blips: 0 }, parts: { scope: { off: true }, ping: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
