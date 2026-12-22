import { defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { stormCloud, stormSeam } from '../../shapes/tech-storm.ts';

/** One cycle of the storm. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop(): the cloud draws in.
const RELEASE = 0.7;
// Seconds the cloud takes to swell up when it starts.
const GROW = 0.5;
// Half-size, in units, of the square that holds the cloud at size 1.
const QUAD = 2.4;
// Where in a cycle the first flash is, as a share of the gap between flashes, and how long a flash lasts as a share of
// the cycle.
const AT = 0.62;
const LASTS = 0.12;

/** Distance in whole cycles from `ph` to the flash at `t`, wrapped to -0.5..0.5, so the loop and the opening join. */
const near = (ph: number, t: number): number => {
  const x = (((ph - t) % 1) + 1) % 1;
  return x > 0.5 ? x - 1 : x;
};

/** The light of one flash, 0 to 1, `dt` cycles after it began: a hard first stroke, a flicker, a tail. */
function stroke(dt: number): number {
  if (dt < 0 || dt > LASTS) return 0;
  const a = dt / LASTS;
  return Math.min(1, (1 - a) ** 2 + 0.6 * Math.exp(-(((a - 0.32) / 0.09) ** 2)));
}

export default defineEffect({
  id: 'tech.greek-myth',
  title: 'Cloud anvil',
  category: 'tech',
  kind: 'vapour',
  objects: [],
  use: 'A storm gathers over a scene: a dark anvil cloud with sparks crawling under it, then a bright seam of lightning that lights the whole mass. Play it in the sky of a level and stop it when the storm passes.',
  find: {
    en: ['storm cloud', 'anvil cloud', 'thunderhead', 'cumulonimbus', 'thunderstorm', 'lightning cloud', 'heat lightning', 'stormy sky', 'zeus', 'greek myth'],
    zh: ['雷云', '砧状云', '积雨云', '雷暴', '闪电云', '风暴'],
  },
  events: ['weather.storm'],
  source: 'greek-myth/cloud-anvil',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: QUAD,
  // Size 1.6.
  extentMax: 3.9,
  params: {
    chargeDensity: { default: 18, min: 0, max: 40, about: 'Blue sparks crawling across the underside per second; 0 for none.' },
    anvilHeight: { default: 1, min: 0.4, max: 1.5, about: 'How high the flat anvil top sits above the base, as a share of the usual height.' },
    flashRate: { default: 1, min: 1, max: 3, about: 'Seams of lightning in each three second cycle. Rounded to a whole number.' },
    size: { default: 1, min: 0.6, max: 1.6, about: 'Size of the whole cloud, as a share of the usual size.' },
    billow: { default: 1, min: 0.3, max: 1.8, about: 'How lumpy and ragged the cloud\'s edge is: low is a smooth anvil, high a churning mass.' },
    gloom: { default: 1, min: 0.4, max: 1.8, about: 'How dark the cloud is between flashes: low shows more light on its upward faces, high a dark mass.' },
    brightness: { default: 1, min: 0.4, max: 1.5, about: 'How strongly a flash floods the cloud and the charge tints its underside.' },
    seamWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the bright seam, as a share of the usual width.' },
    crawl: { default: 1, min: 0.3, max: 2.5, about: 'How fast the sparks creep across the underside.' },
    sparkSize: { default: 1, min: 0.6, max: 2, about: 'Size of the crawling sparks.' },
  },
  variants: {
    thunderhead: {
      about: 'A towering blue-grey thunderhead with a high anvil and two seams a cycle.',
      colors: ['#9fb4d8', '#1a2236', '#5fc8ff', '#ffffff'], params: { anvilHeight: 1.4, flashRate: 2, gloom: 1.3 },
    },
    ember: {
      about: 'An ash cloud over a volcano: a ragged dark mass with orange sparks and fiery seams.',
      colors: ['#c8693a', '#2a0f08', '#ffa23c', '#fff0c0'], params: { billow: 1.7, chargeDensity: 30, crawl: 1.6 },
    },
    distant: {
      about: 'Far-off heat lightning: a small, smooth, pale cloud with a single faint seam and a few sparks.',
      params: { size: 0.65, billow: 0.4, gloom: 0.5, brightness: 0.5, chargeDensity: 5, seamWidth: 0.6 },
    },
    squall: {
      about: 'A violent squall: three thick seams a cycle, quick sparks and a churning edge.',
      params: { flashRate: 3, seamWidth: 1.7, crawl: 2.2, billow: 1.5, brightness: 1.4, chargeDensity: 34 },
    },
    still: {
      about: 'Just the cloud and its seam: no sparks, no glow and no light.',
      params: { chargeDensity: 0 }, parts: { sparks: { off: true }, glow: { off: true }, light: { off: true } },
    },
    crawlingBolt: {
      about: 'A round, billowing violet storm with thick frequent seams and dense crawling sparks along its underside.',
      colors: ['#9f8cff', '#161226', '#d9c2ff', '#ffffff'],
      params: { anvilHeight: 0.4, billow: 1.8, gloom: 0.7, brightness: 1, flashRate: 3, seamWidth: 1.8, chargeDensity: 40, crawl: 2.5, sparkSize: 1.6 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const s = fx.p.size;
    const quad = QUAD * s;
    const soft = fx.look.edge > 0.2;
    const flashes = Math.round(fx.p.flashRate);
    const ay = 0.05 + 0.4 * fx.p.anvilHeight;
    // Flashes are evenly spread through the cycle, the first at AT of the gap in.
    const times = Array.from({ length: flashes }, (_, k) => (k + AT) / flashes);
    const flashAt = (ph: number): number => times.reduce((m, t) => Math.max(m, stroke(near(ph, t))), 0);
    // The charge builds for a quarter of a cycle before each flash.
    const buildAt = (ph: number): number =>
      times.reduce((m, t) => {
        const dt = near(ph, t);
        return dt >= 0 || dt < -0.25 ? m : Math.max(m, ease.smooth(1 + dt / 0.25));
      }, 0);
    // Which flash a moment belongs to, so each takes a path of its own.
    const pickAt = (ph: number): number => {
      let best = 0;
      let gap = 1;
      times.forEach((t, k) => {
        const g = Math.abs(near(ph, t));
        if (g < gap) { gap = g; best = k; }
      });
      return best + 1;
    };
    const body = fx.recoloured('cloud') ? 'secondary' : 'dark';
    const bright = fx.p.brightness;
    const cloud = (ph: (u: number) => number) => ({
      ay, turb: fx.p.billow, lit: 1 / fx.p.gloom, charge: bright,
      phase: ph, flash: (u: number) => Math.min(1, flashAt(ph(u)) * bright), build: (u: number) => buildAt(ph(u)),
    });
    const main = (u: number): number => u;
    // The opening ends where the standing cloud begins, so its phase runs up to zero, the end of the cycle before.
    const opening = (u: number): number => (u - 1) * (GROW / PERIOD);
    const shrink = { size: keys([0, 1], [0.35, 1.03], [1, 0]) };

    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: GROW, pos: [0, 0.1 * quad], size: quad * 1.1, color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.04 + 0.4 * Math.min(1, flashAt(u) * bright), p: { power: 1.6 }, close: { alpha: keys([0, 1], [0.4, 0]) },
      });
    }

    fx.shape(stormCloud, {
      name: 'cloud', loop: false, dur: GROW, size: (u) => quad * (0.35 + 0.65 * ease.outCubic(u)), color: body, color2: 'primary', color3: 'accent',
      glow: 0.3, p: cloud(opening),
    });
    fx.shape(stormCloud, { name: 'cloud', at: GROW, size: quad, color: body, color2: 'primary', color3: 'accent', glow: 0.3, p: cloud(main), close: shrink });

    // The seam, across the underside of the anvil, new for each flash.
    fx.shape(stormSeam, {
      name: 'seam', at: GROW, size: quad, color: 'core', color2: 'accent', glow: 0.9, close: shrink,
      p: {
        y: ay - 0.1, cx: 0, width: 0.07 * fx.p.seamWidth * Math.sqrt(fx.look.chunk),
        flash: (u) => flashAt(main(u)), pick: (u) => pickAt(main(u)),
      },
    });

    // Sparks crawling on the underside: small, creeping about on the spot, never falling.
    fx.sprites({
      name: 'sparks', at: GROW, sprite: 'mote', rate: fx.p.chargeDensity * n, life: [0.3, 0.5],
      from: { shape: 'box', w: 1.5 * quad, h: 0.14 * quad, at: [0, (ay - 0.2) * quad] }, dir: 0, spread: Math.PI, speed: [0.3 * fx.p.crawl * s, 0.9 * fx.p.crawl * s],
      wobble: { amp: 0.12 * s, freq: 3 * fx.p.crawl }, size: [0.05, 0.09].map((v) => v * fx.p.sparkSize) as [number, number],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 1], [1, 0]), color: ['accent', 'core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.light({
      name: 'light', at: GROW, pos: [0, ay * quad], color: 'accent', intensity: (u) => 0.2 + 0.4 * buildAt(u) + 0.12 * Math.sin(6.2831853 * u) + 1.8 * Math.min(1, flashAt(u) * bright),
      radius: 7 * s, close: { alpha: keys([0, 1], [0.5, 0]) },
    });

    fx.sound('charge', { loop: true, volume: 0.35 });
    fx.sound('thunder', { at: GROW + PERIOD * (times[0] ?? AT) + 0.1, volume: 0.7 });
  },
});
