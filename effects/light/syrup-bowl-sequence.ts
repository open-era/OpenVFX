import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rowBowl, rowHalo, rowPool, rowSyrup, syrupSteam } from '../../shapes/syrup-bowl-sequence.ts';

type Params = 'count' | 'spacing' | 'sequence' | 'bowlSize' | 'halo' | 'motes' | 'rise' | 'steam' | 'ripple';

const DURATION = 3.6;
const FADE = 0.55;
const GROW = 0.24;
const RIPPLE_TIME = 0.8;

function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Builds the full and reduced-motion (`calm`) plays from the same layers. */
function buildSequence(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, sequence, bowlSize, halo, motes, rise, steam, ripple } = fx.p;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const H = 0.5 * bowlSize * k;
  const soft = fx.look.edge > 0.2;
  const D = DURATION;
  const fadeStart = D - FADE;
  const endK = (t: number): number => 1 - smooth((t - fadeStart) / FADE);
  const litAt = (t: number, at: number): number => ease.outCubic(clamp01((t - at) / GROW));
  const flareAt = (t: number, at: number): number => {
    const d = (t - at) / 0.34;
    return d > 0 && d < 1 ? Math.sin(Math.PI * d) * (1 - d) : 0;
  };
  const waveAt = (t: number, at: number): number => (t <= at ? 0 : (t - at) / RIPPLE_TIME);

  const ats: number[] = [];
  for (let i = 0; i < n; i++) ats.push(0.3 + (n > 1 ? (i * sequence) / (n - 1) : 0) + fx.rand.range(-0.04, 0.04));
  const atOf = (i: number): number => ats[i] ?? 0;
  const litOf = (i: number) => (u: number): number => (i < n ? litAt(u * D, atOf(i)) : 0);
  const flareOf = (i: number) => (u: number): number => (i < n ? flareAt(u * D, atOf(i)) : 0);
  const waveOf = (i: number) => (u: number): number => (i < n ? waveAt(u * D, atOf(i)) : 0);
  const fadeCurve = (u: number): number => endK(u * D);
  // A short final alpha ramp: the shapes have already shrunk away by then, and a flat theme turns this into a
  // solid shrink instead of a see-through ghost.
  const layerFade = (u: number): number => clamp01((D - u * D) / 0.15);

  const halfSpan = ((n - 1) / 2) * spacing;
  const span = halfSpan + 0.95 * H + 0.09;
  const yc = 0.67 * H;
  const halfH = 0.77 * H;
  const rimY = 1.09 * H;

  const litP = { lit0: litOf(0), lit1: litOf(1), lit2: litOf(2), lit3: litOf(3), lit4: litOf(4) };
  const waveP = { wave0: waveOf(0), wave1: waveOf(1), wave2: waveOf(2), wave3: waveOf(3), wave4: waveOf(4) };
  const flareP = { flare0: flareOf(0), flare1: flareOf(1), flare2: flareOf(2), flare3: flareOf(3), flare4: flareOf(4) };

  // 1. Floor pools and ripple rings, lying flat on the ground plane, all bowls in one ground layer.
  const poolR = H * 1.25 * halo;
  const ringR = H * 1.9 * ripple;
  const reachR = Math.max(poolR, ringR);
  fx.shape(rowPool, {
    name: 'pools', space: 'ground', dur: D, pos: [0, 0.02],
    size: [halfSpan + reachR + 0.12, reachR * 0.68],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.8 : 0.2, alpha: layerFade,
    p: { count: n, gap: spacing, poolR, ringR, fade: fadeCurve, ...litP, ...waveP },
  });

  // 2. Soft halos behind the row: one radial glow per bowl, swelling with a flare as its bowl catches.
  const glowK = (soft ? 1.7 : 1.0) * halo;
  const maxR = H * glowK * 1.25;
  fx.shape(rowHalo, {
    name: 'glow', dur: D, pos: [0, rimY],
    size: [halfSpan + 0.08 + maxR, maxR],
    color: 'primary', color2: 'accent',
    glow: 0.88, alpha: layerFade,
    p: { count: n, gap: spacing, H, glowK, fade: fadeCurve, ...litP, ...flareP },
  });

  // 3. Ceramic bowls (objects): the whole row stands on the ground in one wide layer.
  fx.shape(rowBowl, {
    name: 'bowls', dur: D, pos: [0, yc],
    size: [span, halfH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.1 : 0, alpha: layerFade,
    p: { count: n, gap: spacing, H, yc, fade: fadeCurve, ...litP },
  });

  // 4. Glossy syrup in every bowl mouth, on one layer over the bowls, with a ripple ring as each catches.
  fx.shape(rowSyrup, {
    name: 'syrup', dur: D, pos: [0, yc],
    size: [span, halfH],
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: soft ? 0.7 : 0.15, alpha: layerFade,
    p: { count: n, gap: spacing, H, yc, fade: fadeCurve, ...litP, ...waveP },
  });

  // 5-8. Per bowl: rising 3D motes, a sweet mist volume, a point light and a chime when it catches.
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing;
    const at = atOf(i);

    fx.field({
      name: 'motes', sprite: 'mote', at: at + 0.04, dur: 1.25,
      count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.32,
      life: [0.5, 0.92],
      from3d: { shape: 'sphere', r: 0.28 * bowlSize, at: [x, rimY + 0.02, 0] },
      speed: [0.15 * bowlSize, 0.55 * bowlSize], drag: 0.7,
      gravity: -(0.55 + 0.25 * rise) * bowlSize,
      gravityZ: -0.12 * rise,
      size: [0.032 * bowlSize, 0.075 * bowlSize],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 0.82], [1, 0]),
      alphaOver: keys([0, 0.12], [0.2, 1], [0.72, 0.7], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });

    fx.volume({
      name: 'steam', material: 'steam', fallback: syrupSteam,
      at: at + 0.12, dur: 1.1,
      pos: (u: number) => [x + 0.05 * Math.sin(u * 3.2 + i * 1.7), rimY + 0.12 + (0.5 + 0.25 * rise) * u],
      size: [
        (u: number) => (0.2 + 0.24 * u) * bowlSize * (0.8 + 0.45 * steam) * endK(at + 0.12 + u * 1.1),
        (u: number) => (0.14 + 0.2 * u) * bowlSize * (0.8 + 0.45 * steam) * endK(at + 0.12 + u * 1.1),
      ],
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0.12,
      alpha: keys([0, 0], [0.14, 0.92], [0.55, 0.62], [0.86, 0.22], [1, 0]),
      p: { age: (u: number) => u },
      density: Math.min(1.2, 1.05 * steam), thickness: 0.75, turbulence: 0.75 * Math.sqrt(steam), flow: 0.55,
    });

    fx.light({
      name: 'glow', color: 'primary', at, dur: D - at,
      intensity: (u: number) => {
        const t = at + u * (D - at);
        return endK(t) * (0.25 + 1.1 * litAt(t, at));
      },
      radius: 1.5 * H * halo + 0.4,
      pos: [x, rimY * 0.9],
    });

    fx.sound('chime', { at, pitch: 1.12 + i * 0.13, volume: calm ? 0.13 : 0.17 });
  }
}

