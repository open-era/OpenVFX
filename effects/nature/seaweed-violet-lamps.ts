import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'strands' | 'height' | 'reach' | 'breadth' | 'spread' | 'sway' | 'halo' | 'motes';

// Three seconds is 45 drawings at 15 fps and 36 at 12 fps, and the longest mote life (1.5 s) divides it.
const PERIOD = 3;
const RELEASE = 0.8;

// Close curves over the release (0 at stop, 1 at its end): hold, then shrink away within its first third.
const CLOSE = keys([0, 1], [0.18, 1], [0.6, 0]);
const CLOSE_ALPHA = keys([0, 1], [0.22, 1], [0.6, 0]);
const CLOSE_MOTES = keys([0, 1], [0.15, 1], [0.55, 0]);

// Lathe profile of a hanging pendant lamp: bulb below, flared shade, thin cord, bottom to top in unit heights.
const LAMP_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.08, 0.03], [0.115, 0.085], [0.105, 0.135], [0.06, 0.165],
  [0.17, 0.2], [0.36, 0.3], [0.45, 0.4], [0.44, 0.435], [0.3, 0.49],
  [0.11, 0.56], [0.05, 0.63], [0.038, 0.98], [0, 1],
];
const LAMP_GEOMETRY = { kind: 'lathe', profile: LAMP_PROFILE, segments: 14 } as const;

