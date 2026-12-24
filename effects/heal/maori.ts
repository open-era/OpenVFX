import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, SimIo } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { stampLine } from '../../shapes/heal-stampline.ts';

type Param = 'reach' | 'performers' | 'spacing' | 'decay' | 'lanterns' | 'lanternDistance' | 'dust' | 'motes' | 'force' | 'padSize';

/** One stamp. 1 s is a whole number of drawings at 12 and 15 a second, so stepped styles loop exactly. */
const BEAT = 1;
/** The stamp lands this long after the beat starts, and the ripple takes ROLL seconds to spread. */
const HIT = 0.04;
const ROLL = 0.86;
/** The ending after stop(), in seconds. */
const RELEASE = 0.5;
/** The most the live `force` can multiply the ripple's reach by. */
const FORCE_MAX = 1.3;

/**
 * Where the lantern at distance `d` from the stamping line is in the beat's ripple: the seconds since the front
 * passed it (negative before). The front spreads as `ease.outCubic`, so the moment it reaches `d` is found by
 * inverting that curve. Infinity when the ripple never gets that far.
 */
function sincePass(tb: number, d: number, reachNow: number): number {
  if (d >= reachNow) return -Infinity;
  const s = 1 - (1 - d / reachNow) ** (1 / 3);
  return tb - (HIT + ROLL * s);
}

/**
 * The stamp line. The performers stand along the x axis and stamp together once a beat; from every pad a ring of
 * light and dust rolls out across the floor and joins its neighbours' into one front. Lanterns hang on both sides
 * beyond the line: as the front passes each one it flares and swings out, then rings back to rest. A heal's light
 * rises behind the front. `calm` is the reduced-motion version: the same beat, a slow soft ripple, still lanterns
 * that only brighten, and no dust or shake.
 */
