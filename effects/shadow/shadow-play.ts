import { bump, clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { doorLight, lightSpill, shadowFigure } from '../../shapes/shadow-figure.ts';

type Param = 'delay' | 'walkSpeed' | 'fadeRate' | 'height' | 'stretch' | 'stride' | 'girth' | 'doorway' | 'dust' | 'glints';

/** The effect runs 4 s: a whole number of drawings in the stepped themes (15 and 12 a second). */
const DURATION = 4;
/** Seconds the shadow takes to get up from the floor. */
const RISE = 0.7;
/** Seconds the shadow's walk takes to get up to speed. */
const START = 0.3;
/** The last moment the shadow is drawn: it has crumbled away by then, so the effect ends empty. */
const GONE = 3.85;
/** Where the lying shadow's middle is, in units from the doorway, for a figure of height 1. */
const LIE_X = 0.45;

/**
 * The shadow's timetable in seconds, from the parameters: it lies in the doorway light until `delay`, stands up,
 * stretches its arms, then walks off and crumbles to flecks over the last `1 / fadeRate` seconds or so.
 */
interface Plan {
  /** Seconds the shadow keeps lying. */
  wait: number;
  /** Walking starts. */
  go: number;
  /** Crumbling starts and ends. */
  meltFrom: number;
  meltTo: number;
  /** The shadow's centre x at time t, in units from the doorway. */
  x: (t: number) => number;
  /** The walk's gait phase, in turns, at time t. */
  turns: (t: number) => number;
}

function plan(fx: Fx<Param>): Plan {
  const S = 1.2 * fx.p.height;
  const wait = fx.p.delay;
  const go = wait + RISE + 0.3;
  const win = Math.min(1.1 / fx.p.fadeRate, 2.4);
  const meltTo = GONE;
  const meltFrom = Math.max(go + 0.45, meltTo - win);
  const x0 = LIE_X + 0.78 * S;
  const v = fx.p.walkSpeed;
  // Distance walked: a smooth start (distance grows with the square of the time) that joins a steady pace.
  const dist = (t: number): number => {
    const k = t - go;
    if (k <= 0) return 0;
    return v * (k < START ? (k * k) / (2 * START) : k - START / 2);
  };
  return { wait, go, meltFrom, meltTo, x: (t) => x0 + dist(t), turns: (t) => dist(t) / (1.25 * S) };
}

/** A part's colour that goes to the role `own` when the game gave that part, or the whole effect, colours of its own. */
const asRecoloured = (fx: Fx<Param>, part: string, fixed: Role, own: Role): Role => (fx.recoloured(part) ? own : fixed);

/**
 * One builder for the play and for the reduced-motion version. `calm` keeps the whole story (the shadow lies, stands,
 * stretches, glides off and crumbles) but its legs and arms do not swing, it does not bob and it kicks up no dust.
 */
function scene(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const p = fx.p;
  const S = 1.2 * p.height;
  const pl = plan(fx);
  const flat = fx.look.solid > 0;
  const stride = calm ? 0 : p.stride;
  const body = asRecoloured(fx, 'shadow', 'dark', 'secondary');

  // How far the arms are from hanging, 0..1: they rise with a little overshoot while the shadow stretches, hold, and
  // come down as it sets off.
  const reach = (t: number): number => {
    const a = pl.wait + 0.5;
    if (t < a) return 0;
    if (t < a + 0.4) return Math.min(1.08, ease.outBack((t - a) / 0.4));
    if (t < a + 0.65) return 1;
    return Math.max(0, 1 - ease.smooth(clamp01((t - a - 0.65) / 0.3)));
  };
  // How much of the walk the shadow has got into, 0..1.
  const walking = (t: number): number => ease.smooth(clamp01((t - pl.go) / START));
  // Lying: 1 flat in the light, a small twitch of the head before it pushes itself up.
  const lie = (t: number): number => {
    if (t < pl.wait - 0.25) return 1 - 0.015 * Math.sin(t * 5);
    if (t < pl.wait) return 1 - 0.07 * ease.smooth((t - pl.wait + 0.25) / 0.25);
    return 0.93 * (1 - ease.outBack(clamp01((t - pl.wait) / RISE)) * 1.0);
  };
  const up = Math.PI * 0.76 * (0.5 + 0.5 * p.stretch);
  const swing = (t: number): number => 0.52 * stride * walking(t);
  const phase = (t: number): number => Math.PI * 2 * pl.turns(t);
  const at = (u: number): number => u * DURATION;
  // A layer is drawn at full strength until its own last moment and then switched off: nothing is left over at the end.
  const gone = (level: number, last: number) => keys([0, level], [last / DURATION, level], [(last + 0.02) / DURATION, 0], [1, 0]);
  const melt = (t: number): number => ease.in(clamp01((t - pl.meltFrom) / (pl.meltTo - pl.meltFrom)));

  // ---- the doorway: a lit door the person stepped out of, and the light it throws across the floor
  const open = keys([0, 0], [0.05, 1.04], [0.08, 1], [(pl.meltFrom + 0.15) / DURATION, 1], [(pl.meltTo - 0.1) / DURATION, 0]);
  fx.shape(doorLight, {
    name: 'doorway', pos: [0, 1.2], size: [0.9 * p.doorway, 1.5], color: 'primary', color2: 'core', color3: 'accent', glow: 0.8,
    alpha: gone(1, GONE - 0.12), p: { w: 0.62, h: 0.73, open, frame: 0.07, glow: 1 },
  });
  fx.shape(lightSpill, {
    name: 'doorway', space: 'ground', pos: [0.45 + 2.2 * p.doorway, 0], size: [2.2 * p.doorway, 2.2], color: 'primary', color2: 'secondary', glow: 0.7,
    alpha: gone(flat ? 1 : 0.5, GONE - 0.12), p: { reach: 0.8, spread: 0.3, half: 0.12, open },
  });

  // ---- the shadow itself: lies in the light, stands up, stretches, walks away and crumbles
  fx.shape(shadowFigure, {
    name: 'shadow',
    pos: (u) => {
      const t = at(u);
      const w = walking(t);
      const bob = calm ? 0 : 0.04 * S * w * Math.abs(Math.sin(phase(t)));
      return [pl.x(t), 0.7 * S + bob];
    },
    size: 1.35 * S, color: body, color2: 'accent', glow: 0.5, alpha: gone(1, GONE - 0.02),
    p: {
      lie: (u) => lie(at(u)),
      lean: (u) => Math.min(0.32, 0.08 + 0.05 * p.walkSpeed) * walking(at(u)),
      armA: (u) => {
        const t = at(u);
        return lerp(0.12, up, reach(t)) + 0.72 * swing(t) * Math.sin(phase(t) + Math.PI) * (1 - reach(t));
      },
      armB: (u) => {
        const t = at(u);
        return lerp(-0.12, -up, reach(t)) + 0.72 * swing(t) * Math.sin(phase(t)) * (1 - reach(t));
      },
      legA: (u) => 0.1 * (1 - walking(at(u))) + swing(at(u)) * Math.sin(phase(at(u))),
      legB: (u) => -0.1 * (1 - walking(at(u))) - swing(at(u)) * Math.sin(phase(at(u))),
      bendA: (u) => 1.1 * stride * walking(at(u)) * Math.max(0, Math.cos(phase(at(u)))),
      bendB: (u) => 1.1 * stride * walking(at(u)) * Math.max(0, -Math.cos(phase(at(u)))),
      melt: (u) => melt(at(u)),
      girth: p.girth,
      rim: 0.07,
      halo: 1,
    },
  });

  // ---- glints: light catches the shadow's edge as it stands up and stretches
  if (p.glints >= 1) {
    const from = pl.wait + 0.15;
    fx.sprites({
      name: 'glints', sprite: 'flare', at: from, count: p.glints * n, emit: 0.9, life: [0.35, 0.6],
      from: { shape: 'box', w: 0.9 * S, h: 1.4 * S, at: [pl.x(from), 0.8 * S] }, dir: Math.PI / 2, spread: 1.6, speed: [0.2, 0.9], drag: 1.5,
      size: [0.08, 0.16], sizeOver: bump(0.35), rot: [-0.4, 0.4], color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  // ---- dust: a puff at each footfall
  if (!calm && p.dust >= 1) {
    const feet: number[] = [];
    let last = Math.floor(phase(pl.go + START) / Math.PI - 0.5);
    for (let t = pl.go + START; t < pl.meltFrom + 0.2 && feet.length < 9; t += 0.01) {
      const k = Math.floor(phase(t) / Math.PI - 0.5);
      if (k > last) {
        feet.push(t);
        last = k;
      }
    }
    for (const t of feet) {
      fx.sprites({
        name: 'dust', sprite: 'puff', at: t, count: p.dust * n, emit: 0.04, life: [0.3, 0.5],
        from: { shape: 'box', w: 0.2 * S, h: 0.05, at: [pl.x(t) + 0.28 * S, 0.06] }, dir: Math.PI / 2, spread: 1.7, speed: [0.5, 1.4], drag: 3,
        size: [0.1, 0.2], sizeOver: bump(0.3), rot: [0, 6.28], color: ['primary', 'secondary', 'accent'], alpha: 0.8, glow: 0.3,
      });
    }
  }

  // ---- flecks: the shadow comes apart into specks that rise off it
  const bursts = 5;
  for (let i = 0; i < bursts; i++) {
    const t = lerp(pl.meltFrom + 0.05, pl.meltTo - 0.4, i / (bursts - 1));
    fx.sprites({
      name: 'flecks', sprite: 'mote', at: t, count: 5 * n, emit: 0.1, life: [0.35, 0.6],
      from: { shape: 'box', w: 0.5 * S, h: 1.3 * S, at: [pl.x(t), 0.8 * S] }, dir: Math.PI / 2, spread: 2, speed: [0.3, 1], gravity: -0.8, drag: 1.5,
      size: [0.06, 0.12], sizeOver: bump(0.25), color: ['secondary', 'accent', 'primary', 'core'], glow: 0.9,
    });
  }

  fx.light({
    name: 'light', pos: [0.6, 1.1], color: 'primary', radius: 4.5,
    intensity: keys([0, 0], [0.04, 1.3], [0.12, 1], [(pl.meltFrom + 0.15) / DURATION, 0.9], [(pl.meltTo - 0.1) / DURATION, 0]),
  });
  fx.sound('rise', { at: pl.wait, volume: 0.6 });
  fx.sound('whoosh', { at: pl.go, volume: 0.5 });
}

export default defineEffect({
  id: 'shadow.shadow-play',
  title: 'Shadow play',
  category: 'shadow',
  kind: 'shadow',
  objects: ['doorway'],
  use: 'A character steps out of a doorway and their shadow stays behind, stands up, stretches and walks off alone. Play it at the doorway threshold.',
  find: {
    en: ['shadow walks away', 'living shadow', 'shadow stays behind', 'doorway shadow', 'detached shadow', 'shadow figure', 'shadow puppet', 'silhouette walking', 'haunting'],
    zh: ['影子', '皮影', '活影子', '影子走开', '门口的影子', '剪影'],
  },
  events: ['spawn', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  // The doorway and the wedge of light stand at the origin; the shadow walks along +x, up to about 7 units at the top speed.
  extent: 4.6,
  center: [3, 1.3],
  extentMax: 8.5,
  params: {
    delay: { default: 0.6, min: 0.2, max: 1, about: 'Seconds the shadow lies in the doorway light before it gets up.' },
    walkSpeed: { default: 2.2, min: 0.8, max: 3, about: 'How fast the shadow walks off along the wall, in units per second; its legs keep pace.' },
    fadeRate: { default: 1, min: 0.5, max: 3, about: 'How quickly the walking shadow crumbles away: low drags it out over most of the walk, high ends it in a moment.' },
    height: { default: 1, min: 0.7, max: 1.5, about: 'How tall the shadow is, as a share of a character; it lies longer and walks with longer strides when taller.' },
    stretch: { default: 1, min: 0.4, max: 1.2, about: 'How high the arms reach when the shadow stretches: low lifts them out to the sides, high raises them straight up.' },
    stride: { default: 1, min: 0.4, max: 1.6, about: 'How widely the legs and arms swing as it walks: small is a shuffle, large a stride.' },
    girth: { default: 1, min: 0.7, max: 1.6, about: 'How thick the shadow\'s body and limbs are: low is a wisp, high a bulky shape.' },
    doorway: { default: 1, min: 0.6, max: 1.5, about: 'Width of the lit door and of the light it spills across the floor.' },
    dust: { default: 3, min: 0, max: 8, about: 'How many puffs of dust each footfall kicks up; 0 for none.' },
    glints: { default: 10, min: 0, max: 24, about: 'How many glints of light catch the shadow\'s edge as it stands and stretches; 0 for none.' },
  },
  variants: {
    giant: {
      about: 'A towering shadow that gets up slowly and strides off in long steps.',
      params: { height: 1.5, delay: 0.9, stride: 1.4, walkSpeed: 1.4, girth: 1.3 },
    },
    skulk: {
      about: 'A thin, quick shadow that slips away from the doorway almost at once and crumbles fast.',
      params: { delay: 0.2, walkSpeed: 2.8, fadeRate: 2.2, girth: 0.75, stride: 0.6 },
      colors: ['#7ee0ff', '#3a6bff', '#d6f3ff'],
    },
    haunt: {
      about: 'A pale ghostly shadow that lingers on the floor, stretches slowly and drifts away without dust.',
      params: { delay: 1, stretch: 1.2, walkSpeed: 1, fadeRate: 0.55, dust: 0, glints: 20 },
      colors: ['#b9ffe9', '#5fd9b3', '#f2fff9'],
    },
    paperPuppet: {
      about: 'A dark paper puppet spreads its arms in warm lamplight and marches away with high steps.',
      colors: { primary: '#efad53', secondary: '#1e1011', accent: '#bb7539', core: '#fff1bc' },
      glow: 0,
      params: { delay: 0.55, walkSpeed: 0.85, fadeRate: 2.8, height: 0.75, stretch: 0.4, stride: 1.55, girth: 1.22, doorway: 1.5, dust: 0, glints: 0 },
      parts: {
        doorway: { size: 2.8, colors: { secondary: '#ffe3a2' } },
        shadow: { size: 1.35 },
        flecks: { off: true },
      },
    },
    ember: {
      about: 'A shadow lit by a furnace door, trailing glowing flecks as it paces away.',
      colors: { primary: '#ff8a1e', secondary: '#c2210f', accent: '#ffd23a', core: '#fff0c8' },
      params: { girth: 1.2, glints: 18, dust: 5 },
    },
    waterside: {
      about: 'A small, dark, huddled shadow lingers low beside cool blue stream light, barely creeping before it fades out.',
      colors: { primary: '#3f7fe0', secondary: '#070c14', accent: '#6f9fe0', core: '#cfe4ff' },
      params: { delay: 1, height: 0.7, stretch: 0.4, stride: 0.4, girth: 1.6, walkSpeed: 0.8, fadeRate: 3, doorway: 0.9, dust: 0, glints: 0 },
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
