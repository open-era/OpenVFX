import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { constellationSeal } from '../../shapes/constellation-seal.ts';

type Param = 'stars' | 'hold' | 'radius' | 'starSize' | 'lineWidth' | 'drawTime' | 'seal' | 'dust';

// Total duration of the one-shot constellation: leaves a crisp empty frame at the end even in 12 fps pixel art.
const DURATION = 2.05;

interface StarChart {
  readonly pts: readonly Vec2[];
  readonly edges: readonly (readonly [number, number])[];
}

/**
 * Build a distinctive, non-tangled astronomical constellation around the origin from the play's seed (or oriented
 * toward fx.target when the game provides one). Strong radial contrast (0.28..0.94 R) plus an interior star-map
 * chord turns the points into a recognizable zodiac/skill-tree figure rather than a plain polygon.
 */
function buildChart(fx: Fx<Param>, count: number, radius: number): StarChart {
  const baseAngle = fx.target ? Math.atan2(fx.target[1], fx.target[0]) : fx.rand.angle();
  const motif = fx.rand.int(4);
  const sector = TAU / count;
  const pts: Vec2[] = [];

  for (let i = 0; i < count; i += 1) {
    const jitterA = fx.rand.range(-0.18, 0.18) * sector;
    const ang = baseAngle + i * sector + jitterA;
    let radFrac = 0.72;
    if (motif === 0) {
      // Hourglass / Orion silhouette: wide shoulders and feet, strongly pinched central waist.
      const s = Math.abs(Math.sin(i * sector));
      radFrac = lerp(0.92, 0.32, s * s) * fx.rand.range(0.88, 1.0);
    } else if (motif === 1) {
      // Celestial crown: bold alternating outer peaks and deep tucked valleys.
      radFrac = i % 2 === 0 ? fx.rand.range(0.8, 0.94) : fx.rand.range(0.32, 0.48);
    } else if (motif === 2) {
      // Winged swan / kite: sweeping wingtips, deep heart star on one side, long tail anchor.
      const wing = Math.cos(i * sector);
      radFrac = wing > 0.35 ? fx.rand.range(0.84, 0.95) : wing < -0.35 ? fx.rand.range(0.7, 0.88) : fx.rand.range(0.28, 0.44);
    } else {
      // Spiral dipper: climbs from an interior heart star out to a wide sweeping arc before closing back.
      const climb = i / Math.max(1, count - 1);
      radFrac = lerp(0.3, 0.93, ease.out(climb)) * fx.rand.range(0.88, 1.0);
    }
    const r = radius * radFrac;
    pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  }

  // Perimeter edges slide sequentially 0 -> 1 -> ... -> count-1 -> 0, plus one interior star-chart chord connecting
  // two keystone stars so the completed constellation reads unmistakably as an astronomical diagram / skill tree.
  const edges: (readonly [number, number])[] = [];
  for (let i = 0; i < count; i += 1) {
    edges.push([i, (i + 1) % count]);
  }
  const mid = Math.floor(count / 2);
  edges.push([0, mid]);
  return { pts, edges };
}

