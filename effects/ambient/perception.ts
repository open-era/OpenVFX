import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'width' | 'dimple' | 'cheekRise' | 'lipPress' | 'releaseDelay' | 'wobble' | 'giggles' | 'blush';

const UP = Math.PI / 2;
/** Seconds the whole gesture takes. The second dimple breaks through at 0.3 + releaseDelay (at most 0.95) and the last part ends 0.5 s after it. */
const DUR = 1.5;
/** Seconds the first dimple appears at, the lips start to press at, and the pressed lips are fully shut. */
const FIRST = 0.1;
const PRESS = 0.3;
const SHUT = 0.45;
/** Seconds each part takes to close once its time is up. */
const CLOSE = 0.16;
/** Half the angle, in radians, a dimple's bracket spans. */
const ARC = 1;

/** A value that goes 0 to 1 between two moments (seconds), eased. */
const step = (t: number, a: number, b: number, e: (x: number) => number = ease.smooth): number => (t <= a ? 0 : t >= b ? 1 : e((t - a) / (b - a)));

/**
 * The face the marks ride on: a convex front surface of a head in space. x is right, y is up and z is toward the
 * viewer (effect units), so every mark keeps its 2D position and wraps around the head in depth: the middle of the
 * face comes forward, the cheeks and jaw fall back, and each mark's facing follows the surface normal.
 */
const FACE_KX = 0.42;
const FACE_KY = 0.32;
const FACE_CY = 0.12;
/** Depth toward the viewer of the face surface at (x, y). */
const faceZ = (x: number, y: number): number => -(FACE_KX * x * x + FACE_KY * (y - FACE_CY) ** 2);
/** Outward normal of the face surface at (x, y), in right, up and toward-viewer axes. */
const faceFacing = (x: number, y: number): Vec3 => {
  const nx = 2 * FACE_KX * x;
  const ny = 2 * FACE_KY * (y - FACE_CY);
  const len = Math.hypot(nx, ny, 1);
  return [nx / len, ny / len, 1 / len];
};

/**
 * The face-less version of a suppressed laugh, drawn as marks: a mouth line that is pressed shut, a cheek bracket on one
 * side that deepens as it does, a second bracket that breaks through on the other side when the press gives, and a small
 * quiver in the chin. Everything is a ribbon or a shape riding a fixed point; only the sparks and motes are particles.
 */
