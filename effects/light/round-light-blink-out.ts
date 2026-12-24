import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { roundBlinkGlint, roundBlinkHalo, roundBlinkOrb } from '../../shapes/round-light-blink-out.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'radius'
  | 'haloSpread'
  | 'blinkDip'
  | 'outAt'
  | 'glintSize'
  | 'breakup'
  | 'speckCount'
  | 'speckSpread';

// 1.25 s = 18.75 frames in toon (15 fps) and 15 exact frames in pixel (12 fps); gives clear shine,
// blink dip, crisp blink-out collapse, and completely empty tail frames.
const DURATION = 1.25;
const ORB_UV = 0.50;
const RING_ROOM = 1.22;

/**
 * Brightness envelope over u in 0..1:
 * quick luminous rise, bright hold with a sputtering blink dip (calm mode holds smoothly),
 * brief pre-out surge, then crisp collapse to 0 cleanly before u = 0.90.
 */
function blinkBrightness(u: number, blinkDip: number, outAt: number, calm: boolean): number {
  const riseEnd = 0.08;
  const outEnd = Math.min(0.87, outAt + 0.25);
  if (u <= 0 || u >= outEnd) return 0;
  if (u < riseEnd) return ease.outCubic(u / riseEnd);
  if (u < outAt) {
    if (calm) {
      const t = (u - riseEnd) / Math.max(1e-4, outAt - riseEnd);
      return 0.90 + 0.10 * Math.sin(t * Math.PI);
    }
    const span = Math.max(0.12, outAt - riseEnd);
    const dip1Center = riseEnd + span * 0.44;
    const dip1Half = Math.min(0.115, span * 0.29);
    let dip = 0;
    const d1 = Math.abs(u - dip1Center) / dip1Half;
    if (d1 < 1) {
      dip = Math.max(dip, 0.5 * (1 + Math.cos(d1 * Math.PI)) * (0.86 * blinkDip));
    }
    // High blinkDip adds a second shorter pre-out sputter (still <= 1.6 Hz, well under 3 Hz limit).
    if (blinkDip > 0.72) {
      const extra = (blinkDip - 0.72) / 0.23;
      const dip2Center = outAt - Math.min(0.09, span * 0.19);
      const dip2Half = Math.min(0.055, span * 0.14);
      const d2 = Math.abs(u - dip2Center) / dip2Half;
      if (d2 < 1) {
        dip = Math.max(dip, 0.5 * (1 + Math.cos(d2 * Math.PI)) * (0.68 * extra));
      }
    }
    // Crisp bright flash surge right before the light blinks out.
    const surgeW = Math.min(0.08, span * 0.20);
    const surge = u > outAt - surgeW ? 0.12 * ease.smooth((u - (outAt - surgeW)) / surgeW) : 0;
    return clamp01(0.92 - dip + surge);
  }
  const t = (u - outAt) / Math.max(1e-4, outEnd - outAt);
  return 1 - ease.out(t);
}

/** Inward collapse / breakup progress in 0..1 over the blink-out phase. */
function pinchProgress(u: number, outAt: number, breakup: number): number {
  const start = lerp(outAt - 0.01, Math.max(0.10, outAt * 0.36), breakup);
  const end = Math.min(0.87, outAt + 0.25);
  if (u <= start) return 0;
  if (u >= end) return 1;
  return ease.inOut((u - start) / Math.max(1e-4, end - start));
}