/** Smooth single-pulse bump peaking at `peakAt` over half-width `halfW`, in seconds. */
function resonance(t: number, peakAt: number, halfW: number): number {
  const x = Math.abs(t - peakAt) / Math.max(halfW, 1e-4);
  if (x >= 1) return 0;
  const c = 1 - x;
  return c * c * (3 - 2 * c);
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Param>, calm: boolean): void {
  const count = Math.round(fx.p.stars);
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const drawDur = fx.p.drawTime;
  const closeAt = drawDur;
  // Leave at least 0.28 s for the exit and 0.08 s of guaranteed empty margin before DURATION.
  const fadeStart = Math.min(closeAt + fx.p.hold, DURATION - 0.36);
  const fadeEnd = Math.min(fadeStart + 0.34, DURATION - 0.07);
  const fadeDur = Math.max(0.18, fadeEnd - fadeStart);

  // Soft-light themes get additive glow and smooth nebula mist; flat themes (toon, pixel) stay crisp and opaque and
  // exit by shrinking/thinning with glow 0 so they never leave grey ghosts or checkerboard dithers.
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const glowAmt = flat ? 0 : 0.92;
  const lineGlow = flat ? 0 : 0.85;
  const { pts, edges } = buildChart(fx, count, R);

  // ---- 1. Celestial star-map seal framing the constellation from outside (blooms when the figure closes).
  const sealStrength = fx.p.seal;
  if (sealStrength > 0.001) {
    const sealAt = calm ? 0.06 : Math.max(0.05, closeAt - 0.08);
    const sealDur = Math.max(0.25, fadeEnd - sealAt);
    const sealSize = R * (1.28 + 0.16 * sealStrength);
    // Keep flat ring wide enough during hold to stay solidly above pixel-art thickness cutoff, then thin cleanly out.
    const baseWidth = (pix ? 0.052 : flat ? 0.039 : 0.03) * (0.78 + 0.28 * sealStrength);
    const baseTick = (pix ? 0.1 : flat ? 0.088 : 0.084) * (0.78 + 0.28 * sealStrength);

    const sealEnv = (u: number): number => {
      const t = sealAt + u * sealDur;
      const inFrac = clamp01((t - sealAt) / (calm ? 0.24 : 0.15));
      const outFrac = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
      return ease.outCubic(inFrac) * outFrac;
    };
    const sealPulse = (u: number): number => {
      if (calm) return 0.2;
      const t = sealAt + u * sealDur;
      return resonance(t, closeAt + 0.05, 0.24);
    };

    fx.shape(constellationSeal, {
      name: 'seal',
      at: sealAt,
      dur: sealDur,
      size: (u) => {
        const t = sealAt + u * sealDur;
        const grow = calm ? 1 : 0.84 + 0.16 * ease.outBack(clamp01((t - sealAt) / 0.2));
        const shrink = flat && t > fadeStart ? 1 - 0.5 * ease.in(clamp01((t - fadeStart) / fadeDur)) : 1;
        return sealSize * grow * shrink;
      },
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : (u) => clamp01(sealEnv(u) * (0.76 + 0.24 * sealPulse(u))),
      glow: flat ? 0 : 0.72,
      p: {
        radius: 0.66,
        width: (u) => {
          const e = sealEnv(u);
          const p = sealPulse(u);
          return flat ? baseWidth * e * (1 + 0.28 * p) : baseWidth * (1 + 0.45 * p);
        },
        tick: (u) => {
          const e = sealEnv(u);
          const p = sealPulse(u);
          return flat ? baseTick * e * (1 + 0.25 * p) : baseTick * (0.9 + 0.35 * p);
        },
        pulse: sealPulse,
        rot: calm ? 0 : (u) => u * 0.3,
        soft: soft ? 1 : 0,
      },
    });
  }

  // ---- 2. Connecting constellation lines: consecutive fx.ribbon layers merge into one draw item!
  // Perimeter edges draw sequentially star-to-star; the interior star-map chord slides across as the loop closes.
  const segSpan = drawDur / count;
  const segSlide = Math.max(0.055, segSpan * 0.82);
  const wOuter = fx.p.lineWidth * (flat ? 1.85 : 1.75) * k;
  const wInner = fx.p.lineWidth * (flat ? 0.82 : 0.78) * k;

  for (let pass = 0; pass < 2; pass += 1) {
    const isCore = pass === 1;
    for (let eIdx = 0; eIdx < edges.length; eIdx += 1) {
      const [ia, ib] = edges[eIdx]!;
      const a = pts[ia]!;
      const b = pts[ib]!;
      const isChord = eIdx >= count;
      const baseW = (isCore ? wInner : wOuter) * (isChord ? 0.82 : 1);
      const startAt = calm ? 0.03 : isChord ? Math.max(0.05, closeAt - segSlide * 1.1) : 0.01 + eIdx * segSpan;
      const layerDur = Math.max(0.18, fadeEnd - startAt);
      const slideFrac = calm ? clamp01(0.24 / layerDur) : clamp01(segSlide / layerDur);

      const widthCurve = (u: number): number => {
        const t = startAt + u * layerDur;
        const boost = calm ? 1 : 1 + 0.5 * resonance(t, closeAt + 0.04, 0.22);
        const exit = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
        if (flat && exit < 0.22) return 0;
        const enter = calm ? ease.outCubic(clamp01(u / Math.max(slideFrac, 1e-4))) : 1;
        return baseW * boost * exit * enter;
      };

      const alphaCurve = flat
        ? 1
        : (u: number): number => {
            const t = startAt + u * layerDur;
            const exit = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
            const baseA = isCore ? 0.95 : 0.72;
            const boost = calm ? 0 : 0.25 * resonance(t, closeAt + 0.04, 0.22);
            return clamp01((baseA + boost) * exit);
          };

      fx.ribbon({
        name: 'lines',
        at: startAt,
        dur: layerDur,
        segments: 6,
        path: (s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)],
        tail: 0,
        head: calm ? 1 : (u) => ease.outCubic(clamp01(u / Math.max(slideFrac, 1e-4))),
        width: widthCurve,
        taper: () => 1,
        color: isCore ? (isChord ? ['accent', 'core', 'accent'] : ['primary', 'core', 'primary']) : isChord ? 'accent' : 'secondary',
        alpha: alphaCurve,
        glow: lineGlow,
      });
    }
  }

  // ---- 3. Constellation stars: appear one at a time at pts[0..count-1], glow once when closed, hold, shrink out.
  // Soft themes get luminous star beacons with a glowing core; flat themes stay crisp and jewelled rather than blobby.
  const chunkEase = fx.look.chunk > 1 ? fx.look.chunk ** 0.55 : 1;
  const baseStarSize = (soft ? fx.p.starSize * 1.3 : fx.p.starSize / chunkEase) * k;
  for (let i = 0; i < count; i += 1) {
    const pt = pts[i]!;
    const starAt = calm ? 0 : i * segSpan;
    const starLife = Math.max(0.22, fadeEnd - starAt);
    const keystone = i % 2 === 0;
    const sz = baseStarSize * (keystone ? 1.2 : 0.88);
    const twinklePhase = fx.rand.angle();
    const firstStar = i === 0;

    const starSizeOver = (u: number): number => {
      const t = starAt + u * starLife;
      const pop = calm
        ? 0.4 + 0.6 * ease.outCubic(clamp01((t - starAt) / 0.22))
        : (firstStar ? 0.55 : 0.38) + (firstStar ? 0.45 : 0.62) * ease.outBack(clamp01((t - starAt) / 0.13));
      const beat = calm ? 1 : 1 + 0.38 * resonance(t, closeAt + 0.04, 0.22);
      const twinkle = calm ? 1 : 1 + 0.06 * Math.sin(t * 9 + twinklePhase);
      const exit = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
      if (pix && exit < 0.16) return 0;
      return Math.max(0, pop * beat * twinkle * exit);
    };

    const starAlphaOver = flat
      ? undefined
      : (u: number): number => {
          const t = starAt + u * starLife;
          const fadeIn = (firstStar ? 0.72 : 0.42) + (firstStar ? 0.28 : 0.58) * clamp01((t - starAt) / 0.07);
          const fadeOut = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
          return fadeIn * fadeOut;
        };

    // Keystone stars sit over an accent gem/corona behind the bright star core, giving magnitude contrast and vivid
    // third-colour visibility across neon, toon and pixel without double-cross clutter in pixel art.
    // Stars stay pinned to their constellation vertices with `pull` so elemental lift never detaches them from the lines.
    const pinned = { to: pt, over: 1 };
    if (keystone) {
      fx.sprites({
        name: 'stars',
        sprite: pix ? 'shard' : 'flare',
        at: starAt,
        count: 1,
        life: starLife,
        from: { shape: 'point', at: pt },
        speed: 0,
        pull: pinned,
        size: sz * (pix ? 0.96 : 1.38),
        rot: pix ? 0 : Math.PI / 4,
        sizeOver: starSizeOver,
        alphaOver: starAlphaOver,
        color: 'accent',
        glow: glowAmt,
      });
    }

    if (soft) {
      fx.sprites({
        name: 'stars',
        sprite: 'mote',
        at: starAt,
        count: 1,
        life: starLife,
        from: { shape: 'point', at: pt },
        speed: 0,
        pull: pinned,
        size: sz * 0.56,
        sizeOver: starSizeOver,
        alphaOver: starAlphaOver,
        color: keystone ? 'core' : 'primary',
        glow: glowAmt,
      });
    }

    fx.sprites({
      name: 'stars',
      sprite: 'flare',
      at: starAt,
      count: 1,
      life: starLife,
      from: { shape: 'point', at: pt },
      speed: 0,
      pull: pinned,
      size: sz,
      rot: 0,
      sizeOver: starSizeOver,
      alphaOver: starAlphaOver,
      color: keystone ? ['core', 'primary', 'primary'] : ['core', 'primary', 'secondary'],
      glow: glowAmt,
    });
  }

  // ---- 4. Ignition flares & completion glint pops: each star twinkles on with a brief bright flare, and when the
  // last line closes the whole figure glints once.
  for (let i = 0; i < count; i += 1) {
    const pt = pts[i]!;
    const flareAt = calm ? 0 : i * segSpan;
    const flareLife = calm ? 0.28 : 0.22;
    const firstStar = i === 0;
    fx.sprites({
      name: 'flares',
      sprite: 'flare',
      at: flareAt,
      count: 1,
      life: flareLife,
      from: { shape: 'point', at: pt },
      speed: 0,
      pull: { to: pt, over: 1 },
      size: baseStarSize * (calm ? 1.15 : 1.7),
      rot: calm ? Math.PI / 4 : [0, Math.PI / 4],
      spin: calm ? 0 : [-1.8, 1.8],
      sizeOver: keys([0, firstStar ? 0.65 : 0.35], [0.2, 1], [0.55, 0.68], [1, 0]),
      alphaOver: flat ? undefined : keys([0, firstStar ? 0.8 : 0.5], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'accent'],
      glow: glowAmt,
    });
  }

  if (!calm) {
    fx.sprites({
      name: 'flares',
      sprite: 'flare',
      at: closeAt,
      count: Math.round(count * 1.4 * k),
      emit: 0.07,
      life: [0.2, 0.32],
      from: { shape: 'ring', r: R * 0.84 },
      speed: [0.45, 1.2],
      drag: 3.2,
      size: [baseStarSize * 0.45, baseStarSize * 0.8],
      rot: [0, Math.PI / 2],
      spin: [-2, 2],
      sizeOver: keys([0, 0.25], [0.25, 1], [0.7, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: glowAmt,
    });
  }

  // ---- 5. Drifting stardust: cosmic motes with real buoyant gravity so gravity, wind and floor options reach them.
  const dustCount = Math.round(fx.p.dust * n);
  if (dustCount > 0) {
    const dustMaxLife = Math.max(0.22, Math.min(0.62, fadeEnd - 0.14));
    const dustMinLife = Math.max(0.18, dustMaxLife * 0.55);
    const dustEmit = Math.max(0.15, Math.min(fadeStart - 0.22, fadeEnd - dustMaxLife - 0.06));
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      at: 0.03,
      count: dustCount,
      emit: dustEmit,
      life: [dustMinLife, dustMaxLife],
      from: { shape: 'disc', r: R * 0.88 },
      dir: Math.PI / 2,
      spread: TAU,
      speed: [0.16, 0.48],
      gravity: -0.75,
      drag: 1.8,
      size: [0.05, 0.095],
      sizeOver: flat ? keys([0, 0.35], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.2], [0.25, 1], [0.75, 0.75], [1, 0]),
      alphaOver: flat ? undefined : fade(0.15, 0.4),
      color: ['accent', 'primary', 'secondary'],
      glow: glowAmt,
    });
  }

  // ---- 6. Light, camera feel and crystalline sounds.
  fx.light({
    name: 'light',
    dur: fadeEnd,
    color: 'primary',
    radius: R * 3.2,
    intensity: (u) => {
      const t = u * fadeEnd;
      const rise = clamp01(t / Math.max(drawDur, 0.1));
      const peak = calm ? 0 : 1.15 * resonance(t, closeAt + 0.04, 0.24);
      const exit = t <= fadeStart ? 1 : 1 - ease.in(clamp01((t - fadeStart) / fadeDur));
      return (0.35 + 0.55 * rise + peak) * exit;
    },
  });

  fx.feel({ at: closeAt, shake: 0.07, zoom: 0.025 });
  fx.sound('sparkle', { at: 0.02, volume: 0.35, pitch: 0.95 });
  fx.sound('sparkle', { at: Math.max(0.12, closeAt * 0.5), volume: 0.38, pitch: 1.12 });
  fx.sound('sparkle', { at: closeAt, volume: 0.72, pitch: 1.28 });
  fx.sound('rise', { at: closeAt, volume: 0.42, pitch: 1.05 });
}

