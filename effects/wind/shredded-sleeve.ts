import { defineEffect, clamp01, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

type Params = 'count' | 'length' | 'width' | 'sleeveLen' | 'gust' | 'flutter' | 'twist' | 'spread' | 'threads' | 'dust';

const DURATION = 2.3;
const CUFF_X = -0.35;
const CY = 0.55;
const RADIUS = 0.44;

const over = (u: number, span: number): number => clamp01(u / span);
const smooth = (t: number): number => {
  const a = clamp01(t);
  return a * a * (3 - 2 * a);
};

/**
 * The cloth is modelled in space: the sleeve is a cloth tube around an arm lying along x, and each torn strip is a
 * rolling, fluttering streamer carrying real z depth. This maps a 3D point (x right, y up, z toward the viewer) onto
 * the view plane with a light yaw and pitch, so depth shows as parallax and a strip's roll narrows its projected
 * breadth. The 2D sheet is the projection of that same space.
 */
function project(x: number, y: number, z: number): Vec2 {
  return [x + z * 0.36, y - z * 0.07];
}

function scene(fx: Fx<Params>, calm: boolean): void {
  const { count, length, width, sleeveLen, gust, flutter, twist, spread, threads, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const radius = RADIUS * k;
  const shoulderX = CUFF_X - sleeveLen * k;
  const bandLen = radius * 2;
  const flat = fx.look.solid > 0;

  // ---- 1. Wind gust: curved air streams sweeping from upwind across the sleeve and downwind.
  const streamCount = calm ? 2 : 4;
  const streamAlpha = flat ? 1 : keys([0, 0], [0.12, 0.95], [0.72, 0.85], [0.94, 0], [1, 0]);
  const streamW = keys([0, 0], [0.1, 1], [0.68, 0.85], [0.94, 0], [1, 0]);
  for (let i = 0; i < streamCount; i += 1) {
    const r0 = fx.rand.next();
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const lane = streamCount > 1 ? (i / (streamCount - 1)) * 2 - 1 : 0;
    const y0 = CY + lane * 0.6 * k + (r0 - 0.5) * 0.18 * k;
    const x0 = shoulderX - (0.25 + 0.2 * r1) * k;
    const reach = (length * 0.8 + sleeveLen) * (0.86 + 0.2 * r2) * k;
    const w0 = (0.14 + 0.05 * r1) * (0.8 + 0.35 * gust) * k;
    const waveAmp = (0.2 + 0.16 * r0) * (0.6 + 0.5 * gust) * (calm ? 0.4 : 1) * k;
    const wavePhase = r2 * TAU;
    const drift = (0.35 + 0.5 * gust) * k * (calm ? 0.3 : 1);
    const at = 0.02 + i * 0.045;
    const dur = 1.2;
    const path = (s: number, u: number): Vec2 => {
      const wave = Math.sin(s * 4.6 + wavePhase + u * 2.8) * waveAmp * (0.35 + 0.65 * s);
      const x = x0 + reach * s + drift * u;
      const y = y0 + wave + 0.2 * s * s * k + 0.16 * gust * Math.sin(s * 7.0 + wavePhase) * s * k;
      const z = Math.sin(s * 3.4 + wavePhase * 1.7 + u * 2.1) * (0.42 + 0.28 * lane);
      return project(x, y, z);
    };
    fx.ribbon({
      name: 'gust', at, dur, segments: 16, path,
      head: (u: number) => 1 - (1 - over(u, 0.42)) ** 3,
      tail: (u: number) => smooth((u - 0.46) / 0.48),
      width: (u: number) => w0 * streamW(u),
      taper: (q: number) => Math.sin(Math.PI * q) ** 0.6,
      color: i % 2 === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'core', 'secondary'],
      alpha: streamAlpha,
      glow: 0.55,
    });
  }

  // ---- 2. The sleeve object: a cloth tube around the arm, retracting raggedly from the cuff as it is shredded.
  const sleeveFade = keys([0, 1], [0.34, 0.96], [0.48, 0.74], [0.6, 0.4], [0.7, 0], [1, 0]);
  const sleevePath = (s: number, u: number): Vec2 => {
    const x = lerp(shoulderX, CUFF_X, s);
    const sag = 0.07 * Math.sin(Math.PI * s) * k - 0.05 * s * k;
    const z = radius * 0.22 * Math.cos((s - 0.5) * 0.8);
    return project(x, CY + sag, z);
  };
  fx.ribbon({
    name: 'sleeve', dur: DURATION, segments: 14, path: sleevePath,
    head: keys([0, 1], [0.14, 1], [0.24, 0.8], [0.36, 0.58], [0.5, 0.34], [0.62, 0.12], [0.7, 0.02], [1, 0.02]),
    width: (u: number) => bandLen * 1.02 * sleeveFade(u),
    taper: (q: number) => (0.86 + 0.14 * Math.abs(Math.cos(q * Math.PI * 2.6 + 0.5))) * (1.06 - 0.16 * q),
    color: ['secondary', 'primary', 'primary', 'core', 'primary', 'primary', 'secondary'],
    glow: 0.12,
  });
  const foldPath = (s: number, u: number): Vec2 => {
    const x = lerp(shoulderX + 0.05 * k, CUFF_X - 0.06 * k, s);
    const y = CY - 0.27 * k + 0.06 * Math.sin(Math.PI * s) * k - 0.04 * s * k;
    return project(x, y, radius * 0.72);
  };
  fx.ribbon({
    name: 'sleeve', dur: DURATION, segments: 10, path: foldPath,
    head: keys([0, 1], [0.14, 1], [0.24, 0.74], [0.38, 0.46], [0.52, 0.2], [0.64, 0.02], [1, 0.02]),
    width: (u: number) => bandLen * 0.56 * keys([0, 0.78], [0.15, 1], [0.42, 0.82], [0.56, 0.4], [0.64, 0], [1, 0])(u),
    taper: (q: number) => 0.62 + 0.38 * Math.abs(Math.cos(q * Math.PI * 4.4 + 0.9)),
    color: ['primary', 'secondary', 'primary'],
    glow: 0.05,
  });
  const hemPath = (s: number, u: number): Vec2 => {
    const x = lerp(shoulderX, CUFF_X + 0.02 * k, s);
    const y = CY + radius * 0.82 + 0.06 * Math.sin(Math.PI * s) * k - 0.08 * s * k;
    return project(x, y, radius * 0.35);
  };
  fx.ribbon({
    name: 'sleeve', dur: DURATION, segments: 12, path: hemPath,
    head: keys([0, 1], [0.16, 1], [0.34, 0.7], [0.52, 0.36], [0.72, 0.1], [0.82, 0], [1, 0]),
    width: (u: number) => bandLen * 0.15 * keys([0, 1], [0.55, 0.86], [0.68, 0.4], [0.78, 0], [1, 0])(u),
    taper: (q: number) => 0.75 + 0.25 * Math.cos(q * Math.PI * 6.0),
    color: ['accent', 'core', 'accent'],
    glow: 0.22,
  });

  // ---- 3. The torn cuff rim: stands at the sleeve mouth, then curls off downwind in the gust.
  const cuffPath = (s: number, u: number): Vec2 => {
    const t = clamp01((u - 0.1) / 0.9);
    const phi = Math.PI / 2 - 0.25 - 3.4 * t * (calm ? 0.45 : 1);
    const drift = (0.85 + 0.95 * gust) * k * (calm ? 0.5 : 1);
    const cx = CUFF_X + 0.02 * k + drift * (1 - (1 - t) ** 2);
    const cy = CY + 0.06 * k + (0.32 + 0.22 * gust) * t * k + 0.16 * k * Math.sin(t * 5.2 + 0.4) * (calm ? 0.3 : 1);
    const dx = Math.cos(phi) * bandLen * 0.96 * (s - 0.5);
    const dy = Math.sin(phi) * bandLen * 0.96 * (s - 0.5);
    const bow = 0.16 * Math.sin(Math.PI * s) * Math.cos(t * 4.2 + 0.3) * k;
    const bulge = 0.04 * Math.sin(Math.PI * s) * Math.sin(t * 7.0 + 0.5) * k;
    const nx = -Math.sin(phi);
    const ny = Math.cos(phi);
    const z = bow + Math.sin(Math.PI * s) * 0.12 * k;
    return project(cx + dx + nx * bulge, cy + dy + ny * bulge, z);
  };
  const cuffW = keys([0, 1], [0.12, 1], [0.6, 0.9], [0.8, 0], [1, 0]);
  fx.ribbon({
    name: 'cuff', dur: DURATION, segments: 10, path: cuffPath,
    width: (u: number) => 0.3 * k * cuffW(u),
    taper: (q: number) => 0.86 + 0.14 * Math.abs(Math.cos(q * Math.PI * 2.2)),
    color: ['accent', 'core', 'accent', 'primary'],
    glow: 0.22,
  });
  fx.ribbon({
    name: 'cuff', dur: DURATION, segments: 10, path: cuffPath,
    width: (u: number) => 0.095 * k * cuffW(u),
    taper: () => 1,
    color: ['primary', 'secondary', 'primary'],
    glow: 0.1,
  });

  // ---- 4. Ribbons: the sleeve cloth torn into long flying strips, each a rolling 3D streamer.
  const stripTotal = Math.max(2, Math.round(count * fx.intensity));
  const stripN = calm ? Math.max(2, Math.round(stripTotal * 0.65)) : stripTotal;
  const stripW = keys([0, 0], [0.07, 1], [0.8, 1], [0.94, 0], [1, 0]);
  for (let i = 0; i < stripN; i += 1) {
    const lane = stripN > 1 ? (i / (stripN - 1)) * 2 - 1 : 0;
    const r0 = fx.rand.next();
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const theta = lane * 1.0 + (r0 - 0.5) * 0.16;
    const x0 = CUFF_X - (0.1 + r1 * 0.4) * k;
    const y0 = CY + radius * 0.8 * Math.sin(theta) + (r2 - 0.5) * 0.1 * k;
    const z0 = radius * 0.95 * Math.cos(theta);
    const at = 0.1 + (stripN > 1 ? i / (stripN - 1) : 0) * 0.42 + r3 * 0.025;
    const dur = DURATION - at - 0.04;
    const reach = length * (0.72 + 0.28 * (1 - 0.55 * Math.abs(lane))) * (0.86 + 0.26 * r0) * k * (calm ? 0.82 : 1);
    const angle0 = -0.15 + lane * (0.16 + spread * 0.5) + (r1 - 0.5) * 0.16;
    const bend = 0.28 + 0.2 * gust + (r2 - 0.5) * 0.22;
    const waveCount = 1.0 + 0.3 * twist + 0.4 * r3;
    const amp = flutter * (0.62 + 0.38 * r2) * (calm ? 0.42 : 1) * k;
    const ampZ = (0.26 + 0.34 * flutter) * (calm ? 0.4 : 1) * k;
    const omega = (7.0 + 4.5 * gust) * (0.8 + 0.4 * r0) * (calm ? 0.35 : 1);
    const phase = r1 * TAU;
    const phaseZ = r2 * TAU;
    const rollPhase = r0 * TAU;
    const folds = twist * (1.5 + 0.8 * r3);
    const travel = (0.6 + 0.8 * gust) * k * (calm ? 0.32 : 1);
    const wBase = width * (0.78 + 0.46 * r1) * k;
    const stripHead = (u: number): number => ease.outCubic(over(u, 0.36));
    const stripTail = (u: number): number => smooth((u - 0.46) / 0.48);
    const point = (s: number, u: number): Vec2 => {
      const a1 = angle0 + bend * s;
      let bx: number;
      let by: number;
      if (Math.abs(bend) < 0.001) {
        bx = s * reach * Math.cos(angle0);
        by = s * reach * Math.sin(angle0);
      } else {
        bx = reach * (Math.sin(a1) - Math.sin(angle0)) / bend;
        by = reach * (Math.cos(angle0) - Math.cos(a1)) / bend;
      }
      const env = 0.24 + 0.76 * s;
      const w1 = Math.sin(s * waveCount * TAU - omega * u + phase);
      const w2 = Math.sin(s * waveCount * TAU * 2.05 - omega * 1.6 * u + phase + 1.3);
      const wy = amp * env * (0.74 * w1 + 0.26 * w2);
      const wz = ampZ * env * (Math.sin(s * waveCount * TAU * 0.84 - omega * 0.8 * u + phaseZ) + 0.3 * Math.cos(s * 4.4 + phaseZ));
      const drive = travel * (1 - (1 - clamp01(u * 1.08)) ** 2);
      return project(x0 + bx + drive, y0 + by + wy, z0 + wz);
    };
    const fold = (q: number): number => (0.5 + 0.5 * Math.abs(Math.cos(q * folds * Math.PI + rollPhase))) * (0.84 + 0.16 * Math.sin(Math.PI * q));
    fx.ribbon({
      name: 'ribbons', at, dur, segments: 20, path: point,
      head: stripHead, tail: stripTail,
      width: (u: number) => wBase * stripW(u),
      taper: fold,
      color: ['secondary', 'primary', 'core', 'primary', 'accent', 'accent', 'core', 'primary', 'secondary'],
      glow: 0.12,
    });
    fx.ribbon({
      name: 'ribbons', at, dur, segments: 10, path: point,
      head: stripHead, tail: stripTail,
      width: (u: number) => wBase * 0.34 * stripW(u),
      taper: (q: number) => (0.58 + 0.42 * Math.abs(Math.cos(q * folds * Math.PI + rollPhase + 0.6))) * (0.84 + 0.16 * Math.sin(Math.PI * q)),
      color: ['core', 'accent', 'core', 'primary'],
      glow: 0.32,
    });
  }

  // ---- 5. Frayed threads: a 3D volume of torn fibres lifted from the sleeve cloth and carried off downwind.
  const threadN = Math.max(6, Math.round(threads * fx.intensity));
  const threadSpeed = (2.3 + 2.1 * gust) * k * (calm ? 0.4 : 1);
  fx.field({
    name: 'threads', sprite: 'spark', count: threadN, emit: 0.7, life: [0.55, 1.08],
    from3d: { shape: 'box', at: [(shoulderX + CUFF_X) / 2, CY, 0], w: sleeveLen * k * 0.9, h: radius * 1.7, d: radius * 1.4 },
    from: { shape: 'box', at: [(shoulderX + CUFF_X) / 2, CY], w: sleeveLen * k * 0.9, h: radius * 1.7 },
    dir: 0.12, spread: 0.85, speed: [1.0 * k * (calm ? 0.4 : 1), threadSpeed],
    gravity: 1.25, gravityZ: 0.25, drag: 1.1, dragZ: 0.9,
    flow: { strength: 0.45 * (calm ? 0.4 : 1), scale: 0.85, scroll: 1.1, z: 0.22 },
    size: [0.035 * k, 0.075 * k], sizeOver: (u: number) => 1 - 0.5 * u, aspect: [3.2, 6.5],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: (u: number) => Math.min(1, u / 0.08) * (1 - u) ** 1.35,
    glow: 0.6,
  });

  // ---- 6. Gust streaks: fast air marks through a 3D corridor round the sleeve.
  const streakN = Math.max(8, Math.round(28 * fx.intensity * (calm ? 0.45 : 1)));
  fx.field({
    name: 'gust', sprite: 'spark', count: streakN, emit: 0.9, life: [0.26, 0.52],
    from3d: { shape: 'box', at: [(shoulderX + CUFF_X) / 2, CY + 0.18 * k, 0], w: (sleeveLen + 0.9) * k, h: 1.55 * k, d: 1.5 * k },
    from: { shape: 'line', from: [shoulderX, CY - 0.3 * k], to: [-0.1, CY + 0.6 * k] },
    dir: 0.04, spread: 0.22, speed: [4.6 * k, 7.4 * k],
    gravity: 0.25, gravityZ: 0.12, drag: 0.7, dragZ: 0.5,
    flow: { strength: 0.5, scale: 1.1, scroll: 1.5, z: 0.3 },
    size: [0.028 * k, 0.05 * k], sizeOver: (u: number) => 0.7 + 0.5 * u, aspect: [4.5, 9],
    color: ['secondary', 'primary', 'core'],
    alphaOver: (u: number) => Math.min(1, u / 0.15) ** 0.7 * (1 - u) ** 1.2,
    glow: 0.75,
  });

  // ---- 7. Dust puff: a low volume of lint and dust lifted off the sleeve by the gust.
  const dustOpacity = (0.42 + 0.36 * dust) * (calm ? 0.8 : 1);
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -0.22 : 0.26;
    fx.volume({
      name: 'dust', material: 'earth', fallback: billow,
      at: 0.1 + i * 0.12, dur: 1.25 + i * 0.15,
      pos: (u: number) => [CUFF_X + 0.25 * k + (0.9 + 0.6 * gust) * u * k, CY + side * k + 0.26 * u * k],
      size: (u: number) => (0.34 + 0.46 * u) * (0.68 + 0.5 * dust) * k,
      thickness: 0.7 + 0.25 * dust,
      density: (0.55 + 0.45 * dust) * (calm ? 0.7 : 1),
      turbulence: 0.9,
      flow: 0.8 + 0.4 * gust,
      color: 'primary', color2: 'accent', color3: 'secondary',
      alpha: (u: number) => Math.min(1, u / 0.15) * (1 - u) ** 1.6 * dustOpacity,
      p: { age: (u: number) => u, light: (u: number) => 1.4 * (1 - u) },
      glow: 0.1,
    });
  }

  fx.sound('wind', { at: 0.03, volume: 0.28 });
  fx.sound('whoosh', { at: 0.18, volume: 0.3, pitch: 1.15 });
  fx.sound('sweep', { at: 0.34, volume: 0.22, pitch: 1.35 });
  fx.sound('hiss', { at: 0.5, volume: 0.14, pitch: 1.2 });
}

