import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { struckPulse, struckShiver, struckTap, struckVessel } from '../../shapes/struck-pottery.ts';

type Params = 'pulseTravel' | 'bandWidth' | 'vibration' | 'afterglow' | 'belly' | 'neck' | 'potHeight' | 'ripples' | 'chips' | 'tapPower';

const DURATION = 2;
const PULSE_AT = 0.05;
const FADE_AT = 1.56;
const FADE_END = 1.9;
const SHAPE_HALF = 0.86;

/** Shared builder so the reduced-motion version keeps the same idea with a calmer tremor. */
function scene(fx: Fx<Params>, calm: boolean): void {
  const { pulseTravel, bandWidth, vibration, afterglow, belly, neck, potHeight, ripples, chips, tapPower } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const travel = pulseTravel;
  const pulseEnd = PULSE_AT + travel;
  const pulseDur = travel + 0.2;
  const hs = SHAPE_HALF * potHeight * k;
  const ws = SHAPE_HALF * k;
  const posY = 0.88 * hs;
  const phaseOff = fx.rand.range(0, TAU);
  const seedSpin = fx.rand.range(-0.5, 0.5);
  const vib = vibration * (calm ? 0.28 : 1);

  // The tap lands on the front-left of the rolled lip.
  const neckR = 0.26 + 0.22 * neck;
  const rimR = neckR + 0.1;
  const lipT = 0.7;
  const strikeX = -lipT * rimR * ws + fx.rand.range(-0.04, 0.04);
  const strikeY = posY + (0.84 + 0.115 * Math.sqrt(Math.max(0, 1 - lipT * lipT))) * hs;

  const fadeOut = (t: number): number => 1 - ease.smooth(clamp01((t - FADE_AT) / (FADE_END - FADE_AT)));
  const posAt = (t: number): number => ease.inOut(clamp01((t - PULSE_AT) / travel));
  const litAt = (t: number): number => {
    if (t < PULSE_AT) return 0;
    const settle = t <= pulseEnd ? 1 : Math.exp(-(t - pulseEnd) / 0.35);
    return settle * fadeOut(t);
  };
  const shiverAt = (t: number): number => vib * (0.35 + 0.65 * Math.exp(-t / 0.55)) * fadeOut(t);
  const phaseAt = (t: number): number => phaseOff + t * 20;
  const shimmerAt = (t: number): number => {
    const on = clamp01(t / 0.06);
    const off = t <= pulseEnd ? 1 : Math.exp(-(t - pulseEnd) / 0.18);
    return on * off * fadeOut(t);
  };

  // ---- The pot body: rings from the tap and warms as the light runs down it.
  fx.shape(struckVessel, {
    name: 'vessel',
    pos: [0, posY],
    size: [ws, hs],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => fadeOut(u * DURATION),
    glow: 0,
    p: {
      pos: (u) => posAt(u * DURATION),
      lit: (u) => litAt(u * DURATION),
      trail: afterglow,
      shiver: (u) => shiverAt(u * DURATION),
      phase: (u) => phaseAt(u * DURATION),
      belly,
      neck,
    },
  });

  // ---- The pulse of light itself, running from the rim down the woven front of the body.
  fx.shape(struckPulse, {
    name: 'pulse',
    at: PULSE_AT,
    dur: pulseDur,
    pos: [0, posY],
    size: [ws, hs],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.55,
    p: {
      pos: (u) => ease.inOut(clamp01((u * pulseDur) / travel)),
      power: (u) => {
        const t = u * pulseDur;
        return clamp01(t / 0.04) * ease.out(clamp01((pulseDur - t) / 0.2));
      },
      band: bandWidth,
      trail: afterglow,
      shiver: (u) => shiverAt(PULSE_AT + u * pulseDur),
      phase: (u) => phaseAt(PULSE_AT + u * pulseDur),
      belly,
      neck,
    },
  });

  fx.light({
    name: 'pulse',
    at: PULSE_AT,
    dur: pulseDur,
    pos: [0, posY + 0.1 * hs],
    color: 'accent',
    radius: 1.7 * k,
    intensity: (u) => 1.4 * litAt(PULSE_AT + u * pulseDur),
  });

  // ---- Tremor marks quivering beside both walls of the pot around the pulse.
  fx.shape(struckShiver, {
    name: 'shimmer',
    pos: [0, posY],
    size: [ws, hs],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.4,
    alpha: (u) => fadeOut(u * DURATION),
    p: {
      pos: (u) => posAt(u * DURATION),
      power: (u) => shimmerAt(u * DURATION),
      count: ripples,
      shiver: (u) => shiverAt(u * DURATION),
      phase: (u) => phaseAt(u * DURATION),
      belly,
      neck,
    },
  });

  // ---- The glint where the pot is struck.
  fx.shape(struckTap, {
    name: 'tap',
    at: 0,
    dur: 0.42,
    pos: [strikeX, strikeY],
    size: [0.44 * tapPower * k, 0.44 * tapPower * k],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.9,
    p: {
      power: (u) => Math.pow(clamp01(1 - u), 1.15),
      spin: seedSpin,
    },
  });

  // ---- Ceramic flecks knocked loose by the tap, ballistic under real gravity.
  fx.sprites({
    name: 'flecks',
    sprite: 'shard',
    count: Math.max(1, Math.round(chips * fx.intensity)),
    at: 0.01,
    life: [0.42, 0.74],
    from: { shape: 'point', at: [strikeX, strikeY] },
    dir: Math.PI * 0.5 + 0.1,
    spread: 1.9,
    speed: [1, 2.7],
    gravity: 6.8,
    drag: 1.5,
    size: [0.055, 0.11],
    aspect: [1.3, 2.4],
    rot: [0, TAU],
    spin: [-6, 6],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.05, 0.6),
    glow: 0.75,
  });

  fx.feel({ shake: calm ? 0.03 : 0.1 });
  fx.sound('tick', { volume: 0.55, pitch: 1.15 });
  fx.sound('shimmer', { at: PULSE_AT, volume: 0.22, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.struck-pottery-pulse',
  title: 'Struck pottery pulse',
  category: 'light',
  use: 'Play where a struck clay cup or pot rings as a pulse of light runs down its ceramic body from rim to foot.',
  find: {
    en: ['light vibrates down struck pottery', 'struck pottery light pulse', 'struck cup ringing light', 'clay pot struck glow running down', 'ceramic vessel tap pulse'],
    zh: ['敲击陶器光纹向下振动', '陶杯被敲击光线下行', '陶罐受击光脉冲', '敲击陶瓷光波下行'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.75,
  center: [0, 0.95],
  kind: 'pathpulse',
  objects: ['vessel'],
  params: {
    pulseTravel: { default: 0.72, min: 0.35, max: 1.25, about: 'Seconds the light takes to run down the pot from rim to foot.' },
    bandWidth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness of the glowing band travelling down the ceramic.' },
    vibration: { default: 0.6, min: 0.2, max: 1, about: 'How hard the pot wall and the light band shiver.' },
    afterglow: { default: 0.2, min: 0.05, max: 0.5, about: 'How far up the pot the light keeps glowing behind the pulse, in body heights.' },
    belly: { default: 1, min: 0.78, max: 1.28, about: 'Fullness of the pot belly.' },
    neck: { default: 0.8, min: 0.55, max: 1, about: 'Width of the neck and rolled rim.' },
    potHeight: { default: 1, min: 0.85, max: 1.3, about: 'Height and overall size of the pot.' },
    ripples: { default: 4, min: 2, max: 7, about: 'Number of tremor marks quivering beside the pulse.' },
    chips: { default: 10, min: 4, max: 20, about: 'Ceramic flecks knocked loose by the tap.' },
    tapPower: { default: 1, min: 0.5, max: 1.6, about: 'Size and reach of the glint where the pot is struck.' },
  },
  variants: {
    porcelain: {
      about: 'A tall pale porcelain vase rings with a thin cool band that runs down slowly.',
      colors: ['#bfe9f2', '#2f5880', '#8dd6ff', '#f4fbff'],
      params: { belly: 0.84, neck: 0.62, potHeight: 1.18, bandWidth: 0.78, pulseTravel: 0.92, vibration: 0.36, chips: 5, afterglow: 0.3 },
    },
    terracotta: {
      about: 'A wide low terracotta pot gives a quick bright pulse and knocks loose more warm chips.',
      colors: ['#e0743f', '#6d2d24', '#ffbf5e', '#fff0cf'],
      params: { belly: 1.22, neck: 0.88, potHeight: 0.9, bandWidth: 1.25, pulseTravel: 0.5, vibration: 0.75, chips: 16, afterglow: 0.16 },
    },
    ringing: {
      about: 'A gilded goblet barely hides its tremor as the heavy light lingers in the glaze.',
      colors: ['#ffd76a', '#7a4a12', '#fff2a8', '#fffbe6'],
      params: { vibration: 0.95, afterglow: 0.42, pulseTravel: 1.05, bandWidth: 1.35, ripples: 7, tapPower: 1.35, belly: 0.92 },
    },
    celadon: {
      about: 'A small celadon cup flicks a narrow green pulse down fast with hardly any tremor.',
      colors: ['#9fe0b0', '#1f5a4a', '#d8ffb0', '#f4fff0'],
      params: { pulseTravel: 0.36, afterglow: 0.08, chips: 4, vibration: 0.25, bandWidth: 0.65, neck: 0.95, belly: 0.85, potHeight: 0.9, tapPower: 0.8 },
    },
  },
  build: (fx) => scene(fx, false),
  reduced: (fx) => scene(fx, true),
});