function stamp(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const count = Math.round(fx.p.performers);
  const gap = fx.p.spacing;
  const half = ((count - 1) * gap) / 2;
  const reach = fx.p.reach;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // The live force of the stamp (handle.set('force', n)) widens the ripple and brightens it; the parameter is where it starts.
  const force = (): number => Math.min(FORCE_MAX, Math.max(0.2, fx.input('force', fx.p.force)));

  // Every layer of a looping effect repeats every period, so those with their own moment span the whole beat and
  // read their time as `t` seconds into it.
  const padQuad = half + 0.6;
  const padSize = (u: number): number => {
    const t = u * BEAT;
    const k = t < HIT ? ease.out(t / HIT) : t < 0.5 ? 1 - 0.55 * ease.out((t - HIT) / (0.5 - HIT)) : 0.45 * (1 - ease.in(clamp01((t - 0.5) / 0.15)));
    return (fx.p.padSize * k) / padQuad;
  };
  fx.shape(stampLine, {
    name: 'stamps', space: 'ground', size: padQuad, color: 'good', color2: 'core', color3: 'accent', glow: 0.5,
    p: { count, spacing: gap / padQuad, ring: 0, pad: 1, padSize },
    close: { size: (e) => 1 - ease.in(e) },
  });

  // ---- the ripple: a ring from every pad, the rings joining into a rolling front, thinning as it travels.
  const quad = reach * FORCE_MAX + half + 0.4;
  const life = calm ? 0.95 : ROLL;
  const fadeFrom = (1 - fx.p.decay) * 0.85;
  const wide = Math.max((calm ? 0.34 : 0.26) * (flat ? chunk : 1), fx.look.theme.pixel > 0 ? 0.3 : 0);
  // How far through its roll the ripple is, 0 before the stamp lands.
  const roll = (u: number): number => clamp01((u * BEAT - HIT) / life);
  const band = (u: number): number => (wide * (1 - 0.75 * ease.out(roll(u)))) / quad;
  const rolled = (u: number): number => (reach * force() * ease.outCubic(roll(u))) / quad;
  const level = (): number => Math.min(1, 0.45 + 0.55 * force());
  const bright = (u: number): number => {
    const r = roll(u);
    if (r <= 0 || r >= 1) return 0;
    return level() * (r <= fadeFrom ? 1 : 1 - ease.out((r - fadeFrom) / (1 - fadeFrom)));
  };
  fx.shape(stampLine, {
    name: 'ripple', space: 'ground', size: quad, color: 'good', color2: 'secondary', color3: 'accent', glow: 0.8,
    alpha: bright,
    p: { count, spacing: gap / quad, ring: 1, pad: 0, radius: rolled, width: band, bloom: 0.7 },
    close: { size: (e) => 1 - ease.in(e) },
  });

  // ---- the floor-level light that the ripple leaves over the row, for soft styles.
  if (soft) {
    fx.shape(glow, {
      name: 'ripple', space: 'ground', size: [half + reach * 0.9, reach * 0.8], color: 'secondary', color2: 'good', glow: 1,
      alpha: (u) => {
        const t = u * BEAT - HIT;
        return t < 0 || t > 0.5 ? 0 : 0.32 * level() * ease.out(1 - t / 0.5);
      },
      p: { power: 1.7 },
    });
  }

  // ---- dust kicked up by the stamp, rolling out ahead of the front, on both sides.
  if (!calm && fx.p.dust >= 1) {
    for (const side of [1, -1]) {
      fx.sprites({
        name: 'dust', sprite: 'puff', at: HIT, count: (fx.p.dust / 2) * n, emit: 0.08, life: [0.5, 0.8],
        from: { shape: 'line', from: [-half, 0], to: [half, 0] }, dir: (side * Math.PI) / 2, spread: 0.7,
        speed: [1.2 * reach, 2.3 * reach], drag: 2.6, size: [0.14, 0.26], sizeOver: ramp(0.6, 1.5, ease.outCubic), rot: [0, 6.28],
        color: ['core', 'accent', 'secondary'], alpha: 0.7, alphaOver: fall(0.15), glow: 0.3,
      });
    }
  }

  // ---- the healing: motes of light that lift off the floor the ripple has crossed.
  if (fx.p.motes >= 1) {
    fx.sprites({
      name: 'motes', sprite: 'mote', at: HIT + 0.1, count: fx.p.motes * n, emit: 0.25, life: [0.3, 0.55],
      from: { shape: 'box', w: 2 * half + 1.4 * reach, h: 1.2 * reach, at: [0, 0] }, dir: Math.PI / 2, spread: 0.5, speed: [0.5, 1.3], drag: 0.8,
      gravity: -1.4, size: [0.06, 0.11], sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 0.8], [1, 0]), alphaOver: flat ? undefined : fade2(),
      color: ['good', 'core', 'accent'], glow: 1,
    });
  }

  fx.light({
    name: 'light', color: 'good', radius: 2.5 + reach * 1.1,
    intensity: keys([0, 0], [HIT, 0], [HIT + 0.08, calm ? 0.8 : 1.5], [HIT + 0.6, 0], [1, 0]),
  });
  if (!calm) fx.feel({ at: HIT, shake: 0.12, hitstop: 0 });
  fx.sound('heavy', { at: HIT, volume: 0.7 });
  fx.sound('heal', { at: 0.2, volume: 0.35 });

  // ---- the lanterns: two rows hanging beyond the line, swinging out as the front passes. A sim, because a lantern
  // rings after the front has gone by and leans with the game's wind.
  const rows = Math.round(fx.p.lanterns);
  if (rows >= 1) {
    const reachBase = reach;
    const xs: number[] = [];
    for (let i = 0; i < rows; i += 1) xs.push(rows === 1 ? 0 : (i / (rows - 1) - 0.5) * (2 * half + 2.6));
    // The nearest pad to each lantern decides when the front reaches it.
    const farOf = (lx: number, ly: number): number => {
      let best = Infinity;
      for (let k = 0; k < count; k += 1) best = Math.min(best, Math.hypot(lx - ((k - (count - 1) / 2) * gap), ly));
      return best;
    };
    fx.sim<Record<string, never>>({
      name: 'lanterns',
      init: () => ({}),
      step: () => {},
      draw: (_s, pen, t, io: SimIo) => {
        const tb = t % BEAT;
        const live = Math.min(FORCE_MAX, Math.max(0.2, io.input('force', fx.p.force)));
        const away = 1 - clamp01(io.sinceStop / 0.35);
        const grow = ease.outBack(clamp01(t / 0.3));
        if (away <= 0 || grow <= 0) return;
        const heavy = Math.min(1, Math.abs(io.gravity));
        for (const side of [1, -1]) {
          for (let i = 0; i < rows; i += 1) {
            const lx = xs[i] ?? 0;
            const ly = fx.p.lanternDistance;
            const d = farOf(lx, ly);
            const tau = sincePass(tb, d, reachBase * live);
            // Flares as the front arrives and again falls back; swings out, rings and settles.
            const flare = tau === -Infinity ? 0 : tau < 0 ? Math.exp(-((tau / 0.1) ** 2)) : Math.exp(-5 * tau);
            const ring = tau > 0 ? Math.exp(-3.4 * tau) * Math.sin(12 * tau) : 0;
            const swing = (calm ? 0.04 : 0.26) * live * ring * heavy;
            const lean = Math.max(-0.4, Math.min(0.4, io.wind * 0.012));
            let y = side * (ly + swing);
            if (io.floor && y < io.floor.y) y = io.floor.y;
            const x = lx + lean;
            const k = grow * away;
            const light = 0.5 + 0.7 * flare * (calm ? 0.6 : 1);
            if (soft) pen.mark({ x, y: y + 0.12, size: 0.5 * k * light, sprite: 'mote', color: 'secondary', alpha: 0.55 });
            pen.mark({ x, y, size: 0.16 * k, sprite: 'square', aspect: 1.3, color: 'accent', rot: swing * 2.5 });
            pen.mark({ x, y, size: 0.09 * k * (0.7 + 0.6 * flare), sprite: 'mote', color: 'core', glow: 1 });
          }
        }
      },
    });
  }
}

