import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

const TAU = Math.PI * 2;
/** Seconds the loop spins and widens before it comes down, the drop, and the cinch at its default speed. */
const SPIN = 0.65;
const DROP = 0.22;
const CINCH = 0.24;
/** Seconds the closed rope holds on the target, and then takes to draw itself away. */
const HOLD = 0.3;
const RELEASE = 0.18;
/** The loop's flattening: how tall the ellipse is against its width, seen from a little above. */
const SQUASH = 0.3;

export default defineEffect({
  id: 'ambient.taming',
  title: 'Monster Taming and Capture',
  category: 'ambient',
  kind: 'cord',
  objects: [],
  use: 'A rope loop is thrown to catch a creature: play it on the target, and the loop spins up overhead, drops over it and cinches tight, then signals "caught". The rope runs back to the thrower on the left.',
  find: {
    en: ['lasso', 'rope loop', 'snare', 'monster capture', 'taming', 'catch creature', 'noose', 'lariat', 'trap'],
    zh: ['套索', '捕捉', '驯服', '捕获怪物', '绳圈', '绳索陷阱'],
  },
  events: ['pickup.item', 'spell.cast'],
  timing: 'once',
  duration: 2,
  extent: 2.1,
  center: [-0.45, 0.8],
  // At the widest loop, the longest rope and the highest hover.
  extentMax: 3.3,
  elemental: true,
  params: {
    loopWidth: { default: 1.1, min: 0.6, max: 2, about: 'Radius of the loop in units when it has opened as wide as it goes, before it drops over the target.' },
    spinRate: { default: 2.5, min: 0.8, max: 4.5, about: 'Turns a second the loop spins overhead at its fastest; it slows as it drops and stops when it cinches.' },
    cinchSpeed: { default: 1, min: 0.6, max: 2, about: 'How fast the loop pulls tight on the target: 0.6 is a slow squeeze, 2 a snap. A slow squeeze holds the closing flash back.' },
    hover: { default: 1.5, min: 0.9, max: 2.4, about: 'Height in units of the spinning loop over the target before it drops.' },
    ropeLength: { default: 1.9, min: 1, max: 3.2, about: 'How far the rope runs back to the thrower on the left, in units; longer ropes sag and ripple more.' },
    grip: { default: 0.32, min: 0.15, max: 0.45, about: 'Radius of the loop once it has cinched: a small number bites tight, a larger one leaves a loose ring.' },
    ropeWidth: { default: 0.13, min: 0.06, max: 0.3, about: 'Thickness of the rope in units.' },
    flecks: { default: 24, min: 0, max: 70, about: 'Flecks shed per second from the loop while it spins; 0 for none.' },
    sparks: { default: 16, min: 0, max: 40, about: 'Sparks that fly from the target when the loop bites; 0 for none.' },
    stars: { default: 5, min: 0, max: 12, about: 'Stars that drift up from the captured target to say it is held; 0 for none.' },
  },
  variants: {
    spectral: {
      about: 'A ghostly spirit-rope: a pale blue loop and line with no flecks, a cloud of stars rising when it binds.',
      colors: ['#9fd8ff', '#4a7dff', '#ffffff', '#c9b8ff'], opacity: 0.9, params: { stars: 12, ropeWidth: 0.1 }, parts: { flecks: { off: true } },
    },
    frantic: {
      about: 'A frantic throw: a big loop whirling fast that cinches in a snap and spits a burst of sparks.',
      speed: 1.2, params: { loopWidth: 1.6, spinRate: 4.2, cinchSpeed: 2, sparks: 36, flecks: 60 },
    },
    mini: {
      about: 'A small snare for a small creature: a tight, low loop on a short rope.',
      scale: 0.8, params: { loopWidth: 0.75, hover: 1.1, ropeLength: 1.3, ropeWidth: 0.16, sparks: 12, stars: 3 },
    },
    golden: {
      about: 'A ceremonial gold cord: a slow, wide loop that squeezes gently and releases a shower of stars.',
      colors: ['#ffd23f', '#ff9a1f', '#fff7d6', '#ff5a3d'], speed: 0.85, params: { spinRate: 1.4, cinchSpeed: 0.7, loopWidth: 1.5, stars: 10, ropeWidth: 0.18 },
    },
    snare: {
      about: 'A hunter\'s drop snare: no spinning show, just a low tight loop and a hard bite on a thick cord.',
      params: { spinRate: 0.8, hover: 0.9, loopWidth: 0.8, grip: 0.2, cinchSpeed: 2, ropeWidth: 0.24, stars: 0 }, parts: { flecks: { off: true } },
    },
    whipLoose: {
      about: 'A snagged lasso: a loose intact loop catches, strains the long rope taut, then whips free in a quick sparking jerk.',
      colors: ['#ffb347', '#ff5a36', '#fff1d0', '#ffd23f'],
      speed: 1.25,
      params: { loopWidth: 0.9, grip: 0.45, cinchSpeed: 0.6, ropeLength: 3.2, ropeWidth: 0.22, spinRate: 2.4, hover: 1.4, flecks: 14, sparks: 12 },
      parts: { glow: { off: true }, shock: { off: true }, stars: { off: true }, flash: { size: 0.6 } },
    },
  },
  source: 'taming/lasso-loop-snare',
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const lw = fx.p.loopWidth;
    const rps = fx.p.spinRate;
    const hover = fx.p.hover;
    const grip = fx.p.grip;
    const L = fx.p.ropeLength;
    const rw = fx.p.ropeWidth;

    // The timeline, in seconds. The loop spins up, drops over the target, cinches, holds a beat, then draws away.
    const dropLen = DROP;
    const cinchLen = CINCH / fx.p.cinchSpeed;
    const tCinch = SPIN + dropLen;
    const tBite = tCinch + cinchLen;
    const ropeDur = tBite + HOLD + RELEASE;
    /** The loop where it lands round the target: always wide enough to go over it, and never tighter than its grip. */
    const rDrop = Math.max(0.8 * lw, 1.6 * grip);
    const HAND: readonly [number, number] = [-L, -0.45];

    // How far the loop has turned by `age`, as a share of a turn at 1 turn a second: it speeds up, slows through the
    // drop and stops as the cinch ends, so it always comes to rest with the knot toward the thrower.
    const turned = (age: number): number => {
      const a = Math.min(age, SPIN);
      const spin = a <= 0.3 ? 0.5 * a + (a * a) / 1.2 : 0.225 + (a - 0.3);
      const d = clamp01((age - SPIN) / dropLen);
      const c = clamp01((age - tCinch) / cinchLen);
      return spin + (age > SPIN ? dropLen * (d - 0.4 * d * d) : 0) + (age > tCinch ? 0.2 * cinchLen * (c - 0.5 * c * c) : 0);
    };
    const total = turned(ropeDur);
    const angle = (age: number): number => Math.PI - TAU * rps * (total - turned(age));

    /** Where the loop is at `age`: centre, radius, flattening and how much of its circle the rope covers. */
    const loop = (age: number) => {
      const d = clamp01((age - SPIN) / dropLen);
      const c = clamp01((age - tCinch) / cinchLen);
      const open = ease.smooth(clamp01(age / (SPIN * 0.9)));
      const wide = lw * (0.3 + 0.7 * open);
      const snap = c <= 0 ? 0 : Math.max(0, 1 - c) * 0.07 * Math.sin(c * 30);
      let r = lerp(wide, rDrop, ease.out(d));
      if (age > tCinch) r = Math.max(0.06, lerp(rDrop, grip, ease.outBack(c))) * (1 + snap);
      const sway = (1 - d) * 0.1 * Math.sin(age * 7);
      return {
        cx: sway,
        cy: lerp(hover + 0.06 * Math.sin(age * 9) * (1 - d), 0, ease.in(d)),
        r,
        sq: lerp(SQUASH + 0.05 * Math.sin(age * 10) * (1 - d), 0.24, d),
        closure: lerp(0.8, 1, ease.out(d)),
      };
    };
    /** A point on the loop's ellipse at angle `a`. */
    const onLoop = (age: number, a: number): [number, number] => {
      const l = loop(age);
      return [l.cx + l.r * Math.cos(a), l.cy + l.sq * l.r * Math.sin(a)];
    };

    const own = (part: string): boolean => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
    const soft = fx.look.edge > 0.2;
    const unfurl = (u: number): number => clamp01((u * ropeDur) / 0.15);
    const draw = (from: number) => (u: number): number => clamp01((u * ropeDur - from) / RELEASE);

    // The loop: a rope round an ellipse that turns with the knot at its leading end, trailing a gap behind it that
    // closes as it drops over the target. A second, thin, hot line rides its centre.
    const around = (age: number, s: number): [number, number] => {
      const l = loop(age);
      return onLoop(age, angle(age) - (1 - s) * TAU * l.closure);
    };
    const thin = (s: number): number => 0.35 + 0.65 * Math.sqrt(s);
    fx.ribbon({
      name: 'rope', dur: ropeDur, path: (s, u) => around(u * ropeDur, s), head: unfurl, tail: draw(tBite + HOLD), taper: thin,
      width: rw, color: soft ? ['secondary', 'primary', hot('rope')] : ['secondary', 'primary'], glow: 0.6, segments: 40,
    });
    fx.ribbon({
      name: 'rope', dur: ropeDur, path: (s, u) => around(u * ropeDur, s), head: unfurl, tail: draw(tBite + HOLD), taper: thin,
      width: rw * 0.3, color: [hot('rope'), hot('rope')], alpha: 1, glow: 1, segments: 40,
    });

    // The line back to the thrower: it sags and ripples while the loop is whirled, then goes taut as the loop bites.
    const line = (age: number, s: number): [number, number] => {
      const knot = onLoop(age, angle(age));
      const c = clamp01((age - tCinch) / cinchLen);
      const slack = (0.3 + 0.08 * Math.sin(age * 8)) * (1 - c * c);
      const ripple = 0.05 * (1 - c) * Math.sin(s * 8 - age * 26) * Math.sin(Math.PI * s);
      const x = lerp(HAND[0], knot[0], s);
      const y = lerp(HAND[1], knot[1], s);
      return [x, y - slack * 4 * s * (1 - s) + ripple];
    };
    fx.ribbon({
      name: 'line', dur: ropeDur, path: (s, u) => line(u * ropeDur, s), head: unfurl, tail: draw(tBite + HOLD - 0.05), taper: () => 1,
      width: rw * 0.8, color: soft ? ['secondary', 'accent', 'primary'] : 'accent', glow: 0.5, segments: 36,
    });

    // Flecks shaken off the whirling rope: small motes along the loop's width that drop away.
    if (fx.p.flecks > 0) {
      fx.sprites({
        name: 'flecks', sprite: 'mote', rate: fx.p.flecks * fx.intensity, dur: SPIN, life: [0.2, 0.4],
        from: { shape: 'line', from: [-0.9 * lw, hover], to: [0.9 * lw, hover] }, dir: -Math.PI / 2, spread: 2.4, speed: [0.3, 1.2],
        gravity: 1.5, drag: 1.5, size: [0.035, 0.065], sizeOver: fall(0.3), color: ['primary', 'secondary', 'core'], glow: 0.8,
      });
    }

    // The bite: a soft glow on the held target, a star-burst, a ring that spreads from the cinch, then sparks and stars.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: tCinch, dur: 0.75, size: 1.5 * k, color: 'accent', color2: 'primary', glow: 1,
        alpha: keys([0, 0], [0.3, 0.45], [1, 0]), p: { power: 1.8 },
      });
    }
    fx.shape(burst, {
      name: 'flash', at: tBite, dur: 0.16, size: ramp(0.4 * k, (soft ? 1.1 : 0.6) * k, ease.outExpo), rot: fx.rand.angle(), color: 'primary', color2: hot('flash'),
      alpha: fall(0.4), glow: 0.9, p: { spikes: 8, sharp: 2, inner: 0.3 },
    });
    fx.light({ name: 'flash', at: tCinch, dur: 0.6, color: 'primary', intensity: keys([0, 0], [cinchLen / 0.6, 1.2], [1, 0]), radius: 3 });
    fx.shape(ring, {
      name: 'shock', at: tBite, dur: 0.3, size: [1.5 * k, 1.5 * k * 0.3 + 0.1], color: 'secondary', color2: 'accent', alpha: fall(0.2, ease.out), glow: 0.8,
      p: { radius: ramp(0.25, 0.9, ease.outCubic), width: ramp(0.18, 0.03, ease.out) },
    });
    if (fx.p.sparks > 0) {
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: tBite, count: fx.p.sparks * fx.intensity, life: [0.2, 0.42], from: { shape: 'ring', r: grip },
        speed: [2.5, 6], drag: 5, gravity: 4, size: [0.05, 0.09], aspect: [2.5, 4.5], sizeOver: fall(0.3), color: ['core', 'primary', 'secondary'], glow: 1,
      });
    }
    if (fx.p.stars > 0) {
      fx.sprites({
        name: 'stars', sprite: 'flare', at: tBite, count: fx.p.stars * fx.intensity, emit: 0.12, life: [0.5, 0.7], from: { shape: 'disc', r: grip + 0.15 },
        dir: Math.PI / 2, spread: 1.6, speed: [0.8, 2], drag: 1.6, gravity: -1, size: [0.1, 0.17], sizeOver: bump(0.3), color: ['accent', hot('stars'), 'primary'], glow: 0.9,
      });
    }

    fx.feel({ at: tBite, shake: 0.1 });
    fx.sound('whoosh', { volume: 0.5 });
    fx.sound('sweep', { at: SPIN - 0.05, volume: 0.4, pitch: 1.2 });
    fx.sound('pop', { at: tBite, volume: 0.7 });
    fx.sound('sparkle', { at: tBite + 0.05, volume: 0.5 });
    // The moment the loop has closed on the target, for the game to mark it captured.
    fx.signal('caught', tBite);
  },
});
