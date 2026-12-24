import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { cloakHemBand, cloverShoot } from '../../shapes/nature-leaf-cloak-sprouting.ts';

type Params =
  | 'shootCount'
  | 'sproutSpeed'
  | 'leafSize'
  | 'hemRadius'
  | 'hemTilt'
  | 'vineWidth'
  | 'pollen'
  | 'petals';

const DURATION = 1.6;
// Extra quad room for soft glow rings so halos never touch the quad border.
const ROOM = 1.32;

/** Shared builder for full and reduced-motion versions (`calm` softens the ripple and particle flutter). */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(5, Math.min(10, Math.round(fx.p.shootCount)));
  const speed = fx.p.sproutSpeed;
  const leafSize = fx.p.leafSize;
  const R = fx.p.hemRadius;
  const tilt = fx.p.hemTilt;
  const vineW = fx.p.vineWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  // Start the stitch-by-stitch wave from a seed-varied stitch angle so each play feels alive.
  const startAng = fx.rand.next() * TAU;

  // Timing envelope (all guaranteed to finish cleanly before DURATION = 1.6 s across sproutSpeed 0.55..1.75).
  const waveStart = 0.06;
  const waveSpan = Math.min(0.74, 0.44 / speed);
  const unfurlTime = Math.min(0.36, 0.24 / speed);
  const ringDoneAt = Math.min(1.12, waveStart + waveSpan + unfurlTime * 0.72);
  const hemEnd = 1.48;

  // Balanced theme-role painting: primary (unfurling clover leaves & living stitch wave), secondary (pleated cloak
  // hem cloth, tender stalks & alternating vine strands), accent (hem embroidery stitches, leaf veins, buds & bloom ring).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const vineColors: readonly Role[] = own('stitchThread') ? ['primary', 'secondary'] : ['primary', 'accent', 'secondary'];
  const pollenColors: readonly Role[] = own('sproutPollen')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary', 'secondary'];
  const petalColors: readonly Role[] = own('shedPetals')
    ? ['primary', 'secondary']
    : onDark
      ? ['primary', 'secondary', 'accent']
      : ['secondary', 'primary', 'accent'];

  // Elliptical cloak hem geometry (`size` is half-extent, so rx = 0.74 in uv maps to world radius R).
  const hemQuad = R / 0.74;
  const hemRx = R;
  const hemRy = R * tilt;

  // ---- 1. Draped stitched cloak hem cloth band with progressive stitch-by-stitch awakening glow.
  // Shoots tuck back into their stitches by ~1.30 s, and the cloak hem closes cleanly afterward so shoots never float.
  const hemScale = (u: number): number => {
    if (u < 0.08) return 0.72 + 0.28 * ease.outBack(u / 0.08);
    if (flat) return u < 0.88 ? 1 : u < 0.95 ? 1 - (u - 0.88) / 0.07 : 0;
    return u < 0.82 ? 1 : 1 - 0.22 * ease.in((u - 0.82) / 0.18);
  };
  const hemAlpha = (u: number): number => {
    if (flat) return u < 0.95 ? 1 : 0;
    return fade(0.06, 0.18)(u);
  };
  const hemProgress = (u: number): number => {
    const t = u * hemEnd;
    if (t <= waveStart) return 0;
    return Math.min(1, (t - waveStart) / waveSpan);
  };

  fx.shape(cloakHemBand, {
    name: 'cloakHem',
    at: 0,
    dur: hemEnd,
    size: (u) => hemQuad * hemScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    alpha: hemAlpha,
    p: {
      rx: 0.74,
      ry: 0.74 * tilt,
      band: 0.165,
      stitches: count * 2,
      progress: hemProgress,
      start: startAng,
    },
  });

  // ---- 2. Living vine-stitch ribbon tracing stitch-by-stitch around the cloak hem.
  const ribbonDur = 1.36;
  const ribbonW = Math.max(0.06, vineW * (pix ? 1.3 : flat ? 1.12 : 1.05));
  fx.ribbon({
    name: 'stitchThread',
    at: waveStart,
    dur: ribbonDur - waveStart,
    path: (s, u) => {
      const t = waveStart + u * (ribbonDur - waveStart);
      const frac = Math.min(1, Math.max(0.06, (t - waveStart) / waveSpan));
      const a = startAng + s * frac * TAU;
      // Subtle stitched-vine wave undulating across the hem seam
      const stitchWave = (calm ? 0.015 : 0.032) * Math.sin(s * frac * count * TAU);
      return [(hemRx + stitchWave) * Math.cos(a), (hemRy + stitchWave * tilt) * Math.sin(a)];
    },
    width: (u) => {
      if (flat) return u < 0.8 ? ribbonW : u < 0.89 ? ribbonW * (1 - 0.55 * ((u - 0.8) / 0.09)) : 0;
      const bloomBoost = 1 + 0.18 * pulse(1)(Math.min(1, u * 1.4));
      return ribbonW * bloomBoost * (u < 0.76 ? 1 : 1 - (u - 0.76) / 0.24);
    },
    taper: (q) => 0.45 + 0.55 * Math.sin(Math.PI * q) ** 0.45,
    color: vineColors,
    alpha: (u) => (flat ? (u < 0.89 ? 1 : 0) : fade(0.04, 0.24)(u)),
    glow: soft ? 0.78 : 0.08,
    segments: 40,
  });

  // ---- 3. Sequential twin-leaf clover shoots poking out of the hem, one stitch at a time.
  const shootCloseAt = 1.34;
  for (let i = 0; i < count; i += 1) {
    const frac = i / count;
    const a = startAng + frac * TAU;
    const hx = hemRx * Math.cos(a);
    const hy = hemRy * Math.sin(a);
    // Outward ellipse normal direction so every shoot pokes cleanly outward from the hem border
    const outAng = Math.atan2(Math.sin(a) / Math.max(0.32, tilt), Math.cos(a));
    // Slight botanical variation per stitch without breaking uniform ringed-hem clarity
    const jitter = 0.9 + 0.2 * fx.rand.next();
    const sQuad = leafSize * jitter;
    const anchorDist = 0.38 * sQuad;
    const sx = hx + Math.cos(outAng) * anchorDist;
    const sy = hy + Math.sin(outAng) * anchorDist;
    const sRot = outAng - Math.PI * 0.5;

    const sAt = waveStart + frac * waveSpan;
    const sDur = Math.max(0.28, shootCloseAt - sAt - (1 - frac) * 0.04);
    const unfurlFrac = Math.min(0.65, unfurlTime / sDur);

    // Alternate primary/secondary/accent roles subtly across stitches so all roles shine richly over dark and light.
    const alt = i % 3 === 1;
    const alt2 = i % 3 === 2;
    const cLeaf: Role = alt ? 'accent' : 'primary';
    const cStalk: Role = 'secondary';
    const cVein: Role = alt ? 'primary' : alt2 ? 'core' : 'accent';

    fx.shape(cloverShoot, {
      name: 'cloverShoots',
      at: sAt,
      dur: sDur,
      pos: [sx, sy],
      rot: calm ? sRot : (u) => sRot + 0.07 * Math.sin(u * TAU * 1.5 + i * 1.1) * Math.min(1, u / Math.max(0.1, unfurlFrac)),
      size: (u) => {
        const popIn = u < 0.14 ? 0.22 + 0.78 * ease.outBack(u / 0.14) : 1;
        if (flat) {
          if (u >= 0.9) return 0;
          const tail = u < 0.78 ? 1 : 1 - (u - 0.78) / 0.12;
          return sQuad * popIn * tail;
        }
        const tail = u < 0.74 ? 1 : 1 - 0.55 * ease.in((u - 0.74) / 0.26);
        return sQuad * popIn * tail;
      },
      color: cLeaf,
      color2: cStalk,
      color3: cVein,
      glow: soft ? 0.34 : 0,
      alpha: (u) => (flat ? (u < 0.9 ? 1 : 0) : fade(0.05, 0.26)(u)),
      p: {
        unfurl: (u) => ease.outCubic(Math.min(1, u / Math.max(0.12, unfurlFrac))),
        leafScale: 1,
      },
    });
  }

  // ---- 4. Verdant confirmation ripple pulsing outward once the hem is fully ringed with green.
  const ringDur = Math.min(0.46, Math.max(0.28, DURATION - ringDoneAt - 0.06));
  const ringRx = hemRx + leafSize * 1.15;
  const ringRy = hemRy + leafSize * 0.95;
  if (flat) {
    const maxDim = Math.max(ringRx, ringRy);
    const flatPeakW = Math.max(0.14 * chunk, pix ? 0.26 / maxDim : 0.14);
    const flatCutW = pix ? 0.15 / maxDim : 0.095;
    fx.shape(solidRing, {
      name: 'bloomRing',
      at: ringDoneAt,
      dur: ringDur,
      size: [ringRx, ringRy],
      color: 'accent',
      color2: 'primary',
      glow: 0,
      alpha: 1,
      p: {
        radius: (u) => 0.62 + 0.34 * ease.outCubic(u),
        width: (u) => {
          if (u > 0.76) return 0;
          const raw = u < 0.12 ? flatPeakW * (u / 0.12) : flatPeakW * (1 - (u - 0.12) / 0.64);
          return raw < flatCutW ? 0 : raw;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'bloomRing',
      at: ringDoneAt,
      dur: ringDur,
      size: [ringRx * ROOM, ringRy * ROOM],
      color: 'accent',
      color2: 'primary',
      glow: 0.9,
      alpha: (u) => keys([0, 0], [0.14, 0.72], [0.92, 0])(u),
      p: {
        radius: (u) => (0.62 + 0.36 * ease.outCubic(u)) / ROOM,
        width: (u) => ramp(0.1 / ROOM, 0.022 / ROOM, ease.out)(u),
        bloom: 0.65,
      },
    });
  }

  // ---- 5. Rising luminous pollen motes drifting up from the newly sprouted clover hem (real upward lift!).
  const pollenCount = Math.round(fx.p.pollen * k);
  if (pollenCount > 0) {
    fx.sprites({
      name: 'sproutPollen',
      at: waveStart + 0.04,
      emit: waveSpan + 0.18,
      sprite: 'mote',
      count: pollenCount,
      life: [0.34, 0.56],
      from: { shape: 'box', w: hemRx * 1.75, h: hemRy * 1.5 },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.25, 0.72],
      // Negative gravity = gentle upward thermal buoyancy (flattens when Styling.gravity = 0).
      gravity: -1.45,
      drag: 1.5,
      wobble: { amp: calm ? 0.04 : 0.18, freq: 2.2 },
      size: pix ? [0.06, 0.095] : [0.055, 0.1],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.74, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      color: pollenColors,
      glow: soft ? 0.92 : 0.1,
    });
  }

  // ---- 6. Tender dew-bud petals shaken loose as each stitch pops open (real downward gravity!).
  const petalCount = Math.round(fx.p.petals * k);
  if (petalCount > 0) {
    fx.sprites({
      name: 'shedPetals',
      at: waveStart + 0.06,
      emit: waveSpan + 0.14,
      sprite: 'shard',
      count: petalCount,
      life: [0.32, 0.54],
      from: { shape: 'box', w: hemRx * 1.85, h: hemRy * 1.55 },
      dir: Math.PI * 0.5,
      spread: TAU,
      speed: [0.45, 1.15],
      // Positive gravity pulls shed stipule petals downward toward the ground/floor!
      gravity: 2.8,
      drag: 1.45,
      wobble: { amp: calm ? 0.04 : 0.16, freq: 2.6 },
      size: pix ? [0.065, 0.1] : [0.065, 0.11],
      aspect: pix ? 1 : [1.2, 1.85],
      sizeOver: keys([0, 0.5], [0.18, 1], [0.74, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.34),
      color: petalColors,
      glow: soft ? 0.55 : 0.06,
    });
  }

  // ---- 7. Soft verdant bloom light swelling as the cloak hem rings with green.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION - 0.04,
    color: 'primary',
    intensity: (u) => keys([0, 0.18], [0.48, 0.72], [0.76, 0.55], [1, 0])(u),
    radius: R * 2.2 + 1.1,
  });

  // ---- Tactile magical chime feel & timed stitch-sprouting sounds.
  fx.feel({ shake: 0.025, zoom: 0.014 });
  fx.sound('whoosh', { at: 0.04, volume: 0.3, pitch: 1.12 });
  fx.sound('sparkle', { at: ringDoneAt, volume: 0.42, pitch: 1.05 });
}

