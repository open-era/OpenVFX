import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { radioDial } from '../../shapes/tech-radio.ts';

type Params = 'sweeps' | 'bandWidth' | 'height' | 'stations' | 'ticks' | 'glowSpread' | 'needleWidth' | 'crackle';

/** One slow trip across the band and back. 4 s is a whole number of drawings in toon (15) and pixel (12). */
const PERIOD = 4;
const RELEASE = 0.8;
/** Room round the plate, in units, for the lamps' glow. */
const MARGIN = 0.3;

function make(fx: Fx<Params>, calm: boolean): void {
  const sweeps = calm ? 1 : Math.max(1, Math.round(fx.p.sweeps));
  const hw = fx.p.bandWidth / 2;
  const hh = 0.3 * fx.p.height;
  const spread = fx.p.glowSpread;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // The quad's half-height: every length the shape takes is a share of it, so closing the quad closes the whole dial.
  const qy = hh + MARGIN;
  const qx = hw + MARGIN;
  const f = (v: number): number => v / qy;
  // Unrecoloured, a radio is amber (`gold`) with a hot highlight; given colours of its own each part takes its role.
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'gold');
  const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
  const needlePaint: Role = fx.recoloured('needle') ? 'core' : hot;
  const x = (u: number): number => -0.92 * hw * Math.cos(TAU * sweeps * u);
  const lampReach = f(0.16 + 0.22 * spread);
  const base = {
    hw: f(hw), hh: f(hh), round: f(0.12 * Math.min(1, fx.p.height)), ticks: Math.round(fx.p.ticks),
    stations: Math.round(fx.p.stations), nw: f(0.035 * fx.p.needleWidth * Math.sqrt(chunk)), line: f(0.04 * chunk), lamp: f(0.07 * Math.sqrt(chunk)),
  };
  const common = { size: [qx, qy] as const, pos: [0, 0] as const };
  const shut = { size: keys([0, 1], [0.75, 0.9], [1, 0]) };

  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: (u) => [x(u), 0.05], size: [0.35 + 0.35 * spread, 0.25 + 0.2 * spread], color: own('glow', 'accent'), color2: own('glow', 'primary'), glow: 1,
      alpha: 0.2, p: { radius: 1, power: 1.6 }, close: { size: 1, alpha: (e) => 1 - ease.smooth(e) },
    });
  }
  fx.shape(radioDial, {
    ...common, name: 'dial', color: own('dial', 'secondary'), color2: own('dial', 'accent'), color3: hot, glow: 0.4,
    p: { ...base, body: 1, lamps: 0, nd: 0, needle: 0 }, close: shut,
  });
  fx.shape(radioDial, {
    ...common, name: 'lamps', color: own('lamps', 'secondary'), color2: own('lamps', 'primary'), color3: hot, glow: 1,
    p: { ...base, body: 0, lamps: 1, nd: 0, needle: (u) => f(x(u)), reach: lampReach }, close: shut,
  });
  fx.shape(radioDial, {
    ...common, name: 'needle', color: own('needle', 'primary'), color2: own('needle', 'primary'), color3: needlePaint, glow: 0.6,
    p: { ...base, body: 0, lamps: 0, nd: 1, needle: (u) => f(x(u)) }, close: shut,
  });

  // Static crackles across the dial between stations: brief specks that come and go.
  if (!calm) {
    fx.sprites({
      name: 'static', sprite: 'spark', rate: fx.p.crackle * 3 * fx.intensity, life: [0.1, 0.25],
      from: { shape: 'box', w: 2 * hw, h: 2 * hh }, speed: [0, 0.4], size: [0.05, 0.09], aspect: [1, 1.8], rot: [0, 3.14],
      sizeOver: flat ? keys([0, 1], [0.7, 1], [1, 0]) : fade(0.1, 0.5), alphaOver: flat ? undefined : fade(0.1, 0.5),
      color: fx.recoloured('static') ? ['accent', 'secondary'] : ['gold', 'gold'], glow: 0.8, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.light({ name: 'light', pos: [0, 0], color: own('light', 'accent'), radius: 2 + spread, intensity: (u) => 0.5 + 0.15 * Math.sin(TAU * sweeps * u), close: { alpha: (e) => 1 - ease.smooth(e) } });
  fx.sound('sweep', { volume: 0.25, pitch: 0.8, loop: true });
  fx.sound('pop', { when: 'stop', volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'tech.radio',
  title: 'Radio dial',
  category: 'tech',
  kind: 'hud',
  objects: ['dial'],
  use: 'A radio, scanner or signal tuner is searching for a station. Play it over the device and stop it when the player locks on or turns it off.',
  find: {
    en: ['radio', 'tuner', 'dial', 'scanning', 'station', 'static', 'signal search', 'frequency'],
    zh: ['收音机', '调频', '电台', '信号搜索', '静电'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 1.7,
  extentMax: 3,
  source: 'radio/needle-across-the-band',
  params: {
    sweeps: { default: 1, min: 1, max: 3, about: 'Trips across the band and back in each period, as a whole number so the loop has no jump.' },
    bandWidth: { default: 2.4, min: 1.4, max: 4, about: 'Width of the dial in units.' },
    height: { default: 1, min: 0.6, max: 1.6, about: 'Height of the dial, as a share of the usual.' },
    stations: { default: 5, min: 3, max: 8, about: 'Station lamps along the dial, as a whole number.' },
    ticks: { default: 24, min: 10, max: 40, about: 'Marks on the scale, as a whole number.' },
    glowSpread: { default: 1, min: 0.4, max: 2, about: 'How far each lamp and the needle light spread before the glow fades.' },
    needleWidth: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of the needle.' },
    crackle: { default: 4, min: 0, max: 14, about: 'Static specks a second across the dial; 0 for none.' },
  },
  variants: {
    police: {
      about: 'A scanner: a blue-and-red dial that sweeps twice as often with many lamps and heavy static.',
      colors: ['#3c8bff', '#ff3b4a', '#a8c8ff', '#ffffff'], params: { sweeps: 2, stations: 8, crackle: 10 },
    },
    mini: {
      about: 'A small pocket radio: a short dial with a thick needle and few lamps.',
      scale: 0.75, params: { bandWidth: 1.6, stations: 3, needleWidth: 1.8, ticks: 14 },
    },
    drift: {
      about: 'A quiet late-night tuner: a wide dial, wide lamp glow, no static.',
      params: { bandWidth: 3.4, glowSpread: 1.8, crackle: 0 }, speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
