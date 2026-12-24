import { bump, clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  biplaneWingBay,
  riggingTurnbuckles,
  wireHumLadder,
} from '../../shapes/tech-biplane-wing-rigging-wires.ts';

type Param = 'humPitch' | 'wireCount' | 'wingSpan' | 'bayHeight' | 'wireGlow' | 'vibration' | 'airMotes';

// Two-second period: 30 frames at 15 fps (toon), 24 at 12 fps (pixel) — seamless integer harmonic cycles.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.54;

/**
 * Shared builder for the singing biplane rigging wires. `calm` is the reduced-motion version: the wing bay and wire
 * ladder stay steadily illuminated without rapid vibration or camera shake, keeping all sounds and readable silhouette.
 */
function buildRiggingWires(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { humPitch, wireCount, wingSpan, bayHeight, wireGlow, vibration, airMotes } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const wires = Math.max(3, Math.round(wireCount));
  const pitchInt = Math.max(1, Math.round(humPitch));
  const activePitch = calm ? 0 : pitchInt;
  const phase = calm ? 0.35 : fx.rand.next();

  // Frame sizing: biplane wing bay spans [-0.84, +0.84] in x and [-0.70, +0.72] in y inside the quad.
  const quadW = (wingSpan * 0.5 * k) / 0.84;
  const quadH = (bayHeight * 0.5 * k) / 0.58;
  const baySpanWorld = 1.08 * quadW;
  const wireHalfY = 0.49 * quadH;

  // Sequenced release: singing wires & acoustic halos quiet down first (e = 0..0.32) while the wing bay holds steady,
  // then the wing bay and turnbuckles shrink cleanly shut (e = 0.32..0.68) so ribbons never poke past the wings.
  const closeScale = keys([0, 1], [0.32, 1], [0.68, 0], [1, 0]);
  const closeAlpha = flat ? 1 : keys([0, 1], [0.42, 1], [0.70, 0], [1, 0]);
  const closeGlow = keys([0, 1], [0.30, 0]);
  const introPhase = (u: number): number => phase + activePitch * (u - 1) * (OPEN / PERIOD);
  const introOpen = (u: number): number => 0.26 + 0.74 * ease.outCubic(u);

  // 1. Upper and lower doped-linen biplane wings joined by wooden interplane struts.
  fx.shape(biplaneWingBay, {
    name: 'wings',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('wings') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.42 : 0,
    p: { pitch: 0, phase: introPhase, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(biplaneWingBay, {
    name: 'wings',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('wings') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.42 : 0,
    p: { pitch: activePitch, phase, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 2. Acoustic standing-wave resonance envelopes brightening sequentially across the bay like a ladder of light.
  fx.shape(wireHumLadder, {
    name: 'noteGlow',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('noteGlow') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { wires, pitch: 0, phase: introPhase, glow: wireGlow, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha, p: { glow: closeGlow } },
  });
  fx.shape(wireHumLadder, {
    name: 'noteGlow',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('noteGlow') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { wires, pitch: activePitch, phase, glow: wireGlow, open: 1 },
    close: { size: closeScale, alpha: closeAlpha, p: { glow: closeGlow } },
  });

  fx.light({
    name: 'noteGlow',
    color: 'accent',
    intensity: (u) => 0.85 + 0.25 * Math.cos((u * activePitch + phase) * TAU),
    radius: (1.8 + quadW * 0.95) * k,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // 3. Taut singing flying wires drawn as vibrant harmonic ribbons spanning between the upper and lower wing spars.
  const baseWireW = (flat ? 0.048 : 0.036) * (0.64 + 0.44 * wireGlow) * k;
  const vibAmp = (calm ? 0.008 : 0.046 * vibration) * quadW;
  const vibCycles = calm ? 0 : pitchInt * 2;
  for (let i = 0; i < wires; i += 1) {
    const wFrac = i / Math.max(1, wires - 1);
    const wx = lerp(-baySpanWorld * 0.5, baySpanWorld * 0.5, wFrac);
    const slant = (i % 2 === 0 ? 1 : -1) * 0.14 * quadW;
    const harmonic = Math.min(3, 1 + Math.floor((pitchInt + (i % 2)) * 0.5));
    const wirePath = (s: number, u: number): [number, number] => {
      const y = lerp(-wireHalfY, wireHalfY, s);
      const yNorm = lerp(-0.49, 0.49, s);
      const envelope = Math.sin(s * Math.PI) * Math.sin(s * Math.PI * harmonic);
      const vib = vibAmp * envelope * Math.sin((u * vibCycles + wFrac * 0.65 + phase) * TAU);
      return [wx + yNorm * slant + vib, y];
    };
    fx.ribbon({
      name: 'riggingWires',
      at: OPEN,
      path: wirePath,
      width: (u) => {
        const note = 0.5 + 0.5 * Math.cos((u * activePitch + phase - wFrac) * TAU);
        return baseWireW * (0.72 + 0.68 * note * note);
      },
      taper: (s) => 0.65 + 0.35 * Math.sin(s * Math.PI),
      color: own('riggingWires') ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.92 : 0.25,
      segments: 18,
      // Drop alpha to 0 right after width reaches 0 at e = 0.30 (before wings begin shrinking at e = 0.32).
      close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.32, 0], [1, 0]) },
    });
  }

  // 4. Glinting brass turnbuckle anchor barrels seated along the upper and lower wing spars.
  fx.shape(riggingTurnbuckles, {
    name: 'turnbuckles',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('turnbuckles'),
    alpha: 1,
    glow: soft ? 0.78 : 0,
    p: { wires, pitch: 0, phase: introPhase, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(riggingTurnbuckles, {
    name: 'turnbuckles',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('turnbuckles'),
    alpha: 1,
    glow: soft ? 0.78 : 0,
    p: { wires, pitch: activePitch, phase, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 5. Sleek horizontal slipstream airflow ribbons rushing across the bay to make the wires sing.
  const airW = (flat ? 0.054 : 0.038) * k;
  const airSpan = 0.36;
  for (let i = 0; i < 2; i += 1) {
    const yOff = (i === 0 ? 0.19 : -0.19) * quadH;
    const lanePhase = phase + i * 0.5;
    const airPath = (s: number, u: number): [number, number] => {
      const headPos = ((u * Math.max(1, activePitch) + lanePhase) % 1 + 1) % 1;
      const xFrac = clamp01(headPos - (1 - s) * airSpan);
      const x = lerp(-0.78 * quadW, 0.78 * quadW, xFrac);
      const wave = (calm ? 0 : 0.045 * quadH) * Math.sin(xFrac * TAU * 2.0 - u * activePitch * TAU);
      return [x, yOff + wave];
    };
    fx.ribbon({
      name: 'slipstream',
      at: OPEN,
      path: airPath,
      width: (u) => {
        const headPos = ((u * Math.max(1, activePitch) + lanePhase) % 1 + 1) % 1;
        const edgeFade = Math.min(clamp01(headPos / 0.12), clamp01((1 - headPos) / 0.12));
        return airW * (calm ? 0.85 : edgeFade);
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: own('slipstream') ? ['secondary', 'primary', 'primary'] : ['secondary', 'accent', 'core'],
      alpha: flat ? 1 : 0.82,
      glow: soft ? 0.72 : 0.2,
      segments: 16,
      close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.32, 0], [1, 0]) },
    });
  }

  // 6. Sunlit airstream specks shaken loose across the singing rigging bay under real downward gravity.
  // Longest life (0.5 s) divides PERIOD (2 s) cleanly so the stream closes with zero seam.
  if (airMotes >= 1) {
    fx.sprites({
      name: 'airMotes',
      sprite: 'spark',
      rate: airMotes * (calm ? 0.55 : 1) * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'box', w: baySpanWorld * 0.9, h: wireHalfY * 1.5 },
      dir: 0,
      spread: 0.48,
      speed: calm ? [0.4 * k, 0.9 * k] : [1.2 * k, 2.5 * k],
      drag: 1.8,
      // Real downward gravity pulls mist/dew specks gently down as they ride the slipstream; gravity: 0 flattens flight.
      gravity: 3.6 * k,
      size: [0.045 * k, 0.075 * k],
      aspect: flat ? [1.4, 2.1] : [2.0, 3.6],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.76, 0.85], [1, 0]),
      alphaOver: flat ? 1 : bump(0.32),
      color: own('airMotes') ? ['primary', 'secondary'] : [hot('airMotes'), 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // Singing rigging hum scaled by humPitch, plus slipstream whoosh and quiet release chime.
  fx.sound('whoosh', { at: 0.02, pitch: 0.92 + 0.12 * pitchInt, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 0.8 + 0.22 * pitchInt, volume: 0.48 });
  fx.sound('sparkle', { when: 'stop', pitch: 0.9 + 0.15 * pitchInt, volume: 0.45 });
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.035 });
  }
}

export default defineEffect({
  id: 'tech.biplane-wing-rigging-wires',
  title: 'Biplane Wing Rigging Wires',
  category: 'tech',
  kind: 'cord',
  objects: ['wings', 'turnbuckles'],
  use: 'Taut flying wires strung between an open biplane\'s upper and lower wings vibrate and brighten in rising notes, forming a luminous ladder of light.',
  find: {
    en: ['biplane wing rigging wires', 'flying wires', 'singing wires', 'biplane struts', 'wing ladder', 'aviation rigging', 'harmonic wires'],
    zh: ['双翼机张线', '机翼钢丝', '共鸣张线', '双翼支柱', '光梯张线', '航空拉线'],
  },
  events: ['buff.speed', 'charge.gather', 'graze'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.15,
  // At wingSpan 4.0 and bayHeight 1.95, the quad half-width is 2.38 units and slipstream motes stay inside 3.2 units.
  extentMax: 3.25,
  elemental: true,
  source: 'biplane-wing-rigging-wires/flying-wire-hum-ladder',
  params: {
    humPitch: { default: 2, min: 1, max: 4, about: 'Harmonic pitch of the singing wires (whole resonance cycles per 2 s loop and audio pitch); rounded to a whole number.' },
    wireCount: { default: 5, min: 3, max: 8, about: 'Number of taut flying wires strung between the upper and lower wings; rounded to a whole number.' },
    wingSpan: { default: 2.75, min: 1.8, max: 4.0, about: 'Horizontal span of the open biplane wing bay in units.' },
    bayHeight: { default: 1.38, min: 0.88, max: 1.95, about: 'Vertical separation between the upper and lower wings in units.' },
    wireGlow: { default: 1, min: 0.35, max: 1.9, about: 'Thickness and luminous swell of each singing wire and its acoustic resonance halo.' },
    vibration: { default: 1, min: 0.25, max: 2.0, about: 'Amplitude of the standing-wave hum vibrating along each taut rigging wire.' },
    airMotes: { default: 12, min: 0, max: 28, about: 'Rate of sunlit airstream specks swept across the singing rigging bay per second; 0 for none.' },
  },
  variants: {
    goldenBarnstorm: {
      about: 'Warm sunlit doped-linen wings with glinting brass turnbuckles and a rich five-wire golden ladder of light.',
      colors: ['#f0c05a', '#6e3f1d', '#fff0a8', '#ffffff'],
      params: { wireGlow: 1.45, vibration: 1.25, airMotes: 18 },
    },
    highDiveSing: {
      about: 'A fast aerobatic dive: eight intensely vibrating wires singing at top pitch with vivid cyan-white resonance.',
      colors: ['#56d8ff', '#1a4c80', '#c4f7ff', '#ffffff'],
      params: { humPitch: 4, wireCount: 8, vibration: 1.85, wireGlow: 1.55, airMotes: 24 },
      shake: 1.6,
    },
    crimsonBiplane: {
      about: 'A classic scarlet airshow biplane with wide wings, tall wooden struts and a deep four-wire hum.',
      colors: ['#e03c31', '#5c141c', '#ffd166', '#fff6d6'],
      params: { wingSpan: 3.6, bayHeight: 1.72, wireCount: 4, humPitch: 1, wireGlow: 1.3 },
    },
    quietGlider: {
      about: 'A compact calm wing bay with three gently lit wires, subtle hum and no slipstream ribbons or motes.',
      params: { wingSpan: 2.0, wireCount: 3, humPitch: 1, vibration: 0.35, wireGlow: 0.65, airMotes: 0 },
      parts: { slipstream: { off: true } },
    },
  },
  build(fx) {
    buildRiggingWires(fx, false);
  },
  reduced(fx) {
    buildRiggingWires(fx, true);
  },
});