export default defineEffect({
  id: 'cosmic.constellation',
  title: 'Constellation',
  category: 'cosmic',
  kind: 'glints',
  objects: [],
  use: 'A constellation draws itself star by star, links its points into a glowing figure and holds before fading: play it over a skill tree unlock, a star map or a sign in the sky.',
  find: {
    en: ['constellation', 'star map', 'zodiac', 'skill tree', 'stars', 'astrology', 'starlight', 'celestial sign'],
    zh: ['星座', '星图', '技能树', '星阵', '星辰连线', '天象', '星象'],
  },
  events: ['levelup', 'achievement', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.8,
  elemental: true,
  params: {
    stars: { default: 7, min: 5, max: 9, about: 'Number of stars placed around the origin and joined into the constellation; rounded to a whole number.' },
    hold: { default: 0.78, min: 0.15, max: 0.85, about: 'Seconds the completed constellation glows and holds before fading out.' },
    radius: { default: 1.5, min: 0.85, max: 2.35, about: 'Outer reach of the constellation around the origin, in units.' },
    starSize: { default: 0.22, min: 0.12, max: 0.36, about: 'Size of the constellation stars, in units; keystone stars draw slightly larger.' },
    lineWidth: { default: 0.09, min: 0.04, max: 0.18, about: 'Thickness of the glowing lines sliding between stars, in units.' },
    drawTime: { default: 0.8, min: 0.42, max: 1.0, about: 'Seconds taken for the stars to ignite and the connecting lines to close the figure.' },
    seal: { default: 1, min: 0, max: 1.6, about: 'Size and prominence of the celestial star-map halo ring behind the figure; 0 for none.' },
    dust: { default: 16, min: 0, max: 44, about: 'Drifting cosmic stardust motes around the constellation; 0 for none.' },
  },
  variants: {
    zodiac: {
      about: 'A royal golden-and-indigo star sign: eight stars, bold lines, a prominent astrolabe seal and rich stardust.',
      colors: ['#ffd859', '#5a4bff', '#66f0ff'],
      params: { stars: 8, lineWidth: 0.12, seal: 1.35, dust: 28 },
    },
    skillUnlock: {
      about: 'A crisp emerald-and-cyan skill tree unlock: fast six-star trace with sharp flares and no drifting dust.',
      colors: ['#44f2a8', '#1588b8', '#fff078'],
      params: { stars: 6, radius: 1.25, drawTime: 0.52, hold: 0.6, dust: 0 },
      parts: { seal: { size: 0.9 } },
    },
    arcane: {
      about: 'A grand violet-and-magenta mystic sigil: nine wide-set stars, thick lines, slow dramatic draw and long hold.',
      colors: ['#c95eff', '#4e22b8', '#ff5cc8'],
      speed: 0.85,
      params: { stars: 9, radius: 1.85, starSize: 0.26, lineWidth: 0.13, hold: 0.85 },
    },
    minimal: {
      about: 'A quiet silver star-map trace: five fine stars and thin lines with a brief hold and no seal or stardust.',
      colors: ['#e6f2ff', '#7b98c4', '#a8d4ff'],
      params: { stars: 5, starSize: 0.17, lineWidth: 0.055, hold: 0.45, seal: 0, dust: 0 },
    },
    crimson: {
      about: 'An ominous blood-moon celestial omen: seven large burning stars, thick ruby lines and ember-like stardust.',
      colors: ['#ff4558', '#8a1638', '#ffb84d'],
      params: { stars: 7, starSize: 0.3, lineWidth: 0.14, seal: 1.2, dust: 30 },
    },
    lightRibbons: {
      about: 'Thick luminous starlight ribbons sweep from star to star between nine bright stars, with a strong glow and no chart ring or drifting dust.',
      colors: ['#4be3ff', '#7f45ff', '#ffd452'],
      glow: 2,
      intensity: 1.2,
      params: { stars: 9, radius: 1.6, starSize: 0.24, lineWidth: 0.18, drawTime: 1, hold: 0.7, seal: 0, dust: 0 },
      parts: { lines: { size: 1.4 } },
    },
    emberStitch: {
      about: 'Warm gold-and-ember stars ignite one by one like burning stitches across cloth, with fine thread-thin lines, no halo ring and rising ember motes.',
      colors: ['#ffc24d', '#a63a24', '#ff5a1f'],
      glow: 1.4,
      intensity: 1.08,
      params: { stars: 7, radius: 1.45, starSize: 0.17, lineWidth: 0.075, drawTime: 1, hold: 0.8, seal: 0, dust: 44 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