export default defineEffect({
  id: 'wind.shredded-sleeve',
  title: 'Shredded sleeve ribbons',
  category: 'wind',
  use: 'Play at a character arm when a gust or heavy blow catches the sleeve and tears it into long fluttering cloth ribbons.',
  find: {
    en: ['wind shreds sleeve into ribbons', 'shredded sleeve', 'torn sleeve ribbons', 'cloth strips blown by gust', 'ripped shirt sleeve'],
    zh: ['风吹袖子撕成细带', '风撕裂衣袖', '袖口化成飘带', '狂风吹碎布条'],
  },
  events: ['dash', 'hit.heavy'],
  timing: 'once', duration: DURATION, elemental: true,
  center: [0.5, 0.7], extent: 3.5, extentMax: 5.6,
  kind: 'strips', objects: ['sleeve'],
  params: {
    count: { default: 8, min: 5, max: 12, about: 'Number of long cloth ribbons torn from the sleeve.' },
    length: { default: 3.0, min: 2.2, max: 4.2, about: 'Reach of the streaming ribbons in units.' },
    width: { default: 0.3, min: 0.18, max: 0.42, about: 'Breadth of each ribbon facing the viewer.' },
    sleeveLen: { default: 2.1, min: 1.4, max: 2.7, about: 'Length of the sleeve before it is torn.' },
    gust: { default: 1.0, min: 0.5, max: 1.6, about: 'Strength of the gust: drift, arc and sweep speed.' },
    flutter: { default: 0.5, min: 0.2, max: 0.85, about: 'Depth of the rippling wave along the strips.' },
    twist: { default: 0.9, min: 0.35, max: 1.5, about: 'How many times the cloth rolls and folds.' },
    spread: { default: 0.45, min: 0.2, max: 0.8, about: 'Fan angle of the ribbons as they fly apart.' },
    threads: { default: 34, min: 12, max: 68, about: 'Number of loose frayed threads torn off.' },
    dust: { default: 0.65, min: 0.2, max: 1, about: 'Amount of lint and dust lifted by the gust.' },
  },
  variants: {
    gale: {
      about: 'A hard gale strips the sleeve into long straight streaming ribbons.',
      params: { length: 4.0, gust: 1.5, flutter: 0.32, twist: 0.5, spread: 0.35, threads: 50 },
      colors: ['#8fd8ff', '#2d5fa8', '#eaf8ff'], speed: 1.15,
    },
    silk: {
      about: 'Wide satin ribbons unfurl in slow lazy waves.',
      params: { width: 0.4, length: 2.9, gust: 0.6, flutter: 0.8, twist: 0.55, spread: 0.7, count: 6 },
      colors: ['#ff8fb8', '#a83a72', '#ffe6b0'], speed: 0.85,
    },
    tatters: {
      about: 'A ragged blast shreds the sleeve into many narrow strips and a cloud of lint.',
      params: { count: 12, width: 0.19, flutter: 0.8, twist: 1.35, threads: 68, dust: 1 },
      colors: ['#e6dcc3', '#71624c', '#ffd98a'],
    },
    flurry: {
      about: 'A quick swirl rips a few short ribbons in a tight lively burst.',
      params: { count: 6, length: 2.3, sleeveLen: 1.5, gust: 1.35, flutter: 0.7, spread: 0.75, twist: 1.2, dust: 0.4 },
      colors: ['#b7ffd9', '#2a7d6a', '#fff6b0'], speed: 1.3,
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
