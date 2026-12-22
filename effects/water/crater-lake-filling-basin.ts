import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { craterBasinRim, craterGlassSheet } from '../../shapes/water-crater-lake-filling-basin.ts';

type Param =
  | 'riseSpeed'
  | 'sheenStrength'
  | 'radius'
  | 'terraces'
  | 'waterLevel'
  | 'rippleRate'
  | 'beads'
  | 'glints';

// 2 s is an exact integer number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Organic crater shoreline modulation matching the GLSL shapes so ribbons and particles hug the real waterline. */
function rimMod(ang: number, phase: number): number {
  return (
    0.92 +
    0.048 * Math.sin(3 * ang + phase * TAU) +
    0.032 * Math.cos(5 * ang - phase * 1.5 * Math.PI) +
    0.02 * Math.sin(9 * ang + phase * 3 * Math.PI)
  );
}

/** Builds a curved shoreline meniscus arc path hugging the crater's rocky water edge. */
function makeMeniscusArc(
  baseRadius: number,
  startAng: number,
  arcSpan: number,
  phase: number,
): (s: number, u: number) => Vec2 {
  return (s: number, u: number): Vec2 => {
    const drift = u * 0.55;
    const ang = startAng + drift + s * arcSpan;
    const r = baseRadius * rimMod(ang, phase);
    return [Math.cos(ang) * r, Math.sin(ang) * r];
  };
}

/** Smooth release shrink curve: slight final swell then calm inward recession to 0 before the release ends. */
function makeClose(flat: boolean): (e: number) => number {
  return (e: number): number => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    const t = Math.min(1, (e - 0.12) / 0.7);
    const val = 1.04 * (1 - ease.in(t));
    if (flat && val < 0.16) return 0;
    return val;
  };
}

