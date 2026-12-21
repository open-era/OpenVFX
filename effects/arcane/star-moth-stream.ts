import { defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { mothStar, starHeart, starMoth } from '../../shapes/star-moth-stream.ts';

type Param = 'count' | 'wings' | 'reach' | 'starSize' | 'twist' | 'beats' | 'sway' | 'scales' | 'stagger' | 'trail';

const TOTAL = 2.9;
const FLIGHT = 1.42;

interface Flyer {
  at: number;
  wing: number;
  phase: number;
  beats: number;
  color: 'primary' | 'accent';
  trajectory: (s: number) => Vec2;
  heading: (s: number) => number;
}

/** `calm` is the reduced-motion build: fewer moths, a gentler curl and slower wingbeats. */
function stream(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const starR = p.starSize * k;
  const open = keys([0, 0], [0.045, 1.08], [0.11, 1], [0.88, 1], [1, 0]);
  const beat = (u: number) => 0.5 + 0.5 * Math.sin(TAU * (calm ? 2 : 3) * u - 1.35);

  if (!flat) {
    fx.shape(glow, {
      name: 'star', dur: TOTAL - 0.02,
      size: u => starR * 2.05 * open(u) * (0.95 + 0.1 * beat(u)),
      color: 'secondary', color2: 'primary', alpha: 0.85, glow: 0.8, p: { radius: 1, power: 2.4 },
    });
  }
  fx.shape(mothStar, {
    name: 'star', dur: TOTAL - 0.02,
    size: u => (starR / 0.78) * open(u) * (1 + 0.035 * beat(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: { points: 5, inner: 0.47, round: 0.025, bloom: 0.4 },
  });
  fx.shape(starHeart, {
    name: 'heart', at: 0.02, dur: TOTAL - 0.04,
    size: u => starR * 0.82 * open(u) * (0.88 + 0.18 * beat(u)),
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.65, p: { bloom: 0.6 },
  });

  // A loose flock of glowing moths, all launched from the heart and streaming out along curling lanes.
  const nRaw = Math.round(p.count * (calm ? 0.55 : Math.min(1.35, k)));
  const n = Math.max(3, Math.min(11, nRaw));
  const ring = fx.rand.next() * TAU;
  const stagger = p.stagger * (calm ? 0.75 : 1);
  const twistK = calm ? 0.4 : 1;
  const swayK = calm ? 0.35 : 1;
  const flyers: Flyer[] = [];
  for (let i = 0; i < n; i++) {
    const base = ring + TAU * (i + fx.rand.range(0.15, 0.85)) / n;
    const reachI = p.reach * k * (0.78 + 0.22 * fx.rand.next());
    const turn = p.twist * twistK * (0.8 + 0.4 * fx.rand.next());
    const phase = fx.rand.range(0, TAU);
    const waves = fx.rand.range(1.05, 1.75);
    const swayI = p.sway * k * swayK * (0.75 + 0.5 * fx.rand.next());
    const at = 0.14 + (i / n) * stagger + fx.rand.range(0, 0.04);
    const trajectory = (s: number): Vec2 => {
      const t = Math.max(0, Math.min(1, s));
      const r = reachI * (0.035 + 0.965 * ease.outCubic(t));
      const ang = base + turn * t + 0.12 * Math.sin(TAU * waves * 0.5 * t + phase) * t;
      const lat = swayI * Math.sin(phase + TAU * waves * t) * Math.sin(Math.PI * t);
      return [r * Math.cos(ang) - lat * Math.sin(ang), r * Math.sin(ang) + lat * Math.cos(ang)];
    };
    const heading = (s: number): number => {
      const a = trajectory(Math.max(0, s - 0.015));
      const b = trajectory(Math.min(1, s + 0.015));
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };
    flyers.push({
      at,
      wing: p.wings * k * fx.rand.range(0.86, 1.08),
      phase: fx.rand.range(0, TAU),
      beats: p.beats * (calm ? 0.5 : 1) * fx.rand.range(0.85, 1.12),
      color: i % 2 ? 'accent' : 'primary',
      trajectory,
      heading,
    });
  }

  for (const f of flyers) {
    fx.ribbon({
      name: 'streams', at: f.at, dur: FLIGHT, segments: 18,
      path: s => f.trajectory(s),
      head: u => u,
      tail: u => Math.max(0, u - p.trail),
      width: u => 0.15 * k * (calm ? 0.85 : 1) * Math.sin(Math.PI * Math.max(0, Math.min(1, u))) ** 0.65,
      taper: s => 0.4 + 0.6 * s,
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: 0.6,
    });
  }
  const grow = keys([0, 0], [0.1, 1], [0.8, 1], [1, 0]);
  for (const f of flyers) {
    fx.shape(starMoth, {
      name: 'moths', at: f.at, dur: FLIGHT,
      pos: u => f.trajectory(u),
      rot: u => f.heading(u) - Math.PI / 2 + (calm ? 0.05 : 0.16) * Math.sin(f.phase + TAU * f.beats * u),
      size: f.wing,
      color: f.color, color2: 'secondary', color3: 'core', glow: 0.45,
      p: { open: u => 0.62 + 0.37 * Math.sin(f.phase + TAU * f.beats * u), shine: calm ? 0.55 : 0.85, grow: grow },
    });
  }

  fx.sprites({
    name: 'scales', sprite: 'mote', at: 0.06, emit: 1.0,
    count: Math.max(6, Math.round(p.scales * fx.intensity)),
    from: { shape: 'disc', r: 0.1 * k * Math.max(0.5, p.starSize) },
    speed: [0.75 * k, 2.5 * k], drag: 1.5, gravity: calm ? -0.25 : -0.55,
    life: [0.6, 1.3], size: [0.04 * k, 0.095 * k],
    sizeOver: keys([0, 0], [0.15, 1], [0.7, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85, velocityStretch: 0.3,
  });

  fx.sound('rise', { volume: 0.16 });
  fx.sound('shimmer', { at: 0.1, volume: 0.26 });
}

export default defineEffect({
  id: 'arcane.star-moth-stream',
  title: 'Moths streaming from a star',
  category: 'arcane',
  use: 'Place on a magical star when a spell or a summon looses a stream of glowing moths from its heart and lets them flutter outward.',
  find: {
    en: ['glowing moths streaming from star', 'moths streaming from a star', 'star releasing glowing moths', 'luminous moth stream from star', 'moth swarm star spell'],
    zh: ['从星星流出的光蛾', '星光飞蛾', '飞蛾从星星飞出', '星光蛾群', '星心飞蛾'],
  },
  events: ['spell.cast', 'spawn', 'levelup'],
  timing: 'once',
  duration: TOTAL,
  extent: 3.15,
  extentMax: 4.2,
  kind: 'flock',
  objects: ['star'],
  elemental: true,
  params: {
    count: { default: 7, min: 3, max: 10, about: 'Number of glowing moths that stream out of the star.' },
    wings: { default: 0.4, min: 0.27, max: 0.52, about: 'Half-size of an open pair of moth wings in units.' },
    reach: { default: 2.45, min: 1.4, max: 3.3, about: 'Distance in units the farthest moth streams from the heart.' },
    starSize: { default: 0.72, min: 0.45, max: 0.95, about: 'Radius of the star from its heart to the tip of each point, in units.' },
    twist: { default: 0.9, min: -1.6, max: 1.8, about: "How far each moth's stream curls sideways along its flight, in radians." },
    beats: { default: 7, min: 3, max: 11, about: 'Number of wingbeats each moth makes during its flight.' },
    sway: { default: 0.16, min: 0.04, max: 0.28, about: 'How widely each moth weaves side to side, in units.' },
    scales: { default: 34, min: 12, max: 70, about: 'Number of glowing scales that stream out with the moths.' },
    stagger: { default: 0.85, min: 0.25, max: 1.2, about: 'Seconds between the first and last moth leaving the heart.' },
    trail: { default: 0.36, min: 0.14, max: 0.56, about: 'Length of the glowing stream trailing behind each moth, as a share of its flight path.' },
  },
  variants: {
    moonlight: {
      about: 'Pale silver moths drift slowly out of a cool blue star with long trailing streams.',
      colors: ['#9ed8ff', '#415eb8', '#e9fbff'], speed: 0.82,
      params: { count: 5, wings: 0.44, reach: 2.9, starSize: 0.64, twist: 1.35, beats: 5, sway: 0.12, scales: 22, stagger: 0.95, trail: 0.5 },
    },
    wildfire: {
      about: 'A quick fan of small amber and red moths bursts hot and wide with many sparks.',
      colors: ['#ff9a36', '#b83048', '#fff0a2'],
      params: { count: 10, wings: 0.3, reach: 3.15, starSize: 0.62, twist: 0.45, beats: 10, sway: 0.1, scales: 68, stagger: 0.45, trail: 0.3 },
    },
    heartHush: {
      about: 'A large quiet star pulses over a few broad moths and leaves out the loose scales.',
      colors: ['#ff8ac4', '#8c3fa6', '#ffe3ee'],
      params: { count: 4, wings: 0.5, reach: 1.75, starSize: 0.95, twist: 0.5, beats: 4, sway: 0.2, scales: 20, stagger: 1.05, trail: 0.52 },
      parts: { scales: { off: true } },
    },
    spiral: {
      about: 'A spinning pinwheel of green moths curls tightly from a small bright star.',
      colors: ['#7dffb4', '#1d8f7a', '#eefff0'],
      params: { count: 8, wings: 0.34, reach: 3.05, starSize: 0.55, twist: 1.8, beats: 8, sway: 0.06, scales: 44, stagger: 0.85, trail: 0.48 },
    },
  },
  build(fx) { stream(fx, false); },
  reduced(fx) { stream(fx, true); },
});
