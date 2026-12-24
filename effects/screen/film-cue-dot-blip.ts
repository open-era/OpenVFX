import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { boothPort } from '../../shapes/screen-film-cue-dot-blip.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'portRadius'
  | 'dotBlinkRate'
  | 'dotSize'
  | 'frameWeight'
  | 'dustCount'
  | 'sparkCount'
  | 'beamGlow'
  | 'edgeWidth';

const DOWN = -Math.PI / 2;
// Total one-shot duration in seconds: two deliberate changeover cue blips, then the booth port closes dark.
const DUR = 1.6;
// Outer radius fraction inside the boothPort quad.
const PORT_INNER = 0.8;
// Extra quad margin for soft cue rings so their bloom never clips.
const RING_ROOM = 1.25;

/** Smooth single cue-dot pulse centered at `center` with half-width `half`. */
function pulseAt(t: number, center: number, half: number): number {
  const x = Math.abs(t - center) / Math.max(half, 0.02);
  if (x >= 1) return 0;
  return ease.smooth(1 - x);
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.portRadius;
  const rate = fx.p.dotBlinkRate;
  const dSize = fx.p.dotSize;
  const rim = fx.p.frameWeight;
  const sheen = fx.p.beamGlow;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const sparkPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  const dustPaint: readonly Role[] = ['accent', 'secondary', 'primary'];
  const edgePaint: readonly Role[] = onLight ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'];

  const quad = R / PORT_INNER;
  const innerR = R * (1 - clamp01(rim * 0.095 / PORT_INNER));
  // Subtle per-play booth tilt so every play has a unique camera/gate feel.
  const boothTilt = calm ? 0 : (fx.rand.next() - 0.5) * 0.14;
  const cT = Math.cos(boothTilt);
  const sT = Math.sin(boothTilt);
  // Upper-right changeover cue dot world position inside the booth porthole (rotated with the port).
  const rawDotX = innerR * 0.42;
  const rawDotY = innerR * 0.3;
  const dotX = rawDotX * cT - rawDotY * sT;
  const dotY = rawDotX * sT + rawDotY * cT;

  // Two deliberate cinema changeover blips (motor cue + changeover cue), kept safely under 2 Hz for WCAG safety.
  const gap = clamp01(0.36 / rate) * DUR;
  const blip1 = Math.max(0.22, Math.min(0.4, 0.28 / rate));
  const blip2 = Math.min(DUR * 0.64, blip1 + Math.max(0.3, gap));
  const halfBlip = calm ? 0.14 : Math.max(0.085, 0.12 / Math.sqrt(rate));
  const closeAt = Math.min(DUR * 0.7, blip2 + halfBlip + 0.04);
  const portDur = DUR * 0.92;

  // Clean opening/closing scale for flat themes (shutter closes visibly, then port shrinks cleanly to 0 before end).
  const flatScale = (u: number): number => {
    const enter = 0.25 + 0.75 * ease.outCubic(clamp01(u / 0.12));
    const leave = 1 - ease.inCubic(clamp01((u - 0.76) / 0.18));
    const s = enter * leave;
    return flat && s < 0.28 ? 0 : s;
  };
  const softFade = keys([0, 0], [0.08, 1], [0.76, 1], [0.94, 0], [1, 0]);

  // ---- 1. Soft projector lamp bloom behind the round booth porthole (soft themes only) ----
  if (soft) {
    fx.shape(glow, {
      name: 'beam', dur: DUR * 0.9,
      size: [R * 1.45, R * 1.45],
      color: 'accent', color2: hot, glow: 0.9,
      alpha: (u) => {
        const t = u * DUR * 0.9;
        const b = Math.max(pulseAt(t, blip1, halfBlip), pulseAt(t, blip2, halfBlip));
        return (0.16 + 0.16 * b) * Math.min(1.6, 0.6 + 0.4 * sheen) * softFade(u);
      },
      p: { power: 1.9 },
    });
  }

  // ---- 2. Round projection-booth porthole window with blinking corner cue dot ----
  fx.shape(boothPort, {
    name: 'port', dur: portDur,
    size: (u) => quad * (flat ? flatScale(u) : 0.88 + 0.12 * ease.outCubic(clamp01(u / 0.12))),
    rot: boothTilt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : softFade,
    p: {
      radius: PORT_INNER,
      rim,
      blip: (u) => {
        const t = u * portDur;
        return Math.max(pulseAt(t, blip1, halfBlip), pulseAt(t, blip2, halfBlip));
      },
      dotSize: dSize,
      sheen,
      shutter: (u) => ease.inCubic(clamp01((u * portDur - closeAt) / Math.max(0.2, portDur - closeAt - 0.05))),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 3. Twin expanding changeover cue rings pulsing from the upper-right cue dot ----
  const blips = [blip1, blip2] as const;
  const ringSize = (0.48 + 0.24 * dSize) * (R / 1.25);
  const ringFlatW = Math.max(0.095 * chunk, pix ? 0.12 / Math.max(ringSize, 0.3) : 0);
  for (const bt of blips) {
    const rAt = Math.max(0.05, bt - 0.03);
    const rDur = Math.min(DUR - 0.16 - rAt, 0.34);
    if (flat) {
      fx.shape(solidRing, {
        name: 'cueRings', at: rAt, dur: rDur, pos: [dotX, dotY],
        size: ringSize, color: 'accent', color2: 'primary', glow: 0,
        p: { radius: ramp(0.24, 0.92, ease.outCubic), width: ramp(ringFlatW, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'cueRings', at: rAt, dur: rDur, pos: [dotX, dotY],
        size: ringSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
        alpha: keys([0, 0], [0.14, 0.98], [0.76, 0], [1, 0]),
        p: {
          radius: ramp(0.24 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
          width: ramp(0.16 / RING_ROOM, 0.035 / RING_ROOM, ease.out),
          bloom: 0.88,
        },
      });
    }
  }

  // ---- 4. Curved cinema aperture bracket arcs hugging the round booth porthole ----
  const edgeW = fx.p.edgeWidth;
  if (edgeW > 0) {
    const edgeDur = Math.min(DUR - 0.26, closeAt + 0.14);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'filmEdges', at: 0.06, dur: edgeDur,
        path: (s, u) => {
          const arcR = R * 1.12;
          const aBase = side > 0 ? 0 : Math.PI;
          const span = 0.85;
          const sweep = calm ? 0 : Math.sin(u * Math.PI * 2 + side) * 0.08;
          const a = aBase + (s - 0.5) * 2 * span + sweep;
          return [Math.cos(a) * arcR, Math.sin(a) * arcR];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.32)),
        tail: (u) => ease.inCubic(clamp01((u - 0.56) / 0.42)),
        width: (u) => 0.11 * edgeW * (R / 1.25) * keys([0, 0], [0.16, 1], [0.72, 0.82], [0.95, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: edgePaint,
        alpha: 0.92,
        glow: soft ? 0.92 : 0,
        segments: 16,
      });
    }
  }

  // ---- 5. Crisp cue-flash glints snapping out of the upper-right cue dot on both blips ----
  const sparkN = Math.round(fx.p.sparkCount * k);
  if (sparkN > 0) {
    const perBlip = Math.max(3, Math.round(sparkN * 0.5));
    for (const bt of blips) {
      const sAt = Math.max(0.05, bt - 0.02);
      const sLife = Math.min(0.32, Math.max(0.18, DUR - 0.16 - sAt));
      fx.sprites({
        name: 'cueSparks', at: sAt, sprite: 'flare', count: perBlip, emit: 0.04,
        life: [sLife * 0.55, sLife],
        from: { shape: 'ring', r: 0.09 * dSize, at: [dotX, dotY] },
        speed: [0.9 * dSize, 2.0 * dSize], gravity: 3.6, drag: 3.0,
        size: [0.055 * Math.sqrt(dSize), 0.1 * Math.sqrt(dSize)],
        sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.4], [0.2, 1], [1, 0]),
        rot: [-0.4, 0.4], spin: calm ? 0 : [-4, 4],
        alpha: pix ? 1 : 0.96, alphaOver: pix ? undefined : fade(0.05, 0.42),
        color: sparkPaint, glow: soft ? 1 : 0,
      });
    }
  }

  // ---- 6. Projector-beam dust motes drifting lazily through the round booth port ----
  // Uses real downward gravity so a game's gravity/wind/floor options steer the drifting dust naturally.
  const dustN = Math.round(fx.p.dustCount * k);
  if (dustN > 0) {
    const dustEmit = Math.min(0.55, closeAt * 0.65);
    const dustLife = Math.min(0.72, Math.max(0.35, DUR - 0.2 - dustEmit));
    fx.sprites({
      name: 'dust', at: 0.04, sprite: 'mote', count: dustN, emit: dustEmit,
      life: [dustLife * 0.55, dustLife],
      from: { shape: 'disc', r: innerR * 0.85 },
      dir: DOWN, spread: 1.4, speed: [0.15, 0.45], gravity: 1.4, drag: 1.6,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
      size: [0.048, 0.088],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.78, 0.7], [1, 0]),
      alpha: pix ? 1 : 0.88, alphaOver: pix ? undefined : fade(0.12, 0.42),
      color: dustPaint, glow: soft ? 0.78 : 0,
    });
  }

  // ---- 7. Warm projector lamp light, subtle feel and twin mechanical changeover clicks ----
  fx.light({
    name: 'light', dur: DUR * 0.9,
    pos: [dotX * 0.4, dotY * 0.4], color: 'primary',
    intensity: (u) => {
      const t = u * DUR * 0.9;
      const b = Math.max(pulseAt(t, blip1, halfBlip), pulseAt(t, blip2, halfBlip));
      return (0.55 + 0.65 * b) * softFade(u);
    },
    radius: R * 2.5 + 0.6,
  });
  fx.feel({ shake: 0.04, zoom: 0.01 });
  fx.sound('pop', { at: blip1, volume: 0.5 });
  fx.sound('sparkle', { at: blip2, volume: 0.55 });
  fx.sound('whoosh', { at: closeAt, volume: 0.4 });
}

