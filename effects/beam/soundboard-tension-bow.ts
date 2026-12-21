import { defineEffect, fade, fall, keys, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { soundboard } from '../../shapes/soundboard.ts';

const D = 2.8;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
};

type P = 'span' | 'bow' | 'rim' | 'fan' | 'strings' | 'tension' | 'grain' | 'quiver' | 'dust' | 'flecks';

function draw(fx: Fx<P>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const T = fx.duration;
  const S = p.span / 0.95;
  const posY = 0.05;
  const n = Math.max(1, Math.round(p.strings));
  const salt = fx.rand.range(0, 1);
  const peak = Math.min(T * 0.85, p.tension);
  const open = (u: number) => smooth(u / 0.075) * smooth((0.99 - u) / 0.15);
  const fadeOut = (u: number) => keys([0, 0.4], [0.075, 1], [0.84, 1], [0.99, 0])(u);
  const bowAt = (u: number) => {
    if (calm) return p.bow * 0.68 * smooth((u * T) / (peak * 1.12)) * (1 - 0.16 * smooth((u - 0.74) / 0.22));
    if (u * T <= peak) return p.bow * Math.pow(smooth((u * T) / peak), 1.12);
    const w = u * T - peak;
    return p.bow * (0.75 + 0.25 * Math.exp(-w * 3.2) * Math.cos(w * 10.5));
  };
  const strainAt = (u: number) => clamp01(bowAt(u) / Math.max(0.001, p.bow));
  const quiverAt = (u: number) => {
    if (calm) return 0;
    const t = u * T;
    const rise = smooth((t - peak * 0.5) / (peak * 0.5));
    const ring = t <= peak ? 1 : Math.exp(-(t - peak) * 2.0);
    return p.quiver * rise * ring;
  };
  const sweepAt = (u: number) => keys([0, -1.25], [peak / T, 0.8], [0.9, 1.25], [1, 1.3])(u);
  const base = {
    bow: (u: number) => bowAt(u),
    rim: p.rim,
    grain: p.grain,
    fan: p.fan,
    strings: n,
    sweep: (u: number) => sweepAt(u),
    strain: (u: number) => strainAt(u),
    salt,
  };

  // A ground shadow under the belly anchors the instrument on the floor in both views.
  fx.shape(soundboard, {
    name: 'shadow', space: 'ground', dur: T, pos: [0, posY - 0.86 * S],
    size: [(u: number) => S * open(u), (u: number) => S * 0.42 * open(u)], alpha: fadeOut,
    color: 'secondary', color2: 'primary', glow: 0, p: { ...base, detail: 0 },
  });

  // The wooden belly: grain, arched crown, front rim and the bridge the strings pull on.
  fx.shape(soundboard, {
    name: 'soundboard', dur: T, pos: [0, posY], size: (u: number) => S * open(u), alpha: fadeOut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...base, detail: 1 },
  });

  // Stress light: a sheen sweeping the bowed belly, the lifted crown edge and the bridge highlight.
  fx.shape(soundboard, {
    name: 'strain', dur: T, pos: [0, posY], size: (u: number) => S * open(u), alpha: fadeOut,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.5, p: { ...base, detail: 2 },
  });

  // Taut strings pinned at the near hitch rail and the far tuning rail, humming over the bridge.
  for (let i = 0; i < n; i++) {
    const f = (2 * i + 1) / n - 1;
    const xb = f * 0.86 * p.fan;
    const xt = xb * 0.76;
    const phase = fx.rand.range(0, 6.283);
    const freq = fx.rand.range(24, 34);
    const harm = i % 3 === 0 ? 2 : 1;
    const thick = (i % 2 === 0 ? 1 : 0.82) * (1 - 0.1 * Math.abs(f));
    fx.ribbon({
      name: 'strings', head: (u: number) => open(u), tail: 0, segments: 22, glow: 0.35, alpha: 1,
      color: 'accent',
      taper: (s: number) => 0.66 + 0.34 * Math.sin(Math.PI * s),
      width: (u: number) => p.span * k * (0.019 + 0.015 * strainAt(u)) * thick * open(u),
      path: (s: number, u: number): [number, number] => {
        const o = open(u);
        const t = u * T;
        const wob = quiverAt(u) * 0.05 * Math.sin(Math.PI * s * harm) * Math.sin(t * freq + phase);
        const x = xb + (xt - xb) * s + wob * (1 - 0.35 * s);
        const y = -0.58 + 1.12 * s;
        return [x * S * o, posY + y * S * o];
      },
    });
  }

  // Dust shaken out of the grain as the board bows, drifting off the face in all three axes.
  const mAt = peak * 0.28;
  const mEmit = Math.max(0.12, Math.min(peak * 0.62, T - 1.65 - mAt));
  fx.field({
    name: 'motes', sprite: 'mote', at: mAt, emit: mEmit,
    count: Math.max(2, Math.round(p.dust * fx.intensity)),
    life: [0.65, 1.35],
    from3d: { shape: 'box', at: [0, posY, 0.06], w: 1.55 * p.span, h: 0.95 * p.span, d: 0.5 * p.span },
    speed: [0.04, 0.26 * (calm ? 0.6 : 1)],
    gravity: 0.42, drag: 1.5,
    size: [0.012, 0.027], sizeOver: fall(0.3),
    color: ['core', 'accent', 'primary'], glow: 0.55,
    alphaOver: fade(0.12, 0.4),
  });

  // Tiny wood flecks squeezed loose at the bridge ends around peak tension and tumbling to the floor.
  fx.mesh({
    name: 'chips', geometry: 'shards', at: peak * 0.9, dur: 0.95,
    count: Math.max(2, Math.round(p.flecks * fx.intensity)),
    pos: [0, 0.12, posY],
    radius: 0.36 * p.span,
    size: (u: number) => 0.055 * p.span * k * (1 - 0.2 * u),
    speed: 0.55 * (calm ? 0.6 : 1) * k, lift: 0.9 * (calm ? 0.5 : 1) * k,
    gravity: 2.6, drag: 0.9, spin: calm ? 2 : 4.5, variation: 0.5,
    erode: keys([0, 0], [0.55, 0], [0.94, 1], [1, 1]),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.08,
    fallback: {
      shape: disc,
      spec: {
        size: (u: number) => 0.04 * p.span * k * (1 - 0.3 * u),
        color: 'primary', color2: 'accent', alpha: (u: number) => 1 - u,
      },
    },
  });

  fx.sound('tick', { at: peak * 0.55, volume: 0.22, pitch: 1.15 });
  fx.sound('hum', { at: peak, volume: 0.36, pitch: 0.78 });
  fx.feel({ at: peak, shake: 0.05, zoom: 0.015 });
}

