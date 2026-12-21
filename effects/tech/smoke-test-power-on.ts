import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { breadboardRails, toggleLever } from '../../shapes/tech-smoke-test-power-on.ts';

type Params =
  | 'ringRadius'
  | 'flashStrength'
  | 'boardWidth'
  | 'railCount'
  | 'ringWidth'
  | 'switchSize'
  | 'sparks'
  | 'smokePuffs';

const UP = Math.PI / 2;
const DURATION = 0.9;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    ringRadius: reach, flashStrength: flash, boardWidth: boardW,
    railCount, ringWidth: ringW, switchSize: sw, sparks: sparksP, smokePuffs,
  } = fx.p as Record<Params, number>;
  const rails = Math.round(railCount);
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const flashAngle = fx.rand.angle();

  // ---- 1. Copper breadboard bus rails with travelling power wake lying on the floor (`breadboard`) ----
  const railLineW = Math.max(0.078 * Math.sqrt(chunk), pix ? 0.1 : 0);
  const boardExit = (u: number): number => {
    if (!flat) return 1;
    if (u >= 0.85) return 0;
    if (u <= 0.68) return 1;
    return 1 - ease.in((u - 0.68) / 0.17);
  };
  fx.shape(breadboardRails, {
    name: 'breadboard', space: 'ground', pos: [0, 0, 0], dur: DURATION * 0.9,
    size: [(u) => boardW * 1.12 * boardExit(u), (u) => boardW * 0.62 * boardExit(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.65 : 0,
    alpha: flat ? 1 : keys([0, 0.35], [0.08, 0.96], [0.68, 0.82], [0.95, 0], [1, 0]),
    p: {
      rails,
      wake: (u) => (calm ? 0.65 : ease.outCubic(Math.max(0, Math.min(1, (u - 0.06) / 0.45)))),
      width: flat ? (u) => railLineW * Math.max(0.7, boardExit(u)) : railLineW,
      flash,
      span: 0.84,
    },
  });

  // ---- 2. Snapping mini toggle switch lever & power status LED standing upright on the board (`toggleSwitch`) ----
  const swQuad = 0.72 * sw;
  const swLift = 0.52 * swQuad;
  const swScale = (u: number): number => {
    if (flat) {
      if (u >= 0.84) return 0;
      if (u <= 0.67) return 0.76 + 0.24 * ease.outCubic(Math.min(1, u / 0.14));
      return 1 - ease.in((u - 0.67) / 0.17);
    }
    return 0.76 + 0.24 * ease.outCubic(Math.min(1, u / 0.14));
  };
  // Extruded chamfered mounting block resting on the copper rails behind the detailed switch face.
  const hx = 0.52 * swQuad;
  const hy = 0.31 * swQuad;
  const cy = -0.18 * swQuad;
  const ch = 0.08 * swQuad;
  const switchOutline: readonly Vec2[] = [
    [-hx + ch, cy - hy], [hx - ch, cy - hy], [hx, cy - hy + ch], [hx, cy + hy - ch],
    [hx - ch, cy + hy], [-hx + ch, cy + hy], [-hx, cy + hy - ch], [-hx, cy - hy + ch],
  ];
  fx.mesh({
    name: 'toggleSwitch',
    geometry: { kind: 'extrude', outline: switchOutline, depth: 0.28 * swQuad, bevel: 0.025 * swQuad },
    dur: DURATION * 0.92,
    pos: [0, 0, swLift],
    size: swScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.48,
    emissive: flat ? 0 : 0.16,
    alpha: flat ? 1 : keys([0, 0.5], [0.07, 1], [0.7, 0.95], [0.95, 0], [1, 0]),
    fallback: 'none',
  });
  fx.shape(toggleLever, {
    name: 'toggleSwitch', dur: DURATION * 0.92,
    pos: [0, swLift, 0.145 * swQuad], facing: 'upright',
    size: (u) => swQuad * swScale(u),
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.78 : 0,
    alpha: flat ? 1 : keys([0, 0.5], [0.07, 1], [0.7, 0.95], [0.95, 0], [1, 0]),
    p: {
      // Snaps crisply from OFF (-0.65 rad) to ON (+0.65 rad) over the first tenth of a second!
      tilt: (u) => (calm ? 0.62 : -0.65 + 1.3 * ease.outBack(Math.min(1, u / 0.14))),
      led: (u) => Math.min(1.5, flash * keys([0, 0.15], [0.09, 0.3], [0.15, 1.35], [0.65, 1.0], [0.94, 0], [1, 0])(u)),
      scale: 1,
    },
  });

  // ---- 3. Crisp expanding click ring spreading across the copper rails on the floor (`clickRing`) ----
  // Spreads swiftly from the toggle lever at click closure (at: 0.06 s) and fades cleanly across the rails.
  const ringQuad = reach * 1.1;
  const ringWBase = Math.max(0.092 * ringW * (flat ? Math.sqrt(chunk) : 1), pix ? 0.13 : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'clickRing', space: 'ground', pos: [0, 0, 0.03], at: 0.06, dur: 0.34,
      size: (u) => ringQuad * (u >= 0.88 ? 0 : 1),
      color: 'core', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.16, 0.88, ease.outCubic),
        // Hold full crisp band thickness as it travels across the rails, then thin cleanly at the edge.
        width: keys([0, ringWBase], [0.58, ringWBase * 0.72], [0.86, 0], [1, 0]),
      },
    });
    fx.shape(solidRing, {
      name: 'clickRing', space: 'ground', pos: [0, 0, 0.05], at: 0.12, dur: 0.32,
      size: (u) => ringQuad * 0.92 * (u >= 0.86 ? 0 : 1),
      color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.14, 0.84, ease.outCubic),
        width: keys([0, ringWBase * 0.85], [0.55, ringWBase * 0.62], [0.84, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'clickRing', space: 'ground', pos: [0, 0, 0.03], at: 0.06, dur: 0.36, size: ringQuad,
      color: 'core', color2: 'primary', glow: 0.95,
      alpha: keys([0, 0.95], [0.22, 0.88], [0.78, 0.25], [1, 0]),
      p: {
        radius: ramp(0.14, 0.88, ease.outCubic),
        width: ramp(ringWBase * 1.05, 0.018, ease.out),
        bloom: Math.min(1.4, 0.85 * flash),
      },
    });
    fx.shape(ring, {
      name: 'clickRing', space: 'ground', pos: [0, 0, 0.05], at: 0.12, dur: 0.34, size: ringQuad * 0.94,
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0.72], [0.25, 0.6], [1, 0]),
      p: {
        radius: ramp(0.12, 0.84, ease.outCubic),
        width: ramp(ringWBase * 0.72, 0.014, ease.out),
        bloom: Math.min(1.2, 0.7 * flash),
      },
    });
  }

  // ---- 4. Switch-click contact flash star & warm power-on light (`flash`) ----
  const flashQuad = 0.56 * sw * (0.65 + 0.35 * flash);
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: 0.05, dur: 0.28, size: flashQuad * 1.55,
      pos: [0, swLift, 0.17 * swQuad], facing: 'upright',
      color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => Math.min(1, 0.78 * flash * keys([0, 0.95], [0.28, 0.65], [1, 0])(u)),
      p: { power: 1.6 },
    });
  }
  fx.shape(burst, {
    name: 'flash', at: 0.05, dur: 0.24,
    pos: [0, swLift, 0.18 * swQuad], facing: 'upright',
    size: (u) => flashQuad * (flat ? (u >= 0.88 ? 0 : keys([0, 0.5], [0.25, 1], [0.88, 0.3])(u)) : keys([0, 0.4], [0.25, 1.05], [1, 0.35])(u)),
    rot: (u) => (calm ? flashAngle : flashAngle + u * 0.9),
    color: 'accent', color2: 'core', glow: soft ? 1 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.35, 0.75], [1, 0]),
    p: { radius: 0.86, spikes: 6, sharp: 2.2, inner: 0.24, jitter: 0.25 },
  });
  fx.light({
    name: 'flash', space: 'ground', pos: [0, 0], at: 0.05, dur: 0.55, color: 'primary', radius: reach * 2.2,
    intensity: (u) => 1.3 * flash * keys([0, 1], [0.25, 0.7], [1, 0])(u),
  });

  // ---- 5. Crisp electrical contact sparks snapping off the switch (`sparks`) ----
  // Real downward gravity lets gravity: 0 and wind options steer them naturally.
  const sparkCount = Math.round(sparksP * k);
  const sparkSizeOver = pix ? keys([0, 0.8], [0.15, 1], [0.74, 0.75], [1, 0]) : fall(0.35);
  const sparkAlpha = pix ? undefined : fade(0.05, 0.45);
  fx.sprites({
    name: 'sparks', at: 0.06, sprite: 'spark', count: sparkCount, emit: 0.04,
    life: [0.18, 0.38], from: { shape: 'disc', r: 0.16 * sw, at: [0, swLift] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * sw * p.u + 0.14 * swQuad,
    dir: UP, spread: calm ? 0.8 : 2.1,
    speed: calm ? [0.7, 1.5] : [1.4, 3.2], gravity: 2.8, drag: 3.0,
    size: pix ? [0.055, 0.09] : [0.055, 0.095], aspect: pix ? [1.2, 1.8] : [2.4, 4.0],
    rot: 'velocity', sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.95 : 0,
  });

  // ---- 6. Harmless comic warm-up "smoke test" wisp puffs (`smokePuff`) ----
  // Buoyant negative gravity curls the puffs clearly ABOVE the snapped toggle lever and clears before the board exits.
  const puffCount = Math.round(smokePuffs * k);
  const puffSizeOver = pix
    ? keys([0, 0.55], [0.22, 1], [0.72, 0.82], [0.8, 0], [1, 0])
    : flat
      ? keys([0, 0.45], [0.24, 1], [0.74, 0.78], [0.85, 0], [1, 0])
      : keys([0, 0.35], [0.25, 1], [0.75, 1.18], [1, 0.2]);
  const puffAlpha = pix ? undefined : flat ? undefined : fade(0.14, 0.4);
  fx.sprites({
    name: 'smokePuff', at: 0.12, sprite: 'puff', count: puffCount, emit: 0.12,
    life: [0.28, 0.44], from: { shape: 'line', from: [-boardW * 0.42, 0.22 + swLift * 0.5], to: [boardW * 0.42, 0.22 + swLift * 0.5] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * boardW * p.u,
    dir: UP, spread: calm ? 0.25 : 0.65,
    speed: calm ? [0.4, 0.75] : [0.7, 1.3], gravity: -2.2, drag: 0.85,
    size: flat ? [0.09, 0.14] : [0.16, 0.26], rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-1.8, 1.8],
    sizeOver: puffSizeOver, alphaOver: puffAlpha,
    wobble: calm ? undefined : { amp: 0.09, freq: 2.2 },
    color: ['core', 'secondary', 'accent'], glow: soft ? 0.45 : 0,
  });

  // ---- Audio and crisp tactile feel ----
  fx.sound('pop', { at: 0.04, pitch: 1.35, volume: Math.min(1, 0.55 + 0.2 * flash) });
  fx.sound('zap', { at: 0.06, pitch: 1.25, volume: Math.min(1, 0.45 + 0.2 * flash) });
  fx.sound('sparkle', { at: 0.14, pitch: 1.1, volume: 0.35 });

  if (!calm) {
    fx.feel({ at: 0.05, shake: Math.min(0.24, 0.08 * flash), zoom: Math.min(0.025, 0.012 * flash) });
  }
}

