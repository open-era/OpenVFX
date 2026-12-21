import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { struckShiver, struckTap, struckVessel } from '../../shapes/struck-pottery.ts';

type Params = 'pulseTravel' | 'bandWidth' | 'vibration' | 'afterglow' | 'belly' | 'neck' | 'potHeight' | 'ripples' | 'chips' | 'tapPower';

const DURATION = 2;
const PULSE_AT = 0.05;
const FADE_AT = 1.56;
const FADE_END = 1.9;
const SHAPE_HALF = 0.86;

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Matches the profile curve of shapes/struck-pottery.ts so the 3D vessel, pulse rings and tremor marks align.
const potRadiusAt = (h: number, belly: number, neck: number): number => {
  const bellyR = 0.34 + 0.28 * belly;
  const neckR = 0.26 + 0.22 * neck;
  const footR = 0.26;
  const up = smoothstep(0, 0.4, h);
  const down = smoothstep(0.48, 0.84, h);
  const lip = smoothstep(0.88, 1, h);
  return footR + (bellyR - footR) * up - (bellyR - neckR) * down + 0.1 * lip;
};

/** Shared builder so the reduced-motion version keeps the same idea with a calmer tremor. */
function scene(fx: Fx<Params>, calm: boolean): void {
  const { pulseTravel, bandWidth, vibration, afterglow, belly, neck, potHeight, ripples, chips, tapPower } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const travel = pulseTravel;
  const pulseEnd = PULSE_AT + travel;
  const pulseDur = travel + 0.2;
  const hs = SHAPE_HALF * potHeight * k;
  const ws = SHAPE_HALF * k;
  const posY = 0.88 * hs;
  const phaseOff = fx.rand.range(0, TAU);
  const seedSpin = fx.rand.range(-0.5, 0.5);
  const fleckSpread = fx.rand.range(0.85, 1.2);
  const vib = vibration * (calm ? 0.28 : 1);

  // The tap lands on the front-left of the rolled lip.
  const neckR = 0.26 + 0.22 * neck;
  const rimR = neckR + 0.1;
  const lipT = 0.7;
  const strikeX = -lipT * rimR * ws + fx.rand.range(-0.04, 0.04);
  const strikeZ = Math.sqrt(Math.max(0, 1 - lipT * lipT)) * rimR * ws;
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

  // ---- The pot body: a turned ceramic lathe vessel standing at y = 0 with a dark recessed mouth,
  // a deep secondary-glazed foot and an accent-glazed rim collar, trembling from the tap.
  // Flat themes shrink cleanly instead of fading by alpha.
  const flat = fx.look.solid > 0;
  const norm = 1.72 * potHeight;
  const rNorm = (h: number): number => potRadiusAt(h, belly, neck) / norm;
  const rimNorm = rimR / norm;
  const vesselHeights = [0, 0.08, 0.2, 0.34, 0.46, 0.58, 0.72, 0.84, 0.94];
  const outerProfile: [number, number][] = [
    [0, 0],
    ...vesselHeights.map((h): [number, number] => [rNorm(h), h]),
    [rimNorm + 0.02, 1.0],
    [rimNorm, 1.045],
    [0, 1.045],
  ];
  const footHeights = [0, 0.1, 0.22, 0.34];
  const footProfile: [number, number][] = [
    [0, 0],
    ...footHeights.map((h): [number, number] => [rNorm(h) * 1.018, h]),
    [0, 0.34],
  ];
  const collarHeights = [0.76, 0.86, 0.94];
  const collarProfile: [number, number][] = [
    [0, 0.76],
    ...collarHeights.map((h): [number, number] => [rNorm(h) * 1.022, h]),
    [(rimNorm + 0.02) * 1.015, 1.0],
    [rimNorm * 1.012, 1.048],
    [0, 1.048],
  ];
  const mouthProfile: [number, number][] = [
    [0, 1.049],
    [rimNorm * 0.78, 1.049],
    [rimNorm * 0.78, 1.055],
    [0, 1.055],
  ];
  const vesselTilt = (u: number): number => 0.045 * shiverAt(u * DURATION) * Math.sin(phaseAt(u * DURATION));
  const vesselSize = (u: number): number => 1.72 * hs * (flat ? fadeOut(u * DURATION) : 1);
  const vesselAlpha = (u: number): number => (flat ? (fadeOut(u * DURATION) > 0.05 ? 1 : 0) : fadeOut(u * DURATION));
  fx.mesh({
    name: 'vessel',
    geometry: { kind: 'lathe', profile: outerProfile, segments: 12 },
    pos: [0, 0, 0] as Vec3,
    size: vesselSize,
    tilt: vesselTilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: vesselAlpha,
    rim: 0.52,
    emissive: 0.24,
    fallback: {
      shape: struckVessel,
      spec: {
        name: 'vessel',
        pos: [0, posY],
        size: [ws, hs],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: vesselAlpha,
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
      },
    },
  });
  fx.mesh({
    name: 'vessel',
    geometry: { kind: 'lathe', profile: footProfile, segments: 12 },
    pos: [0, 0, 0] as Vec3,
    size: vesselSize,
    tilt: vesselTilt,
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    alpha: vesselAlpha,
    rim: 0.28,
    emissive: 0.06,
    fallback: 'none',
  });
  fx.mesh({
    name: 'vessel',
    geometry: { kind: 'lathe', profile: collarProfile, segments: 12 },
    pos: [0, 0, 0] as Vec3,
    size: vesselSize,
    tilt: vesselTilt,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: vesselAlpha,
    rim: 0.45,
    emissive: 0.22,
    fallback: 'none',
  });
  fx.mesh({
    name: 'vessel',
    geometry: { kind: 'lathe', profile: mouthProfile, segments: 12 },
    pos: [0, 0, 0] as Vec3,
    size: vesselSize,
    tilt: vesselTilt,
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    alpha: vesselAlpha,
    rim: 0.15,
    emissive: 0,
    fallback: 'none',
  });

  // ---- The pulse of light itself: 3D circular bands hugging the pot profile from rim down to foot.
  const pulsePower = (u: number): number => {
    const t = u * pulseDur;
    return clamp01(t / 0.04) * ease.out(clamp01((pulseDur - t) / 0.2));
  };
  const ringAt = (hOff: number, widthScale: number, colors: ['core', 'accent', 'core'] | ['accent', 'primary', 'accent'], glowAmt: number, alphaScale: number): void => {
    fx.ribbon({
      name: 'pulse',
      at: PULSE_AT,
      dur: pulseDur,
      segments: 28,
      path: (s, u): Vec3 => {
        const t = PULSE_AT + u * pulseDur;
        const hcBase = 1 - ease.inOut(clamp01((u * pulseDur) / travel));
        const hc = clamp01(hcBase + hOff);
        const a = s * TAU;
        const shiv = shiverAt(t);
        const ph = phaseAt(t);
        const sway = 0.05 * shiv * Math.sin(ph) * ws;
        const rr = potRadiusAt(hc, belly, neck) * ws + 0.025 + 0.024 * shiv * Math.sin(a * 4 + ph);
        const y = hc * 1.72 * hs;
        return [sway + Math.sin(a) * rr, y, Math.cos(a) * rr];
      },
      head: 1,
      tail: 0,
      width: (u) => widthScale * bandWidth * k * pulsePower(u),
      taper: () => 1,
      color: colors,
      alpha: (u) => {
        const hc = 1 - ease.inOut(clamp01((u * pulseDur) / travel)) + hOff;
        if (hc > 1.02) return 0;
        const p = pulsePower(u);
        return flat ? (p < 0.08 ? 0 : 1) : alphaScale * p;
      },
      glow: flat ? 0 : glowAmt,
    });
  };
  ringAt(0, 0.135, ['core', 'accent', 'core'], 0.85, 0.96);
  ringAt(afterglow * 0.26, Math.min(0.24, 0.08 + 0.34 * afterglow), ['accent', 'primary', 'accent'], 0.55, 0.55);

  fx.light({
    name: 'pulse',
    at: PULSE_AT,
    dur: pulseDur,
    pos: [0, posY + 0.1 * hs],
    color: 'accent',
    radius: 1.7 * k,
    intensity: (u) => 1.4 * litAt(PULSE_AT + u * pulseDur),
  });

  // ---- Tremor marks quivering around the pot in crossed upright planes around the travelling pulse.
  for (const facing of ['upright', [1, 0, 0] as Vec3] as const) {
    fx.shape(struckShiver, {
      name: 'shimmer',
      facing,
      pos: [0, posY, 0] as Vec3,
      size: [ws, hs],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: flat ? 0 : 0.4,
      alpha: (u) => (flat ? (fadeOut(u * DURATION) > 0.05 ? 1 : 0) : fadeOut(u * DURATION) * (facing === 'upright' ? 1 : 0.72)),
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
  }

  // ---- The glint where the pot is struck on the front-left of the rolled rim.
  fx.shape(struckTap, {
    name: 'tap',
    at: 0,
    dur: 0.42,
    pos: [strikeX, strikeY, strikeZ] as Vec3,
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

  // ---- Ceramic flecks knocked loose by the tap, ballistic under real gravity and fanned in depth.
  fx.sprites({
    name: 'flecks',
    sprite: 'shard',
    count: Math.max(1, Math.round(chips * fx.intensity)),
    at: 0.01,
    life: [0.42, 0.74],
    depthOffset: (p) => (p.r[3] - 0.5) * 0.88 * fleckSpread * (0.2 + p.u) + strikeZ * 0.65,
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