function gesture(fx: Fx<Param>): void {
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const W = fx.p.width / 2;
  const lp = fx.p.lipPress;
  const rise = fx.p.cheekRise;
  const R = fx.p.dimple;
  // When the second dimple breaks through, and where it will be.
  const t2 = PRESS + fx.p.releaseDelay;
  const END = t2 + 0.5;

  // How shut the lips are: 0 open, 1 pressed; it gives way at t2.
  const press = (t: number): number => step(t, PRESS, SHUT) * (1 - step(t, t2, t2 + 0.12));
  // How far the second dimple has broken through, 0 to 1, with a small overshoot.
  const burst = (t: number): number => step(t, t2, t2 + 0.2, ease.outBack);
  // The mouth: half its length and how much it smiles (corners above the middle), now.
  const half = (t: number): number => W * (1 - 0.12 * lp * press(t) + 0.08 * burst(t));
  const smile = (t: number): number => (0.9 + 0.7 * burst(t)) * (1 - 0.92 * press(t));
  // A dimple bracket: the arc of a circle opening toward the mouth, beside one corner, lifted by the cheek.
  const bracket = (side: -1 | 1, t: number, size: number, lift: number): ((s: number) => Vec3) => {
    const r = R * size;
    const cx = side * (half(t) + 0.14 + 0.1 * R);
    const y0 = 0.1 + 0.28 * rise * lift + smile(t) * 0.07;
    return (s) => {
      const a = (s - 0.5) * 2 * ARC;
      const x = cx - side * (r - r * Math.cos(a));
      const y = y0 + r * Math.sin(a);
      // The bracket sits on the cheek, a hair in front of the face surface, along the cheek's depth.
      return [x, y, faceZ(x, y) + 0.02];
    };
  };
  const drawOut = (t: number, at: number, len: number): number => step(t, at, at + len, ease.outCubic);
  const closeUp = (t: number, end: number): number => step(t, end - CLOSE, end);

  // ---- the mouth line: a small smile, pressed flat and thick, then a bigger smile when the press gives way
  {
    const dur = END;
    const T = (u: number): number => u * dur;
    fx.ribbon({
      name: 'lips', dur,
      path: (s, u) => {
        const t = T(u);
        const x = (s - 0.5) * 2 * half(t);
        const q = (2 * s - 1) * (2 * s - 1);
        const y = 0.15 * smile(t) * q;
        // The mouth wraps around the front of the face: its middle is forward, its corners fall back.
        return [x, y, faceZ(x, y)];
      },
      head: (u) => drawOut(T(u), 0, 0.14),
      tail: (u) => closeUp(T(u), dur),
      width: (u) => {
        const t = T(u);
        return 0.12 * chunk * (1 + 0.8 * lp * press(t) - 0.15 * burst(t));
      },
      taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['primary', 'core', 'primary'], glow: 0.7, segments: 24,
    });
  }

  // ---- the first dimple, on the left: it appears, and deepens as the lips press
  {
    const dur = END - FIRST;
    const T = (u: number): number => FIRST + u * dur;
    fx.ribbon({
      name: 'dimple', at: FIRST, dur,
      path: (s, u) => {
        const t = T(u);
        return bracket(-1, t, 1 - 0.28 * lp * press(t), step(t, FIRST, PRESS + 0.1))(s);
      },
      head: (u) => drawOut(T(u), FIRST, 0.2),
      tail: (u) => closeUp(T(u), END),
      width: (u) => 0.1 * chunk * (1 + 0.5 * press(T(u))),
      taper: (s) => 0.5 + 0.5 * Math.sin(Math.PI * s),
      color: 'accent', glow: 0.7, segments: 16,
    });
  }

  // ---- the second dimple, on the right: it snaps out with a little overshoot just as the press gives way
  {
    const dur = END - t2;
    const T = (u: number): number => t2 + u * dur;
    fx.ribbon({
      name: 'dimple', at: t2, dur,
      path: (s, u) => {
        const t = T(u);
        return bracket(1, t, 0.55 + 0.45 * burst(t), 1)(s);
      },
      head: (u) => drawOut(T(u), t2, 0.1),
      tail: (u) => closeUp(T(u), END),
      width: (u) => 0.1 * chunk * (0.7 + 0.3 * burst(T(u))),
      taper: (s) => 0.5 + 0.5 * Math.sin(Math.PI * s),
      color: 'accent', glow: 0.7, segments: 16,
    });
  }

  // ---- the chin: starts to quiver as the second dimple breaks through
  {
    const at = t2 - 0.05;
    const dur = END - at;
    const T = (u: number): number => u * dur;
    const hz = 7;
    fx.ribbon({
      name: 'chin', at, dur,
      path: (s, u) => {
        const t = T(u);
        const env = Math.sin(Math.PI * Math.min(1, t / (dur * 0.9))) * Math.exp(-1.2 * t);
        const q = Math.sin(2 * Math.PI * hz * t);
        const arc = Math.sin(Math.PI * s);
        const x = (s - 0.5) * 0.7 + 0.05 * fx.p.wobble * env * q * arc;
        const y = -0.56 - 0.07 * arc + 0.05 * fx.p.wobble * env * Math.cos(2 * Math.PI * hz * t) * arc;
        // The chin rides the lower face, deeper than the mouth as the jaw turns away.
        return [x, y, faceZ(x, y)];
      },
      head: (u) => drawOut(T(u), 0, 0.1),
      tail: (u) => closeUp(T(u), dur),
      width: 0.09 * chunk,
      taper: (s) => 0.4 + 0.6 * Math.sin(Math.PI * s),
      color: 'secondary', glow: 0.6, segments: 16,
    });
  }

  // ---- the cheeks: a warmth under each bracket. Soft styles glow; flat ones draw a small solid dot that shrinks away.
  const cheek = (side: -1 | 1, at: number, grow: number): void => {
    const dur = END - at;
    const T = (u: number): number => at + u * dur;
    const pos = (u: number): Vec3 => {
      const t = T(u);
      const x = side * (half(t) + 0.3);
      const y = 0.1 + 0.2 * rise * (side < 0 ? step(t, FIRST, PRESS + 0.1) : 1);
      // Each cheek patch lies just in the face surface, so it tilts with the cheek in space.
      return [x, y, faceZ(x, y) - 0.02];
    };
    const facing = faceFacing(side * (W + 0.3), 0.1 + 0.2 * rise);
    const size = (u: number): number => {
      const t = T(u);
      return (soft ? 0.5 : 0.13 * Math.sqrt(chunk)) * fx.p.blush * (1 - closeUp(t, END) * (soft ? 0.3 : 1)) * step(t, at, at + grow, ease.outCubic);
    };
    if (soft) {
      fx.shape(glow, {
        name: 'cheeks', at, dur, pos, size, facing, color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.5 * (1 - closeUp(T(u), END)), p: { power: 1.7 },
      });
    } else {
      fx.shape(disc, { name: 'cheeks', at, dur, pos, size, facing, color: 'secondary', color2: 'primary', glow: 0, p: { radius: 0.8, bloom: 0 } });
    }
  };
  cheek(-1, FIRST + 0.05, 0.3);
  cheek(1, t2, 0.18);

  // ---- the press: sparks squeezed in toward the middle of the mouth from both corners
  fx.sprites({
    name: 'squeeze', sprite: 'mote', at: PRESS, count: 8 * n, emit: SHUT - PRESS, life: [0.2, 0.3],
    from: { shape: 'box', w: 2 * W + 0.8, h: 0.5, at: [0, 0.1] }, speed: [0.2, 0.6], drag: 2,
    depthOffset: (p) => faceZ(p.x, p.y) + (p.r[3] - 0.5) * 0.18 * p.u,
    size: [0.05, 0.08], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]),
    alphaOver: pix ? undefined : fade(0.1, 0.4), color: ['accent', 'secondary', 'core'], glow: 1,
    pull: { to: [0, 0.05], over: (u) => ease.in(u) },
  });

  // ---- the release: a ring and a burst of laughing sparks from the second dimple, rising a little as they go
  const at2: Vec2 = [W + 0.3 + 0.1 * R, 0.1 + 0.28 * rise + 0.5];
  const ringAt: Vec2 = [at2[0] - 0.05, at2[1] - 0.4];
  const ringPos: Vec3 = [ringAt[0], ringAt[1], faceZ(ringAt[0], ringAt[1]) + 0.1];
  const ringFacing = faceFacing(ringAt[0], ringAt[1]);
  if (flat) {
    fx.shape(solidRing, {
      name: 'release', at: t2, dur: 0.4, pos: ringPos, facing: ringFacing, size: 0.7, color: 'primary', color2: 'core', color3: 'accent', glow: 0,
      p: { radius: (u) => 0.2 + 0.7 * ease.outCubic(u), width: (u) => (0.14 * chunk) * (1 - ease.out(u)) },
    });
  } else {
    fx.shape(ring, {
      name: 'release', at: t2, dur: 0.4, pos: ringPos, facing: ringFacing, size: 0.7, color: 'primary', color2: 'core', color3: 'accent', glow: 0.8,
      alpha: keys([0, 0], [0.1, 0.8], [1, 0]),
      p: { radius: (u) => 0.2 + 0.7 * ease.outCubic(u), width: (u) => 0.16 * (1 - 0.8 * ease.out(u)), bloom: 0.6 },
    });
  }
  // The laugh leaves the second dimple from the cheek surface and fans forward as it rises.
  const burstZ = faceZ(at2[0], at2[1]) + 0.06;
  if (fx.p.giggles >= 1) {
    fx.sprites({
      name: 'giggle', sprite: 'spark', at: t2 + 0.03, count: fx.p.giggles * n, emit: 0.1, life: [0.25, 0.4],
      from: { shape: 'point', at: at2 }, dir: UP, spread: 2.4, speed: [2.2, 5], drag: 1.6, gravity: -1.5,
      depthOffset: (p) => burstZ + (p.r[3] - 0.5) * 0.5 * p.u,
      size: [0.06, 0.1], aspect: [1.5, 3], rot: 'velocity', sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.9], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.4), color: ['core', 'primary', 'accent', 'secondary'], glow: 1,
    });
    fx.sprites({
      name: 'giggle', sprite: 'mote', at: t2 + 0.05, count: Math.ceil(fx.p.giggles * 0.4) * n, emit: 0.12, life: [0.3, 0.4],
      from: { shape: 'point', at: at2 }, dir: UP, spread: 1.6, speed: [1.4, 3], drag: 1.4, gravity: -2,
      depthOffset: (p) => burstZ + (p.r[3] - 0.5) * 0.35 * p.u,
      size: [0.07, 0.11], sizeOver: keys([0, 0.4], [0.25, 1], [0.7, 0.9], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['secondary', 'accent', 'primary'], glow: 1,
    });
  }

  fx.light({ name: 'cheeks', at: t2, dur: 0.5, pos: at2, color: 'primary', intensity: keys([0, 0], [0.2, 0.6], [1, 0]), radius: 2.5 });
  fx.sound('sparkle', { at: FIRST, volume: 0.3, pitch: 1.3 });
  fx.sound('pop', { at: t2, volume: 0.6, pitch: 1.2 });
}

