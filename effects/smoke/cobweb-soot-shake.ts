import { defineEffect, keys, TAU } from '../../core/index.ts';

/** Vertical share of a ground-mesh height in the flat (2D) view. */
const SQ = 0.8660254037844386;

export default defineEffect({
  id: 'smoke.cobweb-soot-shake',
  title: 'Soot shaken off a cobweb',
  category: 'smoke',
  use: 'Place at the hub of a soot-caked cobweb when a brush or a gust shakes the silk and drops the soot clumps free.',
  find: {
    en: ['soot clumps shake off cobweb', 'soot falling off cobweb', 'shaking soot from a cobweb', 'dusty spiderweb shaken', 'cobweb sheds soot clumps'],
    zh: ['蛛网抖落烟灰块', '震落蛛网上的烟灰', '烟灰从蛛网掉落', '抖动落灰的蜘蛛网'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.65,
  extent: 1.7,
  extentMax: 2.3,
  center: [0, -0.15],
  kind: 'debris',
  objects: ['cobweb'],
  elemental: true,
  params: {
    span: { default: 1.2, min: 0.9, max: 1.5, about: 'Half-width of the cobweb in effect units.' },
    thread: { default: 0.048, min: 0.03, max: 0.07, about: 'Width of the silk strands and scalloped bands.' },
    count: { default: 12, min: 6, max: 24, about: 'Number of soot clumps stuck to the web.' },
    size: { default: 0.11, min: 0.08, max: 0.165, about: 'Radius of one soot clump before it breaks apart.' },
    shake: { default: 0.16, min: 0.06, max: 0.24, about: 'Force of the web tremble that knocks the soot loose.' },
    sweep: { default: 0.16, min: 0.08, max: 0.24, about: 'Seconds for the tremble to travel from the hub to the rim.' },
    fall: { default: 4.8, min: 2.6, max: 6.2, about: 'Downward pull on the dropped clumps.' },
    dust: { default: 22, min: 8, max: 48, about: 'Number of dark puffs shed as the clumps shake free.' },
    motes: { default: 150, min: 50, max: 320, about: 'Number of fine soot specks shaken into the air.' },
  },
  variants: {
    heavyCrust: {
      about: 'Thick dark soot cakes drop in heavy tumbling lumps from a loaded web.',
      colors: ['#8a7660', '#4a3c30', '#d99a4e', '#f5d7a6'],
      params: { size: 0.158, count: 20, fall: 5.3, dust: 38, motes: 240, thread: 0.064, shake: 0.2, sweep: 0.19 },
    },
    fineDust: {
      about: 'A light web sheds a few small crumbs that break into a wide cloud of fine specks.',
      colors: ['#d9c9a8', '#6d5f4b', '#b98f4a', '#f7ecd8'],
      params: { size: 0.092, count: 8, fall: 3, dust: 14, motes: 310, thread: 0.032, span: 1.34, shake: 0.22, sweep: 0.12 },
    },
    hardShake: {
      about: 'A sharp rattle snaps the web hard and flings most of its clumps loose in one fast burst.',
      colors: ['#a58f74', '#5c4938', '#e4b46a', '#fff1d6'],
      params: { count: 23, size: 0.115, fall: 6, shake: 0.235, sweep: 0.085, thread: 0.052, dust: 30, motes: 110 },
      speed: 1.18,
    },
    wideWeb: {
      about: 'A broad pale cobweb draped in scattered small clumps sways slowly and drops them late.',
      colors: ['#cfd8e8', '#6b7690', '#a8b7d6', '#f4f7ff'],
      params: { span: 1.46, thread: 0.036, count: 16, size: 0.1, shake: 0.13, sweep: 0.21, fall: 3.4, dust: 20, motes: 200 },
      speed: 0.9,
    },
    dustPuff: {
      about: 'A sharp quick rip shakes the web and lets go one thick warm dust puff with no heavy soot clumps.',
      colors: ['#f0e2c4', '#7a6448', '#ffc36e', '#fffaf0'],
      params: { count: 6, size: 0.165, shake: 0.24, sweep: 0.08, fall: 2.6, dust: 48, motes: 320, thread: 0.04 },
      parts: { clumps: { off: true } },
      glow: 1.35,
      speed: 1.05,
    },
  },
  build(fx) {
    const { span, thread, count, size, shake, sweep, fall, dust, motes } = fx.p as Record<
      'span' | 'thread' | 'count' | 'size' | 'shake' | 'sweep' | 'fall' | 'dust' | 'motes', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.34 : 1;
    const solid = fx.look.solid > 0;

    // The cobweb: a fan of weighted spokes and four scalloped bands, tied at the rim.
    const raysN = 9 + Math.floor(fx.rand.next() * 3);
    const turn = 0.07 + fx.rand.next() * 0.24;
    const rayAng: number[] = [];
    const rayLen: number[] = [];
    for (let i = 0; i < raysN; i++) {
      rayAng.push(turn + (TAU * i) / raysN + (fx.rand.next() - 0.5) * 0.15);
      rayLen.push(span * (0.9 + 0.16 * fx.rand.next()));
    }
    const bands = [0.2, 0.4, 0.62, 0.85] as const;
    const sag = 0.085;
    const basePoint = (i: number, reach: number, s: number): [number, number] => {
      const i0 = ((i % raysN) + raysN) % raysN;
      const i1 = (i0 + 1) % raysN;
      const a0 = rayAng[i0]!;
      const a1 = rayAng[i1]!;
      const l0 = rayLen[i0]!;
      const l1 = rayLen[i1]!;
      const x0 = Math.cos(a0) * l0;
      const y0 = Math.sin(a0) * l0;
      const x = x0 + (Math.cos(a1) * l1 - x0) * s;
      const y = y0 + (Math.sin(a1) * l1 - y0) * s;
      const r = reach * (1 - 4 * s * (1 - s) * sag);
      return [x * r, y * r];
    };

    // A pluck runs out from the hub: a damped twist that swings each ring a beat after the one inside it.
    const pluckAt = 0.055;
    const tremor = (t: number, rel: number, px: number, py: number): [number, number] => {
      const tt = t - pluckAt - sweep * rel;
      if (tt <= 0) return [px, py];
      const w = Math.sin(tt * 20) * Math.exp(-tt * 3.1) * Math.min(1, tt / 0.03);
      const a = w * shake * k * calm * 0.78 * (0.34 + rel * 0.86);
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const tx = w * shake * k * calm * 0.34;
      const ty = -w * shake * k * calm * 0.5;
      return [px * c - py * sn + tx, py * c + px * sn + ty];
    };

    const webDur = 1.5;
    const webEnv = keys([0, 1], [0.66, 1], [0.85, 0.42], [1, 0]);
    const silk = thread * k * (solid ? 1.12 : 1);
    for (let i = 0; i < raysN; i++) {
      fx.ribbon({
        name: 'cobweb', dur: webDur, segments: 8,
        path: (s, u) => {
          const [bx, by] = basePoint(i, s, 0);
          return tremor(u * webDur, s, bx, by);
        },
        width: u => silk * 1.16 * webEnv(u),
        taper: s => 1 - 0.68 * s * s * s,
        color: ['core', 'primary', 'secondary'], glow: 0.14,
      });
    }
    for (const reach of bands) {
      fx.ribbon({
        name: 'cobweb', dur: webDur, segments: 36,
        path: (s, u) => {
          const i = Math.min(raysN - 1, Math.floor(raysN * s));
          const ss = raysN * s - i;
          const [bx, by] = basePoint(i, reach, ss);
          return tremor(u * webDur, reach, bx, by);
        },
        width: u => silk * webEnv(u),
        taper: () => 1,
        color: ['secondary', 'accent', 'primary', 'accent', 'secondary'], glow: 0.1,
      });
    }

    // Soot clumps sit where the cross-bands meet the spokes, gathered on the upper and side reach
    // so their whole fall stays in frame. Six release waves peel off with the travelling tremble.
    const picks: [number, number, number][] = [];
    for (let b = 2; b < bands.length; b++) {
      const reach = bands[b]!;
      for (let i = 0; i < raysN; i++) {
        const s = 0.14 + 0.72 * fx.rand.next();
        const [x, y] = basePoint(i, reach, s);
        if (y > -0.02 * span) picks.push([x, y, reach]);
      }
    }
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(fx.rand.next() * (i + 1));
      const tmp = picks[i]!;
      picks[i] = picks[j]!;
      picks[j] = tmp;
    }
    const clumps = Math.max(1, Math.round(count));
    const spots = 6;
    const clumpDur = 0.84;
    const shrink = keys([0, 0.9], [0.26, 1], [0.76, 0.86], [1, 0]);
    const pool = picks.length > 0 ? picks : ([[0, 0.3 * span, 0.4]] as [number, number, number][]);
    for (let j = 0; j < spots; j++) {
      const pick = pool[j % pool.length]!;
      const reach = pick[2];
      const delay = 0.085 + sweep * reach + 0.13 * fx.rand.next();
      const share = Math.floor(clumps / spots) + (j < clumps % spots ? 1 : 0);
      const n = Math.max(1, Math.round(share * fx.intensity));
      const [ax, ay] = tremor(delay, reach, pick[0], pick[1]);
      fx.mesh({
        name: 'clumps', at: delay, dur: clumpDur, geometry: 'chunks',
        count: n, pos: [ax, 0, ay / SQ],
        radius: size * k * 0.62,
        size: u => size * k * shrink(u),
        speed: shake * k * 1.5,
        lift: 0.28 * k,
        gravity: fall,
        drag: 0.3,
        spin: 5.5 + 2.5 * (j % 3),
        variation: 0.42,
        color: 'secondary', color2: 'secondary', color3: 'accent',
        rim: 0.55, emissive: 0.04,
        fallback: 'none',
      });
    }

    // Dust puffs shed by the clumps as they tear free and drop.
    fx.sprites({
      name: 'dust', at: 0.09, emit: 0.28, sprite: 'puff',
      count: Math.max(1, Math.round(dust * fx.intensity)),
      from: { shape: 'box', w: span * 2.0 * k, h: span * 1.15 * k, at: [0, 0.26 * span * k] },
      dir: -Math.PI / 2, spread: 2.4,
      life: [0.28, 0.62],
      speed: [0.3 * k, 1.5 * k],
      gravity: 1.8,
      drag: 2.8,
      size: [size * 0.8 * k, size * 1.7 * k],
      sizeOver: keys([0, 0.28], [0.34, 1], [1, 0]),
      alphaOver: keys([0, 0.75], [0.45, 0.85], [1, 0]),
      spin: [-1.6, 1.6],
      color: ['primary', 'secondary', 'secondary', 'accent'],
      glow: 0.2,
    });

    // Fine soot shaken off into a volume in front of the web: a spatial burst with depth, curl and
    // real gravity. The planar box matches it for flat hosts.
    fx.field({
      name: 'soot', sprite: 'mote',
      count: Math.max(1, Math.round(motes * fx.intensity)),
      at: 0.07, emit: 0.36,
      from: { shape: 'box', w: span * 2.1 * k, h: span * 1.35 * k, at: [0, 0.22 * span * k] },
      from3d: { shape: 'box', w: span * 2.1 * k, h: span * 1.35 * k, d: 0.55, at: [0, 0.22 * span * k, 0] },
      dir: -Math.PI / 2, spread: 2.35,
      life: [0.4, 0.84],
      speed: [0.2 * k, 0.95 * k],
      gravity: fall * 0.7,
      drag: 1.9,
      size: [0.022 * k, 0.052 * k],
      sizeOver: keys([0, 0.3], [0.25, 1], [0.68, 0.75], [1, 0]),
      alphaOver: keys([0, 0.9], [0.6, 0.8], [1, 0]),
      spin: [-3, 3],
      flow: { strength: 0.35, z: 0.22, scale: 0.55, scroll: 0.9 },
      color: ['accent', 'primary', 'secondary'],
      glow: 0.55,
    });

    fx.feel({ shake: 0.09, hitstop: 12 });
    fx.sound('whoosh', { at: 0.04, pitch: 1.32, volume: 0.28 });
    fx.sound('hiss', { at: 0.14, pitch: 0.82, volume: 0.26 });
    fx.sound('hiss', { at: 0.32, pitch: 1.05, volume: 0.16 });
  },
});
