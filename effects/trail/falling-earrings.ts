import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { dropEarring } from '../../shapes/falling-earrings.ts';

type Knob = 'count' | 'spread' | 'size' | 'fall' | 'sway' | 'trail' | 'width' | 'sparkle';
type Point = [number, number];
interface Ear {
  phase: number;
  tilt: number;
  chunk: number;
  place: (t: number) => Point;
  turn: (t: number) => number;
}

function shower(fx: Fx) {
  const { count, spread, size, fall, sway, trail, width, sparkle } = fx.p as Record<Knob, number>;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  // The stones reach the end of the drop at 70% of the play; the trail closes and the flare finishes by 94%.
  const arrive = 0.70;
  const finish = 0.94;
  const flight = dur * arrive;
  const { gravity, wind, lift, floor } = fx.look;
  // Wind and lift act over a softened span, so a heavy element's pull cannot drag the pair far past the frame.
  const pushed = flight * 0.6;
  const n = Math.round(count);
  const grow = (u: number) => ease.outCubic(clamp01(u * 14));
  const release = (u: number) => ease.smooth(clamp01((1 - u) * dur / 0.26));
  const envelope = keys([0, 0], [0.06, 1], [arrive + 0.02, 1], [finish, 0]);
  const band = (u: number) => width * weight * envelope(u * finish);
  const taper = (s: number) => Math.pow(s, flat ? 0.34 : 0.48);
  const head = (u: number) => Math.min(1, u / arrive);
  const tailAt = (u: number) => {
    if (u <= arrive) return Math.max(0, u / arrive - trail);
    return 1 - trail * (1 - ease.smooth(clamp01((u - arrive) / (finish - arrive))));
  };
  const swing = TAU * 1.6;
  const ears: Ear[] = [];
  for (let i = 0; i < n; i++) {
    const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const x0 = lane * spread;
    const phase = fx.rand.range(0, TAU);
    const tilt = fx.rand.range(-0.11, 0.11);
    const drift = fx.rand.range(-0.22, 0.22);
    const chunk = fx.rand.range(0.94, 1.06);
    const amp = sway * (calm ? 0.42 : 1);
    // Both the earring and every point of its trail sample one ballistic path under the game's forces.
    const place = (t: number): Point => {
      const seconds = t * pushed;
      const swayX = 0.44 * amp * Math.sin(swing * t + phase) * (0.35 + 0.65 * t);
      const x = x0 + swayX + drift * (t - 0.5) + wind * seconds * seconds / 2;
      const y = fall * (0.5 - gravity * t * t) + lift * seconds * seconds / 2;
      return [x, floor ? Math.max(floor.y, y) : y];
    };
    const turn = (t: number) => tilt + amp * Math.sin(swing * t + phase + 0.35);
    ears.push({ phase, tilt, chunk, place, turn });
  }

  // Trails first: every ribbon is laid down in one run so the frame batches them into a single strip item.
  const ribbonDur = dur * finish;
  for (const ear of ears) {
    const path = (s: number, u: number): Point => {
      const ue = u * finish;
      const h = head(ue);
      const tail = tailAt(ue);
      return ear.place(tail + s * (h - tail));
    };
    fx.ribbon({ name: 'trails', dur: ribbonDur, path, segments: 32, taper,
      width: u => band(u) * (flat ? 1.5 : 2.3), color: 'secondary', alpha: flat ? 1 : 0.34, glow: 0.54 });
    fx.ribbon({ name: 'trails', dur: ribbonDur, path, segments: 40, taper, width: band,
      color: ['secondary', 'primary', 'accent'], glow: 0.5 });
    fx.ribbon({ name: 'trails', dur: ribbonDur, path, segments: 36, taper: s => s * s,
      width: u => band(u) * 0.42, color: ['primary', 'accent', 'core'], glow: 0.82 });
  }

  for (const ear of ears) {
    const bodySize = (u: number) => size * weight * ear.chunk * grow(u) * release(u);
    const at = (u: number) => ear.place(head(u));
    fx.shape(dropEarring, { name: 'earrings', dur, pos: at, rot: u => ear.turn(head(u)), size: bodySize,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2 });

    // Twinkles shaken loose along the fall.
    const glints = Math.round(sparkle * (calm ? 0.45 : 1) * fx.intensity);
    for (let j = 0; j < glints; j++) {
      const tg = 0.05 + 0.9 * (j + fx.rand.next()) / Math.max(1, glints);
      const [gx, gy] = ear.place(tg);
      const side = j % 2 ? 1 : -1;
      const off = fx.rand.range(0.06, 0.3) * weight;
      const sizeJitter = fx.rand.range(0.32, 0.52);
      const spin = fx.rand.range(-0.5, 0.5);
      const dy = fx.rand.range(-0.12, 0.12) * weight;
      const gdur = dur * 0.1;
      fx.shape(burst, {
        name: 'sparkles', pos: [gx + side * off, gy + dy],
        at: dur * tg * arrive, dur: gdur, rot: spin,
        size: u => size * weight * sizeJitter * Math.sin(Math.PI * u),
        color: j % 2 ? 'accent' : 'primary', color2: 'core',
        p: { spikes: 4, sharp: 2.4, inner: 0.22, jitter: 0 }, glow: 0.86,
      });
    }

    // Each landing stone catches a star.
    const arrival = ear.place(1);
    fx.shape(burst, { name: 'flare', pos: arrival, at: dur * arrive, dur: dur * 0.26, rot: ear.tilt + 0.2,
      size: u => 1.3 * size * weight * ear.chunk * Math.sin(Math.PI * u),
      color: 'core', color2: 'accent',
      p: { spikes: 4, sharp: 2.1, inner: 0.16, jitter: 0 }, glow: 0.9 });
  }
  fx.sound('whoosh', { volume: 0.26, pitch: 1.05 });
  fx.sound('chime', { at: dur * arrive, volume: 0.36, pitch: 1.12 });
}

