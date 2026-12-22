import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { amberBlueBreath } from '../../shapes/amber-blue-breath.ts';

type Param = 'depth' | 'swing' | 'warmth' | 'reach' | 'softness' | 'dwell' | 'bias' | 'halo';

/** Three seconds per breath: a whole number of drawings at both 15 and 12 frames a second, and slow enough to read. */
const DURATION = 3;
/** Seconds the warmth lags the brightness, so the gold lingers as the light starts to sink. */
const LAG = 0.055;

/** Shared builder for the normal and reduced-motion plays. `calm` holds a steady, gentle mid-breath wash. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { depth, swing, warmth, reach, softness, dwell, bias, halo } = fx.p as Record<Param, number>;
  const gain = Math.min(1.2, Math.pow(fx.intensity, 0.35));
  const seed = fx.rand.next();
  // Each play places the lamp a little differently, so no two plays are the same picture.
  const biasX = fx.rand.range(-0.16, 0.16);
  const exponent = 1 / (1 + 2.6 * dwell);

  // Breath brightness 0 at the trough, 1 at the crest; dwell holds the crest longer. Seamless over the period.
  const breathAt = calm
    ? (): number => 0.58
    : (u: number): number => Math.pow(0.5 - 0.5 * Math.cos(TAU * u), exponent);
  // Warmth follows the breath a touch late: amber at the crest, cooling to blue as the frame dims.
  const warmAt = calm
    ? (): number => clamp01(1 - 0.34 * warmth)
    : (u: number): number => {
      const lagged = 0.5 - 0.5 * Math.cos(TAU * (u - LAG));
      return clamp01(1 - warmth * (1 - lagged));
    };
  const shared = {
    warm: warmAt,
    breath: breathAt,
    swing,
    depth,
    reach,
    soft: softness,
    biasX,
    biasY: bias,
    halo,
    seed,
  };
  // Reduced motion holds one calm breath steadily from the first frame to the last, with no fades to pulse.
  const still = calm ? { loop: false, dur: 1e9, close: { alpha: 1 } } : {};

  // 1. The main full-frame breathing wash: amber at the crest, cooling to blue at the dim point.
  fx.post(amberBlueBreath, {
    name: 'breath', color: 'primary', color2: 'secondary', color3: 'core',
    ...still, alpha: 0.86 * gain, p: { ...shared, layer: 0 },
  });
  // 2. Soft edge shade that deepens in cool blue as the light sinks, with a warm inner lip.
  fx.post(amberBlueBreath, {
    name: 'shade', color: 'secondary', color2: 'core', color3: 'primary',
    ...still, alpha: 0.92 * gain, p: { ...shared, layer: 1, seed: (seed + 0.37) % 1 },
  });
  // 3. The warm lamp halo swelling at the light centre with each breath.
  fx.post(amberBlueBreath, {
    name: 'lamp', color: 'primary', color2: 'core',
    ...still, alpha: 0.78 * gain, p: { ...shared, layer: 2 },
  });
  fx.sound('hum', { loop: true, volume: 0.28, pitch: 0.86 });
}

export default defineEffect({
  id: 'screen.amber-blue-breath',
  title: 'Amber and blue breathing light',
  category: 'screen',
  use: 'Play over the whole view for a slow full-screen pulse that breathes from warm amber to cool blue and back.',
  find: {
    en: [
      'slow fullscreen amber blue pulse',
      'slow amber and blue screen pulse',
      'breathing amber blue light',
      'full screen warm cool colour pulse',
      'quiet street breathing light',
    ],
    zh: ['缓慢全屏琥珀蓝脉冲', '琥珀蓝呼吸光', '全屏暖冷色调脉冲', '安静街灯呼吸光'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  attack: 0.4,
  extent: 4,
  kind: 'wash',
  objects: [],
  source: 'illuminated-tram-parade/quiet-street-breathing-light',
  params: {
    depth: { default: 0.26, min: 0.08, max: 0.4, about: 'How far in from the frame edge the soft shade reaches at the dimmest point.' },
    swing: { default: 0.52, min: 0.2, max: 0.85, about: 'How far the frame dims at the trough of each breath.' },
    warmth: { default: 0.82, min: 0.1, max: 1, about: 'How far the colour cools from amber toward blue at the dim point; 0.1 keeps it nearly all amber.' },
    reach: { default: 0.58, min: 0.32, max: 0.84, about: 'Radius of the bright lamp opening around the light centre.' },
    softness: { default: 1, min: 0.45, max: 1.85, about: 'Softness of the falloff from the lamp opening out into the frame.' },
    dwell: { default: 0.22, min: 0, max: 0.44, about: 'How long each breath lingers near its bright crest; 0 for a plain cosine rise and fall.' },
    bias: { default: 0.16, min: -0.42, max: 0.42, about: 'Vertical place of the lamp light; positive sits above the frame centre.' },
    halo: { default: 0.55, min: 0.24, max: 0.92, about: 'Size of the warm lamp halo around the light centre.' },
  },
  variants: {
    amberBlue: {
      about: 'A clear amber glow that cools to deep blue on every slow breath.',
      colors: ['#ffbf00', '#0080ff'],
      params: { warmth: 1, depth: 0.32, dwell: 0.3 },
    },
    nightWatch: {
      about: 'A deep, slow midnight-blue breath with a narrow lamp halo high in the frame.',
      colors: ['#ffcf7a', '#1f4fd8', '#8fb6ff'],
      speed: 0.8,
      params: { dwell: 0.4, warmth: 0.95, depth: 0.38, reach: 0.42, bias: 0.3, halo: 0.4 },
    },
    morningGlow: {
      about: 'A brighter, brisker breath that keeps its warm colour with only a thin cool edge.',
      colors: ['#ffc24a', '#ff8a3d', '#fff0c8'],
      speed: 1.25,
      params: { warmth: 0.22, depth: 0.14, reach: 0.72, dwell: 0.12, softness: 1.4 },
      parts: { shade: { off: true } },
    },
    lampHigh: {
      about: 'A wide cool blue breath lit by a small amber lamp that barely lifts the corners.',
      colors: ['#ffd27a', '#2563e0', '#ffe9b8'],
      speed: 0.9,
      params: { reach: 0.4, bias: 0.36, halo: 0.36, depth: 0.4, softness: 0.7, warmth: 0.9, dwell: 0.36 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