export default defineEffect({
  id: 'nature.leaf-cloak-sprouting',
  title: 'Leaf Cloak Sprouting',
  category: 'nature',
  kind: 'growth',
  objects: ['cloakHem'],
  use: 'Clover shoots poke out around a draped cloak hem one stitch at a time, each unrolling two small clover leaves until the whole hem is ringed in green.',
  find: {
    en: ['leaf cloak', 'clover shoots', 'hem sprouting', 'living cloak', 'foliage hem', 'nature mantle', 'sprout ring'],
    zh: ['叶披风发芽', '披风下摆长叶', '三叶草嫩芽', '自然披风', '植物生长'],
  },
  events: ['debuff.clear', 'pickup.powerup'],
  timing: 'once',
  duration: DURATION,
  attack: 0.1,
  extent: 2.35,
  // At hemRadius 1.85, leafSize 0.72, hemTilt 0.88, bloom ring and petals reach ~3.4 units.
  extentMax: 3.8,
  elemental: true,
  source: 'leaf-cloak-sprouting/hemline-clover-shoots',
  params: {
    shootCount: {
      default: 8, min: 5, max: 10,
      about: 'Number of clover shoots poking out around the cloak hem one stitch at a time; rounded to a whole number.',
    },
    sproutSpeed: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'How briskly the stitch-by-stitch sprouting wave races around the hem and unrolls each pair of clover leaves.',
    },
    leafSize: {
      default: 0.48, min: 0.28, max: 0.72,
      about: 'Size of each sprouting stalk and its unrolled twin clover leaves, in units.',
    },
    hemRadius: {
      default: 1.28, min: 0.78, max: 1.85,
      about: 'Horizontal radius of the draped cloak hem ring, in units.',
    },
    hemTilt: {
      default: 0.56, min: 0.36, max: 0.88,
      about: 'Vertical perspective ratio of the cloak hem ellipse; lower for side view, higher for top-down.',
    },
    vineWidth: {
      default: 0.13, min: 0.06, max: 0.26,
      about: 'Thickness of the living vine thread stitching around the cloak hem, in units.',
    },
    pollen: {
      default: 18, min: 0, max: 40,
      about: 'Luminous pollen motes lifting upward from the unfurling clover leaves; 0 for none.',
    },
    petals: {
      default: 14, min: 0, max: 34,
      about: 'Tender dew-bud petals shaken loose and falling downward as the stitches sprout; 0 for none.',
    },
  },
  variants: {
    meadowClover: {
      about: 'Fresh spring meadow cloak: bright emerald-jade clover shoots, warm buttercup pollen and crisp golden stitches.',
      colors: ['#4ce87a', '#1d6b43', '#ffe36e'],
      params: { shootCount: 9, leafSize: 0.5, pollen: 28, petals: 16 },
    },
    autumnBriar: {
      about: 'Late-autumn ranger mantle: copper-amber and russet crimson leaves sprouting briskly with heavy falling petals.',
      colors: ['#ff8a3d', '#6e2820', '#ffd066'],
      params: { sproutSpeed: 1.45, hemRadius: 1.55, leafSize: 0.54, petals: 30, pollen: 10 },
    },
    moonMoss: {
      about: 'Midnight fae shroud: luminous silver-teal and indigo shoots unfurling slowly with floating moonlight pollen and no petals.',
      colors: ['#63f5dc', '#333b7a', '#d8faff'],
      speed: 0.8,
      params: { sproutSpeed: 0.68, shootCount: 6, pollen: 34, petals: 0, vineWidth: 0.16 },
    },
    royalIvy: {
      about: 'Grand ceremonial hem: ten lush gilded-emerald shoots ringing a wide top-down mantle with a broad woven vine.',
      colors: ['#32d978', '#154d38', '#f5c451'],
      params: { shootCount: 10, hemRadius: 1.68, hemTilt: 0.82, vineWidth: 0.22, leafSize: 0.54 },
    },
    dewSprout: {
      about: 'Compact dawn trail-cloak: tight fast ring of five delicate mint shoots with gentle pollen and no outer bloom ring.',
      colors: ['#7affb8', '#22665e', '#d6ffea'],
      params: { shootCount: 5, hemRadius: 0.92, leafSize: 0.36, sproutSpeed: 1.55, pollen: 14, petals: 8 },
      parts: { bloomRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