export default defineEffect({
  id: 'tech.smoke-test-power-on',
  title: 'Smoke Test Power-On',
  category: 'tech',
  use: 'A mini breadboard toggle switch snaps ON with a crisp click, sending a thin power ring racing across the copper rails with a contact flash and harmless smoke-test wisp.',
  find: {
    en: ['smoke test', 'power on', 'breadboard switch', 'toggle click', 'circuit power', 'pcb wake', 'electronics power up', 'switch click'],
    zh: ['冒烟测试通电', '面包板开关', '拨动开关通电', '电路上电', '开关闪光'],
  },
  events: ['ui.confirm', 'ui.ready', 'ui.select'],
  timing: 'once',
  kind: 'pathpulse',
  duration: DURATION,
  extent: 1.9,
  // At max ringRadius (2.6), clickRing quad reaches 2.6 * 1.1 = 2.86 units.
  extentMax: 3.1,
  elemental: true,
  source: 'smoke-test-power-on/breadboard-switch-click',
  params: {
    ringRadius: {
      default: 1.5, min: 0.75, max: 2.6,
      about: 'Reach of the crisp white click ring spreading out from the toggle lever across the copper rails, in units.',
    },
    flashStrength: {
      default: 1, min: 0.35, max: 2,
      about: 'Brightness and size of the switch-click star flash, LED ignition and rail wake pulse.',
    },
    boardWidth: {
      default: 1.35, min: 0.8, max: 2.1,
      about: 'Half-width of the copper breadboard bus rail strip beneath the toggle switch, in units.',
    },
    railCount: {
      default: 3, min: 2, max: 4,
      about: 'Number of parallel copper bus rails studded with plated solder pads; rounded to a whole number.',
    },
    ringWidth: {
      default: 1, min: 0.5, max: 1.9,
      about: 'Thickness of the expanding click ring: 0.5 is a razor-thin pulse, 1.9 a bold shock band.',
    },
    switchSize: {
      default: 1, min: 0.6, max: 1.6,
      about: 'Scale of the mechanical toggle switch housing, lever bat and power status LED.',
    },
    sparks: {
      default: 12, min: 0, max: 28,
      about: 'Crisp electrical contact sparks snapping off the switch terminals on closure; 0 for none.',
    },
    smokePuffs: {
      default: 8, min: 0, max: 22,
      about: 'Harmless warm-up smoke-test puffs curling buoyantly upward from the board after power-on; 0 for none.',
    },
  },
  variants: {
    freshBoard: {
      about: 'Fresh green breadboard: emerald-and-copper four-rail PCB snap with a bright white click ring and light wisp.',
      colors: ['#2ecc71', '#b87333', '#d4f8e8'],
      params: { railCount: 4, smokePuffs: 10, ringRadius: 1.65 },
    },
    shortCircuit: {
      about: 'Overvoltage smoke-test fault: crimson-amber arc flash, wide heavy shock ring, dense sparks and thick smoke puffs.',
      colors: ['#ff4757', '#d97706', '#ffe66d'],
      params: { flashStrength: 1.9, ringRadius: 2.2, sparks: 26, smokePuffs: 20 },
      shake: 1.8,
    },
    cleanBoot: {
      about: 'Silent solid-state boot: cool cyan-teal narrow pulse ring across the rails with zero sparks or smoke.',
      colors: ['#22d3ee', '#0f766e', '#a7f3d0'],
      params: { ringWidth: 0.65, sparks: 0, smokePuffs: 0 },
      speed: 1.3, volume: 0.7,
    },
    heavyBreaker: {
      about: 'Industrial breaker throw: oversized toggle housing, thick broad power ring, intense flash and slower heavy snap.',
      params: { switchSize: 1.5, ringWidth: 1.7, ringRadius: 2.1, flashStrength: 1.65 },
      speed: 0.75, pitch: 0.75, shake: 1.5,
    },
    microToggle: {
      about: 'Compact SMD board click: tiny switch, narrow rail strip and brisk hairline click pulse.',
      params: { ringRadius: 0.9, boardWidth: 0.88, switchSize: 0.65, ringWidth: 0.65, sparks: 6, smokePuffs: 3 },
      speed: 1.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