export default defineEffect({
  id: 'trail.falling-earrings',
  title: 'Falling earrings with light trails',
  category: 'trail',
  use: 'Play above a treasure pedestal or reward spot as drop earrings fall past, leaving ribbon tails of light.',
  find: {
    en: ['falling earrings leaving light trails', 'pair of earrings dropping with glowing tails',
      'gemstone drop earrings fall light streak', 'jewelry drop with luminous trail'],
    zh: ['下落的耳环拖出光尾', '一对耳坠坠落留下光轨', '耳饰下落光带', '宝石耳环坠落光迹'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once', duration: 1.9, extent: 3.3, extentMax: 4.15,
  kind: 'trail', objects: ['earrings'], elemental: true,
  params: {
    count: { default: 2, min: 2, max: 4, about: 'Number of falling earrings, from one pair to two pairs.' },
    spread: { default: 1.05, min: 0.6, max: 1.65, about: 'Half the distance between the outer earrings in units.' },
    size: { default: 0.66, min: 0.42, max: 0.92, about: 'Half-height of each earring in units.' },
    fall: { default: 4.4, min: 2.8, max: 5.6, about: 'Height of the drop from start to finish in units.' },
    sway: { default: 0.36, min: 0.12, max: 0.58, about: 'Swing angle of each dangling earring in radians.' },
    trail: { default: 0.5, min: 0.2, max: 0.85, about: 'Share of the fall path kept in the light trail.' },
    width: { default: 0.26, min: 0.14, max: 0.44, about: 'Width of the light trail behind each stone.' },
    sparkle: { default: 10, min: 0, max: 24, about: 'Glints left along the fall, 0 for none.' },
  },
  variants: {
    rubyDrops: {
      about: 'A larger pair of ruby drops swings wide and drags a broad warm trail.',
      colors: ['#ff2d55', '#8a0d3b', '#ffb347'], speed: 0.84,
      params: { size: 0.86, width: 0.38, sway: 0.52, trail: 0.68, sparkle: 20, fall: 4.8 },
    },
    iceCascade: {
      about: 'Four small ice earrings rush down in fast, narrow, long trails.',
      colors: ['#1a8fd0', '#123a8a', '#7fe7ff'], speed: 1.28,
      params: { count: 4, spread: 1.45, size: 0.46, sway: 0.18, trail: 0.82, width: 0.17, sparkle: 24, fall: 5.4 },
    },
    pixieDust: {
      about: 'A close pair of tiny violet drops drifts down through a cloud of golden sparkles without a landing star.',
      colors: ['#b03be8', '#4c1d95', '#ffd166'], speed: 0.9,
      params: { spread: 0.72, size: 0.44, sway: 0.28, trail: 0.32, width: 0.22, sparkle: 24, fall: 3.2 },
      parts: { flare: { off: true } },
    },
  },
  build: shower, reduced: shower,
});
