import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { fordBowLip } from '../../shapes/water-rally-river-ford-splash.ts';

type Params =
  | 'bowHeight'
  | 'entrySpeed'
  | 'lipThickness'
  | 'rippleRadius'
  | 'drops'
  | 'foam'
  | 'crestCurl'
  | 'wingSpan';

const DURATION = 1.15;
const ROOM = 1.18;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bowH = fx.p.bowHeight;
  const speed = (calm ? 0.7 : 1) * fx.p.entrySpeed;
  const thick = fx.p.lipThickness;
  const rippleR = fx.p.rippleRadius;
  const curl = fx.p.crestCurl;
  const wingSpan = fx.p.wingSpan;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  // ---- 1. Shallow River Surface Ripple Rings (bumper entry + drop-landing ring) ----
  const addRipple = (at: number, dur: number, rScale: number, wScale: number): void => {
    const rSize = rippleR * rScale;
    const posX = 0.25 * speed * (at > 0.1 ? 1.3 : 0.6);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples',
        at,
        dur,
        space: 'ground',
        pos: [posX, -0.35],
        size: rSize * 1.04,
        color: 'secondary',
        color2: 'accent',
        glow: 0,
        p: {
          radius: ramp(0.14, 0.92, ease.outCubic),
          width: (u) => {
            if (u > 0.78) return 0;
            const w = (0.14 * wScale * Math.max(0.85, Math.sqrt(chunk))) * (1 - 0.65 * ease.out(u / 0.78));
            return w < 0.042 ? 0 : w;
          },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples',
        at,
        dur,
        space: 'ground',
        pos: [posX, -0.35],
        size: rSize * ROOM,
        color: 'secondary',
        color2: 'accent',
        glow: 0.72,
        alpha: keys([0, 0], [0.1, 0.85], [0.65, 0.55], [0.95, 0]),
        p: {
          radius: ramp(0.12 / ROOM, 0.9 / ROOM, ease.outCubic),
          width: ramp((0.15 * wScale) / ROOM, 0.025 / ROOM, ease.out),
          bloom: 0.75,
        },
      });
    }
  };
  // Entry bow ripple immediately as the bumper noses into the water, followed by a wider ring where shed drops land.
  addRipple(0, 0.82, 0.88, 1.05);
  if (!calm) {
    addRipple(0.24, 0.86, 1.05, 0.85);
  }

  // ---- 2. Folding Bow-Wave Water Lip arching up over the front bumper ----
  // Anchored cleanly along the river waterline (-0.35) so the wave base stays rooted inside its ripples.
  const bowW = (1.0 + 0.44 * speed) * (0.78 + 0.22 * thick);
  const bowSizeH = 0.82 + 0.70 * bowH;
  const bowDur = Math.min(0.82, 0.76 / Math.sqrt(Math.max(0.6, speed)));
  const waterlineY = -0.35 + 0.62 * bowSizeH;
  fx.shape(fordBowLip, {
    name: 'bowLip',
    at: 0,
    dur: bowDur,
    pos: (u) => [0.10 + 0.52 * speed * ease.outCubic(u), waterlineY],
    size: [bowW, bowSizeH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.35 : 0,
    alpha: flat ? (u) => (u > 0.82 ? 0 : 1) : keys([0, 0], [0.1, 0.98], [0.64, 0.82], [0.94, 0]),
    p: {
      lift: (u) => {
        if (u < 0.28) return 0.16 + 0.84 * ease.outCubic(u / 0.28);
        if (u > 0.82 && flat) return 0;
        return Math.max(0, 1 - ease.in((u - 0.28) / 0.60));
      },
      thickness: thick,
      curl,
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Twin Sweeping Bow-Wave Spray Wing Ribbons curling up and outward from the bumper ----
  const wingW = (pix ? 0.16 : 0.13) * thick * Math.max(0.85, Math.sqrt(chunk));
  const addWing = (at: number, dur: number, heightMul: number, reachMul: number, liftBias: number): void => {
    const wingPath = (s: number): Vec2 => {
      const x = -0.12 + (1.25 * speed * reachMul * wingSpan) * s;
      const arc = Math.sin(Math.PI * Math.pow(s, 0.82));
      const y = -0.22 + (bowH * heightMul * wingSpan) * arc + liftBias * s * 0.22;
      return [x, y];
    };
    fx.ribbon({
      name: 'sprayWings',
      at,
      dur,
      path: wingPath,
      head: ramp(0.05, 1, ease.outCubic),
      tail: (u) => (u < 0.22 ? 0 : ease.inCubic((u - 0.22) / 0.72)),
      width: flat
        ? (u) => (u > 0.84 ? 0 : wingW * (1 - 0.72 * ease.in(u / 0.84)))
        : keys([0, wingW * 1.15], [0.32, wingW], [0.92, 0]),
      taper: (s) => Math.sin(Math.PI * s) ** 0.55,
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? (u) => (u > 0.84 ? 0 : 1) : keys([0, 0.92], [0.55, 0.72], [0.92, 0]),
      glow: soft ? 0.58 : 0,
      segments: 20,
    });
  };
  addWing(0.02, 0.58, 1.02, 1.0, 0.15);
  if (!calm) {
    addWing(0.07, 0.54, 0.72, 1.24, -0.18);
  }

  // ---- 4. Shed Water Drops arcing off the curling lip and falling back in a ring under real gravity ----
  // Heavy real gravity (8.0) pulls the arched drops cleanly back down to the river surface; Styling.gravity & wind bend them naturally.
  const dropCount = Math.round(fx.p.drops * fx.intensity * (pix ? 0.8 : 1));
  const dropPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary', 'secondary'];
  const dropSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.7, 0.78], [0.86, 0])
    : flat
      ? keys([0, 0.4], [0.15, 1], [0.72, 0.6], [0.86, 0])
      : keys([0, 0.35], [0.15, 1], [0.78, 0.75], [1, 0.12]);

  if (dropCount > 0) {
    fx.sprites({
      name: 'drops',
      at: 0.05,
      sprite: 'drop',
      count: dropCount,
      emit: 0.18,
      life: [0.46, 0.78],
      from: { shape: 'arc', r: 0.35 * wingSpan, a0: 0.25, a1: 2.35, at: [0.18 * speed, 0.05] },
      dir: 1.02,
      spread: calm ? 0.7 : 1.35,
      speed: [2.2 + 0.95 * bowH + 0.6 * speed, 3.6 + 1.25 * bowH + 0.9 * speed],
      gravity: 8.0,
      drag: 0.65,
      rot: 'velocity',
      size: [0.068, 0.11],
      aspect: [1.3, 2.0],
      sizeOver: dropSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.3),
      color: dropPaint,
      glow: 0.85,
    });
  }

  // ---- 5. Fine Sunlit Foam Spray peeling off the folding crest ----
  const foamCount = Math.round(fx.p.foam * k);
  const foamSizeOver = flat
    ? keys([0, 0.45], [0.18, 1], [0.7, 0.55], [0.84, 0])
    : bump(0.22);

  if (foamCount > 0) {
    fx.sprites({
      name: 'foam',
      at: 0.04,
      sprite: 'mote',
      count: foamCount,
      emit: 0.22,
      life: [0.42, 0.72],
      from: { shape: 'box', w: 0.75 * speed, h: 0.38 * bowH, at: [0.28 * speed, 0.18 * bowH] },
      dir: 0.82,
      spread: 1.5,
      speed: [0.9 + 0.55 * speed, 2.1 + 0.85 * speed],
      gravity: 3.2,
      drag: 1.8,
      wobble: { amp: calm ? 0.01 : 0.06, freq: 1.5 },
      size: [0.06, 0.105],
      sizeOver: foamSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.38),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- 6. Sunlit River Glint Light ----
  fx.light({
    name: 'light',
    at: 0.02,
    dur: 0.45,
    pos: [0.25 * speed, 0.15],
    color: 'primary',
    intensity: keys([0, 0], [0.16, 1.35], [0.6, 0.55], [0.95, 0]),
    radius: rippleR * 2.2,
  });

  // Bumper-meets-river feel and crisp splashing water audio.
  fx.feel({ at: 0, shake: 0.14, zoom: 0.02 });
  fx.sound('whoosh', { at: 0, volume: 0.72, pitch: 0.86 });
  fx.sound('rain', { at: 0.05, volume: 0.5, pitch: 1.22 });
  fx.sound('pop', { at: 0.28, volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'water.rally-river-ford-splash',
  title: 'Rally River Ford Splash',
  category: 'water',
  kind: 'spray',
  objects: [],
  source: 'rally-river-ford-splash/shallow-approach-bow-lift',
  use: 'A vehicle noses into shallow water along +x, folding a clean curling bow-wave lip upward while shedding drops that arc and fall back into expanding river ripples; play at the water entry point.',
  find: {
    en: [
      'river ford', 'water splash', 'rally splash', 'bow wave', 'car splash',
      'puddle splash', 'shallow water', 'water lip', 'spray fan', 'river crossing',
    ],
    zh: ['涉水水花', '拉力溅水', '水花飞溅', '车头浪花', '浅滩溅水', '水波水滴', '涉水特效'],
  },
  events: ['water.splash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  center: [0.35, 0.25],
  extentMax: 4.3,
  elemental: true,
  params: {
    bowHeight: {
      default: 1.15, min: 0.55, max: 2,
      about: 'How high the folded lip of river water lifts above the front bumper, in units.',
    },
    entrySpeed: {
      default: 1, min: 0.5, max: 1.75,
      about: 'Forward entry speed along +x, scaling bow reach, ripple offset and spray throw.',
    },
    lipThickness: {
      default: 1, min: 0.5, max: 1.8,
      about: 'Thickness and weight of the curling water lip and foamy crest sheet.',
    },
    rippleRadius: {
      default: 1.55, min: 0.85, max: 2.5,
      about: 'Reach of the shallow-river surface ripple rings spreading from the entry point, in units.',
    },
    drops: {
      default: 22, min: 0, max: 52,
      about: 'Water drops shed from the curling lip that arc up and fall back in a ring; 0 for none.',
    },
    foam: {
      default: 16, min: 0, max: 38,
      about: 'Fine sunlit foam spray motes peeling off the bow wave crest; 0 for none.',
    },
    crestCurl: {
      default: 1, min: 0.35, max: 1.8,
      about: 'How sharply the top edge of the water lip folds over and scallops into spray fingers.',
    },
    wingSpan: {
      default: 1, min: 0.5, max: 1.7,
      about: 'Sweep and height multiplier of the twin bow-wave spray wing ribbons.',
    },
  },
  variants: {
    shallowFord: {
      about: 'A sunlit turquoise river crossing: crisp translucent cyan lip, bright foam crest and wide calm rings.',
      colors: ['#2ec4e6', '#14557a', '#b8f7ff'],
      params: { bowHeight: 1.05, rippleRadius: 1.9, drops: 26, foam: 20 },
    },
    muddyRally: {
      about: 'A heavy gravel-stage plunge: tall muddy amber bow wave, thick heavy lip, brisk entry speed and dense spray.',
      colors: ['#b87d3b', '#4d3119', '#f2cf8d'],
      params: { bowHeight: 1.65, entrySpeed: 1.5, lipThickness: 1.55, drops: 42, foam: 28 },
      volume: 1.2,
    },
    muddyFan: {
      about: 'A low sheet of muddy water breaks into a wide fan of heavy brown droplets.',
      colors: ['#945f3c', '#4b3023', '#c99a69'],
      glow: 0,
      params: {
        bowHeight: 0.72, entrySpeed: 1.2, lipThickness: 1.3, crestCurl: 1.45,
        wingSpan: 1.52, drops: 50, foam: 34, rippleRadius: 0.95,
      },
      parts: { light: { off: true }, drops: { size: 2.1 }, foam: { size: 1.65 } },
    },
    gentleRoll: {
      about: 'A slow cautious river entry: low smooth water lip, quiet compact ripples, few drops and no foam mist.',
      speed: 0.78,
      params: { bowHeight: 0.68, entrySpeed: 0.62, lipThickness: 0.75, drops: 10, foam: 0 },
    },
    settlingSpray: {
      about: 'A burst of river spray falls back into two widening ripples that fade to still water.',
      colors: ['#46bcbf', '#338b9d', '#baf1e8'],
      speed: 0.68,
      volume: 0.35,
      glow: 0.3,
      params: { bowHeight: 0.55, entrySpeed: 0.52, wingSpan: 1.3, drops: 32, foam: 24, rippleRadius: 1.7 },
      parts: {
        bowLip: { off: true }, sprayWings: { off: true }, light: { off: true },
        drops: { size: 1.48 }, foam: { size: 1.35 },
      },
    },
    roosterPlume: {
      about: 'A dramatic alpine-blue spray plume: towering curled crest, sweeping high spray wings and no ground ripples.',
      colors: ['#45a3ff', '#1b3d8f', '#9be7ff'],
      params: { bowHeight: 1.75, crestCurl: 1.6, wingSpan: 1.55, drops: 36 },
      parts: { ripples: { off: true } },
    },
    wingtipWake: {
      about: 'A skimming wingtip trails two low streaks of foamy water that break into fine spray.',
      colors: ['#229ac8', '#125d94', '#a2e9fc'],
      glow: 0.6,
      params: { bowHeight: 0.55, entrySpeed: 1.65, lipThickness: 1.2, wingSpan: 1.16, drops: 40, foam: 38 },
      parts: { bowLip: { off: true }, ripples: { off: true }, foam: { size: 1.25 } },
    },
    glowingRoll: {
      about: 'A luminous cyan-white bow wave rolls briskly forward, its bright curling lip and glowing ground ripples reading as rings of light.',
      colors: ['#3ee9ff', '#0f62ff', '#e6ffff'],
      glow: 2.4,
      brightness: 1.05,
      saturation: 1.3,
      params: {
        entrySpeed: 1.75, bowHeight: 1.25, lipThickness: 1.05, crestCurl: 1.4,
        wingSpan: 0.82, rippleRadius: 1.75, drops: 14, foam: 10,
      },
      parts: { ripples: { size: 1.26 }, drops: { size: 1.2 }, foam: { size: 1.15 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
