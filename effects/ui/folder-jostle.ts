import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { fileSheet, folderIcon } from '../../shapes/folder-jostle.ts';

type Param =
  | 'folderCount'
  | 'rowGap'
  | 'amplitude'
  | 'tilt'
  | 'waveSpeed'
  | 'dropHeight'
  | 'fileSize'
  | 'sparkCount'
  | 'moteCount';

const DURATION = 1.25;
const HIT_AT = 0.18;
// 3D-first: the icon row stands upright in space above the floor. LIFT is how far the row floats over the
// ground plane the ripple rings lie on; center keeps the 2D framing where it always was.
const LIFT = 0.58;

/** Upright card normal in effect axes [right, up, toward the viewer], turned by yaw and pitched back. */
function facing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

interface FolderJitter {
  y: number;
  rot: number;
  delay: number;
}

function buildFolders(fx: Fx<Param>, calm: boolean): void {
  const { folderCount, rowGap, amplitude, tilt, waveSpeed, dropHeight, fileSize, sparkCount, moteCount } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const n = Math.max(3, Math.min(7, Math.round(folderCount)));
  const gap = Math.max(0.5, rowGap);
  const halfSpan = ((n - 1) / 2) * gap;
  const speed = Math.max(0.3, waveSpeed);

  // Damped spring that knocks a folder aside, overshoots once and settles back to rest.
  const push = amplitude * (calm ? 0.45 : 1);
  const tiltAmp = tilt * (calm ? 0.45 : 1);
  const w = 16 * speed;
  const damp = 6 * speed;
  const tPeak = Math.atan(w / damp) / w;
  const peakVal = Math.exp(-damp * tPeak) * Math.sin(w * tPeak);
  const jostle = (tau: number): number => {
    if (tau <= 0) return 0;
    return (Math.exp(-damp * tau) * Math.sin(w * tau)) / peakVal;
  };
  const calmNudge = (tau: number): number => {
    if (tau <= 0) return 0;
    return Math.sin(clamp01(tau / (0.52 / Math.sqrt(speed))) * Math.PI);
  };

  // Seeded choices made once per play: slight folder misalignment, decorative rock and the file's approach side.
  const rockSign = fx.rand.sign();
  const startSide = fx.rand.sign();
  const phase = fx.rand.next();
  const jitters: FolderJitter[] = [];
  for (let i = 0; i < n; i += 1) {
    jitters.push({
      y: fx.rand.range(-0.028, 0.028),
      rot: fx.rand.range(-0.026, 0.026),
      delay: fx.rand.range(-0.01, 0.01),
    });
  }

  // Shared tuck-away at the end keeps every layer empty before the effect finishes.
  const tuckStart = DURATION - 0.27;
  const tuckEnd = DURATION - 0.08;
  const tuckU = tuckStart / DURATION;
  const tuckEndU = tuckEnd / DURATION;
  const tuckAt = (t: number): number => 1 - ease.inCubic(clamp01((t - tuckStart) / (tuckEnd - tuckStart)));
  const tuckAlpha = keys([0, 1], [tuckU, 1], [tuckEndU, 0], [1, 0]);

  // 1. Soft glow (or crisp disc in flat themes) behind the slot receiving the file.
  const glowDur = 0.5;
  if (soft) {
    fx.shape(glow, {
      name: 'slotGlow',
      at: HIT_AT,
      dur: glowDur,
      pos: [0, 0.16 + LIFT, -0.55],
      facing: 'upright',
      size: (u) => (1.0 + 0.35 * ease.outCubic(u)) * (0.85 + 0.15 * k),
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.14, 0.8], [0.5, 0.5], [1, 0]),
      glow: 1,
      p: { radius: 1, power: 2.1 },
    });
  } else {
    fx.shape(disc, {
      name: 'slotGlow',
      at: HIT_AT,
      dur: 0.32,
      pos: [0, 0.16 + LIFT, -0.55],
      facing: 'upright',
      size: [
        (u) => (0.48 + 0.32 * ease.outCubic(u)) * (0.85 + 0.15 * k),
        (u) => (0.38 + 0.24 * ease.outCubic(u)) * (0.85 + 0.15 * k),
      ],
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.08, 1], [0.72, 1], [1, 0]),
      glow: 0.6,
      p: { radius: 0.58, hole: -0.1, bloom: 0.5 },
    });
  }

  // 2. The incoming file sheet: drops from above, tips level, slips in behind the folder front, then tucks away.
  const fileDropX = startSide * (0.42 + 0.16 * phase);
  const fileStartRot = startSide * (0.28 + 0.14 * phase);
  const fileSettleY = 0.32;
  // The sheet is an upright plane in space: it arcs in from high and near the viewer back into the slot
  // behind the middle folder's front, and bounces a little in depth on landing.
  const fileFace = facing(startSide * 0.22, 0.17);
  const fileZStart = 0.95;
  const fileZSettle = -0.15;
  const fileZ = (u: number): number => {
    const t = u * DURATION;
    if (t <= HIT_AT) {
      const a = clamp01(t / HIT_AT);
      const drop = calm ? ease.inOut(a) : ease.inCubic(a);
      return lerp(fileZStart, fileZSettle, drop);
    }
    const tau = t - HIT_AT;
    return fileZSettle + (calm ? 0 : 0.06 * Math.exp(-8 * tau) * Math.sin(17 * tau));
  };
  const fileW = 0.38 * fileSize;
  const fileH = 0.44 * fileSize;
  const fileSquash = (u: number): number => {
    const tau = u * DURATION - HIT_AT;
    if (calm || tau < 0) return 0;
    return Math.exp(-10 * tau) * Math.sin(18 * tau);
  };
  fx.shape(fileSheet, {
    name: 'file',
    at: 0,
    dur: DURATION,
    pos: (u): Vec3 => {
      const t = u * DURATION;
      const z = fileZ(u);
      if (t <= HIT_AT) {
        const a = clamp01(t / HIT_AT);
        const drop = calm ? ease.inOut(a) : ease.inCubic(a);
        return [lerp(fileDropX, 0, ease.inOut(a)), lerp(dropHeight, fileSettleY, drop) + LIFT, z];
      }
      const tau = t - HIT_AT;
      const bounce = calm ? 0 : 0.07 * Math.exp(-8 * tau) * Math.sin(17 * tau);
      return [0, fileSettleY + bounce + LIFT, z];
    },
    facing: fileFace,
    size: [
      (u) => {
        const t = u * DURATION;
        const grow = t <= HIT_AT ? lerp(0.74, 1, ease.outCubic(clamp01(t / (HIT_AT * 0.85)))) : 1;
        return fileW * grow * tuckAt(t) * (1 + 0.07 * fileSquash(u));
      },
      (u) => {
        const t = u * DURATION;
        const grow = t <= HIT_AT ? lerp(0.74, 1, ease.outCubic(clamp01(t / (HIT_AT * 0.85)))) : 1;
        return fileH * grow * tuckAt(t) * (1 - 0.09 * fileSquash(u));
      },
    ],
    rot: (u): number => {
      const t = u * DURATION;
      if (t <= HIT_AT) return lerp(fileStartRot, 0, ease.outCubic(clamp01(t / HIT_AT)));
      const tau = t - HIT_AT;
      return calm ? 0 : fileStartRot * 0.12 * Math.exp(-9 * tau) * Math.sin(19 * tau);
    },
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    alpha: tuckAlpha,
    glow: 0.26,
  });

  // 3. Folder row: each folder bumps outward and tilts away as the file lands, then springs back in place.
  const folderW = 0.56;
  const folderH = 0.46;
  for (let i = 0; i < n; i += 1) {
    const homeX = (i - (n - 1) / 2) * gap;
    const dist = Math.abs(homeX) / gap;
    const dir = Math.abs(homeX) < gap * 0.25 ? 0 : Math.sign(homeX);
    const influence = 1 / (1 + (dist / 1.45) ** 2);
    const jitter = jitters[i] as FolderJitter;
    const delay = (0.035 * dist) / speed + jitter.delay;
    const folderPush = push * influence;
    const folderTilt = tiltAmp * influence;
    // Each folder is an upright plate in space: the row bows back into an arc, outer folders turn outward
    // and the whole row leans back a little. A bump also rocks its folder through depth.
    const d = homeX / gap;
    const folderFace = facing(0.48 * Math.tanh(0.6 * d) - 0.05, 0.13 + 0.035 * Math.abs(d));
    const zHome = -0.09 * d * d + 0.04 * d;
    const waveAt = (t: number): number => {
      const tau = t - HIT_AT - delay;
      return calm ? calmNudge(tau) : jostle(tau);
    };
    const scaleAt = (u: number): number => {
      const t = u * DURATION;
      const appear = 0.86 + 0.14 * ease.outCubic(clamp01(t / 0.08));
      return appear * tuckAt(t);
    };
    fx.shape(folderIcon, {
      name: 'folders',
      at: 0,
      dur: DURATION,
      pos: (u): Vec3 => {
        const g = waveAt(u * DURATION);
        const x = homeX + dir * folderPush * g;
        const y = jitter.y + (dir === 0 ? -0.32 * folderPush * g : 0.07 * folderPush * Math.abs(g));
        const z = zHome + (dir === 0 ? 0.55 : -0.40 * dir) * folderPush * g;
        return [x, y + LIFT, z];
      },
      facing: folderFace,
      size: [(u) => folderW * scaleAt(u), (u) => folderH * scaleAt(u)],
      rot: (u): number => {
        const g = waveAt(u * DURATION);
        const sway = dir === 0 ? rockSign * 0.55 * folderTilt * g : -dir * folderTilt * g;
        return jitter.rot + sway;
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: tuckAlpha,
      glow: 0.18,
    });
  }

  // 4. Two elliptical ripple rings spreading sideways along the folder row from the impact.
  const ringSizeX = 1.15 + 0.28 * halfSpan;
  const ringSizeY = 0.58;
  for (let r = 0; r < 2; r += 1) {
    fx.shape(ring, {
      name: 'jostleRing',
      at: HIT_AT + r * 0.04,
      dur: 0.36 - r * 0.05,
      space: 'ground',
      pos: [0, 0.14 + LIFT],
      size: [
        ringSizeX * (1 - r * 0.24) * (0.85 + 0.15 * k),
        ringSizeY * (1 - r * 0.12) * (0.85 + 0.15 * k),
      ],
      color: r === 0 ? 'accent' : 'primary',
      color2: 'core',
      alpha: flat ? keys([0, 0], [0.05, 1], [0.92, 1], [1, 0]) : keys([0, 0], [0.12, 0.95], [0.55, 0.6], [1, 0]),
      glow: r === 0 ? 0.8 : 0.55,
      p: {
        radius: (u) => 0.2 + 0.62 * ease.outCubic(u),
        width: (u) => (0.09 - r * 0.024) * keys([0, 1], [0.45, 1], [1, 0])(u),
        bloom: 1,
      },
    });
  }

  // 5. Crisp impact starburst at the folder slot where the file lands.
  fx.shape(burst, {
    name: 'impactBurst',
    at: HIT_AT,
    dur: 0.34,
    pos: [0, 0.28 + LIFT, 0.12],
    facing: 'upright',
    size: (u) => (0.32 + 0.38 * ease.outCubic(clamp01(u / 0.55))) * (0.85 + 0.15 * k),
    rot: calm ? rockSign * 0.15 : (u) => rockSign * (0.2 + 1.4 * ease.outCubic(u)),
    color: 'core',
    color2: 'accent',
    alpha: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
    glow: 0.9,
    p: {
      radius: 0.94,
      spikes: 7,
      sharp: 2.6,
      inner: 0.18,
      jitter: calm ? 0.12 : 0.42,
    },
  });

  // 6. Bright bump sparks popping up from the folder edges at impact and falling back under gravity.
  const sparkBase = Math.max(0, sparkCount) * fx.intensity;
  if (sparkBase > 0) {
    fx.sprites({
      name: 'sparks',
      at: HIT_AT + 0.01,
      emit: 0.09,
      sprite: 'spark',
      count: sparkBase,
      life: [0.24, 0.46],
      from: { shape: 'line', from: [-halfSpan - 0.1, 0.12 + LIFT], to: [halfSpan + 0.1, 0.12 + LIFT] },
      dir: Math.PI / 2,
      spread: calm ? 0.8 : 1.7,
      speed: calm ? [0.5, 1.1] : [1.1, 2.6],
      gravity: calm ? 1.0 : 2.6,
      drag: 1.4,
      size: [0.07 * k, 0.125 * k],
      sizeOver: flat ? keys([0, 0.25], [0.22, 1], [0.72, 0.55], [1, 0]) : bump(0.28),
      aspect: [1.3, 2.2],
      rot: 'velocity',
      alphaOver: flat ? 1 : fall(0.38),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
      // Each spark pops from the bowed row at its own depth lane and fans through space as it rises.
      depthOffset: (p) => -0.09 * (((p.r[2] * 2 - 1) * halfSpan / gap) ** 2) + (p.r[3] - 0.5) * 0.5 * (0.35 + 0.65 * p.u),
    });
  }

  // 7. Paper motes scattering from the jostled folders and drifting down.
  const moteBase = Math.max(0, moteCount) * fx.intensity;
  if (moteBase > 0) {
    fx.sprites({
      name: 'motes',
      at: HIT_AT + 0.03,
      emit: 0.16,
      sprite: 'mote',
      count: moteBase,
      life: [0.4, 0.72],
      from: { shape: 'box', w: 2 * halfSpan + 0.7, h: 0.34, at: [0, -0.08 + LIFT] },
      dir: Math.PI / 2,
      spread: calm ? 1.0 : 2.1,
      speed: calm ? [0.35, 0.8] : [0.7, 1.7],
      gravity: calm ? 0.8 : 1.8,
      drag: 1.1,
      size: [0.055 * k, 0.1 * k],
      sizeOver: flat ? keys([0, 0.36], [0.2, 1], [0.74, 0.62], [1, 0]) : ramp(0.35, 0.8),
      alphaOver: flat ? 1 : fall(0.34),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.55,
      // Paper motes lift off the bowed row at scattered depths and drift further out over life.
      depthOffset: (p) => -0.09 * (((p.r[2] * 2 - 1) * (halfSpan + 0.35) / gap) ** 2) + (p.r[3] - 0.5) * 0.55 * (0.4 + 0.6 * p.u),
    });
  }

  // Sounds and a light camera tap share the same timings in both builds.
  fx.sound('whoosh', { at: 0.01, volume: 0.5, pitch: 1.25 + 0.15 / Math.max(0.6, dropHeight) });
  fx.sound('click', { at: HIT_AT, volume: 0.62, pitch: 1.05 });
  fx.sound('sparkle', { at: HIT_AT + 0.04, volume: 0.32, pitch: 1.2 });
  if (!calm) fx.feel({ at: HIT_AT, shake: 0.06, zoom: 0.008 });
}

