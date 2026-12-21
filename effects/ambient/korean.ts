import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

/** The whole swing and settle, in seconds. A whole number of frames at 15 drawings a second. */
const DURATION = 1.2;
/** Where the swing starts, as an angle from the way the dancer faces: a little below straight ahead. */
const A0 = -0.5;
const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;

/** The sleeve's width at place q along it (0 the loose hem, 1 the wrist): wide at the hem, gathered at the wrist. */
const gather = (q: number): number => 0.3 + 0.7 * (1 - q) ** 0.85;

export default defineEffect({
  id: 'ambient.korean',
  title: 'Sleeve swing',
  category: 'ambient',
  kind: 'strips',
  objects: [],
  use: 'A dancer or a character swings one wide silk sleeve in a single long arc, as a flourish, a celebration or an idle gesture. Play it at the shoulder; it sweeps across in front and settles into pleats at the wrist.',
  find: {
    en: ['sleeve swing', 'silk sleeve', 'sleeve dance', 'hanbok', 'korean dance', 'flowing sleeve', 'fabric swing', 'cloth arc', 'ribbon dance', 'silk flourish'],
    zh: ['水袖', '长袖舞', '韩服', '舞袖', '丝绸', '衣袖飞舞'],
  },
  events: ['victory', 'level.complete', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 0.6],
  extentMax: 3.7,
  params: {
    reach: { default: 1.6, min: 0.8, max: 2.4, about: 'Length of the arm and sleeve out from the shoulder, in units; the whole swing grows with it.' },
    sleeveWidth: { default: 0.6, min: 0.25, max: 0.9, about: 'How wide the silk is, as a share of the reach: 0.2 a slim cuff, 0.85 a great flowing sleeve.' },
    sweep: { default: 3.3, min: 2.2, max: 4.2, about: 'Angle the arm swings through, in radians: 2.2 a short lift, 4.2 almost a half turn again over the top.' },
    swingSpeed: { default: 1, min: 0.7, max: 1.8, about: 'How fast the arm swings, so how long the sleeve then has to settle: 0.7 a slow sweep, 1.8 a flick with a long drop.' },
    folds: { default: 5, min: 2, max: 9, about: 'Fold lines in the silk, and as many pleats hanging from the wrist at the end. Rounded to a whole number.' },
    billow: { default: 1, min: 0.2, max: 1.6, about: 'How far the silk fills with air at the top of the swing: 0.2 hangs nearly flat, 1.6 puffs into a great belly.' },
    flutter: { default: 1, min: 0.2, max: 2, about: 'How much the edge of the silk ripples as it flies.' },
    hang: { default: 0.6, min: 0.3, max: 1.1, about: 'How long the pleats hang down from the wrist, as a share of the reach.' },
    air: { default: 12, min: 0, max: 40, about: 'Soft puffs of air breathed out of the sleeve at the top of its swing; 0 for none.' },
  },
  variants: {
    festival: {
      about: 'A festival dance: a broad crimson and gold sleeve that billows big and sheds many puffs.',
      colors: ['#e0283c', '#ffc23a', '#ff7aa0'], params: { sleeveWidth: 0.75, billow: 1.5, air: 28 },
    },
    jade: {
      about: 'A court dancer in jade silk: a long, slim, slow sleeve with fine fold lines and long pleats.',
      colors: ['#2fbf9a', '#7fe8c8', '#d8fff0'], params: { sleeveWidth: 0.3, folds: 8, hang: 0.95, swingSpeed: 0.8, reach: 1.9 },
    },
    flick: {
      about: 'A quick wrist flick: a short, fast sleeve that snaps up and drops with a few folds and no puffs.',
      speed: 1.4, params: { sweep: 2.4, reach: 1.1, swingSpeed: 1.6, folds: 3, air: 0 }, parts: { air: { off: true } },
    },
    gale: {
      about: 'A sleeve caught in a gale: wildly rippling silk that billows hard with plenty of air.',
      colors: ['#6fb7ff', '#e8f4ff', '#b49bff'], params: { flutter: 2, billow: 1.6, air: 36 },
    },
    fallingGown: {
      about: 'A flowing gown of wine silk lifted high, then collapsing down into long, heavy folds that hang loose.',
      colors: ['#8c1f4e', '#e8709a', '#ffd6e4'], params: { sleeveWidth: 0.9, billow: 1.4, folds: 9, hang: 1.1, swingSpeed: 0.7, reach: 1.5, air: 6 },
    },
    paleEcho: {
      about: 'A pale moonlit sleeve whose quick wide swing leaves soft ghost copies of its earlier poses trailing behind.',
      colors: ['#dfecff', '#9fc2ff', '#ffffff'], glow: 1.25, speed: 0.9,
      params: { sleeveWidth: 0.7, swingSpeed: 1.25, billow: 1.3, flutter: 1.5, hang: 0.9, air: 18 },
      parts: {
        lining: { size: 2.6, opacity: 0.5, delay: 0.14, colors: '#b4d0ff', glow: 1.2 },
        folds: { size: 1.6, opacity: 0.5, delay: 0.22, colors: '#cfe2ff', glow: 1.2 },
        sheen: { size: 1.5, opacity: 0.85, delay: 0.26, colors: '#ffffff', glow: 1.6 },
        pleats: { opacity: 0.85, delay: 0.04, colors: '#dbe9ff', glow: 1.2 },
        air: { density: 1.2, colors: '#eef6ff', glow: 1.4 },
      },
    },
  },
  source: 'korean/jeogori-sleeve-arc',
  build(fx) {
    const { reach, sweep } = fx.p;
    const folds = Math.round(fx.p.folds);
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const own = (part: string): boolean => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    // ---- timing. The arm arrives at the wrist at `done` (a share of the play); the hem follows `lag` behind it.
    const done = Math.min(0.88, 0.62 / fx.p.swingSpeed);
    const lag = Math.min(0.24, 0.95 - done);
    const head = (u: number): number => ease.smooth(clamp01(u / done));
    const tail = (u: number): number => head(Math.max(0, u - lag));
    // When the swing passes the top of its arc, found by halving: the silk is fullest of air there.
    const topAt = clamp01((HALF_PI - A0) / sweep);
    let lo = 0;
    let hi = done;
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2;
      if (head(mid) < topAt) lo = mid; else hi = mid;
    }
    const uTop = (lo + hi) / 2;
    /** 0 to 1: how full of air the silk is at time u, peaking at the top of the swing and gone by the wrist. */
    const air = (u: number): number => Math.exp(-(((u - uTop) / (0.2 + 0.25 * done)) ** 2));
    /** The sleeve's full width in units at time u: it swells with air at the top and is gathered by the end. */
    const swell = (u: number): number => {
      const settle = u <= done ? 1 : 1 - ease.smooth(clamp01((u - done) / Math.max(0.05, lag)));
      return fx.p.sleeveWidth * reach * (0.5 + 0.8 * fx.p.billow * air(u)) * settle;
    };

    // ---- the silk. A place along the band is q (0 the hem, 1 the wrist); the band lies on an arc from the shoulder.
    const bandQ = (s: number, u: number): number => {
      const t = tail(u);
      const h = head(u);
      return h - t > 1e-6 ? clamp01((s - t) / (h - t)) : 1;
    };
    /** A point on the sleeve at s along the whole arc, `across` units (a share of its width) out from its centre line. */
    const silk = (s: number, u: number, across: number, phase: number): [number, number] => {
      const q = bandQ(s, u);
      const a = A0 + sweep * s;
      const bellied = fx.p.billow * 0.3 * reach * Math.sin(Math.PI * q) * air(u);
      const rippled = 0.05 * fx.p.flutter * reach * Math.sin(TAU * (q * 2 - u * 2.4) + phase) * Math.sin(Math.PI * q) * (0.35 + 0.65 * air(u));
      const r = reach * (0.7 + 0.3 * q ** 0.7) + bellied + rippled + across * swell(u) * gather(q) * 0.5;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const silkWidth = keys([0, 1], [1, 1]);

    // The sleeve: the hem (second colour) running to the cuff (accent) with the main silk between.
    fx.ribbon({
      name: 'sleeve', path: (s, u) => silk(s, u, 0, 0), head, tail, taper: gather,
      width: (u) => swell(u), color: soft ? ['secondary', 'primary', 'primary', 'accent'] : 'primary',
      alpha: 0.92, glow: 0.55, segments: 32,
    });

    // The lining: a darker band of silk showing along the inner side of the sleeve.
    fx.ribbon({
      name: 'lining', path: (s, u) => silk(s, u, -0.42, 0.9), head, tail: (u) => tail(u) + 0.12 * (head(u) - tail(u)), taper: gather,
      width: (u) => swell(u) * 0.36, color: 'secondary', alpha: 0.92, glow: 0.4, segments: 28,
    });

    // The folds: thin lines of the deeper shade laid along the silk, each rippling a little out of step.
    for (let j = 0; j < folds; j += 1) {
      const across = folds === 1 ? 0 : (j + 0.5) / folds * 2 - 1;
      fx.ribbon({
        name: 'folds', path: (s, u) => silk(s, u, across * 0.8, j * 1.7), head, tail, taper: (q) => Math.sin(Math.PI * q) ** 0.5,
        width: (u) => (0.05 + 0.03 * Math.sqrt(chunk)) * silkWidth(u) * (swell(u) > 0.01 ? 1 : 0),
        color: own('folds') ? ['primary', 'secondary', 'accent'] : ['secondary', 'accent', 'secondary'], alpha: 0.85, glow: 0.3, segments: 20,
      });
    }

    // A thin bright edge riding the outer side of the silk where the light catches it.
    fx.ribbon({
      name: 'sheen', path: (s, u) => silk(s, u, 1.05, 0.4), head, tail: (u) => Math.max(tail(u), head(u) * 0.35 + 0.65 * tail(u)),
      taper: (q) => Math.sin(Math.PI * q) ** 0.7, width: (u) => 0.05 + 0.5 * swell(u) * 0.18,
      color: own('sheen') ? ['secondary', 'primary', 'primary'] : ['primary', 'core', 'core'], alpha: 0.8, glow: 1, segments: 28,
    });

    // ---- the pleats. When the arm arrives, the loose silk drops from the wrist in soft hanging folds, then draws up.
    const wrist = A0 + sweep;
    const hang = fx.p.hang * reach;
    const arrive = Math.max(0, (done - 0.1) * DURATION);
    const stay = DURATION - arrive;
    const pHead = ramp(0, 1, ease.outCubic);
    const pTail = keys([0, 0], [0.45, 0], [0.9, 1]);
    for (let j = 0; j < folds; j += 1) {
      const side = folds === 1 ? 0 : (j + 0.5) / folds * 2 - 1;
      const wave = 0.07 * reach * fx.p.flutter;
      fx.ribbon({
        name: 'pleats', at: arrive, dur: stay,
        path: (s, u) => {
          const sway = Math.sin(TAU * (s * 1.3 - u * 1.2) + j * 1.3) * wave * s;
          const droop = hang * s * (0.55 + 0.45 * ease.outCubic(clamp01(u * 2.5)));
          return [Math.cos(wrist) * reach + side * 0.5 * fx.p.sleeveWidth * reach * (0.5 + s) + sway, Math.sin(wrist) * reach - droop];
        },
        head: pHead, tail: pTail,
        width: (u) => (0.1 + 0.16 * fx.p.sleeveWidth) * reach * (u < 0.5 ? 1 : 1 - ease.smooth((u - 0.5) / 0.35)),
        color: soft ? ['accent', 'primary', 'secondary'] : 'accent', alpha: 0.92, glow: 0.4, segments: 14,
      });
    }

    // ---- air. Puffs breathed out of the silk as it fills at the top, drifting up and thinning away.
    const apex = A0 + sweep * topAt;
    const topSec = uTop * DURATION;
    fx.sprites({
      name: 'air', sprite: 'puff', count: fx.p.air * n, at: Math.max(0, topSec - 0.12), emit: 0.3, life: [0.35, 0.7],
      from: { shape: 'arc', r: reach * (1.1 + 0.3 * fx.p.billow * 0.4), a0: apex - 0.55, a1: apex + 0.55 },
      spread: 0.6, speed: [0.5 * reach, 1.2 * reach], gravity: -0.5, drag: 1.6,
      size: pixel ? [0.09, 0.15] : [0.07 * chunk, 0.13 * chunk], sizeOver: keys([0, 0.3], [0.25, 1], [1, 0]),
      alphaOver: pixel ? undefined : keys([0, 0], [0.2, 0.7], [1, 0]), color: ['accent', 'core', 'secondary'], glow: 0.6,
    });

    // Light glints running along the silk as it catches the light at the top.
    fx.sprites({
      name: 'air', sprite: 'flare', count: Math.round(5 + 0.15 * fx.p.air) * n, at: Math.max(0, topSec - 0.18), emit: 0.3, life: [0.2, 0.4],
      from: { shape: 'arc', r: reach * 1.05, a0: apex - 0.9, a1: apex + 0.6 }, speed: [0.2, 0.7], drag: 2,
      size: [0.06 * chunk, 0.1 * chunk], sizeOver: keys([0, 0.2], [0.3, 1], [1, 0]), color: [hot('air'), 'primary'], glow: 0.9,
    });

    fx.light({ name: 'sheen', at: Math.max(0, topSec - 0.15), dur: 0.5, pos: [Math.cos(apex) * reach, Math.sin(apex) * reach], color: 'primary', intensity: keys([0, 0], [0.4, 0.6], [1, 0]), radius: 2.2 * reach });

    fx.sound('sweep', { volume: 0.7 });
  },
});
