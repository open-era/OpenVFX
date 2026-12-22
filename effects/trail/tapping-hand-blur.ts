import { clamp01, defineEffect, ease, keys, type Fx, type Role, type Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { tappingCuff, tappingHand } from '../../shapes/tapping-hand-blur.ts';

type Knob =
  | 'lift'
  | 'handSize'
  | 'streakWidth'
  | 'smearLag'
  | 'echoes'
  | 'echoGap'
  | 'tapReach'
  | 'motes'
  | 'glove'
  | 'hitstop';

/** Local uv height of the fingertip bottom in the hand shape, so the card centre sits TIP_UV × size above the tip. */
const TIP_UV = 0.80;
/** Seconds after the play starts when the fingertip meets the tap surface. */
const CONTACT = 0.30;
/** Seconds the finger stays pressed on the surface before lifting. */
const HOLD = 0.05;
/** Seconds the contact flash disc and ring stay alive. */
const RIPPLE = 0.40;

/** Shared builder for the full play and its calm reduced-motion version (`calm`). */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { lift, handSize, streakWidth, smearLag, echoes, echoGap, tapReach, motes, glove, hitstop } = fx.p as Record<Knob, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const S = handSize * k;
  const kG = clamp01(glove);
  const H = lift * k * (calm ? 0.55 : 1);
  const LAG = smearLag * (calm ? 0.5 : 1);
  const GAP = echoGap * (calm ? 0.65 : 1);
  const echoCount = Math.max(1, Math.round(echoes * (calm ? 0.6 : 1)));
  // The hit-stop parameter also holds the pressed fingertip and delays the lift and the ripple, so the freeze
  // shows on the hand itself and not only in the camera feel.
  const FREEZE = hitstop / 1000;
  const RELEASE_AT = CONTACT + HOLD + FREEZE;

  // Timing: fingertip height above the tap surface. A quick accelerating press down, a brief held contact, then a
  // soft lifted rebound that withdraws before the play ends.
  const tipAt = (t: number): number => {
    const tt = Math.max(0, Math.min(D, t));
    if (tt <= CONTACT) return H * (1 - ease.inCubic(tt / CONTACT));
    if (tt <= RELEASE_AT) return 0;
    return H * 0.66 * ease.outCubic(clamp01((tt - RELEASE_AT) / 0.25));
  };
  // Fingertip squash while it presses the surface.
  const pressAt = (t: number): number => {
    if (t <= CONTACT - 0.045) return 0;
    if (t <= RELEASE_AT) return ease.outCubic(clamp01((t - (CONTACT - 0.045)) / 0.045));
    return Math.max(0, 1 - (t - RELEASE_AT) / 0.10);
  };
  // Everything shrinks away cleanly by 0.72 s: the play is gone well before its 0.78 s end.
  const exitAt = (t: number): number => 1 - ease.inCubic(clamp01((t - 0.54) / 0.18));

  // Seeded placement: a small lateral sway kept short so the finger presses and lifts rather than swiping, a yaw that
  // turns the upright hand card into the scene, plus small jitter on the afterimages and the streak.
  const sway = fx.rand.range(-0.085, 0.085) * k;
  const yaw = fx.rand.range(-0.46, -0.26);
  const fan = fx.rand.range(-0.11, -0.05);
  const curl = fx.rand.range(-0.10, 0.10);
  const jitter: number[] = [];
  for (let j = 0; j < 6; j += 1) jitter.push(fx.rand.range(-0.055, 0.055));

  const xAt = (t: number): number => sway * (0.35 + 0.65 * (tipAt(t) / Math.max(H, 1e-4)));
  const zAt = (t: number): number => 0.07 + 0.035 * (tipAt(t) / Math.max(H, 1e-4));
  const handCenter = (t: number): Vec3 => [xAt(t), tipAt(t) + TIP_UV * S, zAt(t)];
  const normalOf = (yawA: number): Vec3 => [Math.sin(yawA), 0, Math.cos(yawA)];

  // ---- 1. Ghost afterimages of the hand trailing up and down the tap stroke, each one further back in depth.
  for (let j = echoCount; j >= 1; j -= 1) {
    const jyaw = yaw + fan * j;
    const jz = -0.09 * j;
    const jx = (jitter[j - 1] ?? 0) * S;
    const fade = 0.56 * Math.pow(0.74, j - 1);
    fx.shape(tappingHand, {
      name: 'echoes',
      pos: (u: number): Vec3 => {
        const c = handCenter(Math.max(0, u * D - j * GAP));
        return [c[0] + jx, c[1], c[2] + jz];
      },
      size: (u: number): number => S * (1 - 0.07 * j) * exitAt(u * D),
      facing: normalOf(jyaw),
      color: 'accent', color2: 'secondary', color3: 'accent',
      alpha: (u: number): number => fade * exitAt(u * D),
      glow: 0.06,
      p: { glove: kG, press: (u: number): number => pressAt(Math.max(0, u * D - j * GAP)) },
    });
  }

  // ---- 2. The upright tapping hand and its sleeve, two cards at different depths so the hand has real thickness
  // in the scene. The sleeve sits just behind the wrist and overlaps it in depth.
  fx.shape(tappingCuff, {
    name: 'hand',
    pos: (u: number): Vec3 => {
      const c = handCenter(u * D);
      return [c[0], c[1], c[2] - 0.07];
    },
    size: (u: number): number => S * exitAt(u * D),
    facing: normalOf(yaw),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1,
    glow: 0.14,
    p: { glove: kG },
  });
  fx.shape(tappingHand, {
    name: 'hand',
    pos: (u: number): Vec3 => handCenter(u * D),
    size: (u: number): number => S * exitAt(u * D),
    facing: normalOf(yaw),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 1,
    glow: 0.20,
    p: { glove: kG, press: (u: number): number => pressAt(u * D) },
  });

  // ---- 3. The finger motion-blur smear: a ribbon that trails the fingertip over the last LAG seconds of the press
  // and lift stroke, with two thinner filaments fanned out in depth and across the frame.
  for (const side of [-1, 1, 0] as const) {
    const rim = Math.abs(side);
    fx.ribbon({
      name: 'smear',
      dur: D,
      segments: 26,
      path: (s: number, u: number): Vec3 => {
        const th = u * D;
        const tt = Math.max(0, th - LAG);
        const tk = tt + (th - tt) * s;
        const spread = Math.pow(1 - s, 0.75);
        const xOff = side * 0.075 * spread * k + curl * Math.sin(Math.PI * s);
        const zOff = side * 0.14 * spread * k;
        return [xAt(tk) + xOff, tipAt(tk) + 0.02, zAt(tk) + 0.075 + zOff];
      },
      width: (u: number): number => {
        const t = u * D;
        const vel = Math.abs(tipAt(t + 0.02) - tipAt(t - 0.02)) / 0.04;
        const fast = Math.min(1, vel / 5.5);
        const base = streakWidth * k * (side === 0 ? 1 : rim === 1 ? 0.46 : 0.34);
        return base * (0.32 + 0.68 * fast) * exitAt(t) * (calm ? 0.8 : 1);
      },
      head: 1,
      tail: (u: number): number => ease.inCubic(clamp01((u - 0.84) / 0.12)),
      taper: (s: number): number => Math.pow(s, 0.55) * Math.min(1, (1 - s) * 9 + 0.12),
      color: side === 0 ? ['secondary', 'primary', 'core'] : side > 0 ? ['accent', 'primary', 'core'] : ['secondary', 'accent', 'core'],
      glow: 0.4,
    });
  }

  // ---- 4. Contact marks lying on the surface: a quick hot flash disc and an expanding ripple ring.
  // Both keep full alpha and finish by shrinking or closing their width, so flat themes never draw a
  // see-through ghost or checkerboard at the end.
  fx.shape(disc, {
    name: 'tapRipple', at: CONTACT, dur: 0.30, space: 'ground', pos: [0, 0.002, 0],
    size: (u: number): number => {
      const grow = 0.30 + 0.28 * ease.outCubic(Math.min(1, u / 0.25));
      return tapReach * k * grow * (1 - ease.inCubic(clamp01((u - 0.35) / 0.65)));
    },
    color: 'primary', color2: 'core',
    alpha: 1,
    glow: flat ? 0 : 0.55,
    p: { radius: 0.72, hole: -0.1, bloom: 1 },
  });
  fx.shape(ring, {
    name: 'tapRipple', at: CONTACT + FREEZE * 0.4, dur: RIPPLE, space: 'ground', pos: [0, 0.004, 0],
    size: (u: number): number => tapReach * k * (0.60 + 0.68 * ease.outCubic(u)),
    color: 'primary', color2: 'accent',
    alpha: 1,
    glow: flat ? 0 : 0.7,
    p: { radius: 0.74, width: (u: number): number => 0.10 * Math.pow(1 - u, 1.10) + 0.001, bloom: 1 },
  });
  fx.light({
    name: 'tapRipple', at: CONTACT, dur: 0.32, color: 'accent',
    intensity: keys([0, 0], [0.07, 0.9 + 0.8 * kG], [1, 0]),
    radius: tapReach * k * (2.4 + 0.8 * kG),
    pos: [0, 0.24, 0],
  });

  // ---- 5. Flecks kicked out of the tap in space (from3d), projected in flat hosts from the same planar disc.
  fx.field({
    name: 'motes', at: CONTACT + 0.005 + FREEZE * 0.4, count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.035,
    life: [0.24, 0.38], sprite: 'mote',
    from: { shape: 'disc', r: 0.14 * k * (0.8 + 0.4 * kG) },
    from3d: { shape: 'sphere', at: [0, 0.05 * k, 0], r: 0.16 * k * (0.8 + 0.4 * kG) },
    dir: Math.PI / 2, spread: 2.4,
    speed: [0.70 * k * (0.8 + 0.5 * kG), 1.75 * k * (0.8 + 0.5 * kG)],
    gravity: 2.1, drag: 2.8,
    size: [0.044 * k, 0.094 * k],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.7, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 1], [0.62, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'] as readonly Role[],
    glow: 0.55,
  });

  fx.feel({
    at: CONTACT,
    shake: 0.05 + 0.16 * (hitstop / 60) + 0.05 * kG,
    zoom: 0.010 + 0.030 * (hitstop / 60),
    hitstop,
  });
  fx.sound('whoosh', { at: 0.015, volume: 0.32 + 0.16 * kG, pitch: 1.30 - 0.45 * kG });
  fx.sound(kG >= 0.5 ? 'hit' : 'tick', { at: CONTACT, volume: 0.68, pitch: 1.08 - 0.18 * kG });
  fx.signal('tap', CONTACT);
}

