import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shriekEdge } from '../../shapes/shriek-edge.ts';

type Param = 'depth' | 'teeth' | 'jagged' | 'echoes' | 'spread' | 'ringWidth' | 'barbs' | 'rays' | 'pulses';

/** Seconds: a whole number of drawings at both 15 fps (15) and 12 fps (12), so the frame clears cleanly. */
const DURATION = 1;

/** One shrill beat: a very fast attack and a quick ring-down, t in seconds since the beat began. */
function beatShape(t: number): number {
  if (t <= 0) return 0;
  return clamp01(1.42 * (1 - Math.exp(-t / 0.008)) * Math.exp(-t / 0.075));
}

/** Level 0..1 of the shriek across the play: a few quick shrill pulses, each weaker than the last. */
function beatLevel(u: number, pulses: number): number {
  let level = 0;
  const gap = 0.44 / Math.max(1, pulses - 1);
  for (let k = 0; k < pulses; k += 1) {
    const t = (u - k * gap) * DURATION;
    level = Math.max(level, Math.pow(0.68, k) * beatShape(t));
  }
  return clamp01(level);
}

/** Shared builder for the normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { depth, teeth, jagged, echoes, spread, ringWidth, barbs, rays, pulses } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const sc = Math.min(1.3, 0.78 + 0.22 * k);
  const seedBase = fx.rand.next();
  const teethN = Math.max(1, Math.round(teeth));
  const echoesN = Math.max(1, Math.round(echoes));
  const raysN = Math.max(1, Math.round(rays));
  const pulsesN = Math.max(1, Math.round(pulses));

  // Geometry retracts into the screen edge before the play ends, so nothing lingers in any theme.
  const tail = (u: number): number => 1 - ease.smooth(clamp01((u - 0.62) / 0.3));
  // Every screen layer's own alpha also closes to zero before the last frame.
  const ending = (u: number): number => 1 - ease.smooth(clamp01((u - 0.84) / 0.12));
  const beat = calm
    ? (u: number): number => tail(u) * (0.62 + 0.1 * Math.sin(Math.PI * u))
    : (u: number): number => tail(u) * beatLevel(u, pulsesN);
  const phase = calm
    ? (u: number): number => 0.075 + 0.85 * ease.inOut(clamp01(u / 0.95))
    : (u: number): number => clamp01(u / 0.92);
  const ringA = calm ? 0.45 : 1;
  const detail = calm ? 0.78 : 1;

  // ---- 1. Jagged shriek waveform rim hugging all four frame edges (part: 'shriek')
  fx.post(shriekEdge, {
    name: 'shriek',
    color: calm ? 'secondary' : 'primary',
    color2: 'secondary',
    color3: calm ? 'primary' : 'accent',
    alpha: (u) => (calm ? 0.45 : 1) * ending(u),
    p: {
      mode: 0,
      depth: (u) => Math.max(0, depth * sc * tail(u) * (0.85 + 0.15 * beat(u))),
      teeth: teethN,
      jag: jagged,
      beat,
      seed: seedBase,
    },
  });

  // ---- 2. Wavy echo frames racing inward from the rim (part: 'echoes')
  fx.post(shriekEdge, {
    name: 'echoes',
    color: calm ? 'secondary' : 'primary',
    color2: 'secondary',
    color3: calm ? 'secondary' : 'accent',
    alpha: (u) => (calm ? 0.42 : 1) * ending(u),
    p: {
      mode: 1,
      depth: depth * sc,
      teeth: teethN,
      jag: jagged * 0.85,
      beat: calm ? beat : (u) => beatLevel(u, pulsesN),
      count: calm ? Math.min(2, echoesN) : echoesN,
      spread: spread * (calm ? 0.8 : 1),
      travel: (u) => ease.outCubic(clamp01(u / (calm ? 0.95 : 0.88))),
      ringWidth: ringWidth * ringA * (0.8 + 0.2 * sc),
      seed: (seedBase + 0.31) % 1,
    },
  });

  // ---- 3. Thin sonic hash lines stabbing inward from all four edges (part: 'rays')
  fx.post(shriekEdge, {
    name: 'rays',
    color: calm ? 'secondary' : 'accent',
    color2: calm ? 'secondary' : 'primary',
    alpha: (u) => (calm ? 0.32 : 1) * ending(u),
    p: {
      mode: 3,
      depth: depth * sc,
      rays: calm ? Math.max(1, Math.round(raysN * 0.6)) : raysN,
      rayLen: (0.15 + 1.05 * depth) * sc * detail,
      rayW: (0.008 + 0.04 * depth) * (calm ? 0.85 : 1),
      rayPhase: phase,
      seed: (seedBase + 0.17) % 1,
    },
  });

  // ---- 4. Feather quills fired diagonally inward from the four corners (part: 'barbs')
  fx.post(shriekEdge, {
    name: 'barbs',
    color: calm ? 'secondary' : 'accent',
    color2: calm ? 'primary' : 'core',
    color3: calm ? 'secondary' : 'primary',
    alpha: (u) => (calm ? 0.3 : 1) * ending(u),
    p: {
      mode: 2,
      barbLen: barbs * sc * (calm ? 0.55 : 1),
      barbGrow: (u) => tail(u) * clamp01(calm ? 0.7 : 0.22 + 0.78 * beat(u)),
      seed: (seedBase + 0.63) % 1,
    },
  });

  // Sharp shriek: a hiss and a ringing high shimmer, shared so reduced motion keeps the same cues.
  fx.sound('hiss', { at: 0, pitch: 1.5, volume: 0.58 });
  fx.sound('sparkle', { at: 0.02, pitch: 1.72, volume: 0.4 });
  if (!calm) fx.feel({ at: 0, shake: 0.08 * k, zoom: 0.012 * k, hitstop: 20 });
}

export default defineEffect({
  id: 'screen.shriek-edge-pulse',
  title: 'Shriek pulse around the frame',
  category: 'screen',
  use: 'A harsh bird-like shriek rings out: play it on the screen to send a sharp sound-wave pulse racing around all four edges of the frame while the middle of the view stays clear.',
  find: {
    en: [
      'bird shriek screen pulse',
      'shriek pulse around screen edges',
      'sharp sound pulse screen frame',
      'sonic waveform frame pulse',
      'high pitched scream border',
      'screech edge shock',
      'sonic frame ring',
      'shriek screen overlay',
    ],
    zh: ['鸟叫尖啸屏幕脉冲', '尖啸屏幕边框脉冲', '声波脉冲边框', '尖叫声波边缘', '蜂鸣边框脉冲', '鸟鸣冲击波屏幕'],
  },
  events: ['enemy.alert', 'player.hurt'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  elemental: true,
  kind: 'wash',
  objects: [],
  params: {
    depth: { default: 0.17, min: 0.1, max: 0.28, about: 'How far inward from the screen edges the jagged waveform rim reaches, as a share of half the short side.' },
    teeth: { default: 9, min: 4, max: 16, about: 'Number of jagged waveform peaks per half screen side along the edges; rounded to a whole number.' },
    jagged: { default: 0.72, min: 0.25, max: 1, about: 'Height of the sharp waveform spikes relative to the rim depth: low is a calm ripple, high a ragged scream.' },
    echoes: { default: 3, min: 1, max: 5, about: 'Number of wavy echo frames racing inward from the rim; rounded to a whole number.' },
    spread: { default: 0.44, min: 0.2, max: 0.62, about: 'How far the echo frames travel inward toward the middle, as a share of half the short side.' },
    ringWidth: { default: 0.016, min: 0.01, max: 0.032, about: 'Thickness of each echo frame line.' },
    barbs: { default: 0.36, min: 0.12, max: 0.55, about: 'Length of the sharp feather quills fired diagonally inward from the four corners.' },
    rays: { default: 9, min: 3, max: 16, about: 'Number of thin sound hash lines stabbing inward along each screen edge; rounded to a whole number.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Number of sharp shrill beats in the shriek; rounded to a whole number.' },
  },
  variants: {
    alarm: {
      about: 'A fast repeated alarm shriek: five sharp crimson pulses with dense teeth and many hash lines.',
      colors: ['#ff2d55', '#7a0a24', '#ffd166'],
      params: { depth: 0.2, teeth: 13, jagged: 0.9, echoes: 4, spread: 0.5, ringWidth: 0.018, barbs: 0.44, rays: 14, pulses: 5 },
      speed: 1.25,
      pitch: 1.3,
    },
    feather: {
      about: 'A broad feathery cry: large corner quills, wide slow waveform teeth and a single quiet echo frame.',
      colors: ['#8fffe0', '#1e5b6e', '#fff3b0'],
      params: { depth: 0.22, teeth: 5, jagged: 0.55, echoes: 1, spread: 0.3, ringWidth: 0.024, barbs: 0.54, rays: 4, pulses: 2 },
      speed: 0.85,
      pitch: 0.9,
    },
    sonar: {
      about: 'A thin high sonar chirp: many crisp echo frames race far inward from a low neat rim with small quills.',
      colors: ['#7cff6b', '#0f4d3a', '#f7ffb0'],
      params: { depth: 0.12, teeth: 7, jagged: 0.32, echoes: 5, spread: 0.58, ringWidth: 0.011, barbs: 0.14, rays: 8, pulses: 2 },
      speed: 0.9,
      pitch: 1.4,
    },
    single: {
      about: 'One clipped terse shriek: a single sharp pulse with slim spikes, a short quill and only two echo frames.',
      colors: ['#ffffff', '#4a5cff', '#ff8a3c'],
      params: { depth: 0.13, teeth: 11, jagged: 0.62, echoes: 2, spread: 0.36, ringWidth: 0.012, barbs: 0.24, rays: 6, pulses: 1 },
      speed: 0.95,
      pitch: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
