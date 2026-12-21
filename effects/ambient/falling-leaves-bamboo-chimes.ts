import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bambooTube, chimeFrame, chimeRipple, leafBlade } from '../../shapes/falling-leaves-bamboo-chimes.ts';

type Params = 'tubes' | 'span' | 'length' | 'swing' | 'leaves' | 'leafSize' | 'fall' | 'drift' | 'ringSize';

// Four seconds is a whole number of drawings in every stepped theme (60 at 15 fps in toon, 48 at 12 fps in pixel).
const DUR = 4;
// Tap schedule inside one period. The first leaf falls for LEAD seconds before it touches its tube, and the leaf
// rests for TAIL seconds after; both windows wrap smoothly at the loop seam.
const TAP_BASE = 0.72;
const TAP_END = 3.18;
const LEAD = 0.58;
const TAIL = 0.62;
// Damped pendulum of a tapped tube: angular frequency in cycles per second and how fast it dies away.
const SWING_HZ = 1.55;
const SWING_DECAY = 3.2;
// Where along a tube a leaf catches it, as a fraction of its length from the top.
const HIT_FRAC = 0.58;
// The hanging frame, in units at intensity 1.
const RAIL_Y = 1.62;
const CORD_LEN = 0.26;
const PIVOT_Y = RAIL_Y - CORD_LEN;

interface Tube {
  x: number;
  len: number;
  radius: number;
  side: number;
  amp: number;
  tap: number;
  hitX: number;
  hitY: number;
  pitch: number;
  level: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { tubes, span, length, swing, leaves, leafSize, fall, drift, ringSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(tubes));
  const spanU = span * k;
  const spacing = n > 1 ? (2 * spanU) / (n - 1) : 0;
  const railY = RAIL_Y * k;
  const pivotY = PIVOT_Y * k;
  const base = TAP_BASE + fx.rand.next() * 0.08;
  const step = (TAP_END - base) / Math.max(1, n - 1);
  const lean = calm ? 0.55 : 1;

  const list: Tube[] = [];
  for (let i = 0; i < n; i++) {
    const prof = fx.rand.range(0.82, 1.06);
    const raw = length * k * prof;
    const len = raw;
    const side = i % 2 === 0 ? 1 : -1;
    const amp = 0.26 * swing * fx.rand.range(0.82, 1.15) * lean;
    const x = (i - (n - 1) / 2) * spacing;
    const radius = 0.18 * len;
    const hitY = pivotY - len * HIT_FRAC;
    list.push({
      x, len, radius, side, amp,
      tap: base + i * step,
      hitX: x + side * (radius + 0.05 * k),
      hitY,
      pitch: Math.max(0.82, Math.min(1.8, 1.42 - (len / (length * k) - 0.94) * 0.75)),
      level: Math.max(0.55, Math.min(1.2, 0.72 + 0.35 * prof)),
    });
  }

