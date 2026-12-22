import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pitFlap, pitWallRail } from '../../shapes/ui-pit-board-signals.ts';

type Params =
  | 'flipSpeed'
  | 'boardCount'
  | 'flapGap'
  | 'boardWidth'
  | 'boardHeight'
  | 'snapBounce'
  | 'chalkDust'
  | 'hingeGlints';

const DURATION = 1.55;
const ACTIVE_DUR = 1.44;
const EXIT_U = 0.76;

/** Shared builder for both normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const speed = fx.p.flipSpeed;
  const count = Math.round(fx.p.boardCount);
  const gap = fx.p.flapGap;
  const bW = fx.p.boardWidth;
  const bH = fx.p.boardHeight;
  const bounceAmt = calm ? 0 : fx.p.snapBounce;

  // Row layout: N boards centered horizontally, top hinge line sits at hingeWorldY.
  const lift = 1.0;
  const stride = bW + gap;
  const rowW = count * bW + (count - 1) * gap;
  const halfRowW = rowW * 0.5;
  const hingeWorldY = lift + bH * 0.52;

  // Quad sizing with >= 0.28 margin so halos and ink never clip on quad edges.
  const flapQuadH = bH / 1.32;
  const flapQuadW = bW * 0.5 + 0.28 * flapQuadH;
  const flapCenterY = hingeWorldY - 0.66 * flapQuadH;

  const railQuadH = 0.24;
  const railQuadW = halfRowW + 0.08 + 0.3 * railQuadH;

  // Cascade timing driven by flipSpeed: boards flip in crisp left-to-right domino sequence.
  const cascadeStart = 0.1;
  const singleFlipDur = Math.min(0.28, Math.max(0.14, 0.22 / speed));
  const stagger = Math.min(0.18, Math.max(0.06, (0.48 / speed) / Math.max(1, count - 1)));
  const lastSnapT = cascadeStart + (count - 1) * stagger + singleFlipDur;

  // Smooth exit: soft themes fade cleanly; flat themes collapse crisply to 0 at full alpha (zero ghosting).
  const exitScale = (u: number): number => {
    if (u < 0.06) return 0.88 + 0.12 * ease.outCubic(u / 0.06);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.35 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.36], [0.06, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // ---- 1. Pit-wall hinge mounting rail built as three upright depth slices for real 3D beam thickness
  for (const rz of [-0.12, 0, 0.12]) {
    fx.shape(pitWallRail, {
      name: 'rail',
      facing: 'upright',
      at: 0,
      dur: ACTIVE_DUR,
      pos: (u) => [0, lift + (hingeWorldY - lift + 0.04) * exitScale(u), rz],
      size: [(u) => railQuadW * exitScale(u), (u) => railQuadH * exitScale(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.26 : 0,
      alpha: layerAlpha,
      p: {
        count,
        wave: (u) => {
          const t = u * ACTIVE_DUR;
          if (t <= cascadeStart) return 0;
          return Math.min(1, (t - cascadeStart) / Math.max(0.1, lastSnapT - cascadeStart));
        },
        solid: solidFlag,
      },
    });
  }

  // ---- 2. Travelling highlight wave ribbon racing left-to-right proud of the hinge bar
  const waveDur = Math.max(0.24, lastSnapT - cascadeStart + 0.12);
  fx.ribbon({
    name: 'snapWave',
    at: cascadeStart,
    dur: waveDur,
    segments: 18,
    path: (s, u) => {
      const head = Math.min(1, u * 1.15);
      const tail = Math.max(0, head - 0.32);
      const frac = tail + (head - tail) * s;
      const x = -halfRowW + rowW * frac;
      return [x, hingeWorldY + 0.04, 0.16];
    },
    width: (u) => (pix ? 0.12 : 0.1) * (flat ? keys([0, 0.5], [0.15, 1], [0.85, 1], [1, 0])(u) : bump(0.45)(u)),
    taper: (s) => Math.sin(s * Math.PI),
    color: lightBg ? ['primary', 'accent', 'primary'] : ['accent', 'core', 'primary'],
    alpha: flat ? (u) => (u < 0.96 ? 1 : 0) : fade(0.1, 0.22),
    glow: soft ? 0.85 : 0,
  });

  // ---- 3. Row of N top-hinged pit signal boards flipping sequentially left-to-right
  for (let i = 0; i < count; i += 1) {
    const bx = -halfRowW + bW * 0.5 + i * stride;
    const flipAt = cascadeStart + i * stagger;
    const flipEnd = flipAt + singleFlipDur;

    const boardAngle = (u: number): number => {
      const t = u * ACTIVE_DUR;
      if (t <= flipAt) return 0;
      if (calm) {
        // Reduced motion: smooth calm reveal with no rapid hinge overshoot bounce.
        const p = Math.min(1, (t - flipAt) / singleFlipDur);
        return Math.PI * ease.smooth(p);
      }
      if (t < flipEnd) {
        const p = (t - flipAt) / singleFlipDur;
        return Math.PI * ease.inOut(p);
      }
      // Crisp damped hinge rebound clack after snapping past PI!
      const after = (t - flipEnd) / 0.18;
      if (after >= 1 || bounceAmt <= 0) return Math.PI;
      const rebound = bounceAmt * 0.55 * Math.sin(after * Math.PI * 2) * (1 - after) * (1 - after);
      return Math.PI + rebound;
    };

    const boardFlash = (u: number): number => {
      const t = u * ACTIVE_DUR;
      const dt = t - flipEnd;
      if (dt < -0.04 || dt > 0.18) return 0;
      return dt < 0 ? 1 + dt / 0.04 : ease.out(1 - dt / 0.18);
    };

    fx.shape(pitFlap, {
      name: 'boards',
      facing: 'upright',
      at: 0,
      dur: ACTIVE_DUR,
      pos: (u) => [bx * exitScale(u), lift + (flapCenterY - lift) * exitScale(u), Math.sin(boardAngle(u)) * bH * 0.48],
      size: [(u) => flapQuadW * exitScale(u), (u) => flapQuadH * exitScale(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.3 : 0,
      alpha: layerAlpha,
      p: {
        angle: boardAngle,
        motif: i % 4,
        flash: boardFlash,
        solid: solidFlag,
      },
    });
  }

  // ---- 4. Crisp final clack ring popping on the last board as the signal cascade finishes
  const lastBoardX = -halfRowW + bW * 0.5 + (count - 1) * stride;
  const ringDur = Math.min(0.28, Math.max(0.2, DURATION - lastSnapT - 0.14));
  if (flat) {
    fx.shape(solidRing, {
      name: 'snapRing',
      facing: 'upright',
      at: lastSnapT,
      dur: ringDur,
      pos: [lastBoardX, flapCenterY, 0.18],
      size: Math.max(bW, bH) * 0.95,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.26, 0.92, ease.outCubic),
        width: keys([0, 0.2], [0.65, 0.12], [0.92, 0.05], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'snapRing',
      facing: 'upright',
      at: lastSnapT,
      dur: ringDur,
      pos: [lastBoardX, flapCenterY, 0.18],
      size: Math.max(bW, bH) * 1.02,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.8,
      alpha: keys([0, 0.82], [0.22, 0.84], [1, 0]),
      p: {
        radius: ramp(0.26, 0.92, ease.outCubic),
        width: ramp(0.12, 0.025, ease.out),
        bloom: 0.72,
      },
    });
  }

  // ---- 5. Fine chalk & paint dust specks shaken off the snapping board hems under real downward gravity
  const dustCount = fx.p.chalkDust * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const dustSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.75, 0.82], [0.9, 0.45], [0.901, 0])
    : keys([0, 0.3], [0.18, 1], [0.75, 0.85], [1, 0.2]);
  fx.sprites({
    name: 'chalkDust',
    at: cascadeStart + singleFlipDur * 0.45,
    sprite: 'shard',
    count: dustCount,
    emit: Math.min(0.48, Math.max(0.16, lastSnapT - cascadeStart)),
    life: [0.38, 0.62],
    from: { shape: 'line', from: [-halfRowW * 0.88, hingeWorldY - bH], to: [halfRowW * 0.88, hingeWorldY - bH] },
    dir: -Math.PI * 0.5,
    spread: calm ? 0.7 : 1.4,
    speed: calm ? [0.4, 0.85] : [0.75, 1.65],
    drag: 1.7,
    gravity: calm ? 1.4 : 3.2,
    size: pix ? [0.055, 0.09] : [0.072, 0.118],
    aspect: [1.3, 2.0],
    sizeOver: dustSizeOver,
    rot: [0, Math.PI],
    spin: calm ? [-2, 2] : [-7, 7],
    color: lightBg ? ['primary', 'accent', 'secondary'] : ['core', 'primary', 'accent'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.34),
    glow: soft ? 0.6 : 0,
    flight: { from3d: { shape: 'sphere', at: [0, hingeWorldY - bH, 0.12], r: Math.max(0.45, halfRowW * 0.88) }, tilt: 0.35, dragZ: 1.7, flowZ: 0.16 },
  });

  // ---- 6. Crisp metallic hinge glints sparkling along the top rail as each flap snaps over
  const glintCount = fx.p.hingeGlints * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const glintSizeOver = flat
    ? keys([0, 0.22], [0.28, 1], [0.72, 0.55], [0.721, 0])
    : bump(0.28);
  fx.sprites({
    name: 'glints',
    at: cascadeStart + 0.04,
    sprite: 'flare',
    count: glintCount,
    emit: Math.min(0.5, Math.max(0.18, lastSnapT - cascadeStart)),
    life: [0.24, 0.42],
    from: { shape: 'line', from: [-halfRowW * 0.9, hingeWorldY + 0.06], to: [halfRowW * 0.9, hingeWorldY + 0.06] },
    dir: Math.PI * 0.5,
    spread: 1.5,
    speed: calm ? [0.25, 0.6] : [0.55, 1.3],
    drag: 3.0,
    gravity: -0.65,
    size: pix ? [0.075, 0.12] : [0.105, 0.185],
    sizeOver: glintSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.6, 2.6],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.36),
    glow: soft ? 0.92 : 0,
    flight: { from3d: { shape: 'sphere', at: [0, hingeWorldY + 0.06, 0.12], r: Math.max(0.45, halfRowW * 0.9) }, tilt: 0.25, dragZ: 3.0, flowZ: 0.12 },
  });

  // ---- 7. Trackside pit-wall light brightening as the signal row flips into view
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [0, lift],
    color: 'primary',
    intensity: keys([0, 0.25], [lastSnapT / ACTIVE_DUR, 1.4], [EXIT_U, 0.85], [1, 0]),
    radius: Math.max(2.4, rowW * 1.15),
  });

  // Tactile clack feel on the final board snap.
  fx.feel({ at: lastSnapT, shake: 0.06, zoom: 0.012 });

  // Layered pit-wall cascade audio: crisp flip pops down the row + final signal sparkle.
  fx.sound('pop', { at: cascadeStart + singleFlipDur * 0.7, volume: 0.62, pitch: 1.05 });
  fx.sound('pop', { at: cascadeStart + (count - 1) * stagger * 0.5 + singleFlipDur * 0.7, volume: 0.68, pitch: 1.18 });
  fx.sound('pop', { at: lastSnapT, volume: 0.8, pitch: 1.32 });
  fx.sound('sparkle', { at: lastSnapT + 0.03, volume: 0.5, pitch: 1.2 });
}

export default defineEffect({
  id: 'ui.pit-board-signals',
  title: 'Pit Board Signals',
  category: 'ui',
  kind: 'wave',
  objects: ['rail', 'boards'],
  use: 'A motorsport pit-wall board rack or race-status row signals a lap update: top-hinged painted flaps cascade-flip left to right, snapping open to reveal bright new signal faces.',
  find: {
    en: [
      'pit board',
      'pit wall signal',
      'flip board cascade',
      'racing signal',
      'lap board',
      'hinged flaps',
      'split flap',
      'motorsport ui',
    ],
    zh: ['维修区指示牌', '翻板信号', '赛车提示牌', '连翻牌', '圈数板', '赛场界面'],
  },
  events: ['checkpoint', 'ui.confirm', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.45,
  // At boardCount 6, boardWidth 0.85, flapGap 0.34, rowW = 6.80 -> halfRowW = 3.40; railQuadW ~3.65, snapRing on last board ~4.15.
  extentMax: 4.5,
  source: 'pit-board-signals/pit-board-flip-cascade',
  params: {
    flipSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast the flip cascade rolls from one end of the pit board row to the other.',
    },
    boardCount: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of hinged signal boards standing in the row; rounded to a whole number.',
    },
    flapGap: {
      default: 0.14,
      min: 0.04,
      max: 0.34,
      about: 'Horizontal spacing gap between neighbouring signal flaps along the pit wall, in units.',
    },
    boardWidth: {
      default: 0.62,
      min: 0.42,
      max: 0.85,
      about: 'Width of each individual hinged pit board, in units.',
    },
    boardHeight: {
      default: 0.92,
      min: 0.62,
      max: 1.32,
      about: 'Height of each hinged signal flap hanging from the top rail, in units.',
    },
    snapBounce: {
      default: 0.24,
      min: 0,
      max: 0.5,
      about: 'Strength of the damped hinge rebound bounce as each board snaps flat; 0 stops cleanly with no bounce.',
    },
    chalkDust: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Chalk and paint specks shaken downward off the snapping flap edges under gravity; 0 for none.',
    },
    hingeGlints: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Metallic glints sparkling along the top hinge pins as the cascade runs; 0 for none.',
    },
  },
  variants: {
    boxBox: {
      about: 'Urgent red-and-yellow pit-in call: five wide boards flipping rapidly with lively bounce and bright sparks.',
      colors: ['#ff3b3b', '#2e1c24', '#ffd83d'],
      speed: 1.3,
      params: { boardCount: 5, flipSpeed: 1.5, boardWidth: 0.68, snapBounce: 0.45, hingeGlints: 24, chalkDust: 24 },
      volume: 1.2,
    },
    checkeredFlag: {
      about: 'Crisp finish-line cascade: six closely spaced pale-silver boards snapping cleanly with bright glints.',
      colors: ['#f0f6ff', '#28303d', '#6beeff'],
      params: { boardCount: 6, flapGap: 0.06, boardWidth: 0.52, flipSpeed: 1.25, hingeGlints: 26 },
    },
    enduranceWall: {
      about: 'Heavy endurance-race timing wall: three tall green-and-gold boards turning deliberately with dense dust.',
      colors: ['#52f09a', '#173d2c', '#ffc83d'],
      speed: 0.82,
      params: { boardCount: 3, boardWidth: 0.84, boardHeight: 1.28, flapGap: 0.24, flipSpeed: 0.68, chalkDust: 34 },
    },
    railFree: {
      about: 'Floating HUD lap-signal cards with no pit-wall rail or snap ring: four cyan-orange flaps flipping in air.',
      colors: ['#3ef2ff', '#1b2b4a', '#ff8c38'],
      params: { boardCount: 4, flapGap: 0.22, snapBounce: 0.35 },
      parts: { rail: { off: true }, snapRing: { off: true } },
    },
    cleanPit: {
      about: 'A compact, tidy pit signal with zero dust or glints, leaving only three crisp flaps and their hinge bar.',
      params: { boardCount: 3, boardWidth: 0.5, boardHeight: 0.72, chalkDust: 0, hingeGlints: 0, snapBounce: 0.1 },
      parts: { snapRing: { off: true } },
      volume: 0.65,
    },
    chalkTileRow: {
      about: 'Five square slate tiles flip from left to right, shaking loose flecks of chalk as they settle.',
      colors: ['#a1b9ae', '#203b36', '#f1f6f5'],
      glow: 0,
      params: {
        boardCount: 5, boardWidth: 0.76, boardHeight: 0.76, flapGap: 0.12, flipSpeed: 0.8,
        snapBounce: 0.08, chalkDust: 34, hingeGlints: 0,
      },
      parts: { rail: { off: true }, snapWave: { off: true }, snapRing: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
