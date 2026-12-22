import { clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { headlampFlares, twinHighBeams } from '../../shapes/vehicle-night-endurance-headlight-stint.ts';

type Params =
  | 'beamReach'
  | 'fogDensity'
  | 'beamSpread'
  | 'lampGap'
  | 'dipPulse'
  | 'rainRate'
  | 'mothCount'
  | 'flareWidth';

/** One seamless larch-hollow road-dip cycle: 2 s is 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel). */
const PERIOD = 2;
/** Seconds the high beams take to punch on before handing off seamlessly to the standing stint. */
const OPEN = 0.26;
/** Seconds the high beams take to dip down to a dim wash and extinguish after stop(). */
const RELEASE = 0.65;

/** Smoothly collapses shapes to 0 well before the end of the release, with crisp cutoff on flat themes. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    const v = 1 - ease.in(clamp01(e / 0.76));
    return flat && v < 0.24 ? 0 : v;
  };
}

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm` (reduced motion) mode, road-dip pitch oscillations, fog churn and moth flutter hold steady
 * while preserving the twin high-beam cones, headlamp lenses, damp road sheen, mist and sounds.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { beamReach, fogDensity, beamSpread, lampGap, dipPulse, rainRate, mothCount, flareWidth } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const activeDip = calm ? 0 : dipPulse;
  const breathe = pulse(1);
  const shut = closeShut(flat);
  const softFade = keys([0, 1], [0.72, 0]);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const rimClose = keys([0, 1], [0.42, 0]);

  // Align twin high-beam cone mouths (uv.x = -0.86, uv.y = +-p_gap) exactly onto the headlamps at [0, +-lampGap/2].
  const halfGap = lampGap * 0.5;
  const beamHalfW = (beamReach / 1.72) * k;
  const beamHalfH = (beamSpread + halfGap) * k;
  const beamPos: readonly [number, number] = [0.86 * beamHalfW, 0];
  const beamGapUv = clamp01(halfGap / Math.max(beamHalfH, 0.2));
  const beamBase = {
    gap: beamGapUv,
    fog: fogDensity,
    dip: activeDip,
  };

  // Dip-down close curve: beams shorten smoothly like switching from high beam to dipped low wash, then vanish.
  const dipReach = (e: number): number => {
    const v = 1 - ease.out(clamp01(e / 0.72));
    return flat && v < 0.22 ? 0 : v;
  };

  // ---- 1. Rolling damp hollow fog banks drifting behind & around the far foggy ends of the cones.
  // Longest life 1.0 s divides PERIOD (2 s) cleanly for exact seamless loops.
  const fogRate = Math.max(3, Math.round(12 * fogDensity)) * n;
  const puffAlpha = pix ? undefined : fade(0.18, 0.36);
  fx.sprites({
    name: 'fogBanks',
    sprite: 'puff',
    rate: fogRate,
    life: [0.65, 1.0],
    from: { shape: 'box', w: beamReach * 0.58, h: beamSpread * 1.15, at: [beamReach * 0.68, 0] },
    dir: Math.PI,
    spread: 0.75,
    speed: [0.55, 1.45],
    gravity: -0.65,
    drag: 1.6,
    wobble: calm ? undefined : { amp: 0.14 * (0.5 + 0.5 * activeDip), freq: 1.6 },
    size: flat ? [0.1 * k, 0.17 * k] : [0.22 * k, 0.38 * k],
    sizeOver: keys([0, 0.35], [0.24, 1], [0.74, 0.85], [1, 0]),
    alpha: soft ? 0.52 : 1,
    alphaOver: puffAlpha,
    color: own('fogBanks') ? ['primary', 'secondary'] : ['secondary', 'primary'],
    glow: soft ? 0.38 : 0,
    close: shrinkOut,
  });

  // ---- 2. Twin overlapping volumetric high-beam cones cutting along +x through damp hollow fog.
  fx.shape(twinHighBeams, {
    name: 'beams',
    loop: false,
    dur: OPEN,
    pos: beamPos,
    size: [beamHalfW, beamHalfH],
    color: 'primary',
    color2: hot('beams'),
    color3: 'secondary',
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.3 + 0.7 * ease.out(u)) : 0),
    glow: soft ? 0.82 : 0.1,
    p: { ...beamBase, reach: ramp(0.22, 1, ease.outCubic), phase: 0 },
  });
  fx.shape(twinHighBeams, {
    name: 'beams',
    at: OPEN,
    pos: beamPos,
    size: [beamHalfW, beamHalfH],
    color: 'primary',
    color2: hot('beams'),
    color3: 'secondary',
    alpha: flat ? 1 : (u) => 0.88 + 0.12 * breathe(u),
    glow: soft ? 0.82 : 0.1,
    p: { ...beamBase, reach: 1, phase: calm ? 0 : ramp(0, 1) },
    close: flat ? { size: (e) => (dipReach(e) <= 0 ? 0 : 1), p: { reach: dipReach } } : { alpha: softFade, p: { reach: dipReach } },
  });

  // Dynamic headlight illumination cast ahead of the car.
  fx.light({
    name: 'beams',
    at: OPEN,
    pos: [beamReach * 0.42, 0],
    color: 'primary',
    intensity: (u) => (1.15 + 0.25 * fogDensity) * (0.9 + 0.1 * breathe(u)),
    radius: beamReach * 1.45 * k,
    close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  // ---- 3. Wet forest tarmac reflection ribbons running forward from each headlamp on the road plane.
  const sheenW = (0.115 + 0.04 * fogDensity) * (flat ? Math.sqrt(chunk) : 1) * k;
  const sheenLen = beamReach * 0.88 * k;
  for (let side = -1; side <= 1; side += 2) {
    const col: Role | readonly Role[] = own('roadSheen')
      ? ['primary', 'secondary']
      : soft
        ? ['accent', 'accent', 'secondary']
        : 'accent';
    fx.ribbon({
      name: 'roadSheen',
      at: OPEN,
      space: 'ground',
      path: (s, u) => {
        const x = 0.12 + s * sheenLen;
        const flare = halfGap * (1 + 0.72 * s) * side;
        const ripple = 0.055 * activeDip * s * Math.sin(u * TAU + s * 4.0);
        return [x, flare + ripple];
      },
      head: 1,
      tail: 0,
      width: (u) => sheenW * (0.82 + 0.18 * Math.cos(u * TAU)),
      taper: (s) => Math.sin(s * Math.PI) * (1 - 0.3 * s),
      color: col,
      alpha: flat ? 1 : 0.78,
      glow: soft ? 0.86 : 0.12,
      segments: 16,
      close: { size: rimClose, alpha: rimClose },
    });
  }

  // ---- 4. Damp night rain needles slanting sharply through the headlight cones (positive gravity -> floor bounce).
  // Longest life 0.5 s divides PERIOD (2 s) cleanly four times.
  if (rainRate > 0.05) {
    const rainAlpha = pix ? undefined : fade(0.1, 0.3);
    const rainStretch = pix ? 1.5 : soft ? 4.8 : 2.4;
    fx.sprites({
      name: 'rainNeedles',
      sprite: 'spark',
      rate: rainRate * n,
      life: [0.3, 0.5],
      from: { shape: 'box', w: beamReach * 0.82, h: beamSpread * 1.1, at: [beamReach * 0.48, beamSpread * 0.28] },
      dir: -Math.PI * 0.62,
      spread: 0.16,
      speed: [2.2, 4.2],
      gravity: 7.5,
      drag: 1.2,
      size: soft ? [0.042 * k, 0.068 * k] : [0.055 * k, 0.088 * k],
      aspect: [rainStretch * 0.75, rainStretch * 1.25],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [0.78, 0.7], [1, 0]),
      alphaOver: rainAlpha,
      color: own('rainNeedles') ? ['primary', 'secondary'] : [hot('rainNeedles'), 'accent', 'primary'],
      glow: soft ? 0.92 : 0.2,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 5. Twin glowing endurance headlamp housings & horizontal anamorphic lens glare bars at x = 0.
  const lampQuad = Math.max(0.78, lampGap * 1.72) * k;
  const lampScale = 0.72;
  const lampGapUv = clamp01(halfGap / Math.max(lampQuad * lampScale, 0.15));
  const lampBase = { scale: lampScale, gap: lampGapUv, flare: flareWidth };
  const lampMain: Role = own('lamps') ? 'primary' : 'accent';
  const lampOuter: Role = own('lamps') ? 'secondary' : 'primary';

  fx.shape(headlampFlares, {
    name: 'lamps',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: (u) => lampQuad * (0.4 + 0.6 * ease.outBack(u)),
    color: lampMain,
    color2: hot('lamps'),
    color3: lampOuter,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.35 + 0.65 * ease.out(u)) : 0),
    glow: soft ? 0.96 : 0.25,
    p: { ...lampBase, phase: 0 },
  });
  fx.shape(headlampFlares, {
    name: 'lamps',
    at: OPEN,
    pos: [0, 0],
    size: lampQuad,
    color: lampMain,
    color2: hot('lamps'),
    color3: lampOuter,
    alpha: 1,
    glow: soft ? 0.96 : 0.25,
    p: { ...lampBase, phase: calm ? 0 : ramp(0, 1) },
    close: flat ? { size: shut } : { size: shut, alpha: softFade },
  });

  // ---- 6. Flickering night moths & damp lens-glint flecks dancing in front of the twin lamps.
  if (mothCount > 0.05) {
    const mothAlpha = pix ? undefined : fade(0.14, 0.32);
    const mothSizeOver = pix
      ? keys([0, 0.4], [0.16, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.25], [0.18, 1], [0.74, 0.75], [1, 0]);
    fx.sprites({
      name: 'moths',
      sprite: 'flare',
      rate: mothCount * n,
      life: [0.5, 1.0],
      from: { shape: 'box', w: 0.72, h: lampGap * 1.65, at: [0.32, 0] },
      dir: 0.25,
      spread: 1.8,
      speed: [0.35, 1.1],
      gravity: -1.1,
      drag: 2.2,
      wobble: calm ? undefined : { amp: 0.2, freq: 3.4 },
      size: [0.068 * k * (soft ? 1.3 : 1), 0.135 * k * (soft ? 1.3 : 1)],
      sizeOver: mothSizeOver,
      alphaOver: mothAlpha,
      color: own('moths') ? ['primary', 'secondary'] : [hot('moths'), 'accent', 'accent'],
      glow: soft ? 0.95 : 0.25,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Brief warm dipped-lamp scatter when the high beams drop on stop().
    fx.sprites({
      name: 'moths',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(3, Math.round(mothCount * 0.55)) * n,
      emit: 0.1,
      life: [0.18, 0.28],
      from: { shape: 'box', w: 0.75, h: lampGap * 1.4, at: [0.35, 0] },
      dir: 0,
      spread: 1.4,
      speed: [0.5, 1.4],
      gravity: -0.6,
      drag: 2.4,
      size: [0.06 * k, 0.11 * k],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: own('moths') ? ['primary', 'secondary'] : ['accent', 'secondary'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- Headlight relay switch & damp night wind audio.
  fx.sound('rise', { at: 0, pitch: 1.05, volume: 0.38 });
  fx.sound('whoosh', { at: OPEN * 0.8, pitch: 0.85, volume: 0.25 });
  fx.sound('sweep', { when: 'stop', pitch: 0.8, volume: 0.35 });
}

export default defineEffect({
  id: 'vehicle.night-endurance-headlight-stint',
  title: 'Night Endurance Headlight Stint',
  category: 'vehicle',
  kind: 'lightcast',
  objects: ['lamps'],
  use: 'Twin racing high-beam cones cut along +x through a damp foggy night road with rolling mist, rain needles, wet tarmac glare and flickering moths, then dip smoothly down when stopped; place at the car nose pointing forward.',
  find: {
    en: [
      'night endurance headlight stint',
      'headlights',
      'high beams',
      'car lights',
      'foggy road beams',
      'racing headlights',
      'headlight cones',
      'night driving',
      'lens flare',
      'dipped beams',
    ],
    zh: ['夜间耐力赛车灯', '远光灯', '车头灯光锥', '雾夜行车灯', '赛车头灯', '雨夜光束'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.08,
  center: [1.55, 0],
  extentMax: 3.65,
  elemental: true,
  source: 'night-endurance-headlight-stint/larch-hollow-high-beam',
  params: {
    beamReach: {
      default: 3.1,
      min: 1.6,
      max: 4.4,
      about: 'Forward reach of the twin high-beam cones along the road in units.',
    },
    fogDensity: {
      default: 1.0,
      min: 0.15,
      max: 2.0,
      about: 'Thickness of the rolling damp-hollow fog waves inside the cones and drifting mist puffs.',
    },
    beamSpread: {
      default: 1.15,
      min: 0.6,
      max: 1.85,
      about: 'Half-width of the flared twin high-beam cone at its far end, in units.',
    },
    lampGap: {
      default: 0.44,
      min: 0.22,
      max: 0.72,
      about: 'Vertical separation between the left and right endurance headlamp lenses, in units.',
    },
    dipPulse: {
      default: 1.0,
      min: 0,
      max: 2.0,
      about: 'Depth of the road-dip pitch wave and fog thickening over each 2 s cycle; 0 holds the beams steady.',
    },
    rainRate: {
      default: 22,
      min: 0,
      max: 52,
      about: 'Damp night rain needles slanting through the headlight cones per second; 0 for none.',
    },
    mothCount: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Night moths and lens glints flickering around the twin headlamps per second; 0 for none.',
    },
    flareWidth: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Length and brilliance of the horizontal anamorphic glare bars across the headlamp housings.',
    },
  },
  variants: {
    gtYellow: {
      about: 'Classic endurance GT amber beams: golden-yellow racing headlamps cutting through warm damp mist with strong lens flares.',
      colors: ['#ffd94a', '#b86e18', '#ff9924', '#fff9d6'],
      params: { beamReach: 3.4, fogDensity: 1.25, flareWidth: 1.5, rainRate: 18 },
    },
    xenonSprint: {
      about: 'Piercing ice-blue prototype LEDs: long razor-sharp high beams with crisp rain needles and minimal fog.',
      colors: ['#7ce8ff', '#255cc9', '#c8b8ff', '#ffffff'],
      params: { beamReach: 4.1, fogDensity: 0.3, beamSpread: 1.0, rainRate: 42, mothCount: 4, flareWidth: 1.65 },
    },
    heavyHollowFog: {
      about: 'Thick larch-hollow pea-soup fog: wide, heavily scattered mist cones with dense billowing fog banks and deep road dips.',
      colors: ['#d6ebff', '#5e7894', '#ffe082', '#ffffff'],
      params: { beamReach: 2.5, fogDensity: 1.95, beamSpread: 1.65, dipPulse: 1.8, rainRate: 10 },
    },
    dippedLowBeam: {
      about: 'Cautious dipped low beams for oncoming traffic: short warm wash with gentle mist, no rain needles and no road sheen.',
      colors: ['#ffe399', '#8c693a', '#ffb84d', '#fff6dc'],
      params: { beamReach: 1.8, beamSpread: 0.85, fogDensity: 0.7, rainRate: 0, flareWidth: 0.55 },
      parts: { roadSheen: { off: true } },
    },
    fogSpotlight: {
      about: 'A steady shaft of cool white light cuts through drifting blue-gray fog.',
      colors: ['#d7edff', '#647e9a', '#b4d3e8', '#ffffff'],
      glow: 0.22,
      params: { beamReach: 3.65, beamSpread: 0.92, lampGap: 0.22, fogDensity: 1.5, dipPulse: 0, rainRate: 0, mothCount: 0 },
      parts: {
        lamps: { off: true },
        roadSheen: { off: true },
        fogBanks: { size: 2.3, colors: ['#32475d', '#50677e'] },
      },
    },
    cyberNightRun: {
      about: 'Neon expressway midnight stint: electric cyan-magenta high beams slicing through driving rain and wide wet tarmac sheen.',
      colors: ['#3cf0ff', '#5226cc', '#ff3ec8', '#ffffff'],
      params: { beamReach: 3.8, lampGap: 0.6, rainRate: 48, mothCount: 16, flareWidth: 1.6 },
    },
    silverSteam: {
      about: 'Silver steam rising through the twin headlamp beams: pale silver mist billowing upward through the light with no rain spray or moths.',
      colors: ['#c8ced4', '#8f99a3', '#eef2f5', '#ffffff'],
      params: { beamReach: 3.15, fogDensity: 1.55, beamSpread: 1.1, dipPulse: 0.35, rainRate: 0, mothCount: 0, flareWidth: 0.95 },
      parts: {
        fogBanks: { size: 1.7, colors: ['#e8ecef', '#aab3bc'] },
        roadSheen: { off: true },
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
