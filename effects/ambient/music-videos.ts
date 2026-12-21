import { clamp01, defineEffect, ease, fall, lerp } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

/** The share of each beat the arm takes to swing down, the hop takes, the kick ring spreads and the flash lasts. */
const SWING = 0.55;
/** The closing curve: everything shrinks shut in the first half of the release, so a stepped theme's last drawing is empty. */
const SHUT = (u: number): number => Math.max(0, 1 - u / 0.55);
const HOP = 0.5;
const KICK = 0.4;
const FLASH = 0.2;
/** How far behind the hand the swing's crescent trails, in radians at most. */
const TRAIL = 0.9;
/** Where the swing ends: a little below straight ahead of the shoulder. */
const END = -0.3;
/** How far the figure's body bows into depth, as a share of its height. */
const BOW_Z = 0.36;
/** How far the arm's reach angles toward the viewer, as a share of its length. */
const ARM_Z = 0.46;

export default defineEffect({
  id: 'ambient.music-videos',
  title: 'Jump cut bounce',
  category: 'ambient',
  use: 'A dance stage that cuts to the beat: a figure repeats one arm swing on every kick and each repeat lands a step farther along the stage. Place it at the middle of the stage; set "kick" live to punch the floor rings.',
  find: {
    en: ['jump cut', 'music video', 'dancer', 'beat cut', 'rhythm', 'dance stage', 'kick drum', 'stutter', 'afterimage'],
    zh: ['跳切', '音乐视频', '舞者', '节拍', '残影', '鼓点', '舞台'],
  },
  events: ['buff.speed', 'buff.luck'],
  timing: 'reactive',
  kind: 'echo',
  duration: 2,
  release: 0.4,
  extent: 2.4,
  center: [0, 0.9],
  // At 8 cuts a bar 1.1 apart the figure crosses 7.7 units, with its longest arm out at either end.
  extentMax: 5,
  params: {
    beatDivision: { default: 4, min: 3, max: 8, about: 'Cuts in each two-second bar, rounded to a whole number: the figure jumps to a new spot on every one, and the arm swings once between them.' },
    jumpDistance: { default: 0.9, min: 0.3, max: 1.1, about: 'How far each cut lands from the last one, in units along the stage; the figure starts the bar at the left and ends it at the right.' },
    bounce: { default: 0.25, min: 0, max: 0.6, about: 'How high the figure hops after each cut, in units; 0 plants it on the floor.' },
    bodyHeight: { default: 1.2, min: 0.8, max: 1.7, about: 'Height of the figure in units, from its feet to its neck.' },
    armLength: { default: 0.75, min: 0.4, max: 1.1, about: 'Length of the swinging arm in units; the crescent it leaves grows with it.' },
    swing: { default: 3, min: 1.5, max: 4, about: 'Angle the arm sweeps through on every beat, in radians: 1.5 a short chop, 4 nearly a full wheel.' },
    afterimages: { default: 3, min: 0, max: 8, about: 'How many beats each ghost left at an earlier spot stays for, rounded: 0 for none.' },
    kickSize: { default: 0.8, min: 0.3, max: 1.3, about: 'Radius of the ring that spreads from the feet on each kick, in units. The game can scale it live with handle.set("kick", n).' },
    sparks: { default: 8, min: 0, max: 24, about: 'Sparks thrown up from the feet on each kick; 0 for none.' },
  },
  variants: {
    stomp: {
      about: 'A heavy stomp: few, long jumps, a high hop and a big floor ring with a spray of sparks.',
      params: { beatDivision: 3, jumpDistance: 1.1, bounce: 0.55, kickSize: 1.3, sparks: 22, afterimages: 2 },
    },
    shuffle: {
      about: 'A quick shuffle: eight tiny cuts in a bar, low hops and a long string of ghosts.',
      params: { beatDivision: 8, jumpDistance: 0.4, bounce: 0.1, swing: 2, afterimages: 7, sparks: 3, kickSize: 0.45 },
    },
    vhs: {
      about: 'A tape-glitch look in magenta and cyan: long ghosts, wide arm wheels and a slightly late arm.',
      colors: ['#ff3fa4', '#2de2ff', '#f6f1ff', '#7a5cff'], params: { afterimages: 6, swing: 3.8, sparks: 0 }, parts: { swing: { delay: 0.04 } },
    },
    slowmo: {
      about: 'Slow motion: the same cuts at two thirds speed with a high, floaty hop and a long reach.',
      speed: 0.65, params: { bounce: 0.5, armLength: 1, swing: 3.4 },
    },
    solo: {
      about: 'Only the figure and its arm: no ghosts, no floor ring and no stage line.',
      parts: { ghosts: { off: true }, kick: { off: true }, stage: { off: true } },
    },
  },
  source: 'music-videos/jump-cut-bounce',
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(fx.p.beatDivision);
    const beat = fx.duration / n;
    const jump = fx.p.jumpDistance;
    const H = fx.p.bodyHeight * k;
    const arm = fx.p.armLength * k;
    const span = jump * (n - 1);
    const hop = fx.p.bounce;
    const soft = fx.look.edge > 0.2;
    const keep = Math.round(fx.p.afterimages);

    /** Where the figure stands on beat `i`: each cut lands one jump farther along the stage. */
    const spot = (i: number): number => -span / 2 + i * jump;
    /** The beat a layer's time u is in, and how far through it (0..1). */
    const slot = (u: number): number => Math.min(n - 1, Math.floor(u * n));
    const phase = (u: number): number => clamp01(u * n - slot(u));
    /** The figure's height above the floor: it hops up after each cut and lands before the next. */
    const lift = (u: number): number => {
      const f = phase(u);
      return f < HOP ? hop * Math.sin((f / HOP) * Math.PI) : 0;
    };
    /** The bar bows in over its first tenth of a second and out over its last, drawing nothing at the bar line itself, so the repeat has no seam: the cuts are inside the bar. */
    const bow = (u: number): number => Math.max(0, Math.min(1, (u * fx.duration - 0.015) / 0.09, ((1 - u) * fx.duration - 0.015) / 0.09));
    const standX = (u: number): number => spot(slot(u));
    const here = (u: number): readonly [number, number] => [standX(u), lift(u)];

    // The arm: its angle swings from over the head down to the front over the first part of every beat, fast then slow.
    const aEnd = END;
    const aStart = END + fx.p.swing;
    const angle = (u: number): number => lerp(aStart, aEnd, ease.outCubic(clamp01(phase(u) / SWING)));
    /** The body's depth: the feet stay at z = 0, the waist bows toward the viewer and the shoulders lean back, breathing with each beat. */
    const bodyZ = (s: number, u: number): number => H * (BOW_Z * Math.sin(Math.PI * s) - 0.12 * s) * (1 + 0.16 * Math.cos(2 * Math.PI * phase(u)));
    const shoulder = (u: number): [number, number, number] => [standX(u), lift(u) + 0.82 * H, bodyZ(0.82, u)];
    const reach = (u: number, r: number, a: number): [number, number, number] => {
      const s = shoulder(u);
      return [s[0] + Math.cos(a) * r, s[1] + Math.sin(a) * r, s[2] + r * ARM_Z];
    };

    // The stage: a thin line the figure jumps along, so the cuts have something to measure against.
    const half = span / 2 + 1.1;
    fx.ribbon({
      name: 'stage', path: (s) => [lerp(-half, half, s), -0.06, 0], width: (u) => 0.035 + 0.05 * (1 - phase(u)) ** 2, taper: () => 1,
      color: ['secondary', 'accent', 'secondary'], glow: 0.4, segments: 8, close: { size: SHUT, alpha: SHUT },
    });

    // Ghosts: every earlier spot keeps a fading stand-in for the figure for `afterimages` beats, so the cuts leave a
    // dotted line of where it has been. They shrink away (flat themes cannot fade) and are all gone at the bar line.
    if (keep > 0) {
      for (let i = 0; i < n - 1; i += 1) {
        const at = (i + 1) * beat;
        const life = Math.max(beat * 0.5, Math.min(keep * beat, fx.duration - at - 0.02));
        const layerZ = -0.32 * k * ((n - 1 - i) / Math.max(1, n - 1));
        fx.sprites({
          name: 'ghosts', sprite: 'mote', at, count: 1, life, from: { shape: 'point', at: [spot(i), 0.5 * H] }, speed: 0, rot: Math.PI / 2,
          size: 0.07 * k, aspect: (0.5 * H) / (0.07 * k), sizeOver: fall(0.25), alphaOver: soft ? fall(0.1) : undefined, color: ['secondary', 'accent'], glow: 0.8, close: { size: SHUT },
          depthOffset: (p) => layerZ - 0.18 * k * p.u,
        });
        fx.sprites({
          name: 'ghosts', sprite: 'mote', at, count: 1, life, from: { shape: 'point', at: [spot(i), H + 0.28 * k] }, speed: 0,
          size: 0.14 * k, sizeOver: fall(0.25), alphaOver: soft ? fall(0.1) : undefined, color: ['accent', 'secondary'], glow: 0.8, close: { size: SHUT },
          depthOffset: (p) => layerZ - 0.18 * k * p.u,
        });
      }
    }

    // The kick: on every cut a ring spreads from the feet and sparks fly up. The game's live "kick" scales the ring.
    const reachK = (u: number): number => (phase(u) < KICK ? 1.25 * fx.p.kickSize * fx.input('kick', 1) * k * bow(u) : 0);
    fx.shape(ring, {
      name: 'kick', pos: (u) => [standX(u), 0.02], size: [reachK, (u) => (reachK(u) > 0 ? 0.35 * reachK(u) + 0.06 : 0)],
      color: 'accent', color2: 'core', alpha: (u) => 1 - 0.7 * clamp01(phase(u) / KICK), glow: 0.8,
      facing: 'floor',
      p: { radius: (u) => 0.2 + 0.55 * ease.outCubic(clamp01(phase(u) / KICK)), width: (u) => 0.16 * (1 - 0.85 * clamp01(phase(u) / KICK)), bloom: 0.3 }, close: { size: SHUT },
    });
    if (fx.p.sparks > 0) {
      for (let i = 0; i < n; i += 1) {
        fx.sprites({
          name: 'kick', sprite: 'spark', at: i * beat + (i === 0 ? 0.06 : 0), count: fx.p.sparks * fx.intensity, life: [0.16, 0.34], from: { shape: 'point', at: [spot(i), 0.05] },
          dir: Math.PI / 2, spread: 2.6, speed: [1.5, 4], drag: 2.5, gravity: 7, size: [0.04, 0.075], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'primary', 'secondary'], glow: 1, close: { size: SHUT },
          depthOffset: (p) => (p.r[3] - 0.5) * (0.6 + 0.9 * p.u) * k,
        });
      }
    }

    // The cut itself: a bright vertical flare where the figure lands, there for a fifth of a beat.
    const flash = (u: number): number => (phase(u) < FLASH ? 1 - phase(u) / FLASH : 0);
    fx.shape(soft ? glow : disc, {
      name: 'cut', pos: (u) => [standX(u), 0.55 * H, bodyZ(0.55, u) + 0.16 * k], facing: 'upright',
      size: [(u) => (flash(u) > 0 ? (0.16 + 0.1 * flash(u)) * bow(u) : 0), (u) => (flash(u) > 0 ? 0.62 * H * bow(u) : 0)],
      color: 'accent', color2: 'core', alpha: flash, glow: 1, p: soft ? { power: 1.4 } : { radius: 0.8, hole: -1, bloom: 0 }, close: { size: SHUT },
    });

    // The figure: a torso line from the feet to the neck and a round head, hopping with each cut.
    fx.ribbon({
      name: 'dancer', path: (s, u) => [standX(u), lift(u) + s * H, bodyZ(s, u)], width: (u) => 0.17 * k * bow(u), taper: () => 1,
      color: ['secondary', 'primary', 'primary'], glow: 0.7, segments: 8, close: { size: SHUT, alpha: SHUT },
    });
    fx.shape(disc, {
      name: 'dancer', pos: (u) => [standX(u), lift(u) + H + 0.28 * k, bodyZ(1, u) + 0.03 * k], facing: 'upright',
      size: (u) => 0.42 * k * bow(u), color: 'primary', color2: 'core', glow: 0.9,
      p: { radius: 0.55, hole: -1, bloom: 0.15 }, close: { size: SHUT },
    });

    // The arm and, behind its hand, the crescent of the swing: it is there while the arm moves and gone before the next cut.
    fx.ribbon({
      name: 'arm', path: (s, u) => reach(u, s * arm, angle(u)), width: (u) => 0.13 * k * bow(u), taper: () => 1,
      color: ['primary', 'core'], glow: 0.8, segments: 8, close: { size: SHUT, alpha: SHUT },
    });
    const sweep = (u: number): number => Math.min(TRAIL, aStart - angle(u));
    const crescent = (u: number): number => Math.sin(Math.PI * clamp01(phase(u) / 0.7)) * 0.2 * k * bow(u);
    fx.ribbon({
      name: 'swing', path: (s, u) => {
        const p = reach(u, arm * 1.05, angle(u) + (1 - s) * sweep(u));
        return [p[0], p[1], p[2] + (1 - s) * 0.3 * arm];
      }, width: crescent, taper: (s) => 0.2 + 0.8 * s,
      color: ['secondary', 'primary', 'core'], glow: 1, segments: 16, close: { size: SHUT, alpha: SHUT },
    });

    for (let i = 0; i < n; i += 1) fx.sound('hit', { at: i * beat, volume: 0.45, loop: true });
    fx.sound('whoosh', { at: 0.05, volume: 0.3, loop: true });
  },
});
