import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { burst, glow, ring, screenTint } from '../../shapes/basic.ts';
import { scorchDisc, skyColumn, targetReticle } from '../../shapes/sky-beam.ts';

type Param = 'width' | 'warning' | 'hold' | 'height' | 'blast' | 'debris' | 'dust' | 'scorch';

const UP = Math.PI / 2;

/** Hot blast puffs shine as fire at birth and turn into solid dust as they roll outward. */
const cooling = (p: Particle): void => {
  p.glow *= (1 - p.u) * (1 - p.u);
};

/**
 * Shared builder for both normal and reduced-motion (`calm`) plays.
 * Calm mode keeps the targeting ring, steady sky column, ground ring, gentle debris and cooling scorch while
 * removing camera shake, zoom punch, screen flash, starburst spikes and rapid column surging.
 */
function strike(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const solid = fx.look.solid > 0 ? 1 : 0;
  const soft = fx.look.edge > 0.2;

  const W = fx.p.width * k;
  const H = fx.p.height;
  const B = fx.p.blast * k;
  const S = fx.p.scorch * k;

  // Timeline: warning (0 .. impact) -> full slam & hold (impact .. narrowAt) -> narrow to hairline (narrowAt .. beamEnd)
  // -> cooling scorch finishes cleanly before fx.duration (2.5 s).
  const impact = fx.p.warning;
  const hold = fx.p.hold;
  const narrow = 0.24;
  const beamEnd = Math.min(fx.duration - 0.14, impact + hold + narrow);
  const beamDur = Math.max(0.25, beamEnd - impact);
  const coolEnd = Math.min(fx.duration - 0.06, Math.max(beamEnd + 0.18, impact + hold + 1.18));
  const coolDur = Math.max(0.35, coolEnd - impact);
  const rem = Math.max(0.35, fx.duration - impact - 0.08);

  // Quad layout for the vertical sky column, leaving generous padding below (0, 0) and on both sides for the halo.
  const padBot = W * 1.2 + 0.55;
  const padTop = 0.35;
  const hh = (H + padBot + padTop) * 0.5;
  const midY = (H + padTop - padBot) * 0.5;
  const baseUv = -midY / hh;
  const hw = W * 2.55 + 0.7;
  const colW = W / hw;
  // Hairline width stays readable in pixel and toon themes as well as neon.
  const hairW = Math.max(0.022, Math.min(0.055, (0.045 * fx.look.chunk) / hw));

  // ---- 1. Targeting warning phase (0 .. impact): shrinking ground reticle and descending hairline of light.
  const retSize = Math.max(W * 1.9, B * 0.72) * 1.25;
  const retStart = 0.78;
  const retEnd = Math.max(0.2, Math.min(0.46, (W * 0.92) / retSize));
  const retW = 0.068 * Math.sqrt(fx.look.chunk);
  fx.shape(targetReticle, {
    name: 'reticle', space: 'ground', dur: impact, size: retSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.85,
    alpha: keys([0, 0.82], [0.1, 1], [0.92, 1], [1, 0]),
    p: {
      radius: ramp(retStart, retEnd, ease.inOut),
      width: keys([0, retW * 0.88], [0.65, retW], [0.94, retW * 1.28], [1, 0]),
      ticks: ramp(0.24, 0.14, ease.out),
      spin: calm ? 0 : ramp(0, 0.25, ease.outCubic),
      dot: keys([0, 0.045], [0.35, 0.07], [0.9, 0.105], [1, 0]),
      solid,
    },
  });

  // Dropping hairline of light from the sky onto the target spot.
  fx.shape(skyColumn, {
    name: 'beam', dur: impact, pos: [0, midY], size: [hw, hh],
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.9,
    alpha: keys([0, 0.65], [0.15, 0.95], [0.95, 1], [1, 0]),
    p: {
      width: keys([0, hairW * 0.85], [0.45, hairW * 1.05], [0.88, hairW * 1.5], [1, hairW * 1.9]),
      core: 0.5,
      reach: (u) => Math.min(1, 0.22 + 0.78 * ease.outCubic(Math.min(1, u / 0.45))),
      base: baseUv,
      pulse: calm ? 0 : 0.3,
      flow: calm ? 0 : ramp(0, 2.2),
      flare: keys([0, 0], [0.35, 0], [0.58, 0.48], [1, 0.8]),
      solid,
    },
  });

  // ---- 2. Scorched ground disc: starts glowing molten at impact, cools cleanly to zero by 2.5 s.
  const scorchQuad = S * 1.32;
  fx.shape(scorchDisc, {
    name: 'scorch', space: 'ground', at: impact, dur: coolDur, size: scorchQuad,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.65,
    p: {
      radius: keys([0, 0.22], [0.08, 0.72], [1, 0.72]),
      heat: keys([0, 1], [Math.min(0.42, hold / coolDur), 0.9], [0.65, 0.3], [0.85, 0.04], [1, 0]),
      life: keys([0, 0.3], [0.06, 1], [0.64, 1], [0.91, 0], [1, 0]),
      solid,
    },
  });

  // ---- 3. Full orbital beam slam, hold and narrow-to-line fadeout.
  const slamU = Math.min(0.14, 0.075 / beamDur);
  const holdEndU = Math.min(0.84, hold / beamDur);
  const thinU = Math.min(0.95, holdEndU + (1 - holdEndU) * 0.78);
  fx.shape(skyColumn, {
    name: 'beam', at: impact, dur: beamDur, pos: [0, midY], size: [hw, hh],
    color: 'core', color2: 'primary', color3: 'secondary', glow: 1,
    alpha: keys([0, 1], [thinU, 1], [1, 0]),
    p: {
      width: (u) => {
        if (u < slamU) return colW * (0.28 + 0.84 * ease.outExpo(u / slamU));
        if (u < slamU + 0.08) return colW * (1.12 - 0.12 * ease.out((u - slamU) / 0.08));
        if (u < holdEndU) return colW * (calm ? 1 : 1 + 0.045 * Math.sin(((u - slamU) / Math.max(0.05, holdEndU - slamU)) * Math.PI * 5));
        const t = Math.min(1, (u - holdEndU) / Math.max(0.02, 1 - holdEndU));
        return colW * (1 - ease.in(t));
      },
      core: keys([0, 0.56], [holdEndU, 0.48], [1, 0.3]),
      reach: calm ? 1 : (u) => Math.min(1, ease.outExpo(u / Math.max(0.02, slamU))),
      base: baseUv,
      pulse: calm ? 0 : keys([0, 0.85], [holdEndU, 0.65], [1, 0.15]),
      flow: calm ? 0 : ramp(0, 6.5 * beamDur),
      flare: keys([0, 1.1], [holdEndU, 0.95], [thinU, 0.25], [1, 0]),
      solid,
    },
  });

  // ---- 4. Ground impact blast: flash, shockwave rings, ground fire glow.
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'blast', at: impact, dur: 0.08, flash: true, color: 'light',
      alpha: keys([0, 0.28], [0.3, 0.14], [1, 0]),
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'blast', at: impact, dur: 0.18, pos: [0, 0.12],
      size: ramp(W * 1.15, Math.min(B * 0.95, W * 2.5), ease.outExpo),
      rot: fx.rand.angle(), color: 'primary', color2: 'core', alpha: fall(0.35), glow: 0.95,
      p: { spikes: 10, sharp: 1.9, inner: ramp(0.4, 0.16), jitter: 0.45 },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'blast', space: 'ground', at: impact, dur: Math.min(hold + 0.45, rem),
      size: ramp(W * 1.35, B * 0.88, ease.outCubic), color: 'primary', color2: 'core',
      alpha: calm ? keys([0, 0.5], [0.25, 0.34], [1, 0]) : keys([0, 0.82], [0.25, 0.5], [1, 0]),
      glow: 1, p: { power: 1.75 },
    });
  }
  const ringChunk = Math.sqrt(fx.look.chunk);
  // Primary ground ring of fire blasting outward along the floor.
  fx.shape(ring, {
    name: 'blast', space: 'ground', at: impact, dur: Math.min(calm ? 0.65 : 0.52, rem),
    size: B * 1.26, color: 'primary', color2: 'core', glow: 0.95,
    alpha: calm ? keys([0, 0], [0.18, 0.76], [1, 0]) : fall(0.32, ease.out),
    p: {
      radius: ramp(0.18, 0.78, ease.outCubic),
      width: ramp(0.22 * ringChunk, 0.055 * ringChunk, ease.out),
      bloom: 0.9,
    },
  });
  // Secondary shockwave ring right behind the fire wave.
  fx.shape(ring, {
    name: 'blast', space: 'ground', at: impact + 0.09, dur: Math.min(calm ? 0.6 : 0.48, rem - 0.09),
    size: B * 1.18, color: 'secondary', color2: 'primary', glow: 0.8,
    alpha: keys([0, 0], [0.16, 0.82], [1, 0]),
    p: {
      radius: ramp(0.22, 0.76, ease.outCubic),
      width: ramp(0.14 * ringChunk, 0.045 * ringChunk, ease.out),
      bloom: 0.7,
    },
  });
  // Fast fiery ground streaks racing radially outward along the floor with the shockwave.
  fx.sprites({
    name: 'blast', space: 'ground', sprite: 'spark', at: impact, count: (calm ? 8 : 16) * n,
    emit: 0.06, life: [0.24, Math.min(0.46, rem * 0.6)],
    from: { shape: 'ring', r: Math.max(0.4, W * 0.95) },
    speed: calm ? [B * 1.4, B * 2.4] : [B * 2.4, B * 4.2],
    drag: 3.2, size: [0.075, 0.12], aspect: [2.6, 4.4],
    sizeOver: fall(0.35), alphaOver: fall(0.45),
    color: ['core', 'primary', 'secondary'], glow: 1,
  });

  // ---- 5. Ground ring of fire and dust rolling outward along the floor.
  if (fx.p.dust >= 1) {
    const dustLifeMax = Math.min(0.95, rem * 0.78);
    const dustLifeMin = Math.min(0.45, dustLifeMax * 0.58);
    const puffScale = Math.min(1.45, Math.max(0.7, B / 2.4)) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'dust', space: 'ground', sprite: 'puff', at: impact, count: fx.p.dust * n,
      emit: calm ? 0.16 : 0.09, life: [dustLifeMin, dustLifeMax],
      from: { shape: 'ring', r: Math.max(0.45, W * 1.05) },
      speed: calm ? [B * 1.1, B * 1.9] : [B * 1.9, B * 3.1],
      drag: calm ? 2.6 : 3.0,
      size: [0.38 * puffScale, 0.62 * puffScale],
      sizeOver: keys([0, 0.5], [0.22, 1.2], [0.76, 1.3], [1, 0.15]),
      rot: [0, 6.28], spin: [-1.6, 1.6],
      color: ['core', 'primary', 'secondary', 'dark'],
      alphaOver: fade(0.06, 0.4),
      glow: 0.8, each: cooling,
    });
  }

  // ---- 6. Lifting debris (hot shards arcing upward and falling under real gravity) and rising thermal sparks.
  if (fx.p.debris >= 1) {
    const chunkCount = Math.max(1, fx.p.debris * 0.6 * n);
    const sparkCount = Math.max(1, fx.p.debris * 0.75 * n);
    const debLifeMax = Math.min(1.08, rem * 0.82);
    const debLifeMin = Math.min(0.48, debLifeMax * 0.55);
    const emLifeMax = Math.min(1.15, rem * 0.86);
    const emLifeMin = Math.min(0.5, emLifeMax * 0.55);

    // Chunks lifted out of the ground around the column in 3D and pulled back down by real gravity.
    fx.sprites({
      name: 'debris', sprite: 'shard', at: impact, count: chunkCount,
      emit: Math.min(0.32, hold * 0.65), life: [debLifeMin, debLifeMax],
      from: { shape: 'box', w: W * 2.8, h: 0.4, at: [0, 0.18] },
      dir: UP, spread: calm ? 0.85 : 1.25,
      speed: calm ? [3.4, 6.2] : [5.6, 10.2],
      drag: calm ? 1.8 : 1.5, gravity: calm ? 6.8 : 10.5,
      size: [0.11, 0.2], aspect: [1.3, 2.1], rot: [0, 6.28], spin: [-7, 7],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.05, 0.28),
      color: ['core', 'primary', 'secondary'], glow: 0.9,
      depthOffset: (p) => (p.r[3] - 0.5) * (W * 2.4 + 1.4 * p.u),
    });

    // Hot thermal sparks and embers lifting upward alongside the blazing sky column (negative buoyant gravity).
    fx.sprites({
      name: 'debris', sprite: 'spark', at: impact + 0.03, count: sparkCount,
      emit: Math.min(hold * 0.95, rem * 0.48), life: [emLifeMin, emLifeMax],
      from: { shape: 'box', w: W * 2.6, h: 0.6, at: [0, 0.35] },
      dir: UP, spread: calm ? 0.4 : 0.65,
      speed: calm ? [2.4, 4.2] : [3.8, 6.8],
      drag: 1.0, gravity: calm ? -1.8 : -3.4,
      size: [0.075, 0.115], aspect: calm ? [2.0, 3.0] : [2.6, 4.6],
      sizeOver: bump(0.22), alphaOver: fade(0.06, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * (W * 2.2 + 0.8 * p.u),
    });
  }

  // ---- 7. Dynamic lighting, camera feel, impact signal and sound.
  fx.light({
    name: 'light', dur: impact, pos: [0, 0.5], color: 'primary',
    intensity: ramp(0.25, 1.35, ease.in), radius: 3.5 + B * 0.8,
  });
  fx.light({
    name: 'light', at: impact, dur: coolDur, pos: [0, 1.2], color: 'primary',
    intensity: keys([0, calm ? 1.8 : 3.2], [Math.min(0.45, hold / coolDur), calm ? 1.5 : 2.5], [0.72, 0.8], [1, 0]),
    radius: 5.5 + B * 1.4,
  });

  fx.signal('impact', impact);
  fx.feel(calm ? { at: impact, hitstop: 50 } : { at: impact, shake: 0.65, hitstop: 55, zoom: 0.045 });
  if (!calm) {
    fx.feel({ at: impact + hold * 0.45, shake: 0.35 });
  }

  fx.sound('charge', { pitch: 0.95, volume: 0.7 });
  fx.sound('explosion', { at: impact, pitch: 0.82, volume: 1 });
  fx.sound('thunder', { at: impact + 0.05, pitch: 0.85, volume: 0.85 });
  fx.sound('whoosh', { at: impact + hold, pitch: 1.25, volume: 0.45 });
}