  // ---- The hanging frame: one bamboo rail with a cord and knot for each tube.
  const frameHalfY = 0.5 * (railY - pivotY) + 0.14 * k;
  const frameHalfX = spanU + 0.28 * k;
  fx.shape(chimeFrame, {
    name: 'frame',
    pos: [0, 0.5 * (railY + pivotY)],
    size: [frameHalfX, frameHalfY],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      spread: spanU, count: n,
      rail: 0.5 * (railY - pivotY), bottom: -0.5 * (railY - pivotY),
      cord: 0.016 * k, beam: 0.042 * k, over: 0.16 * k,
    },
    close: { size: keys([0, 1], [0.65, 1], [0.95, 0], [1, 0]) },
    glow: 0.1,
  });

  // ---- The bamboo chimes themselves: slim cut tubes hanging from the rail, each swinging about its cord.
  const swingOf = (t: Tube) => (u: number): number => {
    const tau = (((u * DUR - t.tap) % DUR) + DUR) % DUR;
    return t.side * t.amp * Math.exp(-SWING_DECAY * tau) * Math.sin(TAU * SWING_HZ * tau);
  };
  for (const t of list) {
    const theta = swingOf(t);
    fx.shape(bambooTube, {
      name: 'chimes',
      pos: u => {
        const th = theta(u);
        return [t.x - 0.5 * t.len * Math.sin(th), pivotY - 0.5 * t.len * Math.cos(th)];
      },
      rot: u => -theta(u),
      size: [0.228 * t.len, 0.526 * t.len],
      color: 'primary', color2: 'secondary', color3: 'accent',
      close: { size: keys([0, 1], [0.6, 1], [0.9, 0], [1, 0]) },
      glow: 0.25,
    });
  }

  // ---- Falling leaves drifting down through the row: a 3D volume of tumbling petals, slowly under gravity.
  const spawnW = 2 * (spanU + 0.05 * k);
  const leafGravity = 2.6 * fall * k * (calm ? 0.82 : 1);
  const wander = 0.65 * drift * k * (calm ? 0.65 : 1);
  // Flat themes enlarge marks to hold their shape; art pixels make them big blocks, so they are drawn a little smaller.
  const leafFit = (fx.look.theme.pixel > 0 ? 0.72 : 1) * (fx.look.chunk > 1.3 ? 0.88 : 1);
  fx.field({
    name: 'leaves', sprite: 'shard',
    rate: leaves * fx.intensity,
    life: [1.5, 2.0],
    from3d: { shape: 'box', at: [0, 1.9 * k, 0], w: spawnW, h: 0.25 * k, d: 1.7 * k },
    dir: -Math.PI / 2, spread: 0.55,
    speed: [0.06 * k, 0.38 * k],
    gravity: leafGravity, drag: 0.4,
    gravityZ: 0, dragZ: 0.45,
    flow: { strength: wander, scale: 0.85 * k, scroll: 0.55, z: 0.1 * k },
    size: [0.095 * k * leafSize * leafFit, 0.145 * k * leafSize * leafFit],
    aspect: [1.4, 2.0],
    rot: [0, TAU], spin: [-2.1, 2.1],
    sizeOver: keys([0, 0.85], [0.12, 1], [0.8, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.08, 1], [0.64, 1], [0.92, 0], [1, 0]),
    color: ['primary', 'accent'],
    glow: 0.8,
    close: {
      size: keys([0, 1], [0.55, 1], [0.9, 0], [1, 0]),
      alpha: keys([0, 1], [0.5, 1], [0.88, 0], [1, 0]),
    },
  });

  // ---- The tapping leaf of each tube: a single leaf rides down, brushes the tube at its tap moment, and tumbles off.
  const leafLen = 0.22 * k * leafSize;
  const leafWid = 0.12 * k * leafSize;
  const leafClose = { size: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) };
  for (const t of list) {
    const start = t.tap - LEAD;
    const end = t.tap + TAIL;
    const startX = t.hitX + t.side * 0.32 * k;
    const startY = t.hitY + 0.92 * k;
    const env = (tm: number): number => {
      if (tm <= start || tm >= end) return 0;
      return ease.smooth(clamp01((tm - start) / 0.1)) * ease.smooth(clamp01((end - tm) / 0.22));
    };
    fx.shape(leafBlade, {
      name: 'tapLeaves',
      pos: u => {
        const tm = u * DUR;
        if (tm < t.tap) {
          const q = clamp01((tm - start) / LEAD);
          const x = startX + (t.hitX - startX) * q + t.side * 0.07 * k * Math.sin(q * Math.PI * 2) * (1 - q);
          const y = t.hitY + (startY - t.hitY) * (1 - Math.pow(q, 1.5));
          return [x, y];
        }
        const q = clamp01((tm - t.tap) / TAIL);
        return [
          t.hitX + t.side * (0.05 * k * q + 0.27 * k * q * q),
          t.hitY - 0.55 * k * q - 0.35 * k * q * q,
        ];
      },
      rot: u => {
        const tm = u * DUR;
        if (tm < t.tap) {
          const q = clamp01((tm - start) / LEAD);
          return -Math.PI / 2 + t.side * (0.6 + 1.4 * q) + 0.22 * Math.sin(q * 5.2 + t.x);
        }
        const hit = -Math.PI / 2 + t.side * 2.0 + 0.22 * Math.sin(5.2 + t.x);
        const q = clamp01((tm - t.tap) / TAIL);
        return hit + t.side * (2.0 * q + 1.6 * q * q);
      },
      size: [u => leafLen * env(u * DUR), u => leafWid * env(u * DUR)],
      color: 'primary', color2: 'core', color3: 'accent',
      close: leafClose,
      glow: 0.35,
    });
  }

  // ---- Chime answer: one soft ring with a bloom and flecks at every tap, all in one shape over the row.
  const reach = 0.62 * k * ringSize;
  const avgLen = list.reduce((s, t) => s + t.len, 0) / list.length;
  const avgHit = pivotY - avgLen * HIT_FRAC;
  fx.shape(chimeRipple, {
    name: 'chimeRings',
    pos: [0, avgHit],
    size: [spanU + reach + 0.28 * k, reach + 0.44 * k],
    color: 'accent', color2: 'core', color3: 'primary',
    p: {
      spread: spanU, count: n, base, step, period: DUR, life: 1.1,
      reach, width: 0.06 * k * (calm ? 0.85 : 1),
    },
    close: {
      alpha: keys([0, 1], [0.45, 1], [0.85, 0], [1, 0]),
      size: keys([0, 1], [0.6, 1], [0.9, 0.15], [1, 0]),
    },
    glow: 0.8,
  });

  // ---- Sound: a soft breeze bed and one chime note for each tap, pitched by tube length.
  fx.sound('wind', { loop: true, volume: 0.09 });
  for (const t of list) {
    fx.sound('chime', { at: t.tap, pitch: t.pitch, volume: Math.min(0.5, 0.2 + 0.2 * t.level) });
  }
}

