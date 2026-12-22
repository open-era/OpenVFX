import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { dimmingFlower } from '../../shapes/dimming-flower.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'height'
  | 'bend'
  | 'thickness'
  | 'blossomSize'
  | 'petals'
  | 'haloSize'
  | 'dimSpan'
  | 'shed'
  | 'spores';

const DURATION = 2.4;
const ROOM = 1.24;
const smooth = (x: number): number => ease.smooth(clamp01(x));

/** Shared builder for normal and reduced-motion versions (`calm` softens sway, bend speed and particle bursts). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, bend, thickness, blossomSize, haloSize, dimSpan, shed, spores } = fx.p;
  const petals = Math.round(fx.p.petals);
  const side = fx.rand.sign();
  const leafFlip = fx.rand.sign();
  const bendJitter = fx.rand.range(0.86, 1.12);
  const baseTilt = fx.rand.range(-0.18, 0.18);
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const weight = Math.pow(n, 0.22);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid;

  // Envelope: rises quickly so frame 1 already shows the bright upright flower, then retracts smoothly over u = 0.74..0.92.
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.05));
  const exit = (u: number): number => 1 - smooth((u - 0.74) / 0.18);
  const life = (u: number): number => (0.28 + 0.72 * enter(u)) * exit(u);
  const solidAlpha = (u: number): number => smooth(exit(u) * (1 + 2.5 * solid));

  // Smooth S-curve bend & dimming progression across dimSpan so every mid-frame shows clear progressive dimming.
  const droop = (u: number): number => smooth((u - 0.10) / dimSpan);
  const dim = (u: number): number => smooth((u - 0.14) / (dimSpan * 1.06));
  const glowLevel = (u: number): number => (1 - 0.94 * dim(u)) * exit(u);

  const bendAmt = (u: number): number => {
    const target = bend * bendJitter * (calm ? 0.56 : 1);
    const base = target * (0.08 + 0.92 * droop(u));
    const sway = calm ? 0 : 0.06 * Math.sin(u * TAU * 1.5) * (1 - 0.65 * droop(u)) * exit(u);
    return side * (base + sway) + baseTilt * (1 - droop(u));
  };

  // Arc-length-preserving elastic stalk: firm upright base for 0..0.22, smooth circular bend for 0.22..1.
  const BASE_FRAC = 0.22;
  function stalkPos(s: number, u: number): Vec2 {
    const h = height * (0.55 + 0.45 * enter(u)) * (0.35 + 0.65 * exit(u));
    const a = bendAmt(u);
    if (s <= BASE_FRAC || Math.abs(a) < 1e-4) return [0, h * s];
    const arcLen = (1 - BASE_FRAC) * h;
    const r = arcLen / a;
    const ang = (a * (s - BASE_FRAC)) / (1 - BASE_FRAC);
    return [r * (1 - Math.cos(ang)), h * BASE_FRAC + r * Math.sin(ang)];
  }

  function stalkAngle(s: number, u: number): number {
    if (s <= BASE_FRAC) return 0;
    return (bendAmt(u) * (s - BASE_FRAC)) / (1 - BASE_FRAC);
  }

  // Blossom centre sits slightly past the stalk tip along the tangent so the calyx clasps the tip cleanly.
  function blossomCenter(u: number): Vec2 {
    const [tx, ty] = stalkPos(1, u);
    const a = stalkAngle(1, u);
    const offset = blossomSize * 0.36 * life(u);
    return [tx + Math.sin(a) * offset, ty + Math.cos(a) * offset];
  }

  // ---- 1. Stalk (bending flower stem + dimming inner luminous sap vein).
  fx.ribbon({
    name: 'stalk',
    dur: DURATION,
    path: stalkPos,
    segments: 24,
    head: 1,
    tail: 0,
    width: (u) => life(u) * thickness * weight,
    taper: (s) => 1.24 - 0.56 * s,
    color: ['secondary', 'primary', 'accent'],
    alpha: solidAlpha,
    glow: soft ? 0.22 : 0.05,
  });
  fx.ribbon({
    name: 'stalk',
    dur: DURATION,
    path: stalkPos,
    segments: 18,
    head: (u) => Math.max(0.05, 0.96 * (1 - 0.80 * dim(u))),
    tail: 0.04,
    width: (u) => life(u) * thickness * 0.30 * (1 - 0.88 * dim(u)) * weight,
    taper: (s) => Math.sin(Math.PI * clamp01(s)),
    color: 'core',
    alpha: (u) => smooth(glowLevel(u) * (1 + 2.5 * solid)),
    glow: soft ? 0.85 : 0.1,
  });

  // ---- 2. Leaves (two opposing slender stem leaves that droop limply downward as the stalk bows).
  function addLeaf(node: number, dirSign: number, scale: number, baseAngle: number, role: Role): void {
    const leafLen = height * 0.36 * scale * fx.rand.range(0.92, 1.08);
    const leafWid = thickness * 1.95 * scale;
    const nodePos = clamp01(node + fx.rand.range(-0.04, 0.04));
    const path = (s: number, u: number): Vec2 => {
      const [bx, by] = stalkPos(nodePos, u);
      const stemAng = stalkAngle(nodePos, u);
      const wilt = droop(u) * 0.65;
      const ang = stemAng + dirSign * (baseAngle + wilt);
      const along = s * leafLen * life(u);
      const arch = dirSign * (0.24 + 0.36 * droop(u)) * along * (1 - s * 0.65);
      return [
        bx + along * Math.sin(ang) + arch * Math.cos(ang),
        by + along * Math.cos(ang) - arch * Math.sin(ang),
      ];
    };
    fx.ribbon({
      name: 'leaves',
      dur: DURATION,
      path,
      segments: 14,
      head: 1,
      tail: 0,
      width: (u) => life(u) * leafWid * weight,
      taper: (s) => Math.sin(Math.PI * (0.05 + 0.95 * s)) * (1.28 - 0.62 * s),
      color: ['secondary', role, role],
      alpha: solidAlpha,
      glow: soft ? 0.18 : 0.05,
    });
    fx.ribbon({
      name: 'leaves',
      dur: DURATION,
      path,
      segments: 10,
      head: 0.84,
      tail: 0,
      width: (u) => life(u) * leafWid * 0.18 * (0.35 + 0.65 * (1 - dim(u))) * weight,
      taper: (s) => 1 - 0.82 * s,
      color: 'core',
      alpha: solidAlpha,
      glow: soft ? 0.45 : 0.08,
    });
  }
  addLeaf(0.34, -leafFlip, 1.06, 0.88, 'primary');
  addLeaf(0.54, leafFlip, 0.90, 0.78, 'accent');

  // ---- 3. Luminous dimming halo around the flower head (hugs the blossom and dims smoothly out).
  const haloQuad = haloSize * ROOM;
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      dur: DURATION,
      pos: blossomCenter,
      size: (u) => haloSize * (0.42 + 0.68 * glowLevel(u)) * life(u),
      color: 'accent',
      color2: 'core',
      glow: calm ? 0.6 : 0.92,
      alpha: (u) => Math.min(0.76, 0.74 * glowLevel(u)),
      p: { power: (u) => 1.55 + 1.45 * dim(u) },
    });
    fx.shape(ring, {
      name: 'halo',
      dur: DURATION,
      pos: blossomCenter,
      size: (u) => haloQuad * smooth(glowLevel(u) / 0.25),
      color: 'primary',
      color2: 'core',
      glow: calm ? 0.5 : 0.82,
      alpha: (u) => 0.52 * glowLevel(u),
      p: {
        radius: (u) => (0.32 + 0.48 * (1 - 0.62 * dim(u))) / ROOM,
        width: (u) => (0.09 * glowLevel(u)) / ROOM,
        bloom: 0.88,
      },
    });
  } else {
    // Flat themes (toon/pixel): gentle six-ray floral gleam behind the blossom + one subtle thinning ring, zero ghosts.
    fx.shape(burst, {
      name: 'halo',
      dur: DURATION,
      pos: blossomCenter,
      size: (u) => haloSize * 0.66 * Math.max(0, (glowLevel(u) - 0.08) / 0.92),
      rot: (u) => (calm ? 0 : u * 0.45 * side),
      color: 'accent',
      color2: 'core',
      glow: 0.08,
      alpha: 1,
      p: {
        radius: 0.92,
        spikes: 6,
        sharp: 1.25,
        inner: 0.56,
        jitter: 0,
      },
    });
    fx.shape(solidRing, {
      name: 'halo',
      dur: DURATION,
      pos: blossomCenter,
      size: (u) => haloQuad * 0.74 * smooth((glowLevel(u) - 0.16) / 0.18),
      color: 'primary',
      color2: 'core',
      glow: 0,
      alpha: 1,
      p: {
        radius: (u) => (0.44 + 0.36 * (1 - 0.55 * dim(u))) / ROOM,
        width: (u) => (0.095 * Math.max(0, (glowLevel(u) - 0.20) / 0.80)) / ROOM,
      },
    });
  }

  // ---- 4. Bold drooping, wilting, dimming blossom riding the exact tip of the bending stalk.
  fx.shape(dimmingFlower, {
    name: 'blossom',
    dur: DURATION,
    pos: blossomCenter,
    size: (u) => blossomSize * 1.16 * life(u),
    rot: (u) => -stalkAngle(1, u),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.58 : 0.1,
    alpha: solidAlpha,
    p: {
      open: (u) => 1.0 - 0.68 * dim(u),
      glow: (u) => Math.max(0, 1.0 - 0.95 * dim(u)),
      petals,
      scale: 1,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 5. Loose petals shedding from the bending blossom along its arc and fluttering down under gravity.
  if (shed >= 1) {
    const taps = calm ? ([0.34] as const) : ([0.24, 0.42, 0.58] as const);
    const perTap = Math.max(1, Math.round((shed / taps.length) * (calm ? 0.55 : 1) * k));
    for (let i = 0; i < taps.length; i += 1) {
      const tu = taps[i]!;
      const atPos = blossomCenter(tu);
      const role: Role = i === 1 ? 'accent' : 'primary';
      fx.sprites({
        name: 'petals',
        at: tu * DURATION,
        sprite: 'petal',
        count: perTap,
        emit: 0.14,
        life: [0.44, 0.70],
        from: { shape: 'disc', r: blossomSize * 0.44, at: atPos },
        dir: -Math.PI / 2 + side * 0.4,
        spread: 1.3,
        speed: calm ? [0.22, 0.52] : [0.50, 1.18],
        gravity: 1.4,
        drag: 2.3,
        wobble: calm ? { amp: 0.015, freq: 1.2 } : { amp: 0.13, freq: 2.9 },
        size: [0.075, 0.115],
        aspect: [1.35, 1.85],
        rot: [0, TAU],
        spin: calm ? [-0.8, 0.8] : [-4, 4],
        sizeOver: keys([0, 0.5], [0.18, 1], [0.76, 0.85], [1, 0]),
        alphaOver: fade(0.08, 0.28),
        color: ['core', role, 'secondary'],
        glow: soft ? 0.48 : 0.08,
      });
    }
  }

  // ---- 6. Dimming pollen spores drifting lazily off the fading flower head (buoyant negative gravity).
  if (spores >= 1) {
    const pulses = calm ? ([0.12, 0.38] as const) : ([0.06, 0.28, 0.50] as const);
    const weights = calm ? ([0.55, 0.45] as const) : ([0.48, 0.34, 0.18] as const);
    for (let i = 0; i < pulses.length; i += 1) {
      const pu = pulses[i]!;
      const atPos = blossomCenter(pu);
      const cnt = Math.max(1, Math.round(spores * weights[i]! * (calm ? 0.6 : 1) * n));
      fx.sprites({
        name: 'spores',
        at: pu * DURATION,
        sprite: 'mote',
        count: cnt,
        emit: 0.16,
        life: [0.40, 0.66],
        from: { shape: 'ring', r: blossomSize * 0.52, at: atPos },
        dir: Math.PI / 2,
        spread: 1.55,
        speed: calm ? [0.14, 0.36] : [0.26, 0.72],
        gravity: -0.65,
        drag: 1.6,
        wobble: calm ? { amp: 0.015, freq: 1.2 } : { amp: 0.10, freq: 2.6 },
        size: [0.052, 0.086],
        sizeOver: keys([0, 0.45], [0.22, 1], [0.74, 0.72], [1, 0]),
        alphaOver: fade(0.10, 0.32),
        color: i === 0 ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
        glow: soft ? 0.90 : 0.15,
      });
    }
  }

  // ---- 7. Dimming light and subtle organic sound cues.
  const midPos = blossomCenter(0.28);
  fx.light({
    name: 'halo',
    pos: midPos,
    dur: DURATION,
    color: 'primary',
    radius: haloSize * 2.4 + 0.8,
    intensity: (u) => 1.35 * glowLevel(u),
  });

  fx.sound('sparkle', { at: 0.04, volume: 0.36, pitch: 1.15 });
  fx.sound('whoosh', { at: 0.22 * DURATION, volume: 0.30, pitch: 0.70 });
  fx.sound('pop', { at: (0.14 + dimSpan * 0.72) * DURATION, volume: 0.22, pitch: 0.65 });
}

export default defineEffect({
  id: 'nature.dimming-flower-stalk',
  title: 'Dimming flower stalk',
  category: 'nature',
  kind: 'glow',
  objects: ['stalk', 'leaves', 'blossom'],
  use: 'A luminous flower on a tall stalk bows gracefully downward while its blossom curls, dims out, and sheds petals and fading spores. Place at the soil line when vitality, light or magic drains away.',
  find: {
    en: [
      'bending flower stalk dimming',
      'dimming flower stalk',
      'wilting flower',
      'drooping flower',
      'fading blossom',
      'bending stem',
      'flower losing light',
      'dying glow flower',
      'wither',
      'bowing stalk',
    ],
    zh: ['花茎弯曲变暗', '枯萎的花', '低垂花茎', '花朵黯淡', '凋谢', '发光花熄灭'],
  },
  events: ['enemy.lost', 'death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 1.48],
  extentMax: 3.35,
  elemental: true,
  params: {
    height: { default: 2.35, min: 1.65, max: 2.85, about: 'Height of the flower stalk from soil to crown, in units.' },
    bend: { default: 1.95, min: 0.9, max: 2.5, about: 'How far the stalk bows over as it dims, in radians.' },
    thickness: { default: 0.20, min: 0.11, max: 0.29, about: 'Width of the flower stalk near its base, in units.' },
    blossomSize: { default: 0.78, min: 0.50, max: 1.02, about: 'Radius of the glowing flower head at the tip of the stalk, in units.' },
    petals: { default: 5, min: 3, max: 7, about: 'Number of petals on the blossom; rounded to a whole number.' },
    haloSize: { default: 1.12, min: 0.62, max: 1.55, about: 'Reach of the luminous aura dimming around the flower head, in units.' },
    dimSpan: { default: 0.56, min: 0.34, max: 0.68, about: 'Share of the play spent bending the stalk and dimming its light.' },
    shed: { default: 12, min: 0, max: 24, about: 'Loose petals falling from the drooping flower head; 0 for none.' },
    spores: { default: 18, min: 0, max: 36, about: 'Dimming pollen motes drifting off the fading blossom; 0 for none.' },
  },
  variants: {
    moonflower: {
      about: 'A tall silver-violet nocturnal flower slowly bowing with a wide dimming halo and abundant glowing spores.',
      colors: ['#8ec5ff', '#3c4a9e', '#d6b3ff', '#ffffff'],
      speed: 0.85,
      pitch: 0.88,
      params: { height: 2.65, bend: 2.25, blossomSize: 0.92, haloSize: 1.45, petals: 6, spores: 30, shed: 6 },
    },
    wither: {
      about: 'A parched amber-rust stalk drooping sharply and quickly, shedding a heavy shower of petals with no halo.',
      colors: ['#e07a38', '#6b2f1a', '#f5c26b'],
      speed: 1.25,
      pitch: 0.8,
      parts: { halo: { off: true } },
      params: { bend: 2.45, dimSpan: 0.36, blossomSize: 0.66, thickness: 0.14, shed: 22, spores: 6 },
    },
    emberBell: {
      about: 'A sturdy crimson-gold lantern blossom with four broad petals and bright drifting embers.',
      colors: ['#ff4f2e', '#7d1538', '#ffcf4d', '#fff3c4'],
      pitch: 1.15,
      params: { height: 2.0, thickness: 0.27, blossomSize: 0.96, petals: 4, haloSize: 1.38, spores: 28, shed: 10 },
    },
    tinyBud: {
      about: 'A short, delicate three-petal sprout nodding gently over a small spot.',
      colors: ['#7ce89e', '#1f6f54', '#d8ff78'],
      volume: 0.75,
      pitch: 1.25,
      params: { height: 1.70, bend: 1.2, thickness: 0.13, blossomSize: 0.56, petals: 3, haloSize: 0.72, shed: 4, spores: 10 },
    },
    hangingBloom: {
      about: 'A glowing pink blossom hangs from a slender arching stem and showers petals below.',
      colors: ['#ff92d2', '#ed739e', '#ffdc87', '#fff6de'],
      speed: 0.78,
      glow: 1.6,
      intensity: 1.35,
      parts: { leaves: { off: true }, petals: { size: 2 } },
      params: { height: 2.32, bend: 2.5, thickness: 0.12, blossomSize: 0.82, petals: 6, haloSize: 1.08, dimSpan: 0.43, shed: 24, spores: 0 },
    },
    descendingSap: {
      about: 'Against a dark background, a lime glow recedes down the center of a leafy stalk toward its base.',
      colors: ['#094a3b', '#06312e', '#10624c', '#ecff83'],
      glow: 1.1,
      parts: {
        stalk: { size: 1.85 },
        halo: { size: 0.6, colors: ['#53bd78', '#166d49', '#79db62', '#ecff83'] },
        blossom: { off: true },
        leaves: { colors: ['#177459', '#08473b', '#319764', '#45a875'] },
      },
      params: { height: 2.8, thickness: 0.29, bend: 0.9, blossomSize: 0.5, haloSize: 0.62, dimSpan: 0.68, shed: 0, spores: 0 },
    },
    amberFade: {
      about: 'A standalone amber glow cooling smoothly into deep red ember with faint fading motes.',
      colors: ['#ff2814', '#850a0a', '#e82a10', '#ffc400'],
      glow: 1.35,
      parts: {
        stalk: { off: true },
        leaves: { off: true },
        blossom: { off: true },
        petals: { off: true },
      },
      params: { height: 1.65, bend: 0.9, blossomSize: 0.5, haloSize: 1.5, dimSpan: 0.68, shed: 0, spores: 22 },
    },
    dandelionClock: {
      about: 'A pale white dandelion clock whose glowing gold seeds scatter and drop away as its slender stalk bows and dims.',
      colors: ['#f3efdc', '#5f8a4a', '#ffcf4d', '#fffdf2'],
      speed: 0.9,
      intensity: 1.3,
      wind: 0.75,
      pitch: 1.2,
      parts: {
        petals: { size: 2.4, glow: 1.7, colors: '#ffc531' },
        spores: { colors: '#fffbe6', size: 0.85 },
      },
      params: { height: 2.25, thickness: 0.12, blossomSize: 0.98, petals: 7, haloSize: 1.05, bend: 1.6, dimSpan: 0.62, shed: 24, spores: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