export default defineEffect({
  id: 'beam.sky-beam',
  title: 'Orbital strike',
  category: 'beam',
  kind: 'lightcast',
  objects: [],
  use: 'An orbital beam locks onto a target on the ground, slams down as a wide vertical column with a fiery blast ring, and leaves a cooling scorch. Play it at the ground strike point.',
  find: {
    en: ['orbital strike', 'sky beam', 'satellite laser', 'sky pillar', 'orbital laser', 'pillar of light', 'beam from sky', 'ion cannon'],
    zh: ['轨道打击', '天基激光', '光柱', '天空光束', '轨道炮', '星际打击'],
  },
  events: ['explode.large'],
  timing: 'once',
  duration: 2.5,
  // Origin (0, 0) is the strike spot on the ground; the beam climbs high above it while the ground blast spreads below.
  extent: 4.7,
  center: [0, 1.2],
  // At height 7.4, width 1.5 and blast 4, the beam top reaches y = 7.75 (6.55 above center) and the ground ring reaches y = -5.0 (6.2 below center).
  extentMax: 6.8,
  elemental: true,
  params: {
    width: { default: 0.75, min: 0.35, max: 1.5, about: 'Half-width of the main sky column in units; 0.75 draws a beam 1.5 units across.' },
    warning: { default: 0.6, min: 0.25, max: 1.0, about: 'Seconds the targeting ring shrinks and the hairline locks on before the full beam slams down.' },
    hold: { default: 0.6, min: 0.25, max: 0.9, about: 'Seconds the full column holds at peak width before narrowing to a line.' },
    height: { default: 5.4, min: 3.2, max: 7.4, about: 'How far above the ground spot the sky beam reaches, in units.' },
    blast: { default: 2.6, min: 1.3, max: 4.0, about: 'Radius of the expanding ground ring of fire and shockwave on impact, in units.' },
    debris: { default: 18, min: 0, max: 42, about: 'How many fiery shards and lifting sparks scatter upward from the strike zone; 0 for none.' },
    dust: { default: 16, min: 0, max: 36, about: 'How many fiery dust puffs roll outward in the ground blast ring; 0 for none.' },
    scorch: { default: 1.25, min: 0.5, max: 2.2, about: 'Radius of the glowing scorched crater disc left cooling on the ground, in units.' },
  },
  variants: {
    ionCannon: {
      about: 'A cold cyan orbital ion lance: tight surgical column with a crisp lock-on and no rolling dust clouds.',
      colors: ['#38e8ff', '#0057ff', '#d8faff'],
      params: { width: 0.45, warning: 0.45, blast: 1.9, dust: 0, scorch: 0.9 },
      parts: { dust: { off: true } },
    },
    solarFlare: {
      about: 'A massive golden solar pillar: wide blazing column, huge ground ring of fire and a broad molten scorch.',
      colors: ['#ffaa1d', '#b82500', '#fff0a6'],
      params: { width: 1.25, hold: 0.8, blast: 3.6, dust: 28, debris: 30, scorch: 1.9 },
      shake: 1.4,
    },
    voidBeam: {
      about: 'A dark violet cosmic strike: long ominous lock-on followed by a deep purple column and diamond debris.',
      colors: ['#9b4dff', '#2c0a5e', '#f0c8ff'],
      shapes: { spark: 'diamond', shard: 'diamond' },
      params: { warning: 0.9, hold: 0.75, width: 0.9, debris: 28, dust: 10 },
    },
    tactical: {
      about: 'A fast, compact precision strike: short warning, narrow column and small footprint for tight arenas.',
      scale: 0.65,
      params: { warning: 0.3, hold: 0.35, width: 0.5, blast: 1.6, debris: 10, dust: 8, scorch: 0.75 },
    },
    plasmaBarrage: {
      about: 'An acid-green plasma strike: volatile emerald beam with thick toxic ground clouds and heavy lifting debris.',
      colors: ['#6bff2b', '#136b1a', '#e8ff8c'],
      params: { width: 1.0, blast: 3.1, dust: 30, debris: 34, scorch: 1.6 },
    },
  },
  build(fx) {
    strike(fx, false);
  },
  reduced(fx) {
    strike(fx, true);
  },
});