export default defineEffect({
  id: 'ui.folder-jostle',
  title: 'Folder jostle',
  category: 'ui',
  kind: 'wave',
  objects: ['folders'],
  use: 'Play when a file is dropped into a folder row or an upload lands in a list, so neighbouring folder icons bump aside and spring back into place.',
  find: {
    en: [
      'folders jostle',
      'file enters folder',
      'folder bump',
      'file drop folder',
      'upload folder',
      'folder row shake',
      'file into folder',
      'folder nudge',
    ],
    zh: ['文件夹晃动', '文件进入文件夹', '文件夹碰撞', '上传文件', '文件夹排列'],
  },
  events: ['ui.confirm', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  center: [0, LIFT],
  extent: 3.1,
  extentMax: 5.5,
  elemental: true,
  params: {
    folderCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of folder icons in the row; rounded to whole folders.',
    },
    rowGap: {
      default: 1.12,
      min: 0.88,
      max: 1.35,
      about: 'Centre-to-centre spacing between the folder icons in units.',
    },
    amplitude: {
      default: 0.34,
      min: 0.1,
      max: 0.62,
      about: 'How far neighbouring folders are knocked aside from their places, in units.',
    },
    tilt: {
      default: 0.28,
      min: 0.06,
      max: 0.55,
      about: 'Peak tilt of a bumped folder in radians before it springs upright again.',
    },
    waveSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'How quickly the bump travels along the row and the folders settle back; 2 is twice as fast.',
    },
    dropHeight: {
      default: 1.75,
      min: 0.7,
      max: 2.3,
      about: 'Height above the folder row where the incoming file starts falling, in units.',
    },
    fileSize: {
      default: 1,
      min: 0.65,
      max: 1.3,
      about: 'Size of the incoming document sheet relative to the folder icons.',
    },
    sparkCount: {
      default: 12,
      min: 3,
      max: 22,
      about: 'Small bump sparks that pop off the folder edges at impact.',
    },
    moteCount: {
      default: 9,
      min: 2,
      max: 18,
      about: 'Paper motes that scatter from the jostled folders.',
    },
  },
  variants: {
    quickTap: {
      about: 'Tight, snappy teal folder row that takes a smaller file with a quick bounce and only a few sparks.',
      colors: ['#35e0b0', '#17594f', '#ffe27a'],
      params: {
        waveSpeed: 1.85,
        rowGap: 0.95,
        amplitude: 0.25,
        tilt: 0.2,
        dropHeight: 0.9,
        fileSize: 0.82,
        sparkCount: 6,
        moteCount: 4,
      },
    },
    heavyDrop: {
      about: 'A large file slams into a wide ruby-and-gold row, knocking the folders hard with a dense spray of sparks.',
      colors: ['#ff4059', '#5a1430', '#ffcf4a'],
      params: {
        amplitude: 0.58,
        tilt: 0.5,
        dropHeight: 2.2,
        fileSize: 1.26,
        waveSpeed: 0.8,
        sparkCount: 20,
        moteCount: 16,
      },
    },
    minimalHud: {
      about: 'Three pale slate folders in a neat compact row with a small quiet drop for understated HUD prompts.',
      colors: ['#d7e2ee', '#51647a', '#9fc4e8'],
      params: {
        folderCount: 3,
        rowGap: 1.05,
        amplitude: 0.2,
        tilt: 0.14,
        dropHeight: 1.1,
        fileSize: 0.86,
        sparkCount: 3,
        moteCount: 2,
      },
      parts: { motes: { off: true } },
    },
    wideRow: {
      about: 'Seven close-set indigo folders with an amber shelf bounce that ripples outward across the whole row.',
      colors: ['#ffb347', '#2f2a6b', '#7ee0ff'],
      params: {
        folderCount: 7,
        rowGap: 1.02,
        amplitude: 0.36,
        tilt: 0.32,
        waveSpeed: 0.72,
        dropHeight: 1.9,
      },
    },
  },
  build(fx) {
    buildFolders(fx, false);
  },
  reduced(fx) {
    buildFolders(fx, true);
  },
});