/** Shared builder for normal and reduced-motion versions so parts, colours and sounds match. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.radius * (0.9 + 0.1 * k);
  const haloSpread = fx.p.haloSpread;
  const blinkDip = fx.p.blinkDip;
  const outAt = fx.p.outAt;
  const glintScale = fx.p.glintSize * (calm ? 0.62 : 1);
  const breakup = fx.p.breakup;
  const speckCount = Math.round(fx.p.speckCount);
  const speckSpread = fx.p.speckSpread * (calm ? 0.65 : 1);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Deterministic per-play variation in star angle and ring/speck timing feel.
  const baseAngle = (fx.rand.next() - 0.5) * 0.42;
  const spinDir = fx.rand.next() < 0.5 ? 1 : -1;

  // If a part is individually recoloured, paint its core with the main role instead of near-white 'core'.
  const hot = (part: string, fallback: Role): Role => (fx.recoloured(part, true) ? fallback : 'core');

  const brightCurve = (u: number): number => blinkBrightness(u, blinkDip, outAt, calm);
  const pinchCurve = (u: number): number => pinchProgress(u, outAt, breakup);
  const outEnd = Math.min(0.87, outAt + 0.25);
  // Layer-level alpha clears cleanly once the blink-out finishes so no shape stands active at the final frame.
  const shapeAlpha = flat
    ? (u: number): number => (u < outEnd ? 1 : 0)
    : keys([0, 1], [outEnd - 0.04, 1], [outEnd + 0.02, 0], [1, 0]);

  // ---- 1. Soft radial outer light halo + host point light.
  const haloQuad = R * haloSpread * 1.14;
  fx.shape(roundBlinkHalo, {
    name: 'halo',
    dur: DURATION,
    size: (u) => (u < outEnd ? haloQuad : 0),
    alpha: shapeAlpha,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.62,
    p: {
      radius: 0.88,
      level: (u) => brightCurve(u) * lerp(1, 0.72, breakup * pinchCurve(u)),
      spread: haloSpread * 0.52,
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'halo',
    dur: DURATION,
    color: 'primary',
    radius: R * haloSpread * 2.1,
    intensity: (u) => 1.55 * brightCurve(u) * (0.85 + 0.15 * k),
  });

  // ---- 2. Collapse / breakup ring around the orb as it blinks out.
  const ringStart = Math.max(0.06, outAt - 0.09) * DURATION;
  const ringDur = Math.min(DURATION * 0.86 - ringStart, 0.28);
  const ringMaxR = R * lerp(1.42, 1.82, breakup);
  const ringQuad = ringMaxR * RING_ROOM;
  const ringThick = Math.max(0.085, Math.min(0.18, 0.13 * (pix ? 1.2 : 0.92 + 0.08 * chunk)));

  const ringRadiusCurve = (u: number): number => {
    if (breakup > 0.55) {
      // When breaking apart into specks, the ring expands gently outward with the separating specks.
      return lerp(0.46, 0.94, ease.outCubic(u)) / RING_ROOM;
    }
    // In a classic blink-out, the ring flares out briefly then pinches tightly inward onto the vanishing light.
    if (u < 0.24) return lerp(0.58, 0.88, ease.out(u / 0.24)) / RING_ROOM;
    return lerp(0.88, 0.10, ease.outCubic((u - 0.24) / 0.76)) / RING_ROOM;
  };

  if (flat) {
    const cutW = (pix ? 0.068 : 0.045) / RING_ROOM;
    fx.shape(solidRing, {
      name: 'collapseRing',
      at: ringStart,
      dur: ringDur,
      size: (u) => (u < 0.86 ? ringQuad : 0),
      alpha: (u) => (u < 0.86 ? 1 : 0),
      color: 'accent',
      color2: 'secondary',
      glow: 0,
      p: {
        radius: ringRadiusCurve,
        width: (u) => {
          if (u > 0.86) return 0;
          const env = u < 0.16 ? ease.out(u / 0.16) : 1 - 0.78 * ease.in((u - 0.16) / 0.70);
          const w = (ringThick * env) / RING_ROOM;
          return w < cutW ? 0 : w;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'collapseRing',
      at: ringStart,
      dur: ringDur,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      glow: 0.74,
      alpha: keys([0, 0], [0.14, 0.86], [0.68, 0.48], [0.92, 0], [1, 0]),
      p: {
        radius: ringRadiusCurve,
        width: (u) => lerp(ringThick, ringThick * 0.22, ease.out(u)) / RING_ROOM,
        bloom: 0.82,
      },
    });
  }

  // ---- 3. Hero bright round light orb (shines, blinks, pinches out or fractures into round beads).
  const orbQuad = R / ORB_UV;
  fx.shape(roundBlinkOrb, {
    name: 'orb',
    dur: DURATION,
    size: (u) => (u < outEnd ? orbQuad : 0),
    alpha: shapeAlpha,
    color: 'primary',
    color2: 'secondary',
    color3: hot('orb', 'primary'),
    glow: flat ? 0 : 0.88,
    p: {
      radius: ORB_UV,
      bright: brightCurve,
      pinch: pinchCurve,
      breakup,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Crisp 4-point optical star glint flaring outside the orb on bright peaks.
  const glintQuad = R * (1.26 + 1.06 * glintScale);
  fx.shape(roundBlinkGlint, {
    name: 'glint',
    dur: DURATION,
    size: (u) => (u < outEnd ? glintQuad : 0),
    alpha: shapeAlpha,
    color: 'accent',
    color2: hot('glint', 'accent'),
    color3: 'primary',
    glow: flat ? 0 : 0.88,
    p: {
      reach: 0.72,
      thick: Math.min(0.14, Math.max(0.082, 0.105 * (pix ? 1.18 : 1))),
      level: (u) => {
        const b = brightCurve(u);
        const p = pinchCurve(u);
        // Star flare spikes strongly on bright peaks, dips cleanly during the blink, and snaps out on collapse.
        return clamp01(b * (1 - 0.86 * p) * (0.18 + 0.82 * b * b));
      },
      turn: (u) => baseAngle + (calm ? 0.06 : 0.34) * spinDir * u,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Round light specks breaking apart / dissipating from the round light.
  const speckStart = DURATION * lerp(Math.min(0.56, outAt * 0.78), 0.14, breakup);
  const speckEmit = DURATION * lerp(0.12, 0.22, breakup);
  const speckMaxLife = Math.max(0.22, Math.min(lerp(0.38, 0.64, breakup), DURATION * 0.91 - speckStart - speckEmit));
  const speckMinLife = Math.max(0.16, speckMaxLife * 0.56);

  const mainCount = Math.max(4, Math.round(speckCount * 0.68 * fx.intensity));
  const subCount = Math.max(2, Math.round(speckCount * 0.32 * fx.intensity));
  const flatSizeOver = keys([0, 0.52], [0.16, 1], [0.74, 0.46], [0.84, 0], [1, 0]);
  const softSizeOver = keys([0, 0.42], [0.16, 1], [0.82, 0.26], [1, 0]);

  // Buoyant round light specks breaking outward from the orb disc (negative real gravity).
  fx.sprites({
    name: 'specks',
    sprite: 'mote',
    at: speckStart,
    emit: speckEmit,
    count: mainCount,
    life: [speckMinLife, speckMaxLife],
    from: { shape: 'disc', r: R * lerp(0.66, 0.82, breakup) },
    spread: 0.42,
    speed: [1.15 * speckSpread, 2.35 * speckSpread],
    drag: 1.85,
    gravity: -1.45,
    size: [0.074 + 0.036 * breakup, 0.138 + 0.068 * breakup],
    sizeOver: flat ? flatSizeOver : softSizeOver,
    color: ['accent', 'primary', 'secondary'],
    alphaOver: flat ? undefined : fade(0.1, 0.34),
    glow: flat ? 0 : 0.88,
  });

  // Brighter inner round specks settling lightly under real positive gravity as the light dies.
  fx.sprites({
    name: 'specks',
    sprite: 'mote',
    at: speckStart + 0.02,
    emit: speckEmit * 0.85,
    count: subCount,
    life: [speckMinLife * 0.88, speckMaxLife * 0.90],
    from: { shape: 'disc', r: R * lerp(0.46, 0.66, breakup) },
    spread: 0.52,
    speed: [0.85 * speckSpread, 1.75 * speckSpread],
    drag: 1.95,
    gravity: 1.55,
    size: [0.064 + 0.030 * breakup, 0.116 + 0.056 * breakup],
    sizeOver: flat ? flatSizeOver : softSizeOver,
    color: [hot('specks', 'primary'), 'accent', 'secondary'],
    alphaOver: flat ? undefined : fade(0.08, 0.36),
    glow: flat ? 0 : 0.94,
  });

  // ---- 6. Tactile feel and audio cues (preserved in reduced motion).
  fx.sound('sparkle', { at: 0.02, pitch: 1.24, volume: 0.22 });
  fx.sound('pop', { at: outAt * DURATION, pitch: 0.92, volume: 0.34 });
  fx.sound('whoosh', { at: Math.min(DURATION * 0.82, outAt * DURATION + 0.04), pitch: 1.38, volume: 0.16 });
}

export default defineEffect({
  id: 'light.round-light-blink-out',
  title: 'Bright round light blinking out',
  category: 'light',
  use: 'A bright round light shines, sputters with a brief blink, and pinches out to darkness; place on a dying lamp, vanishing orb, or fading beacon.',
  find: {
    en: [
      'bright round light blinking out',
      'round light blinking out',
      'light blinking out',
      'orb blinking out',
      'lamp going out',
      'dying light orb',
      'round light specks breaking apart',
    ],
    zh: ['圆形亮光熄灭', '圆光闪灭', '灯火熄灭', '光球消失', '光点散开'],
  },
  events: ['enemy.lost', 'teleport.out'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 3.45,
  kind: 'glow',
  objects: [],
  params: {
    radius: {
      default: 0.72,
      min: 0.4,
      max: 1.15,
      about: 'Radius of the bright round light orb, in units.',
    },
    haloSpread: {
      default: 1.75,
      min: 1.15,
      max: 2.45,
      about: 'How far the outer radial glow spreads relative to the orb radius.',
    },
    blinkDip: {
      default: 0.68,
      min: 0.15,
      max: 0.95,
      about: 'How deeply the light dips and sputters during its blink before going out.',
    },
    outAt: {
      default: 0.62,
      min: 0.38,
      max: 0.78,
      about: 'Fraction of the duration at which the round light starts its final blink-out collapse.',
    },
    glintSize: {
      default: 0.95,
      min: 0.35,
      max: 1.65,
      about: 'Reach of the four-point star glint rays radiating from the round light.',
    },
    breakup: {
      default: 0.12,
      min: 0,
      max: 1,
      about: 'How strongly the round light fractures into separate glowing round specks; 0 keeps a smooth solid orb.',
    },
    speckCount: {
      default: 14,
      min: 6,
      max: 38,
      about: 'Number of round light specks released as the light blinks out or breaks apart.',
    },
    speckSpread: {
      default: 0.95,
      min: 0.45,
      max: 1.85,
      about: 'How fast and wide the round light specks scatter outward as they separate.',
    },
  },
  variants: {
    breakingSpecks: {
      about: 'The round light fractures and breaks apart outward into drifting round light specks.',
      colors: ['#ffe885', '#ff9d3b', '#8cf4ff'],
      params: {
        radius: 0.82,
        haloSpread: 1.4,
        blinkDip: 0.18,
        outAt: 0.56,
        glintSize: 0.45,
        breakup: 1,
        speckCount: 38,
        speckSpread: 1.78,
      },
      parts: {
        glint: { off: true },
        collapseRing: { off: true },
        halo: { opacity: 0.55 },
      },
    },
    warmBulb: {
      about: 'Warm incandescent lamp sputtering out with a deep amber halo and slow dimming collapse.',
      colors: ['#ffcf66', '#d95b16', '#fff2b2'],
      speed: 0.78,
      params: {
        radius: 0.84,
        haloSpread: 2.25,
        blinkDip: 0.92,
        outAt: 0.72,
        glintSize: 0.68,
        breakup: 0.05,
        speckCount: 10,
        speckSpread: 0.65,
      },
    },
    coldStrobe: {
      about: 'Crisp icy-cyan signal light snapping out quickly with sharp star glints.',
      colors: ['#7cf0ff', '#1b6cff', '#d4fffe'],
      speed: 1.28,
      params: {
        radius: 0.64,
        haloSpread: 1.55,
        blinkDip: 0.84,
        outAt: 0.52,
        glintSize: 1.55,
        breakup: 0.08,
        speckCount: 18,
        speckSpread: 1.15,
      },
    },
    emberDie: {
      about: 'Small hot crimson-orange spark orb dying quietly with fading ember specks.',
      colors: ['#ff5a2a', '#8c1a0e', '#ffd166'],
      scale: 0.78,
      params: {
        radius: 0.56,
        haloSpread: 1.4,
        blinkDip: 0.52,
        outAt: 0.58,
        glintSize: 0.5,
        breakup: 0.35,
        speckCount: 20,
        speckSpread: 0.85,
      },
      parts: {
        collapseRing: { off: true },
      },
    },
    thinningSpecks: {
      about: 'Soft atmospheric glow thinning away into fine scattered light specks.',
      colors: ['#7ce0ff', '#2e7bff', '#e2f7ff'],
      speed: 0.95,
      glow: 1.25,
      density: 1.45,
      params: {
        radius: 1,
        haloSpread: 2.38,
        blinkDip: 0.15,
        outAt: 0.48,
        glintSize: 0.35,
        breakup: 1,
        speckCount: 38,
        speckSpread: 1.58,
      },
      parts: {
        orb: { off: true },
        glint: { off: true },
        collapseRing: { off: true },
        halo: { brightness: 1.2 },
        specks: { size: 0.68 },
      },
    },
    goldCrumbs: {
      about: 'Scattered golden crumbs glimmering and blinking out across a small patch.',
      colors: ['#ffd700', '#c97208', '#ffe45e', '#fff099'],
      speed: 0.95,
      glow: 0.52,
      density: 1.25,
      params: {
        radius: 1.15,
        haloSpread: 1.15,
        blinkDip: 0.85,
        outAt: 0.42,
        glintSize: 0.35,
        breakup: 1,
        speckCount: 36,
        speckSpread: 0.54,
      },
      parts: {
        orb: { off: true },
        halo: { off: true },
        glint: { off: true },
        collapseRing: { off: true },
        specks: { size: 1.18 },
      },
    },
    tinyEyeBlink: {
      about: 'A tiny bright blink for the head of a small creature, flashing pale green-white and vanishing in a moment.',
      colors: ['#c8ff8a', '#0fdc9e', '#ffffff'],
      scale: 0.4,
      speed: 1.35,
      glow: 1.6,
      intensity: 1.15,
      params: {
        radius: 0.6,
        haloSpread: 2.2,
        blinkDip: 0.8,
        outAt: 0.54,
        glintSize: 1.25,
        breakup: 0.04,
        speckCount: 8,
        speckSpread: 0.7,
      },
      parts: {
        specks: { size: 0.72 },
        halo: { brightness: 1.3 },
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
