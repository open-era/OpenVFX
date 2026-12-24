import { bump, defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  mikoshiBearers, mikoshiGlow, mikoshiLanterns, mikoshiPoles, mikoshiShrine,
} from '../../shapes/celebration-mikoshi.ts';

type Params =
  | 'sway' | 'chant' | 'bearers' | 'lanterns' | 'glow' | 'swing' | 'wave' | 'height' | 'eave' | 'roofWidth' | 'glints';

// One cycle of the loop: a multiple of 1/3 s, with a whole number of chants (rocks) to it, so the loop closes.
const CYCLE = 3;
const BASE = 0.24;

/** Both versions share one builder; `calm` is the reduced-motion one: a single slow, shallow rock and no flying gold. */
function make(fx: Fx<Params>, calm: boolean): void {
  const chant = calm ? 1 : Math.max(1, Math.round(fx.p.chant));
  const bearers = Math.round(fx.p.bearers);
  const lanterns = Math.round(fx.p.lanterns);
  const H = fx.p.height;
  const roofW = fx.p.roofWidth;
  const bodyH = 0.9 * H;
  const roofH = 0.65 * H;
  const yb1 = BASE + bodyH;
  const ew = 1.5 * roofW;
  const sway = calm ? fx.p.sway * 0.5 : fx.p.sway;
  // The quad is as wide as the poles and as tall as the shrine from the bearers' feet to the finial.
  const top = yb1 + roofH + 0.55;
  const bottom = -1.45;
  const layout = { chant, sway, hw: 2.8, hh: (top - bottom) / 2, cy: (top + bottom) / 2 };
  const size: [number, number] = [layout.hw, layout.hh];
  const shut = { size: keys([0, 1], [0.5, 1], [1, 0]) };

  // ---- Warm light round the roof and its lanterns, and in flat styles a pool on the street.
  fx.shape(mikoshiGlow, {
    name: 'glow', size, color: 'secondary', color2: 'primary',
    p: { ...layout, pivot: BASE, power: Math.min(2, fx.p.glow), lift: yb1 }, close: { ...shut, alpha: fall(0) },
  });
  // ---- The poles, then the bearers under them, then the shrine that rides on the poles.
  fx.shape(mikoshiPoles, {
    name: 'poles', size, color: 'secondary', color2: 'primary', p: { ...layout, pivot: 0 }, close: shut,
  });
  fx.shape(mikoshiBearers, {
    name: 'bearers', size, color: 'accent', color2: 'core', color3: 'secondary', p: { ...layout, pivot: 0, bearers }, close: shut,
  });
  fx.shape(mikoshiShrine, {
    name: 'shrine', size, color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...layout, pivot: BASE, base: BASE, bodyH, roofH, ew, eave: fx.p.eave, bw: 0.85 * roofW }, close: shut,
  });
  fx.shape(mikoshiLanterns, {
    name: 'lanterns', size, color: 'primary', color2: 'core', color3: 'secondary',
    p: {
      ...layout, pivot: BASE, lanterns, spread: ew * 0.85, yb1, ew, eave: fx.p.eave, swing: calm ? fx.p.swing * 0.6 : fx.p.swing,
      wave: fx.p.wave, glow: fx.p.glow,
    },
    close: shut,
  });

  // ---- Gold dust shaken off the roof at each chant. Its longest life is half the cycle, so the loop closes.
  if (!calm) {
    fx.sprites({
      name: 'glints', sprite: 'spark', rate: fx.p.glints * fx.intensity, life: [0.6, 1.5],
      from: { shape: 'box', w: ew * 2, h: 0.2, at: [0, yb1 + 0.2] }, dir: Math.PI / 2, spread: 1.6, speed: [0.4, 1.6],
      gravity: 2.2, drag: 0.8, size: [0.04, 0.08], aspect: [1, 2], sizeOver: bump(0.35), alphaOver: bump(0.35),
      color: ['primary', 'core', 'accent', 'secondary'], glow: 1, close: { size: fall(0) },
    });
  }

  fx.sound('rise', { loop: true, volume: 0.2, pitch: 0.6 });
  fx.sound('pop', { when: 'stop', volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'celebration.japanese-festivals',
  title: 'Matsuri and Obon',
  category: 'celebration',
  kind: 'jolt',
  objects: ['poles', 'bearers', 'shrine', 'lanterns'],
  source: 'japanese-festivals/mikoshi-rock',
  use: 'A festival street scene: a gilded portable shrine carried on poles rocks with each chant while lanterns on its roof swing in a wave. Place it on the street where the procession passes and stop it when it moves on.',
  find: {
    en: ['mikoshi', 'portable shrine', 'festival', 'matsuri', 'obon', 'lanterns', 'procession', 'shrine parade', 'japanese festival'],
    zh: ['神轿', '祭典', '日本祭', '盂兰盆', '灯笼', '游行', '庙会'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: CYCLE,
  release: 0.5,
  extent: 2.9,
  extentMax: 3.1,
  params: {
    sway: { default: 0.1, min: 0.03, max: 0.3, about: 'How far the shrine tips forward and back, in radians; 0.3 is a heavy lurch, 0.03 a faint nod.' },
    chant: { default: 3, min: 1, max: 6, about: 'How many times the shrine rocks in each 3 s cycle, one rock to a chant. Rounded to a whole number.' },
    bearers: { default: 4, min: 2, max: 8, about: 'How many carriers hold the poles. Rounded to a whole number.' },
    lanterns: { default: 5, min: 2, max: 9, about: 'How many paper lanterns hang along the roof. Rounded to a whole number.' },
    glow: { default: 1, min: 0.3, max: 2, about: 'How brightly the lanterns burn and how much warm light they throw; 2 is a blaze, 0.3 a dim ember.' },
    swing: { default: 0.5, min: 0.1, max: 1, about: 'How far each lantern swings on its string, in radians.' },
    wave: { default: 1, min: 0, max: 2, about: 'How far the lantern swing runs behind itself from front to back; 0 swings them all together.' },
    height: { default: 1, min: 0.7, max: 1.4, about: 'How tall the shrine stands, body and roof together; 0.7 is squat, 1.4 a tower.' },
    eave: { default: 1, min: 0.4, max: 1.6, about: 'How far the roof corners curl upward; 1.6 sweeps up like a temple roof, 0.4 is nearly flat.' },
    roofWidth: { default: 1, min: 0.8, max: 1.3, about: 'How wide the shrine and its roof are across the poles.' },
    glints: { default: 6, min: 0, max: 14, about: 'Flecks of gold shaken off the roof each second; 0 for none.' },
  },
  variants: {
    night: {
      about: 'A deep blue night with dim lanterns and a slow, heavy rock, for a late procession.',
      colors: { primary: '#ffb347', secondary: '#2a3a8c', accent: '#e8453c', core: '#fff1c8' },
      params: { sway: 0.07, chant: 2, glow: 1.6, glints: 3 },
    },
    frenzy: {
      about: 'A wild, fast shrine that lurches hard at every chant while its lanterns whip round in a wave.',
      params: { sway: 0.24, chant: 6, swing: 0.9, wave: 2, glints: 12 }, shake: 1.5,
    },
    mini: {
      about: 'A small shrine with two bearers and three lanterns, for a child festival or a tabletop.',
      params: { bearers: 2, lanterns: 3, height: 0.75, roofWidth: 0.85, glints: 2 }, scale: 0.8,
    },
    jade: {
      about: 'A green and white shrine on a calm slow rock, with no gold dust, for a quiet temple fair.',
      colors: ['#7fe3b0', '#1d7a52', '#f2fff6'], params: { chant: 1, sway: 0.05, glints: 0, wave: 0.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
