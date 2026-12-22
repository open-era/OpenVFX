import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { corridorDoor, corridorFrames, corridorWalls } from '../../shapes/shadow-nightmare-corridor-stretch.ts';

type Params = 'hallWidth' | 'stretchLength' | 'wallTilt' | 'pullSpeed' | 'stripes' | 'frames' | 'dust' | 'draught';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.55;

/**
 * Closing curve over the release (0 at stop, 1 at end): the hallway jolts slightly wider for a heartbeat,
 * then telescopes shut cleanly to zero well before the release finishes (no flat-theme ghost or pixel dot).
 */
function closeHall(flat: boolean, pix: boolean): (e: number) => number {
  const cutoff = pix ? 0.3 : 0.22;
  return (e) => {
    if (e >= 0.76) return 0;
    const v = e < 0.14
      ? 1 + 0.06 * ease.out(e / 0.14)
      : 1.06 * (1 - ease.inCubic(clamp01((e - 0.14) / 0.62)));
    return flat && v < cutoff ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` holds the perspective recession still and removes camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { hallWidth: W, stretchLength: stretch, wallTilt, pullSpeed, stripes: rawStripes, frames: rawFrames, dust: rawDust, draught: rawDraught } = fx.p as Record<Params, number>;
  const tilt = calm ? wallTilt * 0.4 : wallTilt;
  // Whole cycles per period so the sustained loop wraps seamlessly with zero jump.
  const pull = calm ? 0 : Math.round(pullSpeed);
  const stripes = Math.round(rawStripes);
  const frameCount = Math.round(rawFrames);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Far doorway shrinks deeper into the vanishing point as stretchLength increases.
  const doorSize = lerp(0.32, 0.13, clamp01((stretch - 0.35) / 1.85));
  const quad: readonly [number, number] = [W * 1.48, W * 1.56];
  const hallW = 0.64;
  const hallH = 0.76;
  const doorW = doorSize * 0.72;
  const doorH = doorSize * 0.96;
  const mount = W * 1.18;
  const frontZ = W * 0.36;
  const backZ = -W * (0.64 + 0.34 * stretch);
  const tunnelSpan = frontZ - backZ;
  const ca = Math.cos(tilt * 0.42);
  const sa = Math.sin(tilt * 0.42);
  const hallAt = (qx: number, qy: number, z: number): [number, number, number] => {
    const ux = qx - tilt * 0.18 * qy;
    return [(ca * ux - sa * qy) * quad[0], mount + (sa * ux + ca * qy) * quad[1], z];
  };
  const rectEdge = (s: number, hx: number, hy: number): [number, number] => {
    const p = s * 4;
    if (p < 1) return [lerp(-hx, hx, p), hy];
    if (p < 2) return [hx, lerp(hy, -hy, p - 1)];
    if (p < 3) return [lerp(hx, -hx, p - 2), -hy];
    return [-hx, lerp(-hy, hy, p - 3)];
  };

  const shut = closeHall(flat, pix);
  const openEase = (u: number): number => ease.outCubic(clamp01(u));
  const openAlpha = flat ? 1 : fade(0.18, 0);
  const frameLine = Math.max(0.85, flat ? (pix ? 0.95 : 1.15 * Math.sqrt(chunk)) : 0.95);

  // ---- 1. Corridor walls: striped wallpaper bending inward toward the vanishing point, braced by 3D corner rails.
  const wallBase = { stretch, tilt, stripes, door: doorSize, phase, solid: flat ? 1 : 0 };
  const wallPlane = { facing: 'upright', pos: [0, mount, backZ * 0.92] } as const;
  fx.shape(corridorWalls, {
    name: 'walls',
    ...wallPlane,
    loop: false,
    dur: OPEN,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0.05,
    alpha: openAlpha,
    p: {
      ...wallBase,
      width: (u) => lerp(0.1, hallW, openEase(u)),
      height: (u) => lerp(0.2, hallH, openEase(u)),
      pull: 0,
      pulse: 0,
    },
  });
  fx.shape(corridorWalls, {
    name: 'walls',
    ...wallPlane,
    at: OPEN,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0.05,
    p: { ...wallBase, width: hallW, height: hallH, pull, pulse: calm ? 0 : 1 },
    close: { size: shut },
  });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'walls',
      at: OPEN,
      segments: 15,
      path: (s, u) => {
        const breath = calm ? 0 : 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
        const zFar = backZ * 0.84 - breath * W * 0.08 * stretch;
        const farX = side * doorW * (1 - 0.11 * breath);
        const farY = doorH * (1 - 0.11 * breath);
        if (s < 1 / 3) {
          const t = s * 3;
          return hallAt(lerp(farX, side * hallW, t), lerp(farY, hallH, t), lerp(zFar, frontZ, t));
        }
        if (s < 2 / 3) {
          const t = (s - 1 / 3) * 3;
          return hallAt(side * hallW, lerp(hallH, -hallH, t), frontZ);
        }
        const t = (s - 2 / 3) * 3;
        return hallAt(lerp(side * hallW, farX, t), lerp(-hallH, -farY, t), lerp(frontZ, zFar, t));
      },
      tail: 0,
      head: 1,
      width: W * (flat ? 0.036 : 0.042),
      taper: () => 1,
      color: ['secondary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.68,
      glow: soft ? 0.62 : 0.08,
      close: { size: keys([0, 1], [0.18, 0]), alpha: keys([0, 1], [0.18, 0]) },
    });
  }

  // ---- 2. Receding architectural hallway frames marching smoothly down the 3D tunnel toward the far door.
  const frameBase = { stretch, tilt, frames: frameCount, door: doorSize, line: frameLine, phase, solid: flat ? 1 : 0 };
  const framePlane = { facing: 'upright', pos: [0, mount, backZ * 0.87] } as const;
  fx.shape(corridorFrames, {
    name: 'frames',
    ...framePlane,
    loop: false,
    dur: OPEN,
    size: quad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.78 : 0.1,
    alpha: openAlpha,
    p: {
      ...frameBase,
      width: (u) => lerp(0.1, hallW, openEase(u)),
      height: (u) => lerp(0.2, hallH, openEase(u)),
      pull: 0,
      pulse: 0,
    },
  });
  fx.shape(corridorFrames, {
    name: 'frames',
    ...framePlane,
    at: OPEN,
    size: quad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.78 : 0.1,
    p: { ...frameBase, width: hallW, height: hallH, pull, pulse: calm ? 0 : 1 },
    close: { size: shut },
  });
  for (let i = 0; i < 3; i++) {
    const baseT = (i + 0.5) / 3;
    const frameT = (u: number): number => (pull === 0 ? baseT : (((baseT + u * pull + phase) % 1) + 1) % 1);
    fx.ribbon({
      name: 'frames',
      at: OPEN,
      segments: 16,
      path: (s, u) => {
        const t = frameT(u);
        const hx = lerp(hallW, doorW, t);
        const hy = lerp(hallH, doorH, t);
        const [qx, qy] = rectEdge(s, hx, hy);
        return hallAt(qx, qy, lerp(frontZ, backZ * 0.85, t));
      },
      tail: 0,
      head: 1,
      width: (u) => {
        const t = frameT(u);
        const env = pull === 0 ? 1 : Math.sin(t * Math.PI);
        return W * (flat ? 0.034 : 0.04) * lerp(1, 0.48, t) * env;
      },
      taper: () => 1,
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'],
      alpha: (u) => (flat ? 1 : 0.72 * (pull === 0 ? 1 : Math.sin(frameT(u) * Math.PI))),
      glow: soft ? 0.78 : 0.1,
      close: { size: keys([0, 1], [0.18, 0]), alpha: keys([0, 1], [0.18, 0]) },
    });
  }

  // ---- 3. Far ajar doorway at the vanishing point, leaking an uncanny vertical sliver of light.
  const doorBase = { tilt, ajar: 0.36, solid: flat ? 1 : 0 };
  const doorPlane = { facing: 'upright', pos: [0, mount, backZ * 0.82] } as const;
  fx.shape(corridorDoor, {
    name: 'farDoor',
    ...doorPlane,
    loop: false,
    dur: OPEN,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    alpha: openAlpha,
    p: { ...doorBase, door: (u) => lerp(0.06, doorSize, openEase(u)), pulse: 0 },
  });
  fx.shape(corridorDoor, {
    name: 'farDoor',
    ...doorPlane,
    at: OPEN,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    p: { ...doorBase, door: doorSize, pulse: calm ? 0 : 1 },
    close: { size: shut },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'farDoor',
      facing: 'upright',
      pos: [0, mount, backZ * 0.8],
      at: OPEN,
      size: [W * 0.56, W * 0.72],
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.18 + (calm ? 0 : 0.06 * Math.cos(u * Math.PI * 2)),
      p: { radius: 1, power: 2.1 },
      close: { size: shut, alpha: keys([0, 1], [0.55, 0]) },
    });
  }
  fx.light({
    name: 'farDoor',
    pos: [0, mount],
    at: OPEN,
    color: 'accent',
    intensity: (u) => (0.8 + (calm ? 0 : 0.18 * Math.cos(u * Math.PI * 2))) * k,
    radius: W * 3.2,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- 4. Drifting corridor dust motes settling slowly downward under gravity while pulled along the hall.
  // Max life 1.0 divides PERIOD (2 s) cleanly so the continuous stream loops seamlessly.
  const dustRate = rawDust * fx.intensity;
  const partScale = Math.sqrt(W / 1.35) * (pix ? 0.72 : 1);
  const dustSizeOver = pix ? keys([0, 0.4], [0.15, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.8, 0.75], [1, 0]);
  const dustAlphaOver = pix ? undefined : fade(0.14, 0.3);
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

  fx.sprites({
    name: 'dust',
    sprite: 'mote',
    rate: dustRate,
    life: [0.6, 1],
    from: { shape: 'box', w: W * 1.65, h: W * 1.85, at: [0, mount] },
    depthOffset: (p) => frontZ - (p.r[3] * 0.55 + p.u * (calm ? 0.25 : 0.45)) * tunnelSpan,
    speed: [0.12 * W, 0.35 * W],
    gravity: 1.55,
    drag: 0.9,
    wobble: calm ? undefined : { amp: 0.08, freq: 1.2 },
    pull: { to: [0, mount], over: (u) => (calm ? 0.35 : 0.68) * u * u },
    size: [0.065 * partScale, 0.12 * partScale],
    sizeOver: dustSizeOver,
    alphaOver: dustAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
    close: shrinkOut,
  });

  // ---- 5. Pale hallway draught streaks pulling inward along the corridor perspective toward the far door.
  const draughtRate = rawDraught * fx.intensity;
  const draughtPull = (u: number): number => (calm ? 0.5 : 0.92) * u ** 1.35;
  fx.sprites({
    name: 'draught',
    sprite: 'spark',
    rate: draughtRate,
    life: [0.5, 1],
    from: { shape: 'ring', r: W * 1.05, at: [0, mount] },
    depthOffset: (p) => lerp(frontZ, backZ * 0.85, p.u ** 1.2) + (p.r[3] - 0.5) * 0.28 * W * (1 - p.u),
    speed: [0.1 * W, 0.25 * W],
    gravity: 0.8,
    drag: 0.8,
    pull: { to: [0, mount], over: draughtPull },
    rot: 'velocity',
    size: [0.045 * partScale, 0.075 * partScale],
    aspect: [2.4, 4.2],
    sizeOver: dustSizeOver,
    alphaOver: pix ? undefined : fade(0.18, 0.28),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
    close: shrinkOut,
  });

  // Closing inward draught snap when stop() is called, finishing well inside RELEASE.
  fx.sprites({
    name: 'draught',
    when: 'stop',
    sprite: 'spark',
    count: Math.max(0, rawDraught * 0.9 * k),
    emit: 0.08,
    life: [0.18, 0.32],
    from: { shape: 'ring', r: W * 0.95, at: [0, mount] },
    depthOffset: (p) => lerp(frontZ, backZ * 0.82, ease.in(p.u)),
    speed: 0,
    gravity: 0.4,
    pull: { to: [0, mount], over: (u) => ease.in(u) },
    rot: 'velocity',
    size: [0.05 * partScale, 0.085 * partScale],
    aspect: [2.5, 4.2],
    sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.2),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- Audio & subtle vertigo camera feel
  fx.sound('whoosh', { at: 0, pitch: 0.68, volume: 0.5 });
  fx.sound('portal', { loop: true, pitch: 0.72, volume: 0.55 });
  fx.sound('sweep', { when: 'stop', pitch: 0.78, volume: 0.55 });
  if (!calm) {
    fx.feel({ at: 0.04, zoom: 0.03, shake: 0.03 });
    fx.feel({ when: 'stop', zoom: -0.02, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'shadow.nightmare-corridor-stretch',
  title: 'Nightmare Corridor Stretch',
  category: 'shadow',
  kind: 'shadow',
  objects: ['walls', 'frames', 'farDoor'],
  source: 'nightmare-corridor-stretch/pinstripe-hall-lengthening',
  use: 'An uncanny pinstripe hallway stretches endlessly away toward a luminous ajar far doorway while dust and draughts drain inward; place at a portal, threshold, or cursed character and stop when the illusion breaks.',
  find: {
    en: ['nightmare corridor', 'endless hallway', 'perspective stretch', 'pinstripe hall', 'liminal corridor', 'shadow hallway', 'vertigo tunnel', 'ajar door'],
    zh: ['噩梦走廊', '无尽长廊', '透视拉伸', '条纹走廊', '暗影长廊', '眩晕通道'],
  },
  events: ['debuff.confuse', 'debuff.curse', 'debuff.blind'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.55,
  center: [0, 1.59],
  // At hallWidth 2.1, quad reaches 2.1 * 1.56 = 3.28 and falling dust motes reach ~3.95.
  extentMax: 4.2,
  elemental: true,
  params: {
    hallWidth: { default: 1.35, min: 0.7, max: 2.1, about: 'Half-width of the stretched corridor opening in units; 1.35 frames a tall doorway.' },
    stretchLength: { default: 1, min: 0.35, max: 2.2, about: 'Perspective depth of the hallway stretch: 0.35 is shallow, 2.2 pulls the far door deep into the vanishing point.' },
    wallTilt: { default: 0.14, min: -0.45, max: 0.45, about: 'Uncanny lean and Dutch tilt of the corridor walls, in radians; 0 holds the hall upright.' },
    pullSpeed: {
      default: 1, min: -3, max: 3,
      about: 'Receding hallway cycles per 2 s loop; negative pulls the walls forward, 0 holds the stretch still. Rounded to a whole number.',
    },
    stripes: { default: 7, min: 3, max: 14, about: 'Number of wallpaper pinstripes receding along each wall; rounded to a whole number.' },
    frames: { default: 5, min: 2, max: 8, about: 'Number of nested receding ceiling-and-wall perspective frames; rounded to a whole number.' },
    dust: { default: 16, min: 0, max: 40, about: 'Floating dust motes drifting down the stretched corridor per second; 0 for none.' },
    draught: { default: 10, min: 0, max: 28, about: 'Pale draught streaks pulled inward toward the far doorway per second; 0 for none.' },
  },
  variants: {
    pinstripe: {
      about: 'A steeply lengthened violet-and-cream pinstripe hall pulling briskly backward with dense wallpaper stripes and brisk draughts.',
      colors: ['#8b6cff', '#3a2b7a', '#f2b880', '#fff4e0'],
      params: { stretchLength: 1.85, stripes: 11, frames: 7, pullSpeed: 2, draught: 20 },
    },
    amberSconce: {
      about: 'A warm, flickering brass-lit corridor leaning askew with broad wallpaper bands and heavy drifting dust.',
      colors: ['#e8963e', '#6e3418', '#ffd166', '#fff8dc'],
      params: { wallTilt: -0.28, stripes: 5, stretchLength: 1.3, dust: 34, draught: 6 },
    },
    vertigo: {
      about: 'A sharply tilted, fast-receding nightmare tunnel with tight frames and rushing draught streaks.',
      colors: ['#d946ef', '#3b0764', '#38bdf8', '#f0f9ff'],
      speed: 1.25,
      params: { wallTilt: 0.4, pullSpeed: 3, stretchLength: 2, frames: 8, draught: 26 },
    },
    stillHush: {
      about: 'A frozen, silent corridor held motionless in cool slate tones with no dust and only a quiet ajar doorway glow.',
      colors: ['#64748b', '#1e293b', '#94a3b8', '#e2e8f0'],
      params: { pullSpeed: 0, wallTilt: 0, dust: 0, draught: 4, stretchLength: 1.2 },
      volume: 0.4,
    },
    stripedShadows: {
      about: 'Long striped shadows stretch out from the far end of a sunlit passage.',
      colors: ['#fff0c5', '#0e1122', '#645351', '#fff2d4'],
      glow: 0,
      speed: 0.4,
      params: { hallWidth: 1.75, stretchLength: 1.85, stripes: 4, wallTilt: -0.08, pullSpeed: -1, dust: 0, draught: 0 },
      parts: { frames: { off: true }, farDoor: { off: true } },
    },
    compact: {
      about: 'A narrow doorway stretch suited to a small threshold or trap, with fewer frames and gentle motion.',
      params: { hallWidth: 0.8, stretchLength: 0.75, frames: 3, stripes: 5, dust: 8, draught: 6 },
      parts: { farDoor: { size: 1.15 } },
    },
    tunnelMouth: {
      about: 'A still pitch-black tunnel holding on a distant mouth that glows bright white, like light at the end of a dark passage.',
      colors: ['#15121c', '#08060d', '#ffedc4', '#ffffff'],
      glow: 1.7,
      intensity: 1.1,
      params: { pullSpeed: 0, stretchLength: 1.9, wallTilt: 0, frames: 6, stripes: 5, dust: 6, draught: 3 },
      parts: {
        walls: { colors: ['#1b1726', '#0c0a13', '#3a2c1c', '#ffedc4'] },
        frames: { colors: ['#15121c', '#1c1722', '#7a5f38', '#ffe7bd'] },
        farDoor: { size: 1.7, glow: 2.2 },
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