export default defineEffect({
  id: 'beam.soundboard-tension-bow',
  title: 'Soundboard bowing under string tension',
  category: 'beam',
  use: 'Place over a stringed instrument or wooden belly when its taut strings pull the soundboard out of flat and it hums under load.',
  find: {
    en: [
      'soundboard bending under string tension',
      'wooden belly bowing under taut strings',
      'harp soundboard flexing',
      'strings pulling a soundboard out of shape',
      'instrument face arching under string pull',
    ],
    zh: ['琴弦张力下弯曲的共鸣板', '木板在琴弦拉力下拱起', '竖琴面板受力弯曲'],
  },
  events: [],
  timing: 'once', duration: D, extent: 1.5, extentMax: 1.95,
  kind: 'deform', objects: ['soundboard', 'strings'],
  params: {
    span: { default: 1.1, min: 0.85, max: 1.36, about: 'Half-width of the soundboard, which sets the whole scale.' },
    bow: { default: 0.62, min: 0.32, max: 0.95, about: 'How far the belly arches toward the viewer under full string pull.' },
    rim: { default: 0.11, min: 0.055, max: 0.17, about: 'Thickness of the slab shown along the near edge.' },
    fan: { default: 0.62, min: 0.36, max: 0.78, about: 'How widely the strings fan across the face.' },
    strings: { default: 6, min: 4, max: 9, about: 'Number of taut strings strung across the board.' },
    tension: { default: 1.15, min: 0.7, max: 1.7, about: 'Seconds until the strings reach full pull on the belly.' },
    grain: { default: 5, min: 2.8, max: 7.5, about: 'Density of the grain bands across the wood.' },
    quiver: { default: 0.55, min: 0.18, max: 0.95, about: 'How hard the strings hum after the belly springs.' },
    dust: { default: 20, min: 8, max: 40, about: 'Wood dust motes shaken loose from the grain.' },
    flecks: { default: 5, min: 2, max: 9, about: 'Small wood flecks squeezed out at the bridge ends.' },
  },
  variants: {
    harpBelly: {
      about: 'A slim pale harp belly carries nine fine strings and barely gives under their pull.',
      colors: ['#e8c07a', '#5c3a1e', '#ffd98a', '#fff6dc'], speed: 0.95,
      params: { span: 0.88, bow: 0.4, rim: 0.065, fan: 0.78, strings: 9, tension: 1.0, grain: 4.2, quiver: 0.8, dust: 26, flecks: 3 },
    },
    bassBelly: {
      about: 'A broad dark bass board with four heavy strings bows deep and slow, then rumbles back.',
      colors: ['#c98347', '#4b2416', '#ffce7a', '#fff3d4'], speed: 0.8,
      params: { span: 1.3, bow: 0.9, rim: 0.16, fan: 0.5, strings: 4, tension: 1.55, grain: 6.5, quiver: 0.3, dust: 30, flecks: 8 },
    },
    overstrung: {
      about: 'A quick bright overstrung board snaps taut and its eight wires ring hard as the belly springs.',
      colors: ['#9fe8ff', '#1b3a6b', '#fff1a8', '#ffffff'], speed: 1.3,
      params: { span: 1.05, bow: 0.72, rim: 0.09, fan: 0.66, strings: 8, tension: 0.78, grain: 5.6, quiver: 0.95, dust: 34, flecks: 7 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