export default defineEffect<Params>({
  id: 'light.syrup-bowl-sequence',
  title: 'Syrup bowls lighting in sequence',
  category: 'light',
  use: 'Place along a shrine shelf or banquet table when a row of syrup bowls should catch a warm glow one after another.',
  find: {
    en: ['syrup bowls lighting in sequence', 'bowls of syrup glowing one by one', 'row of bowls lighting in order', 'shrine offering bowls light up'],
    zh: ['糖浆碗依次亮起', '一排碗逐个发光', '供奉糖浆碗点亮', '糖浆碗灯序'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once', duration: DURATION, extent: 3.35, extentMax: 5.4, center: [0, 0.35],
  kind: 'lamprow', objects: ['bowls'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of bowls, rounded to the nearest whole bowl.' },
    spacing: { default: 1.35, min: 1.2, max: 1.65, about: 'Distance between neighbouring bowl centres in units.' },
    sequence: { default: 1.25, min: 0.7, max: 1.9, about: 'Seconds from lighting the first bowl to lighting the last.' },
    bowlSize: { default: 1, min: 0.78, max: 1.25, about: 'Size of each ceramic bowl and its syrup surface.' },
    halo: { default: 1, min: 0.6, max: 1.35, about: 'Reach and strength of each bowl halo and ground pool.' },
    motes: { default: 12, min: 4, max: 24, about: 'Rising sugar motes given off by each bowl.' },
    rise: { default: 1, min: 0.5, max: 1.8, about: 'How high the motes and sweet mist lift as they fade.' },
    steam: { default: 0.8, min: 0, max: 1.5, about: 'Amount and density of sweet mist above each hot bowl; 0 for none.' },
    ripple: { default: 1, min: 0.5, max: 1.6, about: 'Reach of the ripple ring spreading over the floor.' },
  },
  variants: {
    quick: {
      about: 'Five small bowls close together light in a fast ripple with only a little mist.',
      params: { count: 5, spacing: 1.2, sequence: 0.7, bowlSize: 0.85, motes: 6, steam: 0.3, halo: 0.9, ripple: 0.9 },
      speed: 1.15,
    },
    grand: {
      about: 'Five large bowls spaced wide light slowly under broad halos and ground pools.',
      params: { count: 5, spacing: 1.6, sequence: 1.9, bowlSize: 1.22, halo: 1.3, ripple: 1.45, rise: 1.35 },
      speed: 0.9,
    },
    misty: {
      about: 'Cool blue bowls roll out heavy sweet mist and skip the ground pools and ripple rings.',
      colors: ['#8fd8ff', '#3f7fb5', '#d8f4ff', '#ffffff'],
      params: { steam: 1.5, rise: 1.6, motes: 5, halo: 0.85, ripple: 0.7 },
      speed: 0.95,
      parts: { pools: { off: true } },
    },
    amber: {
      about: 'Warm amber syrup bowls light briskly with tight bright halos and almost no steam.',
      colors: ['#ffb347', '#a8541a', '#ffe08a', '#fff7e0'],
      params: { sequence: 0.8, steam: 0.15, halo: 1.2, motes: 18, ripple: 0.8 },
    },
  },
  build(fx) {
    buildSequence(fx, false);
  },
  reduced(fx) {
    buildSequence(fx, true);
  },
});