export default defineEffect({
  id: 'trail.tapping-hand-blur',
  title: 'Tapping hand motion blur',
  category: 'trail',
  use: 'Place at a tap point on a surface or button to show a hand pressing down and lifting with a vertical finger smear, ghost afterimages and a contact ripple.',
  find: {
    en: ['tapping hand motion blur', 'tapping finger blur', 'touch tap motion smear', 'press and lift finger streak', 'tap afterimage', 'hand motion blur with hitstop'],
    zh: ['点击手指动态模糊', '轻敲手势残影', '按压抬起手指拖影', '手部点击残影', '触碰按下的动态模糊'],
  },
  events: ['ui.confirm', 'hit.light'],
  timing: 'once',
  duration: 0.78,
  center: [0, 0.72],
  extent: 1.28,
  extentMax: 1.90,
  kind: 'echo',
  objects: ['hand'],
  params: {
    lift: { default: 0.86, min: 0.48, max: 1.30, about: 'Height the fingertip starts above the tap surface.' },
    handSize: { default: 0.56, min: 0.42, max: 0.72, about: 'Size of the tapping hand and its sleeve.' },
    streakWidth: { default: 0.16, min: 0.08, max: 0.26, about: 'Thickness of the finger motion-blur smear.' },
    smearLag: { default: 0.17, min: 0.09, max: 0.26, about: 'Seconds of the press and lift kept in the streak.' },
    echoes: { default: 3, min: 2, max: 6, about: 'Number of ghost afterimages trailing the hand.' },
    echoGap: { default: 0.058, min: 0.032, max: 0.10, about: 'Seconds between successive afterimages.' },
    tapReach: { default: 0.58, min: 0.36, max: 0.90, about: 'Reach of the contact flash and ripple on the surface.' },
    motes: { default: 12, min: 4, max: 20, about: 'Flecks kicked out of the tap point.' },
    glove: { default: 0, min: 0, max: 1, about: '0 for a bare hand, 1 for a gloved fist; values between blend.' },
    hitstop: { default: 10, min: 0, max: 60, about: 'Milliseconds the play freezes on contact; 0 for no hit-stop.' },
  },
  variants: {
    hitstopPunch: {
      about: 'A gloved strike that freezes on contact with heavy hit-stop, bold afterimages and a wide shock ripple.',
      colors: ['#ff6a3d', '#8e2418', '#ffd24a', '#fff2dc'],
      params: { glove: 1, hitstop: 55, echoes: 6, echoGap: 0.066, streakWidth: 0.24, smearLag: 0.23, tapReach: 0.82, motes: 18, lift: 0.92 },
    },
    softTap: {
      about: 'A light quick tap with a pale hand, a short thin streak and a small quiet ripple.',
      colors: ['#a9dcff', '#3f6ea8', '#f6fbff', '#ffffff'],
      speed: 1.15,
      params: { lift: 0.58, handSize: 0.50, streakWidth: 0.10, smearLag: 0.10, echoes: 2, tapReach: 0.42, motes: 5, hitstop: 0 },
    },
    ghostTrail: {
      about: 'A slow violet tap dragged into a long chain of afterimages with a thin trailing smear.',
      colors: ['#c08cff', '#3a227e', '#f0a8ff', '#fff2ff'],
      speed: 0.85,
      params: { echoes: 6, echoGap: 0.096, smearLag: 0.25, streakWidth: 0.11, tapReach: 0.50, motes: 6, hitstop: 0 },
    },
    heavyPress: {
      about: 'A broad slow press with a thick smear, a deep ripple and a heavy thump.',
      colors: ['#ffd166', '#a55a12', '#ff8a3d', '#fff4cf'],
      speed: 0.8,
      params: { lift: 1.12, handSize: 0.72, streakWidth: 0.25, smearLag: 0.24, echoes: 5, echoGap: 0.08, tapReach: 0.86, motes: 18, hitstop: 24 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