function make(motion: number) {
  return function build(fx: Fx<Params>) {
    const { strands, height, reach, breadth, spread, sway, halo, motes } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const hf = height / 1.4;

    // Two hanging lamps at different heights and depths: the near violet one lower on the left, the far one higher
    // on the right. Every strand below bends and stretches toward the bulb of its own lamp.
    const lamps = [
      { x: -1.04 * k, y: 1.3 * hf * k, z: 0.44 * k, size: 0.6 * k, phase: 0 },
      { x: 1.02 * k, y: 1.58 * hf * k, z: -0.52 * k, size: 0.72 * k, phase: 0.95 },
    ] as const;
    const breath = (u: number, ph: number): number => 0.58 + 0.42 * (0.5 - 0.5 * Math.cos(TAU * u + ph));
    const poolBreath = (u: number): number => 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(TAU * u + 0.4));

    // Kelp roots sit in two clusters, each below its own lamp, scattered in depth so the stand reads in 3D.
    const cx: [number, number] = [-0.6 * k * spread, 0.58 * k * spread];
    const cz: [number, number] = [0.14 * k, -0.14 * k];

    // ---- 1. Light spilled on the seabed: a wide violet pool under the kelp and a hotter patch where it roots.
    const poolX = 1.16 * k * spread * halo;
    const poolZ = 0.68 * k * spread * halo;
    if (soft) {
      fx.shape(glow, {
        name: 'seaLight', space: 'ground', dur: PERIOD, pos: [0, 0, 0.012],
        size: [u => poolX * poolBreath(u), u => poolZ * poolBreath(u)],
        color: 'secondary', color2: 'accent', alpha: u => 0.68 * poolBreath(u),
        glow: 0.55, p: { radius: 1, power: 1.9 }, close: { size: CLOSE, alpha: CLOSE_ALPHA },
      });
      fx.shape(glow, {
        name: 'seaLight', space: 'ground', dur: PERIOD, pos: [0, 0, 0.016],
        size: [u => 0.64 * poolX * poolBreath(u), u => 0.42 * poolZ * poolBreath(u)],
        color: 'accent', color2: 'core', alpha: u => 0.3 * poolBreath(u),
        glow: 0.45, p: { radius: 1, power: 1.7 }, close: { size: CLOSE, alpha: CLOSE_ALPHA },
      });
    } else {
      fx.shape(disc, {
        name: 'seaLight', space: 'ground', dur: PERIOD, pos: [0, 0, 0.012],
        size: [u => 0.74 * poolX * poolBreath(u), u => 0.42 * poolZ * poolBreath(u)],
        color: 'secondary', color2: 'primary', alpha: 1, glow: 0.2,
        p: { radius: 0.95, hole: -0.1, bloom: 0 }, close: { size: CLOSE },
      });
    }

    // ---- 2. Holdfast stones on the floor at each root cluster: contact marks only, lying on the seabed.
    const rootCount = Math.max(2, Math.round(2 + 2 * fx.intensity));
    for (const side of [0, 1] as const) {
      fx.mesh({
        name: 'holdfast', geometry: 'chunks', count: rootCount,
        pos: [cx[side], -cz[side], 0], size: 0.075 * k, radius: 0.2 * k * (0.8 + 0.3 * spread),
        variation: 0.55, speed: 0, lift: 0, gravity: 0, spin: 0,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.05,
        close: { size: CLOSE }, fallback: 'none',
      });
    }

    // ---- 3. The violet light around each lamp: behind the lamp body, a swelling halo and a soft shaft falling
    // toward the kelp in soft themes; a small flat disc behind the lamp in flat ones.
    for (const lamp of lamps) {
      const gy = lamp.y + 0.09 * lamp.size;
      if (soft) {
        fx.shape(glow, {
          name: 'lampGlow', dur: PERIOD, pos: [lamp.x, gy, lamp.z],
          size: u => 0.68 * halo * k * breath(u, lamp.phase),
          color: 'secondary', color2: 'accent', alpha: u => 0.8 * (0.5 + 0.5 * breath(u, lamp.phase)), glow: 0.9,
          p: { radius: 1, power: 2.1 }, close: { size: CLOSE, alpha: CLOSE_ALPHA },
        });
        fx.shape(glow, {
          name: 'lampGlow', dur: PERIOD, pos: [lamp.x * 0.96, lamp.y - 0.42 * k, lamp.z],
          size: [u => 0.34 * halo * k * breath(u, lamp.phase), u => 0.6 * halo * k * breath(u, lamp.phase)],
          color: 'secondary', color2: 'accent', alpha: u => 0.34 * breath(u, lamp.phase), glow: 0.55,
          p: { radius: 1, power: 1.8 }, close: { size: CLOSE },
        });
      } else {
        fx.shape(disc, {
          name: 'lampGlow', dur: PERIOD, pos: [lamp.x, gy, lamp.z],
          size: u => 0.22 * halo * k * (0.85 + 0.15 * breath(u, lamp.phase)),
          color: 'accent', color2: 'core', alpha: 1, glow: 0.3,
          p: { radius: 0.92, hole: -0.1, bloom: 0 }, close: { size: CLOSE },
        });
      }
    }

    // ---- 4. The kelp: each strand rises from the seabed and arches toward its lamp, stretching and relaxing
    // across the loop while the water sways its tip.
    const n = Math.max(4, Math.min(10, Math.round(strands * (0.6 + 0.4 * fx.intensity))));
    const perSide: [number, number] = [Math.ceil(n / 2), Math.floor(n / 2)];
    const ranks: [number, number] = [0, 0];
    for (let i = 0; i < n; i++) {
      const side = (i % 2) as 0 | 1;
      const rank = ranks[side];
      ranks[side] = rank + 1;
      const count = perSide[side];
      const lamp = lamps[side];
      const off = count > 1 ? rank / (count - 1) - 0.5 : 0;
      const bx = cx[side] + off * 0.36 * k + fx.rand.range(-0.05, 0.05) * k;
      const bz = cz[side] + off * 0.36 * k * (side === 0 ? 1 : -1) + fx.rand.range(-0.06, 0.06) * k;
      const tx = lamp.x, ty = lamp.y + 0.1 * lamp.size, tz = lamp.z;
      const dx = tx - bx, dy = ty, dz = tz - bz;
      const D = Math.hypot(dx, dy, dz);
      const hz = Math.hypot(dx, dz) || 1;
      const nx = -dz / hz, nz = dx / hz;
      const phase = fx.rand.next() * TAU;
      const swayPhase = fx.rand.next() * TAU;
      const bladeW = 0.36 * breadth * k * fx.rand.range(0.86, 1.14);
      const reachJ = reach * fx.rand.range(0.92, 1.06);
      const point = (s: number, u: number): [number, number, number] => {
        const wave = 0.5 - 0.5 * Math.cos(TAU * u + phase);
        const rr = reachJ * (1 - 0.2 * motion * (1 - wave));
        // Cubic from the base: straight up, then the end tangent aims along the ray to the lamp.
        const p0x = bx, p0y = 0, p0z = bz;
        const p1x = bx, p1y = 0.56 * D, p1z = bz;
        const p2x = bx + (rr - 0.26) * dx, p2y = (rr - 0.26) * dy, p2z = bz + (rr - 0.26) * dz;
        const p3x = bx + rr * dx, p3y = rr * dy, p3z = bz + rr * dz;
        const q = 1 - s;
        const w0 = q * q * q, w1 = 3 * q * q * s, w2 = 3 * q * s * s, w3 = s * s * s;
        const sk = sway * k * motion * s * s * Math.sqrt(s);
        const lateral = sk * (0.7 * Math.sin(TAU * u + swayPhase) + 0.3 * Math.sin(2 * TAU * u + swayPhase * 1.7 + 1.2));
        const lift = 0.35 * sk * Math.sin(TAU * u + swayPhase + 1.1);
        return [
          w0 * p0x + w1 * p1x + w2 * p2x + w3 * p3x + nx * lateral,
          w0 * p0y + w1 * p1y + w2 * p2y + w3 * p3y + lift,
          w0 * p0z + w1 * p1z + w2 * p2z + w3 * p3z + nz * lateral,
        ];
      };
      fx.ribbon({
        name: 'seaweed', dur: PERIOD, segments: 22, close: { size: CLOSE, alpha: CLOSE_ALPHA },
        path: point,
        width: u => bladeW * (0.95 + 0.05 * Math.sin(TAU * u + phase)),
        taper: s => {
          // Thin stipe, a broad wavy blade over the upper half, narrow tip.
          const ramp = Math.min(1, 0.28 + 0.9 * Math.max(0, Math.min(1, (s - 0.18) / 0.34)));
          const wavy = 0.86 + 0.14 * Math.sin(10 * Math.PI * s + phase);
          return ramp * wavy * (1 - 0.85 * Math.pow(s, 5));
        },
        color: ['secondary', 'primary', 'accent'],
        glow: soft ? 0.26 : 0.04,
      });
    }

    // ---- 5. The lamps themselves: lathed pendant bodies hanging in space above the kelp, on top of the halo.
    for (const lamp of lamps) {
      fx.mesh({
        name: 'lamps', geometry: LAMP_GEOMETRY,
        pos: [lamp.x, -lamp.z, lamp.y], size: lamp.size,
        color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5,
        emissive: 0.34,
        close: { size: CLOSE }, fallback: 'none',
      });
    }

    // ---- 6. Glowing motes drifting up through the kelp in depth, lit violet near the lamps.
    fx.field({
      name: 'motes', sprite: 'mote', dur: PERIOD, rate: motes * fx.intensity, life: [1, 1.5],
      from3d: { shape: 'box', at: [0, 0.9 * k, 0], w: 1.7 * k * spread, h: 1.1 * k, d: 0.95 * k },
      dir: Math.PI / 2, spread: 0.7, speed: [0.06, 0.24], gravity: -0.13, drag: 0.45,
      size: [0.03, 0.065],
      sizeOver: keys([0, 0], [0.15, 1], [0.55, 0.85], [0.85, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.95], [0.68, 0.85], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: soft ? 0.55 : 0.1,
      flow: { strength: 0.05, scale: 0.7, scroll: 0.5, z: 0.02 },
      close: { size: CLOSE_MOTES },
    });

    fx.sound('water', { loop: true, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'nature.seaweed-violet-lamps',
  title: 'Seaweed reaching toward violet lamps',
  category: 'nature',
  use: 'Place on the seabed or tank floor where kelp bends and stretches toward hanging violet lamps.',
  find: {
    en: ['seaweed reaching toward violet lamps', 'kelp reaching for violet light', 'underwater kelp bending to lamps', 'deep sea plants stretch toward violet glow', 'lit kelp swaying beneath hanging lamps'],
    zh: ['海藻伸向紫灯', '海带朝向紫色灯光', '水草伸向紫光', '海底海藻朝灯光弯曲'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 1.15],
  extent: 2.1,
  extentMax: 3.0,
  kind: 'strips',
  objects: ['lamps'],
  params: {
    strands: { default: 6, min: 4, max: 9, about: 'Number of kelp strands rising from the seabed.' },
    height: { default: 1.4, min: 1.1, max: 1.7, about: 'Height of the hanging lamps above the seabed.' },
    reach: { default: 0.78, min: 0.45, max: 0.92, about: 'How far the strand tips stretch toward their lamp.' },
    breadth: { default: 1, min: 0.7, max: 1.35, about: 'Fullness of each kelp blade.' },
    spread: { default: 0.95, min: 0.65, max: 1.25, about: 'How widely the two kelp clusters root on the seabed.' },
    sway: { default: 0.14, min: 0.05, max: 0.24, about: 'Distance the current sweeps the tip of each strand.' },
    halo: { default: 1, min: 0.55, max: 1.4, about: 'Size and brightness of the violet lamp halo and its pool on the seabed.' },
    motes: { default: 14, min: 4, max: 28, about: 'Glowing motes drifting up through the kelp each second.' },
  },
  variants: {
    violetBloom: {
      about: 'A fuller stand with broad blades and large violet halos that light the whole seabed.',
      colors: ['#9d7bff', '#5b2bb8', '#e879f9', '#fbf3ff'],
      params: { strands: 8, breadth: 1.3, halo: 1.35, reach: 0.88 },
    },
    strongCurrent: {
      about: 'A brisk current sweeps the kelp sideways under smaller, quickly pulsing lamps.',
      params: { sway: 0.24, reach: 0.58, halo: 0.68, strands: 7 },
      speed: 1.25,
    },
    hush: {
      about: 'A dim, sparse bed of slender strands reaching haltingly for low lamps.',
      params: { strands: 4, breadth: 0.7, halo: 0.55, motes: 4, reach: 0.62, height: 1.15 },
    },
    tallCanopy: {
      about: 'Nine long strands arch high toward taller, larger lamps.',
      params: { strands: 9, height: 1.7, reach: 0.92, breadth: 1.15, halo: 1.15 },
    },
  },
  build: make(1),
  reduced: make(0.2),
});
