import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { barredGate, gateBeacon } from '../../shapes/barred-gate-flare.ts';

const duration = 2.18; // Drawing window; the last stepped frame settles before playback ends.
const start = 0.16;

function draw(fx: Fx) {
  const { width, height, bars, gauge, rivets, climb, radius, wake, sparks } = fx.p as
    Record<'width' | 'height' | 'bars' | 'gauge' | 'rivets' | 'climb' | 'radius' | 'wake' | 'sparks', number>;
  const calm = fx.reduced === true;
  const n = Math.round(rivets);
  const half = width / 2;
  const reach = height * 0.4;
  const mid = 1.8;
  const tilt = fx.rand.range(-0.13, 0.13);
  const strength = radius * Math.sqrt(fx.intensity) * fx.rand.range(0.95, 1.05);
  const travel = calm ? 1.68 : climb;
  const end = start + travel;
  const progress = (u: number) => clamp01((u * duration - start) / travel);
  const y = (t: number) => mid + reach * (2 * t - 1);
  const position = (u: number): [number, number] => [0, y(progress(u))];
  const lit = keys([0, 0], [start / duration, 1], [end / duration, 1], [(end + 0.32) / duration, 0], [1, 0]);
  const flare = (u: number) => strength * lit(u) * (1 + (calm ? 0 : 0.24) * ease.outCubic(progress(u) ** 9));
  const reveal = keys([0, 0], [0.055, 1], [0.84, 1], [1, 0]);

  fx.shape(barredGate, {
    name: 'ironwork', dur: duration, pos: [0, mid], size: [half, height / 2],
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { bays: Math.round(bars), gauge, bolts: n, reveal },
  });

  // The light stays on the centre stile. Only the flecks dislodged at each bolt can drift away.
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'hotEdges', dur: duration, segments: 10,
      path: (s, u) => [side * 0.066 * half, y(Math.max(0, progress(u) - (1 - s) * wake))],
      width: u => 0.084 * half * lit(u), taper: s => 0.23 + 0.77 * Math.sqrt(s),
      color: ['accent', 'bad', 'accent'], glow: 0.55,
    });
  }
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const at = start + travel * t;
    const point = y(t);
    fx.field({ name: 'filings', at, count: Math.round(sparks * fx.intensity),
      from3d: { shape: 'sphere', r: 0.066, at: [0, point, 0.07] },
      sprite: 'spark', life: [0.16, 0.32], size: [0.037, 0.069], sizeOver: u => 1 - u * u,
      speed: calm ? [0.35, 0.85] : [1.3, 3.2], gravity: 5, drag: 3, dragZ: 2,
      color: ['core', 'accent', 'bad'], glow: 0.75,
    });
  }
  if (fx.look.solid > 0) {
    fx.shape(disc, { name: 'aura', dur: duration, pos: position, size: u => flare(u) * 0.46,
      color: 'bad', color2: 'accent', glow: 0.15, p: { hole: -0.1, bloom: 0 } });
  } else {
    fx.shape(glow, { name: 'aura', dur: duration, pos: position, size: u => flare(u) * 1.13,
      color: 'bad', color2: 'bad', alpha: 0.94, glow: 0.54, p: { power: 1.65 } });
  }
  fx.shape(gateBeacon, { name: 'flare', dur: duration, pos: position,
    size: [u => flare(u) * 1.44, u => flare(u) * 0.96], rot: tilt,
    color: 'bad', color2: 'core', glow: 0.38, p: { pinch: 0.098 } });
  fx.shape(gateBeacon, { name: 'flare', dur: duration, pos: position,
    size: [u => flare(u) * 0.71, u => flare(u) * 0.49], rot: tilt,
    color: 'core', color2: 'core', glow: 0.83 });
  fx.light({ name: 'aura', at: end - 0.1, dur: 0.4, pos: [0, y(1)], color: 'bad',
    radius: 1.6 * strength, intensity: keys([0, 0], [0.25, 1.2], [1, 0]) });
  fx.sound('hit', { at: start, volume: 0.24, pitch: 0.8 });
  fx.sound('shimmer', { at: end, volume: 0.52, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.barred-gate-flare', title: 'Red flare climbing a barred gate', category: 'light',
  use: 'Play at the foot of a barred gate when a warning flare runs up its central row of rivets.',
  find: {
    en: ['red flare climbing barred gate', 'warning light rising along rivets', 'iron gate lock flare', 'portcullis alarm'],
    zh: ['铁栅门上升的红光', '沿铆钉向上移动的警示光', '铁门警报', '闸门红色耀斑'],
  },
  kind: 'sweep', objects: ['ironwork'], events: ['ui.confirm'],
  timing: 'once', duration: 2.3, center: [0, 1.8], extent: 2.48, extentMax: 3.28,
  params: {
    width: { default: 3.2, min: 2.5, max: 4.4, about: 'Width between the outside edges of the gate posts.' },
    height: { default: 3.6, min: 2.8, max: 4.2, about: 'Height of the ironwork and its riveted centre strip.' },
    bars: { default: 4, min: 2, max: 5, about: 'Number of pointed bars on either side of the lock.' },
    gauge: { default: 0.032, min: 0.019, max: 0.048, about: 'Thickness of each bar as a share of the gate width.' },
    rivets: { default: 7, min: 4, max: 9, about: 'Number of fasteners struck on the way up.' },
    climb: { default: 1.38, min: 0.86, max: 1.68, about: 'Seconds the flare takes from the bottom bolt to the top.' },
    radius: { default: 0.7, min: 0.45, max: 0.95, about: 'Radius of the hot point and its surrounding glare.' },
    wake: { default: 0.32, min: 0.15, max: 0.72, about: 'Fraction of the centre strip left glowing behind the flare.' },
    sparks: { default: 6, min: 3, max: 12, about: 'Metal flecks kicked free by each passing contact.' },
  },
  variants: {
    lockdown: { about: 'A heavy grille carries a large, fast warning flash.', params: { bars: 5, gauge: 0.043, climb: 0.89, radius: 0.92, sparks: 11 } },
    frostSeal: { about: 'A pale blue seal traces a long cold wake up a narrow gate.', colors: ['#62caff', '#25375e', '#b4efff'], params: { width: 2.57, wake: 0.67, climb: 1.63 } },
    bareLock: { about: 'Show just the flare and filings on the lock of an existing door.', parts: { ironwork: { off: true } }, params: { rivets: 5, wake: 0.52 } },
  },
  build: draw, reduced: draw,
});
