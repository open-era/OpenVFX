import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { haze } from '../../shapes/warp.ts';
import { mirageVan } from '../../shapes/ambient-mirage.ts';

type Params = 'size' | 'hazeDepth' | 'shimmer' | 'shimmerSpeed' | 'stretch' | 'strips' | 'breakup' | 'cloud' | 'sheen' | 'motes';

// The van quad is this much lower than it is wide; the van's ground line sits half way down its lower half.
const SQUASH = 0.6;
const GROUND = -0.5;

/** The calm version holds the strips nearly still and sends no motes up; the picture is otherwise the same. */
function mirage(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.size * k;
  const H = W * SQUASH;
  const floorY = GROUND * H;
  const w = fx.p.cloud * 0.35;
  const soft = fx.p.cloud > 0 ? 0.12 : 0;
  // A cloud passes in the middle of every period: the strips rejoin into a whole van, then let go again.
  const whole = (u: number): number => ease.smooth(Math.min(1, Math.max(0, (w + soft - Math.abs(u - 0.5)) / 0.12)));

  // The van: stretched, sliding in strips and breaking apart; whole when the cloud passes. When stopped it melts
  // into strips and shrinks away.
  fx.shape(mirageVan, {
    name: 'van', size: [W, H], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: {
      strips: fx.p.strips, shimmer: calm ? fx.p.shimmer * 0.25 : fx.p.shimmer, cycles: calm ? 0 : fx.p.shimmerSpeed,
      stretch: fx.p.stretch, breakup: fx.p.breakup, calm: calm ? 0.7 : whole, phase: fx.rand.next(),
    },
    close: {
      size: keys([0, 1], [0.7, 0.8], [1, 0]),
      alpha: keys([0, 1], [0.8, 1], [1, 0]),
      p: { calm: keys([0, 1], [0.5, 0]), breakup: keys([0, 1], [0.6, 2.2]) },
    },
  });

  // The sheet of light lying on the tarmac under it: two wavering lines of mirage.
  for (const [i, lift] of [0, 0.14].entries()) {
    fx.ribbon({
      name: 'sheen', path: (s, u) => [(s - 0.5) * 2 * W * 0.95, floorY - lift * H + 0.04 * H * Math.sin(Math.PI * 2 * (s * (5 + 2 * i) + u * 2 * (1 + i)))],
      head: 1, tail: 0, width: 0.07 * H * fx.p.sheen, taper: (s) => Math.sin(Math.PI * s) ** 0.6, color: i === 0 ? 'core' : 'accent',
      alpha: 0.7, glow: 0.8, close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.5, 0]) },
    });
  }

  // The air itself bends the game's picture over the van and the ground, where the host can; elsewhere the
  // strips alone carry it.
  fx.post(haze, {
    name: 'sheen', anchored: true, color: 'core', fallback: 'none', close: { alpha: keys([0, 1], [0.6, 0]) },
    p: { width: W * 1.3, height: H * 1.8, lift: H * 0.25, amount: 0.03 * fx.p.hazeDepth, grain: 0.4, rise: calm ? 0.3 : 1.4 },
  });

  // Specks of light lifting off the hot ground. Their longest life is half the period.
  if (!calm && fx.p.motes >= 1) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [1, 2], from: { shape: 'box', w: W * 0.9, h: 0.05 * H, at: [0, floorY] },
      dir: Math.PI / 2, spread: 0.6, speed: [0.2, 0.6], gravity: -0.15, drag: 0.4, wobble: { amp: 0.2, freq: 1.2 }, size: [0.04, 0.08],
      sizeOver: bump(0.4), alphaOver: bump(0.4), color: ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.sound('rise', { volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.summer-holidays',
  title: 'Summer Heat Mirage',
  category: 'ambient',
  kind: 'shimmer',
  objects: ['van'],
  use: 'Midday heat over tarmac: a distant van, or any bright object, stretches and swims in wavering strips, and rejoins when a cloud passes. Place it on the ground where the thing stands; stop it to let the shimmer melt away.',
  find: {
    en: ['heat haze', 'mirage', 'summer heat', 'ice cream van', 'tarmac shimmer', 'midday heat', 'heat shimmer', 'hot road', 'summer holidays'],
    zh: ['热浪', '海市蜃楼', '夏日', '冰淇淋车', '路面热气', '暑假'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: 4,
  release: 0.8,
  attack: 0.4,
  extent: 1.9,
  // At size 3 the van quad is 3 units wide and the haze oval reaches a little beyond it.
  extentMax: 3.6,
  needs: ['scene-image'],
  source: 'summer-holidays/ice-van-on-the-tarmac',
  params: {
    size: { default: 1.8, min: 1, max: 3, about: 'Half-width of the van in units.' },
    hazeDepth: { default: 1, min: 0, max: 2, about: 'How hard the heat bends the picture behind it, where the game lets it: 0 for none, 2 a deep wobble.' },
    shimmer: { default: 0.08, min: 0, max: 0.2, about: 'How far the strips of the van slide sideways: 0 holds them in line, 0.2 tears them wide.' },
    shimmerSpeed: { default: 6, min: 2, max: 12, about: 'How many times the strips wobble in 4 s: 2 is a slow swim, 12 a nervous quiver. Rounded.' },
    stretch: { default: 1.25, min: 1, max: 1.5, about: 'How tall the heat stretches the van: 1 is its true height, 1.5 half again as tall.' },
    strips: { default: 14, min: 6, max: 24, about: 'How many horizontal strips the van is cut into: few is chunky, many is fine and glassy. Rounded.' },
    breakup: { default: 0.35, min: 0, max: 0.8, about: 'How much of each strip the heat cuts away: 0 keeps the strips touching, 0.8 leaves thin slivers.' },
    cloud: { default: 0.4, min: 0, max: 1, about: 'How long a passing cloud lets the van rejoin in every 4 s: 0 never, 1 most of the time.' },
    sheen: { default: 1, min: 0, max: 2, about: 'How thick the wavering lines of light on the tarmac are; 0 for none.' },
    motes: { default: 5, min: 0, max: 14, about: 'Specks of light lifting off the hot ground each second; 0 for none.' },
  },
  variants: {
    scorcher: {
      about: 'A blistering afternoon: the van is stretched tall and torn into slivers, with a deep haze and many rising specks.',
      colors: { primary: '#ff8c1a', secondary: '#b3361f', accent: '#ffe08a', core: '#fff4d6' },
      params: { stretch: 1.5, breakup: 0.7, shimmer: 0.16, hazeDepth: 2, motes: 14, cloud: 0.1 },
    },
    seaside: {
      about: 'A cooler seaside afternoon: a blue and white van that is mostly whole, with a slow, gentle swim and a long cloud.',
      colors: ['#4fc3ff', '#1d6fb8', '#fff3b0', '#ffffff'], params: { shimmer: 0.04, shimmerSpeed: 3, cloud: 0.9, breakup: 0.15, stretch: 1.1, hazeDepth: 0.5 },
    },
    dusk: {
      about: 'A warm evening mirage: a violet and rose van that wavers slowly and rejoins for long moments.',
      colors: ['#d94f9a', '#5a2b8a', '#ffc46b'], params: { shimmerSpeed: 2, cloud: 0.7, strips: 20, motes: 9, size: 2.2 },
    },
    glitchy: {
      about: 'A broken mirage: coarse chunky strips jumping fast, never rejoining, with no light on the ground.',
      params: { strips: 7, shimmerSpeed: 12, shimmer: 0.2, breakup: 0.6, cloud: 0, sheen: 0 }, parts: { sheen: { off: true } },
    },
    distantLights: {
      about: 'Heat shimmer ripples through a band of amber and blue lights along a distant skyline.',
      colors: { accent: '#ff7e19', core: '#2699f3' }, glow: 1.65,
      params: { size: 2.1, hazeDepth: 1.7, sheen: 1.2, motes: 14 },
      parts: { van: { off: true }, motes: { speed: 0.55, stretch: [1.5, 0.62], offset: [0, -0.28], size: 2.6 } },
    },
    syrupShimmer: {
      about: 'Slow golden heat shimmer wavering over hot amber syrup with rising thermal haze and warm surface glints.',
      colors: { primary: '#a8480a', secondary: '#5e2104', accent: '#d46210', core: '#ffcc66' },
      speed: 0.6, glow: 1.75,
      params: { size: 1.65, hazeDepth: 2, sheen: 2, motes: 11 },
      parts: {
        van: { off: true },
        sheen: { offset: [0, 0.15], stretch: [0.95, 0.58], size: 1.3 },
        motes: { offset: [0, 0.18], speed: 0.9, size: 2.2, stretch: [2.0, 0.6] },
      },
    },
    goldFogShimmer: {
      about: 'Luminous gold shimmer waves rippling softly through drifting pale fog.',
      colors: { primary: '#d4a017', secondary: '#cdd8e0', accent: '#d99800', core: '#ffd700' },
      speed: 0.7, glow: 1.7,
      params: { size: 1.55, hazeDepth: 1.9, sheen: 2, motes: 10 },
      parts: {
        van: { off: true },
        sheen: { offset: [0, 0.55], stretch: [1.1, 0.78], size: 1.35 },
        motes: {
          colors: ['#e8eff4', '#cdd8e0'],
          blend: 'normal',
          offset: [0, 0.14], speed: 0.5, size: 9.5, stretch: [2.4, 1.25],
        },
      },
    },
    boostRipple: {
      about: 'A boost heat ripple: fast bright ripples race along the road behind the van while the van holds steady.',
      colors: { primary: '#ff7a00', secondary: '#b8400f', accent: '#ffe066', core: '#ffffff' },
      speed: 1.6, glow: 1.4,
      params: { shimmer: 0.025, hazeDepth: 0.9, sheen: 2, motes: 3, cloud: 0.75, breakup: 0.2, stretch: 1.15 },
      parts: {
        van: { offset: [0.8, 0.08], size: 0.9 },
        sheen: { offset: [-1.15, 0.04], stretch: [1.3, 1.15], size: 0.9, speed: 5, glow: 1.5 },
      },
    },
  },
  build(fx) {
    mirage(fx, false);
  },
  reduced(fx) {
    mirage(fx, true);
  },
});
