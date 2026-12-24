import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { flyingBird } from '../../shapes/shadow-dark-bird-trails.ts';

type ParamKey =
  | 'birds'
  | 'flightSpan'
  | 'arcHeight'
  | 'birdSize'
  | 'flapRate'
  | 'trailLength'
  | 'trailWidth'
  | 'feathers';

const DURATION = 2.0;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<ParamKey>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.min(5, Math.round(fx.p.birds)));
  const span = fx.p.flightSpan * (calm ? 0.72 : 1);
  const arcH = fx.p.arcHeight * (calm ? 0.3 : 1);
  const bSize = fx.p.birdSize * (0.88 + 0.12 * k);
  const flaps = fx.p.flapRate * (calm ? 0.32 : 1);
  const trailLen = fx.p.trailLength;
  const trailW = fx.p.trailWidth * (0.86 + 0.14 * k);
  const featherCount = Math.round(fx.p.feathers * fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const birdsRecoloured = fx.recoloured('birds');
  const trailsRecoloured = fx.recoloured('airTrails');
  const wispsRecoloured = fx.recoloured('trailWisps');

  // Per-play seeded variation: unified flock swoop direction and gentle diagonal rise/dip so birds fly together.
  const waveSign = fx.rand.sign();
  const wavePhase = (fx.rand.next() - 0.5) * 0.45;
  const climbSlope = (fx.rand.next() - 0.5) * 0.55;

  // Cleanly separated echelon / V-flock lanes so birds never crowd and each dark air trail reads clearly.
  const lanePos = [0.08, 1.06, -0.96, 1.66, -1.56, 0.56];
  const laneLag = [0, 0.09, 0.15, 0.22, 0.28, 0.18];
  const sizeScales = [1.08, 0.96, 0.98, 0.88, 0.90, 0.92];

  const leadStart = 0.03;
  const leadFly = 1.22;

  for (let i = 0; i < count; i += 1) {
    // Spread lanes evenly vertically based on flock size so every bird and trail has breathing room.
    const laneScale = count <= 2 ? 0.92 : count <= 4 ? 0.86 : 0.78;
    const lane = (lanePos[i] ?? 0) * laneScale * (0.78 + 0.16 * Math.min(1.2, arcH));
    const staggerT = (laneLag[i] ?? 0.12 * i) + fx.rand.next() * 0.03;
    const birdAt = leadStart + staggerT;
    const flyDur = Math.max(0.84, leadFly - 0.04 * i + (fx.rand.next() - 0.5) * 0.05);
    const linger = Math.min(0.40, DURATION - 0.14 - (birdAt + flyDur));
    const ribbonDur = flyDur + Math.max(0.16, linger);

    const xShift = (fx.rand.next() - 0.5) * 0.24;
    const yShift = (fx.rand.next() - 0.5) * 0.14;
    // Unified swooping wave across the flock (same sign, slight organic variation) so trails flow harmoniously.
    const amp = arcH * (0.86 + 0.22 * fx.rand.next()) * waveSign;
    const freq = (1.12 + 0.08 * (i % 3)) * Math.PI;
    const ph = wavePhase + i * 0.18;
    const flapPhase = fx.rand.angle();
    const scaleM = (sizeScales[i] ?? 0.9) * (0.95 + 0.10 * fx.rand.next());
    const mySize = bSize * scaleM * (flat ? Math.min(1.12, Math.sqrt(chunk)) : 1);
    const quadSize = mySize * 1.28;
    const myWidth = trailW * (0.84 + 0.20 * scaleM) * (flat ? 1.12 : 1);

    const pathPos = (s: number): Vec2 => {
      const x = (s - 0.5) * span + xShift;
      const y = lane + yShift + climbSlope * (s - 0.5) + amp * Math.sin(s * freq + ph) * Math.sin(s * Math.PI * 0.94 + 0.1);
      return [x, y];
    };

    const pathAngle = (s: number): number => {
      const eps = 0.015;
      const a = pathPos(clamp01(s - eps));
      const b = pathPos(clamp01(s + eps));
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };

    const progress = (tNorm: number): number => {
      const u = clamp01(tNorm);
      return 0.76 * u + 0.24 * ease.inOut(u);
    };

    // ---- 1. Main dark air trail: atmospheric outer sheath + dominant dark smoky core ribbon.
    const headAt = (u: number): number => progress((u * ribbonDur) / flyDur);
    const tailAt = (u: number): number => {
      const age = u * ribbonDur;
      const h = progress(age / flyDur);
      if (age <= flyDur) {
        return Math.max(0, h - trailLen * ease.out(clamp01(age / Math.max(0.18, flyDur * 0.42))));
      }
      const closeU = clamp01((age - flyDur) / Math.max(0.08, ribbonDur - flyDur));
      const startTail = Math.max(0, 1 - trailLen);
      return startTail + (1 - startTail) * ease.inOut(closeU);
    };

    const widthEnvelope = (u: number): number => {
      const rise = ease.out(clamp01(u / 0.12));
      const drop = 1 - ease.in(clamp01((u - 0.80) / 0.18));
      return myWidth * rise * drop;
    };

    // Main dark air trail ribbon: broad smoky dark wake that stays dark as it closes and recolours cleanly.
    const trailCol: readonly Role[] = trailsRecoloured
      ? ['secondary', 'primary', 'secondary']
      : ['secondary', 'dark', 'dark'];
    fx.ribbon({
      name: 'airTrails',
      at: birdAt,
      dur: ribbonDur,
      segments: 28,
      path: (s, u) => {
        const pt = pathPos(s);
        const ageDist = Math.max(0, headAt(u) - s);
        const ripple = (calm ? 0.02 : 0.085) * ageDist * Math.sin(s * 13 + u * 5 + i * 1.5);
        return [pt[0], pt[1] + ripple];
      },
      head: headAt,
      tail: tailAt,
      width: widthEnvelope,
      taper: (s) => Math.pow(Math.sin(clamp01(s) * Math.PI), 0.62) * (0.35 + 0.65 * s),
      color: trailCol,
      alpha: flat ? 1 : keys([0, 0.94], [0.80, 0.94], [1, 0]),
      glow: soft ? 0.14 : 0,
    });

    // ---- 2. Aerodynamic wingtip vortex line curling gracefully alongside the lead birds' dark air wakes.
    const vortexSide = i % 2 === 0 ? 1 : -1;
    if (i < 4) {
      fx.ribbon({
        name: 'vortexLines',
        at: birdAt + 0.02,
        dur: Math.max(0.2, ribbonDur - 0.04),
        segments: 26,
        path: (s, u) => {
          const pt = pathPos(s);
          const ang = pathAngle(s);
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);
          const swirl = vortexSide * (0.14 + 0.14 * mySize) * Math.sin(s * flaps * TAU + flapPhase + u * 1.1);
          return [pt[0] + nx * swirl, pt[1] + ny * swirl];
        },
        head: headAt,
        tail: tailAt,
        width: (u) => widthEnvelope(u) * (flat ? 0.30 : 0.26),
        taper: (s) => Math.sin(clamp01(s) * Math.PI) * (0.3 + 0.7 * s),
        color: ['accent', 'primary', 'accent'],
        alpha: flat ? 1 : keys([0, 0.92], [0.78, 0.92], [1, 0]),
        glow: soft ? 0.56 : 0,
      });
    }

    // ---- 3. The bold flying bird silhouette riding the exact head of its dark air trail.
    const openCurve = keys([0, 0], [0.10, 1], [0.88, 1], [0.98, 0], [1, 0]);
    fx.shape(flyingBird, {
      name: 'birds',
      at: birdAt,
      dur: flyDur,
      pos: (u) => pathPos(progress(u)),
      size: quadSize,
      rot: (u) => pathAngle(progress(u)),
      color: birdsRecoloured ? 'secondary' : 'dark',
      color2: 'primary',
      color3: 'accent',
      alpha: flat ? 1 : keys([0, 0.96], [0.88, 0.96], [1, 0]),
      glow: soft ? 0.10 : 0,
      p: {
        open: openCurve,
        flap: (u) => Math.sin(u * flaps * TAU + flapPhase),
        spread: 0.96 + 0.14 * Math.min(1.4, mySize / 0.72),
        tilt: vortexSide * 0.42,
      },
    });

    // ---- 4. Per-bird smoky air wisps peeled off right behind where the bird actually passes (never ahead of it).
    const wispColor: readonly Role[] = wispsRecoloured ? ['secondary', 'primary', 'accent'] : ['dark', 'dark', 'secondary'];
    const wispWaves = [0.28, 0.54, 0.78];
    const perWave = Math.max(1, Math.round((1.5 + 3.2 * trailW) * fx.intensity * (calm ? 0.45 : 1)));
    for (let w = 0; w < wispWaves.length; w += 1) {
      const f = wispWaves[w] ?? 0.5;
      const wakePt = pathPos(Math.max(0.06, progress(f) - 0.10));
      fx.sprites({
        name: 'trailWisps',
        sprite: 'puff',
        at: birdAt + flyDur * f,
        emit: flyDur * 0.16,
        count: perWave,
        life: [0.30, 0.50],
        from: { shape: 'disc', r: 0.14 + trailW * 0.25, at: wakePt },
        dir: Math.PI,
        spread: 0.85,
        speed: calm ? [0.18, 0.55] : [0.42, 1.35],
        gravity: -0.65,
        drag: 2.3,
        size: [0.08 + trailW * 0.22, 0.15 + trailW * 0.40],
        sizeOver: keys([0, 0.35], [0.26, 1], [0.76, 0.84], [1, 0]),
        rot: [0, TAU],
        spin: [-2.0, 2.0],
        color: wispColor,
        alphaOver: fall(0.35),
        glow: 0,
      });
    }
  }

  // Subtle atmospheric light following the flock's passage.
  fx.light({
    name: 'airTrails',
    at: leadStart,
    dur: leadFly + 0.20,
    pos: [0, 0],
    color: 'accent',
    intensity: keys([0, 0], [0.25, 0.72 * k], [0.75, 0.52 * k], [1, 0]),
    radius: Math.max(2.2, span * 0.55),
  });

  // ---- 5. Loose feathers shed behind the flock as it sweeps across, fluttering down under real gravity.
  const featherWaves: readonly (readonly [number, number])[] = [
    [0.28, -0.26],
    [0.54, 0.0],
    [0.82, 0.24],
  ];
  const totalFeathers = calm ? Math.ceil(featherCount * 0.4) : featherCount;
  for (let w = 0; w < featherWaves.length; w += 1) {
    const entry = featherWaves[w];
    if (entry) {
      const share = Math.floor(totalFeathers / featherWaves.length) + (w < totalFeathers % featherWaves.length ? 1 : 0);
      fx.sprites({
        name: 'feathers',
        sprite: 'shard',
        at: entry[0],
        emit: 0.22,
        count: share,
        life: [0.38, 0.64],
        from: { shape: 'disc', r: 0.55 + 0.35 * arcH, at: [entry[1] * span, 0.08 * arcH] },
        dir: Math.PI + 0.25,
        spread: 1.05,
        speed: calm ? [0.25, 0.75] : [0.55, 1.8],
        gravity: 2.8,
        drag: 1.7,
        wobble: { amp: calm ? 0.14 : 0.34, freq: calm ? 3.5 : 7.5 },
        size: [0.052 * (0.7 + 0.42 * bSize), 0.088 * (0.7 + 0.42 * bSize)],
        aspect: [2.2, 3.3],
        sizeOver: keys([0, 0.55], [0.18, 1], [0.78, 0.88], [1, 0]),
        rot: [0, TAU],
        spin: [-4.2, 4.2],
        color: ['primary', 'secondary', 'accent'],
        alphaOver: fall(0.48),
        glow: soft ? 0.20 : 0,
      });
    }
  }

  // ---- Sounds: brisk wingbeats and rushing dark air trails.
  fx.sound('whoosh', { at: 0.06, volume: 0.75, pitch: 1.06 });
  fx.sound('sweep', { at: 0.28, volume: 0.65, pitch: 0.80 });
  fx.sound('whoosh', { at: 0.56, volume: 0.52, pitch: 1.16 });
}

