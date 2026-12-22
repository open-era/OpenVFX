import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { kettleLid, lapRing } from '../../shapes/ambient-loading-states.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'radius' | 'spin' | 'arcLength' | 'trace' | 'ringWidth' | 'ringGap' | 'ripples' | 'steam' | 'steamRise' | 'knob';

/** Both versions share one builder; `calm` is the reduced-motion one: one slow lap, half the steam. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const flat = fx.look.solid > 0;
  const k = R / 1.2;
  // Everything that stands shrinks away over the release: a fade would leave a grey ghost in a flat style.
  const closing = { size: keys([0, 1], [0.6, 0]) };
  const ripples = Math.round(fx.p.ripples);
  const spin = calm ? Math.sign(fx.p.spin) : fx.p.spin;

  // ---- The lid, with a sheen that glides over it once every period.
  fx.shape(kettleLid, {
    name: 'lid', space: 'ground', pos: [0, 0, 0], size: R * 1.25, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.2, close: closing,
    p: { radius: 0.8, knob: fx.p.knob, shine: 1 },
  });

  // ---- The water hums: ripples widen from the middle of the lid, in time with the lid's own beat.
  if (ripples > 0) {
    const period = 1 / ripples;
    if (flat) {
      fx.shape(solidRing, {
        name: 'hum', space: 'ground', pos: [0, 0, 0.04], dur: period, size: R * 1.1, color: 'accent', color2: 'core', glow: 0, close: closing,
        p: { radius: ramp(0.12, 0.75, ease.outCubic), width: keys([0, 0], [0.15, 0.12], [1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'hum', space: 'ground', pos: [0, 0, 0.04], dur: period, size: R * 1.1, color: 'accent', color2: 'core', glow: 0.6, alpha: keys([0, 0], [0.2, 0.8], [1, 0]), close: closing,
        p: { radius: ramp(0.12, 0.75, ease.outCubic), width: ramp(0.1, 0.03), bloom: 0.5 },
      });
    }
  }

  // ---- The ring of light that laps the rim: a bright arc, a hot head, and a dimmer trace that is gone before the
  // next lap reaches it.
  const quad = R * 2;
  fx.shape(lapRing, {
    name: 'orbit', space: 'ground', pos: [0, 0, 0.08], size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.9, close: closing,
    p: {
      radius: (R * fx.p.ringGap) / quad, width: fx.p.ringWidth, arc: fx.p.arcLength, trace: fx.p.trace,
      spin, phase: 0.1, solid: flat ? 1 : 0,
    },
  });

  // ---- Steam lifts off the lid and rises by its own lightness, so a game's gravity and wind move it.
  fx.sprites({
    name: 'steam', sprite: 'mote', rate: fx.p.steam * (calm ? 0.5 : 1), life: [1, 1.5], from: { shape: 'disc', r: R * 0.3, at: [R * 0.1, R * 0.15] },
    dir: Math.PI / 2, spread: 0.9, speed: [0.4 * k, 0.9 * k], gravity: -2.6 * fx.p.steamRise * k, drag: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * R * (0.4 + 0.8 * p.u),
    size: [0.13 * k, 0.24 * k], sizeOver: ramp(0.6, 1.6, ease.out), alphaOver: fade(0.2, 0.6), alpha: 0.6,
    color: ['core', 'primary', 'accent'], glow: 0.4, close: closing,
  });

  fx.sound('rise', { loop: true, volume: 0.15, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.loading-states',
  title: 'Kettle ring',
  category: 'ambient',
  kind: 'orbit',
  objects: ['lid'],
  use: 'Something is working or waiting: a ring of light laps a lid while steam rises, a calm busy-indicator; play it centred on the thing that is busy and stop it when the work ends.',
  find: {
    en: ['loading', 'waiting', 'progress', 'busy', 'spinner', 'kettle', 'boiling', 'processing', 'please wait', 'steam'],
    zh: ['加载', '等待', '进度', '转圈', '烧水壶', '蒸汽', '处理中'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 3,
  center: [0, 0.6],
  // At radius 2 with the ring at its widest gap and the steam at its highest.
  extentMax: 7.7,
  source: 'loading-states/kettle-ring',
  params: {
    radius: { default: 1.2, min: 0.6, max: 2, about: 'Radius of the lid in units; 1.2 is about a character wide.' },
    spin: { default: 2, min: -4, max: 4, about: 'Laps the ring makes every 3 s, rounded to a whole number; negative runs it the other way, 0 holds the head still.' },
    arcLength: { default: 0.22, min: 0.05, max: 0.6, about: 'Length of the bright arc, in turns of the ring; 0.6 nearly fills it.' },
    trace: { default: 1, min: 0, max: 1.5, about: 'Strength of the dimmer trace each lap leaves behind; 0 for none.' },
    ringWidth: { default: 0.09, min: 0.03, max: 0.16, about: 'Thickness of the ring of light; 0.16 is a heavy band.' },
    ringGap: { default: 1.2, min: 0.95, max: 1.5, about: 'How far the ring rides outside the lid, in lid radii; 0.95 sits on the rim.' },
    ripples: { default: 2, min: 0, max: 4, about: 'Ripples per second the humming water sends across the lid, rounded; 0 for none.' },
    steam: { default: 9, min: 0, max: 16, about: 'Puffs of steam per second; 0 for none.' },
    steamRise: { default: 1, min: 0.5, max: 1.5, about: 'How lightly the steam rises: 1.5 climbs quickly, 0.5 hangs lower.' },
    knob: { default: 0.2, min: 0.08, max: 0.3, about: 'Size of the knob on the lid, as a share of the lid.' },
  },
  variants: {
    boiling: {
      about: 'A rolling boil: the ring races, the water shudders and steam pours off.',
      params: { spin: 4, arcLength: 0.32, ripples: 4, steam: 15, steamRise: 1.4 }, pitch: 1.3,
    },
    simmer: {
      about: 'A slow simmer: one lazy lap with a long fading trace and barely any steam.',
      params: { spin: 1, arcLength: 0.14, trace: 1.5, ripples: 1, steam: 2 }, speed: 0.8,
    },
    ember: {
      about: 'A hot, glowing iron lid in fire colours with a heavy ring and thick steam.',
      colors: ['#ff8a2a', '#b3280a', '#ffd27a'], params: { ringWidth: 0.12, steam: 12, ringGap: 1.1 }, glow: 1.4,
    },
    frost: {
      about: 'A cold, quiet lid: pale blue light circling the other way, no ripples and a faint mist.',
      colors: ['#bfe6ff', '#5a8fd0', '#ffffff'], params: { spin: -1, ripples: 0, steam: 3, steamRise: 0.6, trace: 0.6 },
    },
    bare: {
      about: 'Just the lid and its ring: no steam and no ripples, for a tidy busy-indicator.',
      parts: { steam: { off: true }, hum: { off: true } },
    },
    potRipples: {
      about: 'Steaming pot water surface with steady concentric rings and rising steam, without the spinning orbit ring.',
      colors: ['#205f7a', '#164259', '#9beeff', '#ffffff'],
      params: { ripples: 3, steam: 14, steamRise: 0.9, knob: 0.08 },
      parts: { orbit: { off: true }, hum: { size: 1.1 } }, glow: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
