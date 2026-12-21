import { clamp01, defineEffect, ease, type Fx, type Vec3 } from '../../core/index.ts';
import { shelfCast, shaftWall } from '../../shapes/shelf-elevator-shadow.ts';

type Param = 'width' | 'height' | 'travel' | 'shelves' | 'board' | 'frame' | 'soft' | 'sway' | 'lean' | 'dust';

function scene(fx: Fx<Param>, calm: boolean): void {
  const { width, height, travel, shelves, board, frame, soft, sway, lean, dust } = fx.p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const w = width * k;
  const h = height * k;
  const tr = travel * k;
  const sf = soft * k;
  const sw = (calm ? 0 : sway) * k;
  const n = Math.max(2, Math.round(shelves));
  const leanAbs = Math.abs(lean);

  // The car slides from the top of the shaft window to the bottom, easing in and braking to rest.
  const slide = (u: number) => calm
    ? clamp01((u - 0.08) / 0.72)
    : ease.inOut(clamp01((u - 0.1) / 0.76));
  // A small damped bounce as the car seats at the bottom of the shaft.
  const settle = (u: number) => {
    if (calm || u <= 0.86) return 0;
    const t = u - 0.86;
    return -0.05 * k * Math.exp(-t * 38) * Math.sin(t * 58) * clamp01((0.99 - u) / 0.06);
  };
  // A damping pendulum sway hangs off the car while it travels; it is at rest at both ends.
  const swing = (u: number) => {
    if (calm) return 0;
    const raw = Math.sin(Math.PI * 2 * u) * Math.pow(1 - clamp01(u), 0.6);
    return sw * 1.15 * raw;
  };
  const yAt = (u: number) => tr * 0.5 - tr * slide(u) + settle(u);
  const xAt = (u: number) => swing(u);
  // Reduced motion starts already lit on the wall and lets it go slowly, so nothing brightens and darkens in a flash.
  const open = (u: number) => calm
    ? 1 - clamp01((u - 0.62) / 0.37)
    : ease.out(clamp01(u / 0.09)) * ease.inOut(clamp01((0.99 - u) / 0.11));

  // Shaft wall: framed around the whole path of the shadow, with guide rails just outside it.
  const railW = Math.max(0.085 * k, w * 0.1);
  const railX = w + leanAbs * h + sw + 0.16 * k;
  const shadowHalf = w + leanAbs * h + 1.3 * sf + sw;
  const wallW = Math.max(shadowHalf + 0.42 * k, railX + railW + 0.25 * k);
  const wallH = tr * 0.5 + h + 1.3 * sf + 0.28 * k;
  // The hoistway wall is a fixed upright plate standing back and turned a little in space; the
  // cast shadow and its penumbra ride just proud of its face and slide down it, so the whole
  // subject turns in 3D: at 0 degrees the left edge falls back, at 45 it is seen at an angle.
  const facing: Vec3 = [-0.18, 0, 1];
  const wallZ = -0.6 * k;
  const penumbraZ = -0.57 * k;
  const shadowZ = -0.54 * k;
  fx.shape(shaftWall, {
    name: 'shaft', dur, pos: [0, 0, wallZ], facing, size: [wallW, wallH], alpha: open, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      railX, railW,
      seams: Math.max(2, Math.round(wallW / (0.9 * k))),
      rows: Math.max(2, Math.round(wallH / (0.85 * k))),
      boltGap: 0.95 * k,
    },
  });

  // The cast shadow: a soft penumbra lip down and to the right, then the dark rack silhouette over it.
  const qW = w + leanAbs * h + 1.3 * sf + 0.06 * k;
  const qH = h + 1.3 * sf + 0.06 * k;
  const cast = { w, h, shelves: n, board, frame, soft: sf, lean };
  for (const [name, mode] of [['penumbra', 0], ['shadow', 1]] as const) {
    const z = mode === 0 ? penumbraZ : shadowZ;
    fx.shape(shelfCast, {
      name, dur, pos: (u): [number, number, number] => [xAt(u), yAt(u), z], facing,
      size: [qW, qH], alpha: open, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cast, mode },
    });
  }

  // Grit shaken loose from the shelf edges as the car passes down the shaft.
  fx.sprites({
    name: 'dust', sprite: 'mote', count: Math.round(dust * fx.intensity),
    at: dur * 0.1, emit: dur * 0.58,
    from: { shape: 'line', from: [-w * 0.55, tr * 0.5], to: [w * 0.55, -tr * 0.5 + 0.2 * k] },
    dir: -Math.PI / 2, spread: 2.2, speed: [0.15 * k, 0.75 * k], gravity: 2.6, drag: 0.7,
    depthOffset: (p) => (0.12 + (p.r[3] - 0.5) * 0.9 * (0.35 + 0.65 * p.u)) * k,
    life: [0.26, 0.46], size: [0.055 * k, 0.105 * k], sizeOver: (v) => 1 - 0.35 * v,
    alphaOver: (v) => Math.min(1, v * 9) * (1 - v), color: ['core', 'primary', 'accent'], glow: 0.5,
  });

  fx.sound('whoosh', { at: dur * 0.12, pitch: 0.58, volume: 0.5 });
  fx.sound('click', { at: dur * 0.88, pitch: 0.72, volume: 0.32 });
}