/** Shared builder for standard and reduced-motion playback. */
function buildBasin(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Whole integer cycles per 2 s period so the sustained loop closes seamlessly without a jump.
  const cycles = calm ? 1 : Math.max(1, Math.round(fx.p.riseSpeed));
  const terraces = Math.round(fx.p.terraces);
  const level = fx.p.waterLevel;
  const sheen = fx.p.sheenStrength * (calm ? 0.78 : 1);
  const rippleAmt = fx.p.rippleRate;

  const quad = R * 1.15;
  const shoreRadius = quad * 0.92 * level;
  const closeDown = makeClose(flat);
  const introAlpha = flat ? 1 : fade(0.14, 0);
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };

  const basinParams = {
    radius: 0.92,
    level,
    terraces,
    cycles,
    sheen,
    phase,
    solid: flat ? 1 : 0,
  };
  const waterParams = {
    radius: 0.92 * level,
    sheen,
    cycles,
    ripples: calm ? rippleAmt * 0.45 : rippleAmt,
    phase,
    solid: flat ? 1 : 0,
  };

  // ---- Opening (0..OPEN): the crater rim settles into place and the first mirror sheet floods outward.
  // Ends at the exact size and phase where the standing loop begins so the handoff at OPEN is invisible.
  const introSize = (u: number): number => quad * (0.32 + 0.68 * ease.outCubic(u));
  const handoffAlpha = (u: number): number => (u < 1 ? (typeof introAlpha === 'function' ? introAlpha(u) : introAlpha) : 0);

  fx.shape(craterBasinRim, {
    name: 'basin',
    loop: false,
    space: 'ground',
    dur: OPEN,
    size: introSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.16,
    alpha: handoffAlpha,
    p: { ...basinParams, cycles: 1 },
  });
  fx.shape(craterGlassSheet, {
    name: 'water',
    loop: false,
    space: 'ground',
    dur: OPEN,
    size: (u: number): number => quad * (0.18 + 0.82 * ease.outCubic(u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.22,
    alpha: handoffAlpha,
    p: { ...waterParams, cycles: 1 },
  });

  // ---- Standing loop (from OPEN onward, exact 2 s period)
  fx.shape(craterBasinRim, {
    name: 'basin',
    at: OPEN,
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.16,
    p: basinParams,
    close: { size: closeDown },
  });

  fx.shape(craterGlassSheet, {
    name: 'water',
    at: OPEN,
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.22,
    p: waterParams,
    close: { size: closeDown },
  });

  // 3. Sweeping luminous meniscus arcs kissing the flooded crater shoreline as each band climbs.
  const arcCount = calm ? 2 : 3;
  const arcWidth = (0.072 + 0.036 * sheen) * Math.sqrt(R * 0.65) * (flat ? 1.2 : 1);
  for (let i = 0; i < arcCount; i++) {
    const startAng = phase * TAU + (i / arcCount) * TAU;
    const span = calm ? 0.95 : 1.15;
    fx.ribbon({
      name: 'meniscus',
      space: 'ground',
      at: OPEN,
      dur: PERIOD,
      path: makeMeniscusArc(shoreRadius * 0.99, startAng, span, phase),
      head: keys([0, 0.04], [0.5, 1], [1, 1]),
      tail: keys([0, 0], [0.45, 0], [0.96, 0.96], [1, 1]),
      width: keys([0, 0], [0.16, arcWidth], [0.82, arcWidth * 0.9], [1, 0]),
      taper: (s: number): number => Math.sin(clamp01(s) * Math.PI) ** 0.55,
      color: ['accent', 'core', 'primary'],
      alpha: 1,
      glow: flat ? 0 : 0.85,
      segments: 16,
      close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.36, 1], [0.42, 0]) },
    });
  }

  // 4. Concentric inflow spring ripples welling up from the crater floor and fading before the wavy shore.
  if (rippleAmt > 0) {
    const rippleQuad = shoreRadius * 0.86;
    const wScale = (0.045 + 0.032 * rippleAmt) * Math.sqrt(chunk);
    const rippleDur = PERIOD / 2; // 1.0 s divides 2 s cleanly for exact looping.
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples',
        at: OPEN,
        dur: rippleDur,
        space: 'ground',
        size: rippleQuad,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.12, 0.82, ease.out),
          width: keys([0, 0], [0.12, wScale * 1.1], [0.76, wScale * 0.45], [0.92, 0], [1, 0]),
        },
        close: { size: closeDown },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples',
        at: OPEN,
        dur: rippleDur,
        space: 'ground',
        size: rippleQuad * 1.14,
        color: 'accent',
        color2: 'core',
        glow: 0.78,
        alpha: keys([0, 0], [0.18, 0.5 + 0.22 * Math.min(rippleAmt, 1.5)], [0.86, 0], [1, 0]),
        p: {
          radius: ramp(0.1 / 1.14, 0.8 / 1.14, ease.out),
          width: ramp(wScale / 1.14, (wScale * 0.25) / 1.14),
          bloom: 0.65,
        },
        close: { size: closeDown },
      });
    }
  }

  // 5. Shoreline meniscus water beads trembling along the rising crater rim and falling back under real gravity.
  if (fx.p.beads > 0) {
    const beadRate = fx.p.beads * n;
    fx.sprites({
      name: 'beads',
      sprite: 'drop',
      at: 0.14,
      rate: beadRate,
      life: [0.45, 1],
      from: { shape: 'ring', r: shoreRadius * 0.94 },
      dir: UP,
      spread: 1.15,
      speed: calm ? [0.4, 0.78] : [0.68, 1.38],
      gravity: 3.8,
      drag: 1.5,
      size: [0.08, 0.14],
      aspect: [1.15, 1.55],
      sizeOver: pix
        ? keys([0, 0.4], [0.16, 1], [0.74, 0.85], [1, 0])
        : keys([0, 0.3], [0.18, 1], [0.8, 0.75], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.65,
      close: shrinkSprites,
    });
  }

  // 6. Crisp sky-reflection glints sparkling across the glassy lake sheet (short life 0.5 s divides 2 s cleanly).
  if (fx.p.glints > 0) {
    const glintRate = fx.p.glints * n;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.16,
      rate: glintRate,
      life: [0.28, 0.5],
      from: { shape: 'disc', r: shoreRadius * 0.86 },
      dir: UP,
      spread: 0.6,
      speed: calm ? [0.1, 0.24] : [0.16, 0.42],
      gravity: -0.45,
      drag: 1.8,
      size: [0.1, 0.175],
      rot: [0, TAU],
      spin: calm ? [-0.5, 0.5] : [-1.8, 1.8],
      sizeOver: keys([0, 0], [0.25, 1], [0.7, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.34),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.95,
      close: shrinkSprites,
    });
  }

  // Reflected sky light breathing gently with the creeping waterline.
  fx.light({
    name: 'water',
    at: OPEN,
    color: 'accent',
    intensity: (u: number): number => 0.55 + 0.3 * sheen * Math.sin(u * TAU * cycles),
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.75, 0], [1, 0]) },
  });

  // ---- Closing flourish on stop(): one last calm receding ripple and soft shoreline glints finishing before RELEASE.
  if (rippleAmt > 0) {
    const endQuad = shoreRadius * 1.05;
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples',
        when: 'stop',
        space: 'ground',
        dur: RELEASE * 0.68,
        size: endQuad,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.84, 0.12, ease.in),
          width: keys([0, 0.055 * Math.sqrt(chunk)], [0.65, 0.035 * Math.sqrt(chunk)], [0.92, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples',
        when: 'stop',
        space: 'ground',
        dur: RELEASE * 0.72,
        size: endQuad * 1.1,
        color: 'accent',
        color2: 'core',
        glow: 0.75,
        alpha: keys([0, 0.6], [0.85, 0], [1, 0]),
        p: {
          radius: ramp(0.82 / 1.1, 0.1 / 1.1, ease.in),
          width: ramp(0.06 / 1.1, 0.015 / 1.1),
          bloom: 0.55,
        },
      });
    }
  }

  if (fx.p.glints > 0) {
    fx.sprites({
      name: 'glints',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.glints * 0.6 * k)),
      emit: 0.12,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: shoreRadius * 0.72 },
      dir: UP,
      spread: 0.5,
      speed: [0.25, 0.55],
      gravity: -0.35,
      drag: 2,
      size: [0.08, 0.14],
      sizeOver: keys([0, 0.3], [0.25, 1], [0.8, 0.5], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.3),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.9,
    });
  }

  fx.sound('rise', { volume: 0.45, pitch: 0.92 });
  fx.sound('rain', { loop: true, volume: 0.24, pitch: 0.74 });
  fx.sound('sparkle', { when: 'stop', volume: 0.36, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.crater-lake-filling-basin',
  title: 'Crater lake filling basin',
  category: 'water',
  kind: 'liquid',
  objects: ['basin'],
  source: 'crater-lake-filling-basin/virel-glass-sheet-creep',
  use: 'A mirror-smooth sheet of water creeps up the stepped inner walls of a bowl-shaped crater, catching sky sheen and meniscus light until stopped. Place it on the ground over the basin.',
  find: {
    en: [
      'crater lake',
      'filling basin',
      'glass sheet water',
      'caldera pool',
      'rising water',
      'mirror lake',
      'meniscus rim',
      'water basin',
    ],
    zh: ['火山口湖', '蓄水盆地', '镜面湖水', '水位上升', '环形水池', '玻璃水面'],
  },
  events: ['weather.rain', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  // At radius 2.6, the basin quad reaches 2.96 units and shoreline beads/glints stay well inside 3.6 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    riseSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Creeping waterline waves climbing the inner crater wall per 2 s cycle; rounded to a whole number so the loop stays seamless.',
    },
    sheenStrength: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Brightness and breadth of the mirror-smooth sky reflection sheen sweeping across the water sheet.',
    },
    radius: {
      default: 1.65,
      min: 0.85,
      max: 2.6,
      about: 'Radius of the bowl-shaped crater basin in units.',
    },
    terraces: {
      default: 4,
      min: 2,
      max: 7,
      about: 'Number of stepped stone ledges ringing the inner crater wall; rounded to a whole number.',
    },
    waterLevel: {
      default: 0.62,
      min: 0.38,
      max: 0.82,
      about: 'How high the glassy lake fills the crater bowl, as a share of the outer crater rim radius.',
    },
    rippleRate: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Strength of concentric inflow ripples rolling across the basin floor; 0 for none.',
    },
    beads: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Meniscus water beads trembling along the rising crater shoreline per second; 0 for none.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Sky-reflection glints sparkling across the glassy lake sheet per second; 0 for none.',
    },
  },
  variants: {
    virelDawn: {
      about: 'A pale dawn lake under bright skies: luminous cyan-silver meniscus lines, wide sky sheen and lively glints.',
      colors: ['#4ec8ff', '#1e3a5f', '#b8f2ff'],
      params: { sheenStrength: 1.55, glints: 20, waterLevel: 0.7 },
    },
    obsidianPool: {
      about: 'A deep volcanic basalt basin with six stepped dark-indigo terraces, slow single rise wave and crisp mirror sheen.',
      colors: ['#3d7eff', '#261b3d', '#92d8ff'],
      params: { riseSpeed: 1, terraces: 6, sheenStrength: 1.35, rippleRate: 0.45 },
    },
    emeraldCaldera: {
      about: 'A mineral geothermal caldera filled with turquoise-jade water, rapid triple rise waves and dense rim beads.',
      colors: ['#1fd6a0', '#124e4a', '#a8ff78'],
      params: { riseSpeed: 3, beads: 26, rippleRate: 1.75 },
    },
    sunsetBlush: {
      about: 'Warm rose-gold dusk reflections across a wide still mirror lake with soft violet cliffs and no rim beads.',
      colors: ['#ff7aa2', '#4c2659', '#ffd180'],
      params: { radius: 2.2, sheenStrength: 1.6, beads: 0 },
      parts: { beads: { off: true } },
    },
    tidalShimmer: {
      about: 'A small turquoise tide pool rises in steady pulses as silver glints sweep across the surface.',
      colors: ['#159eae', '#133e52', '#a2ffea'],
      params: {
        radius: 1.25,
        terraces: 2,
        waterLevel: 0.74,
        riseSpeed: 2,
        sheenStrength: 1.2,
        glints: 21,
        rippleRate: 1.2,
        beads: 0,
      },
    },
    shallowSeeps: {
      about: 'An early-stage filling crater with low water, broad exposed stepped terraces and brisk inflow ripples.',
      params: { waterLevel: 0.42, terraces: 5, riseSpeed: 3, rippleRate: 1.8, glints: 6 },
    },
    dustInfill: {
      about: 'Fine ochre dust slowly fills the crater and settles along its stepped inner slope.',
      colors: ['#c49a69', '#583d31', '#deb984'],
      speed: 0.18,
      glow: 0,
      params: { riseSpeed: 1, terraces: 5, waterLevel: 0.68, sheenStrength: 0.25, rippleRate: 0, beads: 32, glints: 26 },
      density: 2.5,
      parts: {
        water: { colors: { primary: '#c49a69', core: '#c49a69', accent: '#c49a69' } },
        meniscus: { off: true },
        glints: { size: 0.46, colors: { core: '#80512e', accent: '#efc28c' } },
        beads: { size: 0.52, colors: { core: '#e3ba83', accent: '#a87947', primary: '#845a39' } },
      },
    },
    wobblingDisc: {
      about: 'A blue disc of water fills from the centre and wobbles as ripples spread to its edge.',
      colors: ['#168ee0', '#175799', '#81ebff'],
      speed: 0.5,
      params: { waterLevel: 0.8, riseSpeed: 3, sheenStrength: 0.6, rippleRate: 1.1, beads: 0, glints: 0 },
      parts: { basin: { off: true } },
    },
    wellShaft: {
      about: 'A narrow dark stone well shaft with a cold waterline creeping slowly up its walls.',
      colors: ['#1f6f8c', '#1f2a2d', '#9fe8dc'],
      speed: 0.5,
      params: {
        radius: 0.85,
        terraces: 2,
        waterLevel: 0.46,
        riseSpeed: 1,
        sheenStrength: 0.9,
        rippleRate: 0.5,
        beads: 7,
        glints: 3,
      },
    },
  },
  build(fx) {
    buildBasin(fx, false);
  },
  reduced(fx) {
    buildBasin(fx, true);
  },
});
