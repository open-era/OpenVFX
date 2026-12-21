import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { amberSapDrop, barkCleft, sapBacklight, sapSunRays } from '../../shapes/backlit-amber-sap.ts';

type Params =
  | 'sapSize'
  | 'glowSpread'
  | 'rayCount'
  | 'rayLength'
  | 'bubbles'
  | 'breathDepth'
  | 'dripRate'
  | 'moteRate';

// Two seconds: an exact whole number of steps in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.55;
const OPEN = 0.32;

/** Clean closing curve over release: shrinks everything smoothly to zero by e = 0.58 with no ghosting. */
function closeShut(e: number): number {
  if (e > 0.58) return 0;
  return 1 - ease.in(e / 0.58);
}

/** Sunbeams and backlight dim slightly earlier than the solid sap body. */
function closeLight(e: number): number {
  if (e > 0.48) return 0;
  return 1 - ease.in(e / 0.48);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const size = fx.p.sapSize;
  const spread = fx.p.glowSpread;
  const rays = Math.round(fx.p.rayCount);
  const rayLen = fx.p.rayLength;
  const clarity = fx.p.bubbles;
  const breath = calm ? 0 : fx.p.breathDepth;
  const drips = fx.p.dripRate;
  const motes = fx.p.moteRate;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const S = size * k;
  const tilt = fx.rand.range(-0.08, 0.08);
  const introScale = (u: number): number => 0.16 + 0.84 * ease.outBack(u);
  const introGlow = (u: number): number => 0.25 + 0.75 * ease.outCubic(u);

  // Seamless periodic sun-canopy breath: starts and ends at 0.5 so intro -> loop has zero seam.
  const pulseAt = (u: number): number => Math.max(0, Math.min(1, 0.5 + breath * Math.sin(u * TAU)));
  const haloPower = (u: number): number => 0.62 + 0.56 * pulseAt(u);
  const rayPulse = (u: number): number => 0.35 + 0.65 * pulseAt(u);

  const haloQuad = S * (0.94 + 0.54 * spread);
  const rayQuad = S * (0.92 + 0.62 * rayLen);
  const barkQuadW = S * 0.72;
  const barkQuadH = S * 0.84;
  const barkPos = [-S * 0.14, S * 0.12] as const;
  const sapQuad = S * 0.9;
  const sapPos = [S * 0.06, -S * 0.02] as const;

  // ---- 1. Backlit solar halo blooming behind the sap globule (plus matching host light under same part)
  fx.shape(sapBacklight, {
    name: 'backlight', loop: false, dur: OPEN, pos: sapPos, rot: tilt,
    size: (u) => haloQuad * introScale(u),
    color: 'primary', color2: 'accent', color3: hot('backlight'),
    glow: soft ? 0.66 : 0,
    p: { power: (u) => 0.85 * introGlow(u), spread: 0.76 + 0.12 * (spread - 0.55), shimmer: calm ? 0 : 0.65 },
    close: { size: closeLight },
  });
  fx.shape(sapBacklight, {
    name: 'backlight', at: OPEN, pos: sapPos, rot: tilt,
    size: (u) => haloQuad * (1 + breath * 0.12 * Math.sin(u * TAU)),
    color: 'primary', color2: 'accent', color3: hot('backlight'),
    glow: soft ? 0.68 : 0,
    p: { power: haloPower, spread: 0.76 + 0.12 * (spread - 0.55), shimmer: calm ? 0 : 0.7 },
    close: { size: closeLight },
  });
  fx.light({
    name: 'backlight', at: OPEN, pos: sapPos,
    color: 'primary',
    intensity: (u) => (0.7 + 0.45 * spread) * (0.82 + 0.35 * pulseAt(u)),
    radius: haloQuad * 1.45 + 0.8,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 2. Backlit canopy sunbeams fanning around the sap globule
  fx.shape(sapSunRays, {
    name: 'sunRays', loop: false, dur: OPEN, pos: sapPos, rot: tilt,
    size: (u) => rayQuad * introScale(u),
    color: 'accent', color2: 'primary', color3: hot('sunRays'),
    glow: soft ? 0.72 : 0,
    p: { count: rays, reach: 0.80 + 0.12 * (rayLen - 0.5), pulse: (u) => 0.65 * introGlow(u) },
    close: { size: closeLight },
  });
  fx.shape(sapSunRays, {
    name: 'sunRays', at: OPEN, pos: sapPos, rot: tilt,
    size: rayQuad,
    color: 'accent', color2: 'primary', color3: hot('sunRays'),
    glow: soft ? 0.76 : 0,
    p: { count: rays, reach: 0.80 + 0.12 * (rayLen - 0.5), pulse: rayPulse },
    close: { size: closeLight },
  });

  // ---- 3. Gnarled tree bark ridge with warm backlit rim light along the sap cleft
  fx.shape(barkCleft, {
    name: 'bark', loop: false, dur: OPEN, pos: barkPos, rot: tilt,
    size: [(u) => barkQuadW * introScale(u), (u) => barkQuadH * introScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    p: { backlight: (u) => 0.75 * introGlow(u), grain: 0.68 },
    close: { size: closeShut },
  });
  fx.shape(barkCleft, {
    name: 'bark', at: OPEN, pos: barkPos, rot: tilt,
    size: [barkQuadW, barkQuadH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    p: { backlight: (u) => 0.58 + 0.42 * pulseAt(u), grain: 0.68 },
    close: { size: closeShut },
  });

  // ---- 4. Hero translucent amber sap globule with internal caustic lens, bubbles and glossy rim
  fx.shape(amberSapDrop, {
    name: 'sap', loop: false, dur: OPEN, pos: sapPos, rot: tilt,
    size: (u) => sapQuad * introScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.18 : 0,
    p: { clarity, glow: soft ? 0.82 : 0, pulse: (u) => 0.5 * introGlow(u) },
    close: { size: closeShut },
  });
  fx.shape(amberSapDrop, {
    name: 'sap', at: OPEN, pos: sapPos, rot: tilt,
    size: (u) => sapQuad * (1 + breath * 0.05 * Math.sin(u * TAU)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.2 : 0,
    p: { clarity, glow: soft ? 0.85 : 0, pulse: pulseAt },
    close: { size: closeShut },
  });

  // ---- 5. Viscous glowing sap droplets detaching and falling from the lower tip under real gravity (max life 0.5 s divides PERIOD 2 s)
  const particleClose = { size: keys([0, 1], [0.34, 0]) };
  if (drips > 0) {
    fx.sprites({
      name: 'drips', sprite: 'mote',
      rate: drips * n,
      life: [0.34, 0.5],
      from: { shape: 'disc', r: S * 0.06, at: [sapPos[0] + S * 0.05, sapPos[1] - S * 0.58] },
      dir: -Math.PI / 2, spread: 0.2,
      speed: [0.16, 0.44],
      gravity: 3.3,
      drag: 0.55,
      size: [0.082 * k, 0.132 * k],
      aspect: [1.35, 1.8],
      rot: 'velocity',
      sizeOver: keys([0, 0.45], [0.22, 1], [0.76, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.28),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.65 : 0.1,
      close: particleClose,
    });
  }

  // ---- 6. Sunlit forest pollen and dust motes floating through the warm backlight (max life 1 s divides PERIOD 2 s)
  if (motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'flare',
      rate: motes * n,
      life: [0.55, 1],
      from: { shape: 'disc', r: S * 0.72, at: [sapPos[0], sapPos[1] + S * 0.06] },
      dir: Math.PI / 2, spread: 2.0,
      speed: [0.22, 0.54],
      gravity: -0.58,
      drag: 1.1,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.4 },
      size: [0.074 * k, 0.122 * k],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.74, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.16, 0.32),
      rot: [-0.4, 0.4],
      spin: calm ? 0 : [-1.2, 1.2],
      color: [hot('motes'), 'accent', 'primary'],
      glow: soft ? 0.92 : 0.2,
      close: particleClose,
    });

    // Soft closing drift of backlit motes when the glow dims out.
    fx.sprites({
      name: 'motes', when: 'stop', sprite: 'mote',
      count: Math.max(4, Math.round(motes * 0.45)) * n, emit: 0.08,
      life: [0.16, 0.28],
      from: { shape: 'disc', r: S * 0.36, at: sapPos },
      dir: Math.PI / 2, spread: 2.2,
      speed: [0.35, 0.95],
      gravity: -0.9,
      drag: 1.4,
      size: [0.058 * k, 0.095 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: [hot('motes'), 'primary', 'accent'],
      glow: soft ? 0.9 : 0.18,
    });
  }

  fx.sound('sparkle', { at: 0.04, pitch: 1.04, volume: 0.36 });
  fx.sound('charge', { loop: true, pitch: 0.78, volume: 0.24 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.92, volume: 0.4 });
}

export default defineEffect({
  id: 'light.backlit-amber-sap-glow',
  title: 'Backlit Amber Sap Glow',
  category: 'light',
  use: 'Place on a tree trunk, resin node or forest shrine to show sunlight blazing through a translucent bead of dripping amber sap.',
  find: {
    en: [
      'backlit amber sap glow',
      'glowing tree sap',
      'amber resin glow',
      'sunlit sap droplet',
      'translucent amber bead',
      'honey sap backlight',
      'dripping resin light',
    ],
    zh: [
      '背光琥珀树汁微光',
      '透光琥珀树脂',
      '树汁背光发光',
      '琥珀滴落微光',
      '阳光穿透树脂',
      '发光树液',
    ],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 1.65,
  extentMax: 2.65,
  elemental: true,
  kind: 'glow',
  objects: ['bark', 'sap'],
  params: {
    sapSize: {
      default: 1, min: 0.65, max: 1.38,
      about: 'Overall size of the translucent sap globule and bark cleft in units.',
    },
    glowSpread: {
      default: 1, min: 0.55, max: 1.5,
      about: 'Reach and fullness of the backlit solar halo blooming behind the sap.',
    },
    rayCount: {
      default: 7, min: 3, max: 12,
      about: 'Number of backlit sunbeams fanning outward from behind the sap globule.',
    },
    rayLength: {
      default: 1, min: 0.5, max: 1.5,
      about: 'How far the backlit canopy sunbeams extend past the sap edge.',
    },
    bubbles: {
      default: 0.65, min: 0.1, max: 1,
      about: 'Prominence of trapped micro-bubbles and internal refractive caustic bands inside the sap.',
    },
    breathDepth: {
      default: 0.35, min: 0, max: 0.65,
      about: 'How deeply the backlight swells and pulses across each loop; 0 holds steady.',
    },
    dripRate: {
      default: 5, min: 0, max: 10,
      about: 'Viscous glowing sap droplets detaching and falling from the lower tip per second; 0 for none.',
    },
    moteRate: {
      default: 10, min: 0, max: 24,
      about: 'Sunlit pollen and dust motes drifting through the warm halo per second; 0 for none.',
    },
  },
  variants: {
    goldenAmber: {
      about: 'Rich golden pine resin glowing brightly under afternoon sunbeams with wide halo and warm caustics.',
      colors: ['#f59e0b', '#7c2d12', '#fde047', '#fffbeb'],
      params: { glowSpread: 1.32, rayCount: 9, rayLength: 1.25, bubbles: 0.85 },
    },
    crimsonMyrrh: {
      about: 'Deep ruby-red myrrh sap oozing slowly with heavy resin drips and focused narrow beams.',
      colors: ['#e11d48', '#4c0519', '#fb923c', '#fff1f2'],
      speed: 0.8,
      params: { dripRate: 9, rayCount: 5, rayLength: 0.72, glowSpread: 0.85 },
    },
    emeraldResin: {
      about: 'Floating luminous emerald forest nectar on its own, with bark and drips hidden.',
      colors: ['#10b981', '#064e3b', '#bef264', '#ecfdf5'],
      params: { sapSize: 1.18, glowSpread: 1.25, breathDepth: 0.52, moteRate: 18 },
      parts: { bark: { off: true }, drips: { off: true } },
    },
    frostNectar: {
      about: 'Compact icy-blue crystalline sap glowing briskly with sharp sunbeams and dense drifting motes.',
      colors: ['#38bdf8', '#1e3a8a', '#e0f2fe', '#ffffff'],
      scale: 0.72,
      params: { rayCount: 11, rayLength: 1.35, bubbles: 0.95, dripRate: 1, moteRate: 20 },
    },
    crystalDrip: {
      about: 'A polished violet crystal glows from within and drips cyan light.',
      colors: ['#8055ff', '#21094c', '#a8ffff', '#f5fdff'],
      scale: 1.25,
      params: { sapSize: 0.84, glowSpread: 0.7, rayCount: 6, rayLength: 0.8, bubbles: 0.1, breathDepth: 0.22, dripRate: 5, moteRate: 3 },
      parts: {
        bark: { off: true },
        sap: { size: 0.9 },
        drips: { colors: ['#9affff', '#68dfff', '#b2a2ff'], size: 1.12 },
      },
    },
    cutStemBeads: {
      about: 'Small pale-green sap beads cling and ooze at a fresh stem cut, with the bark and sunbeams hidden.',
      colors: ['#b8e66a', '#35521b', '#f2ff9e', '#f7ffe0'],
      scale: 0.74,
      params: { sapSize: 0.65, glowSpread: 0.55, rayCount: 3, rayLength: 0.5, bubbles: 0.95, breathDepth: 0.1, dripRate: 10, moteRate: 2 },
      parts: {
        bark: { off: true },
        sunRays: { off: true },
        sap: { size: 0.78 },
        drips: { colors: ['#d8ff8a', '#a9e85f', '#f7ffe0'], size: 1.55, speed: 0.4 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
