import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { jarLid } from '../../shapes/jar-lid-bounce.ts';

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const D = 1.68;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

function play(fx: Fx, calm: boolean) {
  const { lidSize, squash, rim, drop, hop, hops, spin, wobble, drift, dust, glints } = fx.p as Record<
    'lidSize' | 'squash' | 'rim' | 'drop' | 'hop' | 'hops' | 'spin' | 'wobble' | 'drift' | 'dust' | 'glints', number
  >;
  const motion = calm ? 0.35 : 1;
  // Seeded feel: the start angle of the stamped face, the tilt of the fall, the sheen start and small bounce variation.
  const startSpin = fx.rand.angle();
  const lean = fx.rand.range(0.55, 1) * fx.rand.sign();
  const sweepStart = -1.1 + fx.rand.range(-0.15, 0.15);
  const jitter = [
    fx.rand.range(0.9, 1.1), fx.rand.range(0.86, 1.14),
    fx.rand.range(0.84, 1.16), fx.rand.range(0.84, 1.16),
  ];

  // Timeline: free fall to the first strike, then diminishing parabolic hops, then the wobble that settles it.
  const dropEff = drop * (calm ? 0.55 : 1);
  const t1raw = 0.27 * Math.sqrt(dropEff / 1.5);
  const g = 2 * dropEff / (t1raw * t1raw);
  const n = Math.max(1, Math.min(4, Math.round(hops)));
  const arcsRaw: { start: number; end: number; h: number }[] = [];
  let cursor = t1raw;
  for (let i = 0; i < n; i += 1) {
    const h = hop * motion * Math.pow(0.44, i) * (jitter[i] ?? 1);
    const span = 2 * Math.sqrt(2 * h / g);
    arcsRaw.push({ start: cursor, end: cursor + span, h });
    cursor += span;
  }
  // Keep the whole flight inside the first two thirds of the duration even with every parameter at its largest.
  const scale = Math.min(1, (D - 0.58) / Math.max(0.001, cursor));
  const t1 = t1raw * scale;
  const arcs = arcsRaw.map((a) => ({ start: a.start * scale, end: a.end * scale, h: a.h }));
  const tEnd = arcs[arcs.length - 1]!.end;
  const maxHop = Math.max(0.001, hop * motion);
  const contacts: { at: number; weight: number }[] = [{ at: t1, weight: 1 }];
  for (const a of arcs) contacts.push({ at: a.end, weight: Math.max(0.18, 0.68 * Math.sqrt(a.h / maxHop)) });

  const restY = lidSize * 0.94 * squash + 0.02;
  const fadeEnd = D - 0.03;
  const fadeStart = fadeEnd - 0.26;

  const xAt = (t: number) => drift * motion * clamp(t / Math.max(0.001, tEnd));
  const lift = (t: number): number => {
    if (t < t1) return dropEff * (1 - (t / t1) ** 2);
    for (const a of arcs) {
      if (t >= a.start && t < a.end) {
        const v = (t - a.start) / (a.end - a.start);
        return 4 * a.h * v * (1 - v);
      }
    }
    return 0;
  };
  const press = (t: number): number => {
    let p = 0;
    for (const c of contacts) {
      const dt = t - c.at;
      if (dt >= 0 && dt < 0.4) p = Math.max(p, c.weight * Math.exp(-dt / 0.05));
    }
    return p;
  };
  const tilt = (t: number): number => {
    const w = wobble * motion;
    if (t < t1) return w * 0.9 * lean * (1 - (t / t1) ** 2);
    for (let i = 0; i < arcs.length; i += 1) {
      const a = arcs[i]!;
      if (t >= a.start && t < a.end) {
        const v = (t - a.start) / (a.end - a.start);
        const amp = w * (1.05 - 0.14 * i) * Math.sqrt(a.h / maxHop);
        return amp * (i % 2 === 0 ? 1 : -1) * Math.sin(Math.PI * v);
      }
    }
    const dt = t - tEnd;
    return dt > 0 ? w * 0.9 * Math.exp(-7.2 * dt) * Math.sin(26 * dt) : 0;
  };
  const spinAngle = (t: number) =>
    startSpin + spin * motion * (1 - (1 - clamp(t / Math.max(0.001, tEnd))) ** 2);
  const squashEff = (t: number) => {
    const air = clamp(lift(t) / Math.max(0.001, Math.max(dropEff, maxHop)));
    return squash * (1 - 0.32 * motion * press(t)) * (1 - 0.16 * motion * air);
  };
  const gleamAt = (t: number) =>
    sweepStart + 1.7 * (1 - (1 - clamp(t / Math.max(0.001, tEnd))) ** 1.4);
  const fadeOut = keys([0, 1], [fadeStart / D, 1], [fadeEnd / D, 0]);

  // 1. Soft pool shadow under the lid, tightening as the lid comes down.
  const shadowSpan = (t: number) => lidSize * 1.55 * (1 - 0.16 * clamp(lift(t) / (lidSize * 2.2)));
  fx.shape(disc, {
    name: 'shadow', pos: u => [xAt(u * D), 0.015],
    size: [u => shadowSpan(u * D), u => shadowSpan(u * D) * squash * 0.94],
    color: 'dark', color2: 'dark', glow: 0,
    alpha: u => (fx.look.solid > 0 ? 1 : 0.55) * fadeOut(u),
    p: { radius: 0.68, hole: -0.1, bloom: 0 },
  });

  // 2. Flat ground rings pealing out at each touchdown, weighted by how hard the lid came down.
  for (const c of contacts) {
    const reach = lidSize * (1 + 0.72 * c.weight);
    const widthQ = 0.2 + 0.1 * c.weight;
    fx.shape(ring, {
      name: 'ring', at: c.at, dur: (0.3 + 0.16 * c.weight) * (calm ? 1.15 : 1),
      pos: [xAt(c.at), 0.02], size: [reach, reach * squash],
      color: 'primary', color2: 'core', glow: 0.45,
      p: { radius: ramp(0.14, 0.78, ease.outCubic), width: u => widthQ * (1 - u) ** 0.68 },
    });
  }

  // 3. Dust puffs thrown out low along the floor at each strike.
  for (const c of contacts) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: c.at, emit: 0.035,
      count: Math.ceil(dust * c.weight * 0.85) * fx.intensity,
      from: { shape: 'point', at: [xAt(c.at), 0.07] },
      dir: Math.PI / 2, spread: 2.8,
      speed: [(0.55 + 0.65 * c.weight) * motion, (1.2 + 1.1 * c.weight) * motion],
      drag: 2.4, gravity: 1.2, life: [0.28, 0.52],
      size: [0.09 * (lidSize / 0.82), 0.19 * (lidSize / 0.82)],
      sizeOver: keys([0, 0.4], [0.24, 1], [1, 0]),
      rot: [0, 6.28], spin: [-1.2, 1.2],
      color: ['primary', 'secondary', 'core'],
      alphaOver: keys([0, 0.55], [0.18, 1], [1, 0]),
      glow: 0.1,
    });
  }

  // 4. A brief star flash at each clink, sitting under the rim so its rays peek out.
  for (const c of contacts) {
    fx.shape(burst, {
      name: 'glints', at: c.at, dur: 0.16 + 0.05 * c.weight,
      pos: [xAt(c.at), 0.08],
      size: lidSize * (0.34 + 0.4 * c.weight),
      rot: fx.rand.range(-0.4, 0.4),
      color: 'core', color2: 'accent',
      alpha: keys([0, 1], [0.35, 0.85], [1, 0]),
      p: { radius: ramp(0.45, 1, ease.outCubic), spikes: 7 + Math.round(c.weight * 2), sharp: 1.5, inner: 0.2, jitter: 0.5 },
    });
  }

  // 5. The rigid lid itself: stamped face spinning, flattening a beat at each strike, rocking to rest.
  fx.shape(jarLid, {
    name: 'lid',
    pos: u => [xAt(u * D), restY + lift(u * D)],
    size: lidSize * 1.19,
    rot: u => tilt(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.2,
    alpha: keys([0, 0], [0.025, 1], [fadeStart / D, 1], [fadeEnd / D, 0]),
    p: {
      squash: u => squashEff(u * D),
      rim,
      spin: u => spinAngle(u * D),
      gleam: u => gleamAt(u * D),
      turn: 0,
    },
  });

  // 6. Metal filings flung out from under the rim at every clink.
  for (const c of contacts) {
    fx.sprites({
      name: 'glints', sprite: 'spark', at: c.at, emit: 0.025,
      count: Math.ceil(glints * c.weight * 0.75) * fx.intensity,
      from: { shape: 'point', at: [xAt(c.at), 0.05] },
      dir: Math.PI / 2, spread: 2.9,
      speed: [(0.9 + 0.9 * c.weight) * motion, (2.1 + 1.6 * c.weight) * motion],
      drag: 2.0, gravity: 4.6, life: [0.16, 0.32],
      size: [0.038, 0.072],
      aspect: [1.7, 3.4],
      sizeOver: keys([0, 0.6], [0.25, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  contacts.forEach((c, i) => {
    fx.sound('hit', { at: c.at, pitch: 0.92 + 0.16 * i, volume: 0.42 + 0.3 * c.weight });
  });
  // Small metallic rattles as the rim patters down.
  fx.sound('click', { at: tEnd + 0.03, pitch: 1.25, volume: 0.22 });
  fx.sound('click', { at: tEnd + 0.11, pitch: 1.5, volume: 0.14 });
  fx.feel({ at: t1, shake: 0.19 * motion, hitstop: 26 * motion });
  if (contacts[1]) fx.feel({ at: contacts[1].at, shake: 0.08 * motion });
  fx.signal('bounce', t1);
  fx.signal('settle', tEnd);
}

export default defineEffect({
  id: 'impact.jar-lid-bounce',
  title: 'Jar lid bouncing on impact',
  category: 'impact',
  use: 'Play at the spot where a loose jar lid slips and strikes a hard surface, then hops a few times and rattles flat.',
  find: {
    en: ['jar lid bouncing on impact', 'loose metal lid hops and settles', 'canning lid rattle on the floor', 'screw lid clattering to rest', 'lid dropped on table bouncing'],
    zh: ['罐盖落地弹跳', '瓶盖撞击后弹跳停稳', '金属盖哐当掉地', '盖子弹起落地', '罐盖叮当响'],
  },
  events: ['land', 'hit.light'],
  timing: 'once', duration: D,
  center: [0, 0.8], extent: 1.95, extentMax: 2.7,
  kind: 'jolt', objects: ['lid'],
  params: {
    lidSize: { default: 0.82, min: 0.6, max: 1.02, about: 'Half the width of the lid in effect units.' },
    squash: { default: 0.46, min: 0.28, max: 0.62, about: 'How flat the round lid looks from the three-quarter angle.' },
    rim: { default: 0.11, min: 0.06, max: 0.17, about: 'Thickness of the rolled screw rim as a share of the lid.' },
    drop: { default: 1.5, min: 0.9, max: 2.1, about: 'Height the lid starts falling from above the impact spot.' },
    hop: { default: 0.8, min: 0.45, max: 1.2, about: 'Height of the first rebound.' },
    hops: { default: 3, min: 1, max: 4, about: 'Number of diminishing bounces before it settles.' },
    spin: { default: 5.2, min: 1.6, max: 9, about: 'Radians the stamped face turns while the lid bounces.' },
    wobble: { default: 0.24, min: 0.06, max: 0.42, about: 'Tilt in radians of the rocking wobble as the lid settles.' },
    drift: { default: 0.3, min: 0, max: 0.7, about: 'Sideways travel in units; 0 for a straight drop in place.' },
    dust: { default: 14, min: 4, max: 30, about: 'Number of dust puffs kicked up at the first impact.' },
    glints: { default: 10, min: 3, max: 22, about: 'Number of metal glints thrown off at the first impact.' },
  },
  variants: {
    tinSmall: { about: 'A tiny pale tin lid that barely hops twice and chatters to a stop close by.',
      colors: ['#c9d6dd', '#40556b', '#ffffff'],
      params: { lidSize: 0.65, hop: 0.5, hops: 2, spin: 2.4, wobble: 0.3, dust: 5, glints: 4, drift: 0.12 } },
    heavy: { about: 'A broad rusty preserving lid that drops hard and lands with one deep bounce and a heavy rock.',
      colors: ['#c07a45', '#4d2f2b', '#ffe1a6'],
      params: { lidSize: 1, squash: 0.56, drop: 2, hop: 1.1, hops: 2, spin: 3.2, wobble: 0.36, dust: 28, glints: 16 } },
    chrome: { about: 'A bright chrome lid that spins hard, skitters sideways and throws a wide spray of glints.',
      colors: ['#e8eef5', '#5f7291', '#bfefff'],
      params: { spin: 8.6, hop: 0.66, hops: 4, drift: 0.62, glints: 20, dust: 6 } },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