export default defineEffect({
  id: 'shadow.dark-bird-trails',
  title: 'Dark bird trails',
  category: 'shadow',
  use: 'A dark flock swoops across the sky leaving long smoky air trails behind each wingbeat; play it at the centre of a flight path for a dark dash, summon, ambush or eerie passage.',
  find: {
    en: [
      'birds leaving dark air trails',
      'dark bird trails',
      'shadow birds',
      'crows flying with dark trails',
      'raven flock trails',
      'dark air trails',
      'flying dark birds',
      'shadow flock swoop',
      'smoke trail birds',
      'ink trail birds',
    ],
    zh: [
      '黑雾尾迹飞鸟',
      '暗影飞鸟尾迹',
      '黑气轨迹鸟群',
      '乌鸦暗影拖尾',
      '飞鸟暗黑气流',
      '暗影鸟群掠过',
    ],
  },
  events: ['dash', 'spell.cast', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 4.7,
  elemental: true,
  kind: 'trail',
  objects: ['birds'],
  params: {
    birds: { default: 4, min: 2, max: 5, about: 'Number of flying birds in the flock; rounded to a whole number.' },
    flightSpan: { default: 4.4, min: 2.8, max: 6.2, about: 'Horizontal distance the flock crosses from entry to exit, in units.' },
    arcHeight: { default: 0.62, min: 0.15, max: 1.25, about: 'Vertical wave amplitude of the swooping flight curves, in units.' },
    birdSize: { default: 0.78, min: 0.48, max: 1.08, about: 'Half-size of each bird silhouette, in units.' },
    flapRate: { default: 3.5, min: 1.5, max: 6, about: 'Wingbeats each bird completes during its flight across the frame.' },
    trailLength: { default: 0.54, min: 0.24, max: 0.78, about: 'Fraction of the flight path the dark air trail lingers behind each bird.' },
    trailWidth: { default: 0.28, min: 0.14, max: 0.44, about: 'Width of the main dark smoky air ribbon behind each bird, in units.' },
    feathers: { default: 16, min: 0, max: 32, about: 'Number of shed feathers fluttering off the beating wings; 0 for none.' },
  },
  variants: {
    ravenStorm: {
      about: 'A dense midnight murder of five dark ravens carving broad, turbulent ink wakes through the air.',
      colors: ['#5a6bff', '#1c1836', '#b86bff'],
      params: { birds: 5, flightSpan: 5.4, arcHeight: 0.92, trailWidth: 0.38, trailLength: 0.72, feathers: 28, flapRate: 4.5 },
    },
    emberSwallows: {
      about: 'Three swift glowing birds darting along a sharp high arc with narrow luminous slipstreams.',
      colors: ['#ff8822', '#7a1919', '#ffe066'],
      params: { birds: 3, flightSpan: 5.0, arcHeight: 1.1, birdSize: 0.56, flapRate: 5.5, trailWidth: 0.18, trailLength: 0.62, feathers: 20 },
      parts: { vortexLines: { blend: 'add' } },
    },
    inkSwifts: {
      about: 'A quiet, minimalist pair of dark birds gliding cleanly with long ribbon trails and no loose feathers.',
      colors: ['#3d4a66', '#181c2b', '#88a8cc'],
      params: { birds: 2, flightSpan: 4.8, arcHeight: 0.28, birdSize: 0.84, flapRate: 2.0, trailWidth: 0.30, trailLength: 0.75, feathers: 0 },
      parts: { trailWisps: { off: true } },
    },
    turbineMist: {
      about: 'Two pale turbine wakes twist through drifting banks of blue-grey mist.',
      colors: ['#9abaca', '#7096ac', '#d0e7ee'],
      speed: 0.78,
      density: 2,
      params: { birds: 2, flightSpan: 5.2, arcHeight: 0.2, birdSize: 1.08, flapRate: 4.6, trailWidth: 0.44, trailLength: 0.78, feathers: 0 },
      parts: {
        birds: { off: true },
        airTrails: { colors: ['#84adbf', '#557387', '#e2f6fc'], size: 1.25 },
        vortexLines: { size: 2 },
        trailWisps: { colors: ['#bbd6e3', '#789aaf', '#e2f4ff'], size: 3.5 },
      },
    },
    mistLight: {
      about: 'Twin cyan trails glow through drifting banks of violet mist.',
      colors: ['#55faff', '#239bff', '#ebffff'],
      glow: 1.8,
      speed: 0.82,
      density: 1.6,
      params: { birds: 2, flightSpan: 5.4, arcHeight: 0.58, birdSize: 0.48, flapRate: 1.5, trailWidth: 0.4, trailLength: 0.76, feathers: 0 },
      parts: {
        birds: { off: true },
        airTrails: { colors: ['#38cfff', '#176ed8', '#67ddff'], size: 0.95, blend: 'add' },
        vortexLines: { size: 2.1, blend: 'add' },
        trailWisps: { colors: ['#827cb1', '#48547e', '#b4cbe6'], size: 4.6 },
      },
    },
    zigzagFlight: {
      about: 'Two birds sweep across the sky with a zigzag arc of cyan light trailing each wingtip.',
      colors: ['#00c6f5', '#2062cf', '#2876ff'],
      glow: 1.55,
      params: { birds: 2, flightSpan: 4.6, arcHeight: 0.75, birdSize: 0.72, flapRate: 6, trailWidth: 0.42, trailLength: 0.78, feathers: 0 },
      parts: {
        birds: { colors: ['#a4f4ff', '#478bff', '#e4ffff'] },
        airTrails: { off: true },
        trailWisps: { off: true },
        vortexLines: { size: 2.1 },
      },
    },
    snowScatter: {
      about: 'Five shadow birds sweep low and scatter powdery snow in their wake.',
      colors: ['#f9fdff', '#a8d1ed', '#e2f6ff'],
      speed: 0.86,
      intensity: 1.25,
      density: 2,
      glow: 0.25,
      params: { birds: 5, flightSpan: 4.8, arcHeight: 0.48, birdSize: 0.64, flapRate: 4.2, trailWidth: 0.38, feathers: 32 },
      parts: {
        birds: { colors: ['#526984', '#142137', '#9fbcd6'] },
        airTrails: { off: true },
        vortexLines: { off: true },
        trailWisps: { colors: ['#fcfeff', '#c7e4fa', '#91b8da'], size: 0.9 },
        feathers: { size: 0.86 },
      },
    },
    stackedWingbeats: {
      about: 'Three birds fly in a tight stack as pale wing edges flicker against dark plumage.',
      colors: ['#61dcff', '#30206a', '#fffac8'],
      speed: 1.24,
      scale: 1.35,
      params: { birds: 3, flightSpan: 2.8, arcHeight: 0.15, birdSize: 0.91, flapRate: 6, trailWidth: 0.18, feathers: 0 },
      parts: {
        birds: { colors: ['#61dcff', '#30206a', '#fffac8'] },
        airTrails: { off: true },
        vortexLines: { off: true },
        trailWisps: { colors: ['#6da9ed', '#6965bc', '#91edff'], size: 0.85 },
      },
    },
    phantomFlock: {
      about: 'A slow, eerie spectral flock of large birds trailing wide pale-edged vapour ribbons.',
      colors: ['#38e8c8', '#144c59', '#b2fff0'],
      speed: 0.72,
      params: { birds: 5, birdSize: 0.86, arcHeight: 0.48, flapRate: 2.2, trailWidth: 0.36, trailLength: 0.68, feathers: 10 },
    },
    twistingDive: {
      about: 'A flock of dark birds twists and plunges downward on long smoky wakes behind each wingbeat.',
      colors: ['#8b9bd4', '#161a2c', '#dfe6ff'],
      speed: 0.86,
      spin: 0.55,
      parts: {
        airTrails: { rotation: -1.5707963267948966 },
        vortexLines: { rotation: -1.5707963267948966 },
        birds: { rotation: -1.5707963267948966 },
        trailWisps: { rotation: -1.5707963267948966 },
        feathers: { rotation: -1.5707963267948966 },
      },
      params: { birds: 5, flightSpan: 5.0, arcHeight: 1.15, birdSize: 0.78, flapRate: 4.8, trailWidth: 0.38, trailLength: 0.76, feathers: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