export default defineEffect({
  id: 'ambient.perception',
  title: 'Almost a laugh',
  category: 'ambient',
  use: 'A character tries to keep a straight face and fails: a smile that is pressed shut and then breaks through. Play it over the character\'s face or beside their line of dialogue.',
  find: {
    en: ['almost a laugh', 'suppressed laugh', 'stifled giggle', 'hiding a smile', 'dimple', 'smirk', 'trying not to laugh', 'face tell', 'emotion tell'],
    zh: ['忍笑', '憋笑', '酒窝', '偷笑', '表情', '情绪'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 1.6,
  center: [0, 0.35],
  extentMax: 2.6,
  source: 'perception/almost-a-laugh',
  params: {
    width: { default: 1.2, min: 0.8, max: 2.2, about: 'Width of the mouth line, in units.' },
    dimple: { default: 0.34, min: 0.2, max: 0.6, about: 'Radius of the two cheek brackets: small is a hint, large is a deep dimple.' },
    cheekRise: { default: 1, min: 0.4, max: 1.8, about: 'How high the cheeks lift the brackets and their warm glow.' },
    lipPress: { default: 1, min: 0.3, max: 2, about: 'How hard the lips press: thicker and shorter at the high end, a light squeeze at the low end.' },
    releaseDelay: { default: 0.5, min: 0.25, max: 0.65, about: 'Seconds the lips hold before the second dimple breaks through.' },
    wobble: { default: 1, min: 0.3, max: 2.5, about: 'How far the chin quivers once the laugh breaks through.' },
    giggles: { default: 10, min: 0, max: 24, about: 'How many sparks of laughter fly from the second dimple; 0 for none.' },
    blush: { default: 1, min: 0.5, max: 2, about: 'Size of the warm patch on each cheek.' },
  },
  variants: {
    bashful: {
      about: 'A shy, pink giggle: big blushing cheeks, a trembling chin and only a few sparks.',
      colors: ['#ff6fa8', '#c43c86', '#ffa3cc', '#fff0f6'], params: { blush: 1.9, wobble: 2, giggles: 4, cheekRise: 1.5 },
    },
    deadpan: {
      about: 'A hard poker face: the lips clamp down hard and the laugh barely leaks out, with no sparks at all.',
      colors: ['#9fb4c8', '#5c738a', '#d7e4ef', '#ffffff'], params: { lipPress: 2, giggles: 0, wobble: 0.4, releaseDelay: 0.65, dimple: 0.25 },
    },
    giddy: {
      about: 'A quick, bright burst of laughter: a short hold, wide dimples and a shower of golden sparks.',
      colors: ['#ffc93c', '#ff8a3c', '#fff09a', '#fffbe6'], params: { releaseDelay: 0.25, giggles: 24, dimple: 0.55, width: 1.8 }, speed: 1.2,
    },
    mini: {
      about: 'A tiny version for a small portrait or a chat bubble, without the cheek glow.',
      scale: 0.75, params: { giggles: 5 }, parts: { cheeks: { off: true } },
    },
  },
  build(fx) {
    gesture(fx);
  },
});