export default defineEffect({
  id: 'shadow.shelf-elevator-shadow',
  title: 'Shelf elevator shadow slides down',
  category: 'shadow',
  use: 'Play this on a hoistway wall when a shelf-fitted freight lift car slides straight down the shaft and settles.',
  find: {
    en: ['shelf elevator shadow slides down', 'shelf lift shadow descending', 'freight elevator shadow on shaft wall', 'rack lift shadow sliding down', 'dumbwaiter shadow on wall'],
    zh: ['货架电梯影子竖直下滑', '升降货架投影滑下', '电梯货架阴影沿墙下降', '井道里下滑的货架影子'],
  },
  events: ['land'],
  timing: 'once',
  duration: 2.4,
  extent: 2.75,
  extentMax: 3.4,
  kind: 'shadow',
  objects: ['shaft'],
  params: {
    width: { default: 1.02, min: 0.72, max: 1.25, about: 'Half width of the shelf rack shadow.' },
    height: { default: 1.32, min: 0.95, max: 1.62, about: 'Half height of the shelf rack shadow.' },
    travel: { default: 2, min: 1.1, max: 2.6, about: 'Distance the shadow slides down the wall.' },
    shelves: { default: 3, min: 2, max: 5, about: 'Number of shelf boards inside the rack.' },
    board: { default: 0.38, min: 0.22, max: 0.58, about: 'Share of each shelf bay filled by its solid board.' },
    frame: { default: 0.13, min: 0.09, max: 0.17, about: 'Thickness of the rack posts and beams as a share of its width.' },
    soft: { default: 0.095, min: 0.035, max: 0.13, about: 'Width of the soft penumbra lip around the shadow.' },
    sway: { default: 0.1, min: 0, max: 0.26, about: 'Sideways swing of the hanging car; 0 for a straight drop.' },
    lean: { default: 0.1, min: -0.22, max: 0.22, about: 'Slant of the cast shadow from the light angle; 0 stands it square.' },
    dust: { default: 12, min: 0, max: 24, about: 'Grit motes shaken loose along the shaft; 0 for none.' },
  },
  variants: {
    freight: {
      about: 'A broad four-shelf freight rack drops heavily down the shaft with a rolling sway and plenty of dust.',
      speed: 0.85,
      params: { width: 1.18, height: 1.48, travel: 2.35, shelves: 4, board: 0.5, frame: 0.16, soft: 0.11, sway: 0.18, lean: 0.16, dust: 14 },
    },
    dumbwaiter: {
      about: 'A small two-shelf service lift zips down fast in a narrow shaft with a few stray motes.',
      speed: 1.35,
      params: { width: 0.78, height: 1, travel: 1.55, shelves: 2, board: 0.3, frame: 0.09, soft: 0.045, sway: 0.04, lean: 0.03, dust: 3 },
    },
    moonlit: {
      about: 'A long cool blue shaft shadow drifts down slowly with a wide soft penumbra and a lazy sway.',
      colors: ['#6f9fe0', '#1c2856', '#d7ecff'],
      speed: 0.8,
      params: { travel: 2.2, soft: 0.125, sway: 0.19, lean: -0.09, dust: 5 },
    },
    crisp: {
      about: 'A lean hard-edged rack shadow with no penumbra lip leaves only the dark boards sliding over the wall.',
      parts: { penumbra: { off: true } },
      speed: 1.15,
      params: { lean: 0.2, soft: 0.035, frame: 0.1, board: 0.5, sway: 0.06, dust: 4 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