export default defineEffect({
  id: 'screen.film-cue-dot-blip',
  title: 'Film Cue Dot Blip',
  category: 'screen',
  kind: 'transition',
  objects: ['port', 'filmEdges'],
  source: 'film-cue-dot-blip/changeover-dot-booth-window',
  use: 'Through a round projection-booth port, a 35mm changeover cue dot blinks twice in the upper corner before the shutter closes dark. Play it for reel changeovers, film cutaways, camera focus cues or cinema alerts.',
  find: {
    en: [
      'film cue dot', 'cigarette burn', 'changeover cue', 'projection booth', 'cinema porthole',
      '35mm reel', 'film blip', 'cue mark', 'projector shutter', 'movie cue', 'film gate',
    ],
    zh: ['胶片换片点', '放映室', '放映孔', '电影胶片', '闪烁提示', '快门', '银幕'],
  },
  events: ['ui.ready', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  attack: 0.14,
  extent: 2.1,
  extentMax: 3.3,
  elemental: true,
  params: {
    portRadius: { default: 1.25, min: 0.7, max: 1.9, about: 'Radius of the round projection booth porthole window, in units.' },
    dotBlinkRate: { default: 1, min: 0.65, max: 1.5, about: 'Tempo of the two changeover cue-dot blips before the booth port closes.' },
    dotSize: { default: 1, min: 0.5, max: 1.85, about: 'Size of the upper-corner changeover cue dot and its pulse rings.' },
    frameWeight: { default: 1, min: 0.5, max: 1.9, about: 'Thickness of the circular booth porthole rim and inner film-gate marks.' },
    dustCount: { default: 22, min: 0, max: 56, about: 'Projector-beam dust motes drifting across the booth window; 0 for none.' },
    sparkCount: { default: 14, min: 0, max: 36, about: 'Crisp cue-flash glints snapping out of the corner dot on each blip; 0 for none.' },
    beamGlow: { default: 1, min: 0.25, max: 2, about: 'Brightness of the projector lamp sheen, film shimmer and cue flare.' },
    edgeWidth: { default: 1, min: 0, max: 2, about: 'Width of the vertical film-edge changeover light streaks beside the port; 0 for none.' },
  },
  variants: {
    silverNitrate: {
      about: 'Classic silver-monochrome 35mm cinema projection with luminous cue blips and drifting beam dust.',
      colors: ['#9ab4cc', '#364454', '#ffffff'],
      glow: 1.15,
      params: { beamGlow: 1.3, dustCount: 38, dotSize: 1.3 },
    },
    amberReel: {
      about: 'Warm sepia-amber arthouse reel changeover with a wide brass port and slow deliberate tempo.',
      colors: ['#f0a83a', '#783c12', '#fff0b3'],
      speed: 0.78,
      params: { portRadius: 1.6, frameWeight: 1.6, dotBlinkRate: 0.72 },
    },
    boothRedLamp: {
      about: 'A crimson darkroom changeover cue blinking briskly with bright corner glints and no side streaks.',
      colors: ['#ff3b5c', '#5e1228', '#ffd6de'],
      params: { dotBlinkRate: 1.4, dotSize: 1.5, edgeWidth: 0, sparkCount: 30 },
    },
    cyanBooth: {
      about: 'A compact, sharp digital-cinema cyan cue port with fine rim and clean dust-free glass.',
      colors: ['#38e8ff', '#1b5a8a', '#e6ffff'],
      speed: 1.25,
      params: { portRadius: 0.85, frameWeight: 0.65, dustCount: 0, dotSize: 1.2 },
    },
    missedCue: {
      about: 'An oversized, glaring yellow-lime changeover mark pulsing across a wide dusty booth window.',
      colors: ['#d8ff4a', '#4f7a18', '#ffffff'],
      params: { portRadius: 1.55, dotSize: 1.75, beamGlow: 1.8, dustCount: 48, edgeWidth: 1.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
