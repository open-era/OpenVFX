import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bannerMedal, winnerBanner, wreathHoop } from '../../shapes/winner-banner-ring.ts';

type Params =
  | 'ringRadius'
  | 'tilt'
  | 'count'
  | 'size'
  | 'length'
  | 'swirl'
  | 'fall'
  | 'tumble'
  | 'bannerWidth'
  | 'sparkles';

const DURATION = 2.35;
// Centre height of the banner and its confetti wreath above the winner's feet at the origin.
const RING_Y = 1.22;
// The hoop draws its band at 0.72 of the quad's half-size, leaving room for its glow inside the quad.
const HOOP_FILL = 0.72;
const STATIONS = 10;

const CUTS = [
  { name: 'strips', color: 'primary', fraction: 0.42, aspect: 1, weight: 0.92, life: 1.72, fall: 0.84, offset: 0 },
  { name: 'chips', color: 'secondary', fraction: 0.33, aspect: 0.62, weight: 1.14, life: 1.62, fall: 1.12, offset: 1 / 3 },
  { name: 'foil', color: 'accent', fraction: 0.25, aspect: 0.9, weight: 0.86, life: 1.67, fall: 1, offset: 2 / 3 },
] as const;

function make(fx: Fx<Params>, calm: boolean): void {
  const { ringRadius, tilt, count, size, length, swirl, fall, tumble, bannerWidth, sparkles } = fx.p as Record<Params, number>;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.angle();
  const rollSign = fx.rand.sign();

  const R = ringRadius * k;
  const ry = R * Math.cos(tilt);
  const rz = R * Math.sin(tilt);
  const hoopQuad = R / HOOP_FILL;
  const quadX = (bannerWidth * 0.5) / 0.965;
  const quadY = bannerWidth * 0.32;
  const medQuad = (bannerWidth * 0.2) / 0.735;

  // ---- timing
  const openDur = calm ? 0.24 : 0.4;
  const closeStart = D - 0.46;
  const closeDur = 0.36;
  const openAt = (u: number): number => ease.outCubic(clamp01((u * D - 0.03) / openDur));
  const closeAt = (u: number): number => ease.inOut(clamp01((u * D - closeStart) / closeDur));
  const openCurve = (u: number): number => openAt(u);
  const bannerPop = (u: number): number => {
    const t = u * D;
    const p = calm ? ease.outCubic(clamp01(t / 0.2)) : ease.outBack(clamp01(t / 0.34));
    return (0.88 + 0.12 * p) * (1 - closeAt(u));
  };
  const bannerTall = (u: number): number => 0.35 + 0.65 * openAt(u);
  const medalPop = (u: number): number => {
    const t = u * D;
    const p = calm ? ease.outCubic(clamp01((t - 0.05) / 0.22)) : ease.outBack(clamp01((t - 0.06) / 0.34));
    return Math.max(0, p) * (1 - closeAt(u));
  };
  const growDur = calm ? 0.26 : 0.46;
  const hoopExitStart = D - 0.4;
  const hoopExitDur = 0.32;
  const hoopScale = (u: number): number => {
    const t = u * D;
    const g = ease.outCubic(clamp01((t - 0.04) / growDur));
    const ex = ease.inOut(clamp01((t - hoopExitStart) / hoopExitDur));
    return g * (1 - ex);
  };

  // ---- 1. Golden floor ring under the winner: a pool of light where they stand.
  const floorSize = 1.0 * Math.min(1.25, k);
  const floorAlpha = keys([0, 0], [0.1, 0.92], [0.52, 0.55], [1, 0]);
  if (flat) {
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', at: 0.02, dur: 1.5, pos: [0, 0], size: floorSize,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: keys([0, 0.17], [0.34, 0.11], [1, 0]) },
    });
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', at: 0.38, dur: 1.1, pos: [0, 0], size: floorSize * 1.12,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.2, 0.9, ease.outCubic), width: keys([0, 0.13], [0.38, 0.08], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', at: 0.02, dur: 1.5, pos: [0, 0], size: floorSize,
      color: 'primary', color2: 'core', glow: 0.72, alpha: floorAlpha,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.15, 0.03, ease.out), bloom: 0.82 },
    });
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', at: 0.38, dur: 1.1, pos: [0, 0], size: floorSize * 1.12,
      color: 'accent', color2: 'core', glow: 0.7, alpha: keys([0, 0], [0.12, 0.8], [0.5, 0.45], [1, 0]),
      p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.12, 0.025, ease.out), bloom: 0.8 },
    });
  }

  // ---- 2. Tinsel hoop: a twisted gold ring standing around the banner in tilted perspective.
  fx.shape(wreathHoop, {
    name: 'hoop', dur: D, pos: [0, RING_Y], size: u => hoopQuad * hoopScale(u),
    color: 'gold', color2: 'secondary', color3: 'accent', glow: soft ? 0.35 : 0,
    p: {
      squash: Math.max(0.25, Math.cos(tilt)),
      spin: (u: number) => phase + (calm ? 1.4 : 7) * u * D * rollSign,
      thick: 0.085,
      bands: 9,
      radius: HOOP_FILL,
    },
  });

  // ---- 3. Winner banner: cloth rolled open from the middle, swaying in the air.
  fx.shape(winnerBanner, {
    name: 'banner', dur: D, pos: [0, RING_Y],
    size: [u => quadX * bannerPop(u), u => quadY * bannerPop(u) * bannerTall(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0,
    p: {
      open: openCurve,
      wave: (u: number) => phase + (calm ? 0.9 : 4.8) * u * D,
      amp: calm ? 0.024 : 0.095,
      folds: 5,
      notch: 0.2,
      trim: 0.052,
    },
  });

  // ---- 4. Pleated rosette medallion seated on the banner's middle.
  fx.shape(bannerMedal, {
    name: 'banner', dur: D, pos: [0, RING_Y], size: u => medQuad * medalPop(u),
    color: 'gold', color2: 'secondary', color3: 'accent', glow: soft ? 0.22 : 0,
    p: {
      star: 0.52,
      pleats: 16,
      spin: (u: number) => phase + (calm ? 0.8 : 4.6) * u * D * rollSign,
      rim: 0.36,
      core: 0.66,
    },
  });

  // ---- 5. Confetti wreath: paper and foil pieces launched from 3D stations around the tilted ring,
  // swirling along it and drifting down around the banner.
  const drag = 2.5;
  const speedK = (calm ? 0.56 : 1) * k;
  for (const cut of CUTS) {
    const w = size * cut.weight;
    for (let sector = 0; sector < STATIONS; sector++) {
      const a0 = phase + (sector + cut.offset) * TAU / STATIONS;
      const sx = R * Math.cos(a0);
      const sy = ry * Math.sin(a0);
      const sz = rz * Math.sin(a0);
      const radial = Math.atan2(sy, sx);
      const at = 0.1 + sector * 0.011 + cut.offset * 0.028;
      fx.sprites({
        name: 'confetti', sprite: 'square', color: cut.color, at,
        count: (count * cut.fraction * fx.intensity) / STATIONS, emit: calm ? 0.05 : 0.07,
        from: { shape: 'disc', at: [sx, RING_Y + sy], r: 0.13 * R },
        flight: { from3d: { shape: 'sphere', at: [sx, RING_Y + sy, sz], r: 0.12 * R }, tilt: Math.asin(Math.sin(tilt) * Math.sin(a0)) },
        dir: radial + swirl * (calm ? 0.45 : 1),
        spread: 0.85,
        speed: [1.05 * speedK, 2.55 * speedK], drag,
        gravity: fall * cut.fall,
        life: [(calm ? 0.95 : 1) * cut.life * 0.76, (calm ? 0.95 : 1) * cut.life],
        size: [w * 0.78, w * 1.16],
        sizeOver: keys([0, 0], [0.1, 1], [0.74, 1], [0.88, 0.7], [1, 0]),
        aspect: [0.86 * cut.aspect * length, 1.14 * cut.aspect * length],
        rot: [0, TAU],
        spin: [(calm ? 1.2 : 4.5) * rollSign * tumble, (calm ? 1.8 : 4.5) * (rollSign + 0.9) * tumble],
        wobble: { amp: calm ? 0.012 : 0.045, freq: 2.4 },
        glow: cut.name === 'foil' ? 0.34 : 0.06,
        each(p) {
          // Turn each scrap edge-on without shortening it along its fold.
          const ph = p.r[0] * TAU + (4.5 + p.r[1] * 4) * p.age * tumble * (calm ? 0.25 : 1);
          const face = calm ? 0.72 + 0.28 * Math.abs(Math.cos(ph)) : 0.26 + 0.74 * Math.abs(Math.cos(ph));
          p.size *= face;
          p.aspect /= face;
          p.rot += (calm ? 0.1 : 0.42) * Math.sin(ph * 0.7);
        },
      });
    }
  }

  // ---- 6. Star glints twinkling around the wreath.
  const sparkCount = Math.round(sparkles * fx.intensity);
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparkles', sprite: 'flare', count: sparkCount, at: 0.22, emit: calm ? 0.6 : 0.95,
      from: { shape: 'ring', r: R * 0.94, at: [0, RING_Y] }, depth: 0.5,
      life: [0.36, 0.68], speed: [0.08, calm ? 0.3 : 0.6], gravity: -0.35, drag: 1.8,
      size: [0.085, 0.19],
      sizeOver: u => Math.pow(Math.sin(Math.PI * clamp01(u)), 1.2),
      rot: [0, 1.5], spin: calm ? [0, 0] : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // ---- 7. Warm point light at the banner.
  fx.light({
    name: 'light', at: 0.06, dur: D - 0.16, pos: [0, RING_Y], color: 'gold',
    intensity: keys([0, 0.22], [0.12, 1.15], [0.5, 1.32], [0.84, 0.62], [1, 0]),
    radius: bannerWidth * 1.32,
  });

  fx.feel({ at: 0.14, shake: 0.06, zoom: 0.016 });
  fx.sound('pop', { at: 0.1, volume: 0.6 });
  fx.sound('chime', { at: 0.2, volume: 0.72, pitch: 1.06 });
  fx.sound('sparkle', { at: 0.36, volume: 0.5 });
}

export default defineEffect({
  id: 'celebration.winner-banner-ring',
  title: 'Winner banner with confetti ring',
  category: 'celebration',
  use: 'Play at a winner\'s feet when a round or match is won: a swallowtail banner unfurls overhead inside a tilted wreath of tumbling confetti and a golden hoop, above a floor ring.',
  find: {
    en: [
      'winner banner with confetti ring',
      'victory banner and confetti wreath',
      'champion ribbon banner with paper ring',
      'match win banner celebration',
      'prize banner circled by confetti',
    ],
    zh: ['冠军横幅与彩纸环', '胜利横幅加彩纸花环', '冠军彩带横幅', '获胜横幅与彩屑环', '胜利庆祝横幅'],
  },
  events: ['victory', 'level.complete', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.5],
  extent: 3.5,
  extentMax: 3.95,
  kind: 'rings',
  objects: ['banner'],
  params: {
    ringRadius: { default: 1.9, min: 1.45, max: 2.35, about: 'Radius in units of the tilted confetti ring and its hoop around the banner.' },
    tilt: { default: 0.5, min: 0.1, max: 1.05, about: 'Angle in radians the ring is tipped out of the viewing plane.' },
    count: { default: 120, min: 60, max: 200, about: 'Number of paper and foil confetti pieces launched around the ring.' },
    size: { default: 0.085, min: 0.062, max: 0.12, about: 'Half-width of a face-on confetti scrap in units.' },
    length: { default: 1.9, min: 1.25, max: 2.9, about: 'Length of the long paper strips relative to their width.' },
    swirl: { default: 0.72, min: 0, max: 1.4, about: 'How far around the ring the confetti streams before fanning out, in radians; 0 for a straight radial burst.' },
    fall: { default: 3.2, min: 1.4, max: 5.2, about: 'Downward pull on the falling confetti in units per second squared.' },
    tumble: { default: 1, min: 0.3, max: 1.7, about: 'Rate at which the scraps spin and show their narrow edges.' },
    bannerWidth: { default: 2.95, min: 2.3, max: 3.45, about: 'Full width of the swallowtail banner in units.' },
    sparkles: { default: 16, min: 0, max: 32, about: 'Number of star glints twinkling around the ring; 0 for none.' },
  },
  variants: {
    goldRush: {
      about: 'A grander gold victory: a wider, denser wreath of foil scraps around a broader banner.',
      colors: ['#ffc63d', '#8a4208', '#fff2a8'], speed: 1.08,
      params: { ringRadius: 2.2, count: 176, size: 0.1, fall: 4.2, bannerWidth: 3.25 },
    },
    championBlue: {
      about: 'A cool silver-blue champion wreath tipped flatter to the viewer with faster tumbling scraps.',
      colors: ['#356bff', '#0d1b52', '#cfe6ff'],
      params: { ringRadius: 1.62, tilt: 0.26, tumble: 1.45, swirl: 1.15, count: 104 },
    },
    quietPodium: {
      about: 'A small, slow, restrained award with a thin wreath, a gentle fall and no floor ring.',
      speed: 0.86,
      params: { count: 62, ringRadius: 1.5, fall: 1.8, swirl: 0.28, sparkles: 6 },
      parts: { floorRing: { off: true } },
    },
    partyPink: {
      about: 'A quick bright party burst in pink with chunky paper chips and a strongly tipped ring.',
      colors: ['#ff4f9a', '#6a0f4a', '#ffe07a'], scale: 0.86, speed: 1.28,
      params: { count: 92, ringRadius: 1.55, tilt: 0.85, swirl: 1.2, fall: 2.5, size: 0.072 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
