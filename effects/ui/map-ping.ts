import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { pingBeam, pingPin } from '../../shapes/map-ping.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'rings' | 'hold' | 'ringRadius' | 'beamHeight' | 'beamWidth' | 'pinSize' | 'sparks' | 'motes';

const DURATION = 2.25;
// Touchdown moment when the dropping pin lands on the spot and launches the rings and light spire.
const IMPACT = 0.13;
// Extra quad headroom for soft rings so their outer halo never clips against the quad edge.
const RING_ROOM = 1.2;
const UP = Math.PI / 2;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);

  const ringCount = Math.round(fx.p.rings);
  const hold = fx.p.hold;
  const ringRadius = fx.p.ringRadius * k;
  const beamHeight = fx.p.beamHeight * (0.85 + 0.15 * k);
  const beamWidth = fx.p.beamWidth;
  const pinSize = fx.p.pinSize * (0.88 + 0.12 * k);

  // Total active span: pin drops until IMPACT, holds for `hold`, then exits cleanly before DURATION.
  const holdEnd = IMPACT + hold;
  const exitDur = Math.min(0.36, Math.max(0.22, DURATION - 0.13 - holdEnd));
  const totalDur = Math.min(DURATION - 0.13, holdEnd + exitDur);
  const beamDur = Math.max(0.25, totalDur - IMPACT);
  const exitU = Math.min(0.88, Math.max(0.45, hold / beamDur));

  // Colour roles: primary (main diamond & light line), secondary (ground spot, ripples & beam mantle),
  // accent (diamond bezel, pin tip, beam scan spine & highlight rings), core (bright jewel & spark birth).
  const hot: Role = 'core';

  // ---- 1. Ground anchor spot (space: 'ground'): marks the exact landing point under the pin tip.
  const spotSize = (0.36 + 0.18 * pinSize) * (pix ? 1.15 : 1);
  const spotGrow = (u: number): number => {
    const enter = u < 0.1 ? (0.3 + 0.7 * ease.outBack(u / 0.1)) : 1;
    const leave = u > exitU ? Math.max(0, 1 - ease.in((u - exitU) / (1 - exitU))) : 1;
    const s = enter * leave;
    return flat && s < 0.24 ? 0 : spotSize * s;
  };
  fx.shape(disc, {
    name: 'spot', at: IMPACT, dur: beamDur, space: 'ground',
    size: spotGrow, color: 'secondary', color2: 'primary', glow: flat ? 0 : 0.75,
    alpha: flat ? 1 : (u) => (u > exitU ? Math.max(0, 1 - (u - exitU) / (1 - exitU)) : 0.85),
    p: { radius: 0.76, hole: 0.42, bloom: soft ? 1 : 0 },
  });

  // ---- 2. Ground ripple rings (space: 'ground'): `rings` ripples spreading outward 0.2 s apart.
  const maxSpan = Math.max(0.2, totalDur - IMPACT - 0.42);
  const interval = ringCount > 1 ? Math.min(0.2, Math.max(0.11, maxSpan / (ringCount - 1))) : 0.2;
  const ringDur = calm ? 0.92 : 0.82;
  for (let i = 0; i < ringCount; i += 1) {
    const startAt = IMPACT + i * interval;
    const dur = Math.min(ringDur, Math.max(0.26, DURATION - 0.13 - startAt));
    // Alternate roles so ripples showcase primary, secondary and accent across the floor.
    const cMain: Role = i % 2 === 0 ? 'primary' : 'secondary';
    const cEdge: Role = i % 2 === 0 ? 'secondary' : 'accent';
    if (flat) {
      // Keep pixel rings comfortably thick until a crisp cutoff so diagonals never break into dots.
      const baseW = pix ? 0.135 : Math.max(0.085 * chunk, 0.085);
      const cutW = pix ? 0.075 : 0.025;
      fx.shape(solidRing, {
        name: 'rings', at: startAt, dur, space: 'ground',
        size: ringRadius, color: cMain, color2: cEdge, glow: 0,
        p: {
          radius: ramp(0.14, 0.9, calm ? ease.out : ease.outCubic),
          width: (u) => {
            if (u < 0.1) return baseW * (0.82 + 0.18 * (u / 0.1));
            const w = baseW * (1 - 0.72 * ease.in((u - 0.1) / 0.9));
            return w < cutW || u > 0.92 ? 0 : w;
          },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', at: startAt, dur, space: 'ground',
        size: ringRadius * RING_ROOM, color: cMain, color2: cEdge, glow: 0.85,
        alpha: keys([0, 0.25], [0.1, 0.95], [0.65, 0.62], [1, 0]),
        p: {
          radius: ramp(0.14 / RING_ROOM, 0.9 / RING_ROOM, calm ? ease.out : ease.outCubic),
          width: ramp(0.105 / RING_ROOM, 0.028 / RING_ROOM, ease.out),
          bloom: 0.9,
        },
      });
    }
  }

  // ---- 3. Thin vertical line of light rising above the spot so teammates spot it from afar.
  // Quad spans y = [0 .. beamHeight] with 8% headroom at bottom and top (uv.y in -0.92..0.92).
  const beamHH = beamHeight / 1.84;
  // Keep pixel beam at least ~2 art pixels wide so it stays a clean vertical light line.
  const effBeamW = pix ? Math.max(beamWidth, 0.115) : beamWidth;
  const beamHW = Math.max(effBeamW * (flat ? 1.8 : 3.6), pix ? 0.3 : 0.28);
  const beamWFrac = Math.min(0.58, effBeamW / beamHW);
  const growU = Math.min(0.22, (calm ? 0.24 : 0.15) / beamDur);
  const beamGrow = (u: number): number => (u < growU ? ease.outExpo(u / growU) : 1);
  const beamExitWidth = (u: number): number => {
    const enter = u < growU * 0.5 ? 0.55 + 0.45 * ease.out(u / (growU * 0.5)) : 1;
    const leave = u > exitU ? Math.max(0, 1 - ease.in((u - exitU) / (1 - exitU))) : 1;
    if (flat && leave < 0.24) return 0;
    return beamWFrac * enter * leave;
  };
  fx.shape(pingBeam, {
    name: 'beam', at: IMPACT, dur: beamDur,
    pos: [0, beamHH * 0.92],
    size: [beamHW, beamHH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.92,
    alpha: flat ? 1 : (u) => {
      const up = u < 0.05 ? 0.25 + 0.75 * (u / 0.05) : 1;
      const down = u > exitU ? Math.max(0, 1 - (u - exitU) / (1 - exitU)) : 1;
      return 0.92 * up * down;
    },
    p: {
      width: beamExitWidth,
      grow: beamGrow,
      scan: calm ? 0 : 1,
      solid: flat ? 1 : 0,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Diamond marker icon with pin point: drops from above with a bounce, holds, then fades/shrinks cleanly.
  const restY = pinSize * 0.88;
  const dropTop = Math.min(beamHeight * 0.65, 1.5 + pinSize * 0.45);
  const pinExitU = Math.min(0.9, Math.max(0.5, holdEnd / totalDur));
  const impactU = IMPACT / totalDur;
  const bounce1End = (IMPACT + 0.16) / totalDur;
  const bounce2End = (IMPACT + 0.26) / totalDur;

  const pinPos = (u: number): readonly [number, number] => {
    if (calm) return [0, restY];
    if (u < impactU) {
      const t = u / impactU;
      return [0, restY + dropTop * (1 - ease.in(t))];
    }
    if (u < bounce1End) {
      const t = (u - impactU) / (bounce1End - impactU);
      return [0, restY + 0.4 * Math.sin(t * Math.PI)];
    }
    if (u < bounce2End) {
      const t = (u - bounce1End) / (bounce2End - bounce1End);
      return [0, restY + 0.1 * Math.sin(t * Math.PI)];
    }
    const hoverT = (u - bounce2End) / Math.max(0.01, 1 - bounce2End);
    return [0, restY + 0.04 * Math.sin(hoverT * Math.PI * 3)];
  };

  const pinSizeX = (u: number): number => {
    const enter = calm && u < 0.08 ? 0.75 + 0.25 * ease.outBack(u / 0.08) : 1;
    const squash = !calm && u >= impactU && u < impactU + 0.045
      ? 1 + 0.18 * Math.sin(((u - impactU) / 0.045) * Math.PI)
      : 1;
    const leave = u > pinExitU ? Math.max(0, 1 - ease.in((u - pinExitU) / (1 - pinExitU))) : 1;
    if (flat && leave < 0.24) return 0;
    return pinSize * enter * squash * leave;
  };
  const pinSizeY = (u: number): number => {
    const enter = calm && u < 0.08 ? 0.75 + 0.25 * ease.outBack(u / 0.08) : 1;
    const stretch = !calm && u < impactU
      ? 1 + 0.14 * (u / impactU)
      : !calm && u >= impactU && u < impactU + 0.045
        ? 1 - 0.16 * Math.sin(((u - impactU) / 0.045) * Math.PI)
        : 1;
    const leave = u > pinExitU ? Math.max(0, 1 - ease.in((u - pinExitU) / (1 - pinExitU))) : 1;
    if (flat && leave < 0.24) return 0;
    return pinSize * enter * stretch * leave;
  };

  fx.shape(pingPin, {
    name: 'pin', at: 0, dur: totalDur,
    pos: pinPos,
    size: [pinSizeX, pinSizeY],
    color: 'primary', color2: 'accent', color3: hot,
    glow: flat ? 0 : 0.85,
    alpha: flat ? 1 : (u) => {
      // Visible immediately as it drops in from frame 1.
      const up = u < 0.02 ? 0.75 + 0.25 * (u / 0.02) : 1;
      const down = u > pinExitU ? Math.max(0, 1 - (u - pinExitU) / (1 - pinExitU)) : 1;
      return up * down;
    },
    p: {
      scale: (u) => (u > pinExitU && flat ? Math.max(0, 1 - ease.in((u - pinExitU) / (1 - pinExitU))) : 1),
      pulse: calm ? 0.25 : (u) => 0.5 + 0.5 * Math.sin(u * Math.PI * 6),
      solid: flat ? 1 : 0,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 5. Touchdown sparks: crisp outward pop at impact with real downward gravity.
  const sparkCount = fx.p.sparks * fx.intensity;
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks', at: IMPACT, sprite: 'spark', count: sparkCount,
      life: [0.24, 0.44],
      from: { shape: 'ring', r: 0.12, at: [0, 0.06] },
      dir: UP, spread: 2.2,
      speed: calm ? [1.4, 2.5] : [2.8, 5.2],
      drag: 2.6, gravity: 8.0,
      size: [0.06, 0.1], aspect: [2.2, 3.8],
      sizeOver: flat ? keys([0, 0.8], [0.2, 1], [0.72, 0.55], [0.721, 0]) : fall(0.25),
      alphaOver: flat ? undefined : fade(0.05, 0.35),
      color: [hot, 'accent', 'primary'],
      glow: flat ? 0 : 1,
    });
  }

  // ---- 6. Rising light motes drifting up along the slender vertical beam with real buoyant negative gravity.
  const moteCount = fx.p.motes * fx.intensity;
  if (moteCount > 0) {
    const moteEmit = Math.max(0.1, Math.min(hold * 0.78, totalDur - IMPACT - 0.54));
    const moteMaxLife = Math.min(0.5, Math.max(0.26, totalDur - IMPACT - moteEmit - 0.05));
    const moteMinLife = Math.max(0.22, moteMaxLife * 0.62);
    const riseAccel = -Math.min(4.6, 1.5 + beamHeight * 0.65);
    fx.sprites({
      name: 'motes', at: IMPACT + 0.04, sprite: 'mote', count: moteCount, emit: moteEmit,
      life: [moteMinLife, moteMaxLife],
      from: { shape: 'box', w: Math.max(0.55, beamWidth * 4.5), h: 0.65, at: [0, 0.5] },
      dir: UP, spread: 0.32,
      speed: calm ? [0.8, 1.4] : [1.2, 2.3],
      drag: 1.4, gravity: riseAccel,
      size: [0.075, 0.125],
      sizeOver: flat ? keys([0, 0.55], [0.18, 1], [0.68, 0.65], [0.76, 0]) : keys([0, 0.3], [0.2, 1], [0.75, 0.7], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      wobble: calm ? undefined : { amp: 0.1, freq: 2.2 },
      color: [hot, 'secondary', 'accent'],
      glow: flat ? 0 : 1,
    });
  }

  // ---- 7. Light, subtle camera feel, and ping call-out sounds.
  fx.light({
    name: 'light', at: IMPACT, dur: beamDur, pos: [0, 0.55],
    color: 'primary',
    intensity: (u) => {
      const pop = u < 0.14 ? 1.5 - 0.65 * ease.out(u / 0.14) : 0.85;
      const out = u > exitU ? Math.max(0, 1 - (u - exitU) / (1 - exitU)) : 1;
      return pop * out;
    },
    radius: Math.max(2.4, ringRadius * 1.6),
  });

  fx.feel({ at: IMPACT, shake: 0.06, zoom: 0.015 });
  fx.sound('pop', { at: IMPACT, pitch: 1.45, volume: 0.75 });
  fx.sound('sparkle', { at: IMPACT + 0.02, pitch: 1.35, volume: 0.6 });
  fx.sound('rise', { at: IMPACT + 0.05, pitch: 1.3, volume: 0.3 });
}

export default defineEffect({
  id: 'ui.map-ping',
  title: 'Map ping',
  category: 'ui',
  kind: 'rings',
  objects: ['pin'],
  use: 'A player pings a spot on the map to alert teammates: place it at the pinged point on the ground.',
  find: {
    en: ['map ping', 'ping', 'alert pin', 'callout', 'teammate ping', 'tactical marker', 'signal beacon', 'spot ping'],
    zh: ['地图标记', '信号标记', '队友提示', '地图信号', '定位光柱', '标点'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 0.9],
  extentMax: 4.5,
  params: {
    rings: { default: 3, min: 1, max: 5, about: 'How many ground rings ripple out from the spot, 0.2 s apart; rounded to a whole number.' },
    hold: { default: 1.5, min: 0.45, max: 1.75, about: 'Seconds the marker and light line hold after landing before fading out.' },
    ringRadius: { default: 1.65, min: 0.75, max: 2.35, about: 'Maximum radius of the ground ripple rings, in units.' },
    beamHeight: { default: 3.1, min: 1.3, max: 4.3, about: 'Height of the vertical line of light rising above the spot, in units.' },
    beamWidth: { default: 0.10, min: 0.06, max: 0.24, about: 'Half-width of the vertical light beam at its base, in units.' },
    pinSize: { default: 0.62, min: 0.34, max: 0.95, about: 'Half-size of the diamond pin marker icon, in units.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Sparks popped out when the pin lands; 0 for none.' },
    motes: { default: 12, min: 0, max: 24, about: 'Rising light motes drifting up the vertical line while it holds; 0 for none.' },
  },
  variants: {
    danger: {
      about: 'An urgent red danger call-out: five wide ripples, a tall crimson light line and a lively burst of touchdown sparks.',
      colors: ['#ff2e4c', '#a30b24', '#ffae33'],
      params: { rings: 5, ringRadius: 2.0, beamHeight: 3.6, sparks: 20, hold: 1.6 },
      speed: 1.15,
      shake: 1.8,
    },
    assist: {
      about: 'A cool cyan help-here ping: wide steady rings, a tall glowing beacon line and plenty of rising light motes.',
      colors: ['#26d0ff', '#1b5cff', '#9efff5'],
      params: { rings: 4, ringRadius: 1.9, beamHeight: 3.8, beamWidth: 0.14, motes: 20, hold: 1.7 },
      speed: 0.9,
    },
    loot: {
      about: 'A golden item call-out: an oversized diamond jewel pin, compact shimmer rings and rising sparkles with a coin chime.',
      colors: ['#ffd43b', '#ff8c1a', '#fff4a3'],
      params: { rings: 2, ringRadius: 1.25, beamHeight: 2.2, pinSize: 0.8, sparks: 18, motes: 16 },
      sounds: { pop: 'coin' },
    },
    stealth: {
      about: 'A quiet low-profile tactical mark: one tight ring, a short slender line and no sparks or rising motes.',
      colors: ['#7c5cff', '#2d1b69', '#52f2d4'],
      params: { rings: 1, ringRadius: 0.95, beamHeight: 1.4, beamWidth: 0.06, pinSize: 0.44, hold: 0.7, sparks: 0, motes: 0 },
      parts: { sparks: { off: true }, motes: { off: true } },
      volume: 0.5,
    },
    beacon: {
      about: 'A towering rally call-out: a broad green light column, huge pin icon and sweeping floor rings visible from afar.',
      colors: ['#4dff88', '#0d8a52', '#d6ff6b'],
      params: { rings: 4, ringRadius: 2.25, beamHeight: 4.1, beamWidth: 0.22, pinSize: 0.85, motes: 22, hold: 1.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