export default defineEffect({
  id: 'ambient.falling-leaves-bamboo-chimes',
  title: 'Leaves tapping bamboo chimes',
  category: 'ambient',
  use: 'Hang over a garden, porch or woodland spot to show drifting leaves brushing past a row of hanging bamboo chimes and ringing them softly.',
  find: {
    en: ['falling leaves tapping bamboo chimes', 'leaves brushing bamboo wind chimes', 'bamboo tube chimes in a leaf fall', 'autumn leaves ringing chimes'],
    zh: ['落叶敲响竹风铃', '竹筒风铃与落叶', '落叶飘落轻敲竹钟'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: DUR, release: 0.7, attack: 0.16,
  extent: 2.2, extentMax: 3.45, center: [0, 0.15],
  kind: 'motes',
  objects: ['chimes', 'frame'],
  params: {
    tubes: { default: 5, min: 3, max: 6, about: 'Number of bamboo tubes hanging from the frame, rounded to the nearest integer.' },
    span: { default: 1.35, min: 0.95, max: 1.8, about: 'Half-width of the row of hanging tubes.' },
    length: { default: 1, min: 0.65, max: 1.26, about: 'Average length of the bamboo tubes.' },
    swing: { default: 1, min: 0.45, max: 2.1, about: 'How strongly a tapped tube swings.' },
    leaves: { default: 14, min: 4, max: 28, about: 'How many leaves drift down through the chimes each second.' },
    leafSize: { default: 1, min: 0.7, max: 1.25, about: 'Size of the drifting and tapping leaves.' },
    fall: { default: 1, min: 0.65, max: 1.35, about: 'How fast leaves fall, 1 for a gentle leaf fall.' },
    drift: { default: 0.55, min: 0.15, max: 0.85, about: 'How far leaves wander sideways as they fall.' },
    ringSize: { default: 1, min: 0.65, max: 1.45, about: 'How far each chime ring spreads from its tube.' },
  },
  variants: {
    breezy: {
      about: 'A cool breeze scatters more leaves and swings the tubes wider.',
      colors: ['#a8e0ff', '#3d6ea8', '#fff0b0'],
      params: { leaves: 22, drift: 0.8, swing: 1.6, fall: 1.15 },
    },
    still: {
      about: 'One slow leaf at a time, the tubes barely swaying in warm evening light.',
      colors: ['#ffd280', '#b46a2c', '#fff7d6'],
      speed: 0.75,
      params: { leaves: 5, swing: 0.5, fall: 0.72, drift: 0.25, ringSize: 0.8 },
    },
    grove: {
      about: 'A wider row of longer, deeper bamboo tubes chiming softly.',
      colors: ['#b7f2a0', '#2f6d5b', '#f2ffd0'],
      params: { tubes: 6, span: 1.75, length: 1.22, swing: 0.8, ringSize: 1.3 },
    },
    windfall: {
      about: 'A busy gust drops a thick curtain of leaves between the chimes.',
      colors: ['#ff9a6b', '#7a2f4f', '#ffe7a3'],
      params: { leaves: 27, leafSize: 1.25, fall: 1.3, drift: 0.85, swing: 1.9 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