const fade2 = () => keys([0, 0], [0.15, 1], [0.7, 0.8], [1, 0]);

export default defineEffect({
  id: 'heal.maori',
  title: 'Stamp line ripple',
  category: 'heal',
  kind: 'rings',
  objects: [],
  use: 'A row of performers or allies stamps in unison and a ring of healing light rolls across the floor to the lanterns beyond; play it on the line and let it run while the rhythm lasts.',
  find: {
    en: ['stamp', 'ripple', 'haka', 'kapa haka', 'shockwave line', 'rhythm heal', 'group stomp', 'dance', 'lanterns'],
    zh: ['跺脚', '波纹', '哈卡', '节奏', '群体治疗', '灯笼', '冲击波'],
  },
  events: ['buff.regen'],
  timing: 'reactive',
  duration: BEAT,
  release: RELEASE,
  extent: 4.8,
  extentMax: 8.8,
  params: {
    reach: { default: 2.6, min: 1.2, max: 3.2, about: 'How far the ripple rolls from the line, in units.' },
    performers: { default: 5, min: 2, max: 7, about: 'How many performers stand in the line. Rounded to a whole number.' },
    spacing: { default: 0.9, min: 0.5, max: 1.4, about: 'Space between the performers, in units: close ones make one smooth front, wide ones a scalloped one.' },
    decay: { default: 0.45, min: 0.2, max: 1, about: 'How soon the ripple fades as it rolls: 0.2 holds to its far edge, 1 fades from the first moment.' },
    lanterns: { default: 4, min: 0, max: 6, about: 'Lanterns in each of the two rows beyond the line; 0 for none. Rounded to a whole number.' },
    lanternDistance: { default: 2, min: 1.4, max: 3, about: 'How far the lantern rows hang from the line, in units.' },
    dust: { default: 10, min: 0, max: 24, about: 'Puffs of dust kicked up by each stamp; 0 for none.' },
    motes: { default: 8, min: 0, max: 20, about: 'Motes of healing light that lift behind the ripple on each stamp; 0 for none.' },
    force: { default: 1, min: 0.4, max: 1.3, about: 'How hard they stamp: how wide the ripple rolls and how bright it is. The game can drive this live with handle.set("force", n).' },
    padSize: { default: 0.22, min: 0.12, max: 0.4, about: 'Size of the glowing pad where each foot lands, in units.' },
  },
  variants: {
    warBeat: {
      about: 'A hard, fierce stamp: a long line of performers, a far ripple and a storm of dust.',
      params: { performers: 7, spacing: 1, force: 1.3, dust: 22, reach: 2.8 }, shake: 1.6,
    },
    gentle: {
      about: 'A soft, slow healing pulse: a pair of performers, a quiet ripple and drifting motes.',
      params: { performers: 3, force: 0.6, dust: 2, motes: 18, decay: 1 }, speed: 0.8,
    },
    lanternNight: {
      about: 'A warm festival night: amber light, a full ring of lanterns and almost no dust.',
      colors: ['#ffb347', '#ff6f3c', '#ffe9a8'], params: { lanterns: 6, dust: 3, lanternDistance: 2.4 },
    },
    jade: {
      about: 'A cool jade ripple with no lanterns, rolling across bare ground.',
      colors: ['#3ee0a0', '#0b8f6a', '#c9ffe9'], params: { lanterns: 0, dust: 14, reach: 2.6 },
    },
  },
  build(fx) {
    stamp(fx, false);
  },
  reduced(fx) {
    stamp(fx, true);
  },
});
