import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.plucked-strings-falling-mist',
  title: 'Plucked strings shedding mist',
  category: 'ambient',
  use: 'Centre on a musical spell or puzzle as a strum shakes loose a falling veil of mist.',
  find: {
    en: ['plucked strings falling mist', 'harp strum shedding fog', 'vibrating strings dripping vapour', 'misty arpeggio'],
    zh: ['拨弦落雾', '琴弦震颤洒下薄雾', '竖琴琶音', '弦上雾气飘落'],
  },
  events: ['ui.confirm'], elemental: true,
  timing: 'once', duration: 2.45, extent: 2.65, extentMax: 3.45, center: [0, -0.35],
  kind: 'cord', objects: ['strings'],
  params: {
    strings: { default: 4, min: 3, max: 6, about: 'Number of strings sounded in the strum.' },
    span: { default: 4.45, min: 3.2, max: 5.6, about: 'Length of the lowest string between its two pins.' },
    pull: { default: 0.29, min: 0.12, max: 0.42, about: 'Distance each string bends before release.' },
    sweep: { default: 0.65, min: 0.35, max: 0.81, about: 'Seconds between the first and last pluck.' },
    count: { default: 22, min: 10, max: 38, about: 'Mist curls shaken from each string.' },
    radius: { default: 0.32, min: 0.2, max: 0.43, about: 'Radius of the largest curl of mist.' },
    fall: { default: 5.6, min: 2.8, max: 6.9, about: 'Downward acceleration of the loose mist.' },
    gauge: { default: 0.057, min: 0.036, max: 0.083, about: 'Width of each taut string.' },
  },
  variants: {
    frostChime: { about: 'A short, quick three-note chime drops fine ice-blue spray.', colors: ['#7ddcff', '#4961bc', '#a0ffea'], params: { strings: 3, span: 3.4, sweep: 0.38, radius: 0.22, fall: 6.6 } },
    silk: { about: 'Six thin golden threads release a slowly spreading rose veil.', colors: ['#ffb86b', '#c15b92', '#ffebaa'], params: { strings: 6, sweep: 0.8, gauge: 0.04, pull: 0.17, fall: 3.4 }, speed: 0.82 },
    cloudburst: { about: 'A deep bend sends thick banks of violet mist down from broad strings.', colors: ['#bd94ff', '#5744be', '#67eacf'], params: { pull: 0.4, count: 34, radius: 0.42, gauge: 0.078, span: 5.2 } },
  },
  build(fx) {
    const { strings, span, pull, sweep, count, radius, fall, gauge } = fx.p as Record<'strings' | 'span' | 'pull' | 'sweep' | 'count' | 'radius' | 'fall' | 'gauge', number>;
    const n = Math.round(strings);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const width = gauge * (flat ? 1.22 : 1) * power;
    const notes = Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      const len = span * (1 - 0.22 * f);
      const y = 0.12 + 1.12 * f;
      const pick = 0.23 + 0.54 * f + fx.rand.range(-0.035, 0.035);
      const depth = pull * (calm ? 0.3 : 1) * fx.rand.range(0.88, 1.06);
      const at = 0.19 + f * sweep;
      return { f, len, y, pick, depth, at, x: (pick - 0.5) * len };
    });

    // Wide, settling curls behind a finer layer of suspended dew. Both start at the bent string.
    for (const { x, y, depth, at } of notes) {
      const source = y + depth;
      const r = radius * (flat ? 0.54 : 1.22) * power;
      const gravity = fall * (calm ? 0.38 : 1);
      fx.sprites({ name: 'mist', at, sprite: 'puff', count: Math.round(count * fx.intensity), emit: 0.39,
        from: { shape: 'box', at: [x, y + depth * 0.4], w: 1.18, h: 0.1 }, life: [0.7, 1.02],
        speed: [0.06, calm ? 0.26 : 0.64], gravity, drag: 0.68, wobble: { amp: calm ? 0.03 : 0.12, freq: 1.1 },
        size: [r * 0.52, r], aspect: [1.4, 2.1], rot: [-0.32, 0.32], spin: [-0.58, 0.58],
        sizeOver: keys([0, 0.13], [0.25, 0.8], [0.64, 1.12], [1, 0]),
        alpha: flat ? 0.65 : 0.54, alphaOver: fade(0.14, 0.48), color: ['accent', 'primary', 'secondary'], glow: 0.3 });
      fx.sprites({ name: 'dew', at, sprite: 'mote', count: Math.round(0.54 * count * fx.intensity), emit: 0.15,
        from: { shape: 'line', from: [x - 0.38, source], to: [x + 0.38, source] }, life: [0.54, 0.98],
        speed: [0.18, calm ? 0.45 : 1.2], gravity: gravity * 1.15, drag: 0.9, size: [0.04 * power, 0.082 * power],
        sizeOver: keys([0, 0.48], [0.14, 1], [0.6, 0.78], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.82 });
    }

    for (const { f, len, y, pick, depth, at } of notes) {
      const dur = 1.54 + f * 0.46;
      const opening = (u: number) => clamp01(u * dur / 0.12);
      const closing = (u: number) => {
        const t = clamp01((u - 0.69) / 0.29);
        return t * t * (3 - 2 * t);
      };
      // At release the two straight segments round into a damped standing wave with fixed ends.
      const height = (s: number, t: number) => {
        const dt = t - at;
        const tent = Math.min(s / pick, (1 - s) / (1 - pick));
        if (dt < 0) return y + depth * tent * clamp01(1 + dt / 0.14) ** 2;
        const mode = Math.sin(Math.PI * s) + 0.26 * (1 - 2 * pick) * Math.sin(TAU * s);
        const shape = mode + (tent - mode) * Math.exp(-12 * dt);
        return y + depth * shape * Math.exp(-4.4 * dt) * (calm ? 1 : Math.cos(TAU * (3.5 + f * 1.4) * dt));
      };
      // Form the ferrules in the same strip so they follow both ends as the cord retracts.
      fx.ribbon({ name: 'strings', dur, segments: 48, path: (s, u) => {
        const along = 0.5 + (s - 0.5) * (1 - closing(u));
        return [(along - 0.5) * len, height(along, dur * u)];
      }, width: u => width * opening(u) * (1 - closing(u)),
        taper: s => 1 + 2.6 * Math.max(0, 1 - Math.abs(Math.min(s, 1 - s) * 48 - 1)),
        color: ['accent', 'secondary', 'primary', 'core', 'primary', 'secondary', 'accent'], glow: 0.48 });
      // The bright overtone follows the longer vibrating section from the pick to its anchor.
      const end = pick < 0.5 ? 1 : 0;
      fx.ribbon({ name: 'resonance', at, dur: 0.46, segments: 18,
        path: (s, u) => {
          const along = pick + (end - pick) * s;
          return [(along - 0.5) * len, height(along, at + 0.46 * u)];
        }, head: u => ease.outCubic(clamp01(u * 1.55)), tail: u => ease.outCubic(clamp01((u - 0.18) / 0.82)),
        taper: s => 0.6 + 0.4 * Math.sin(Math.PI * s), width: u => width * 2.8 * (1 - u),
        color: ['core', 'accent', 'primary'], glow: 0.9 });
      fx.sound('sparkle', { at, volume: 0.26, pitch: 0.85 * 2 ** f });
    }
  },
});
