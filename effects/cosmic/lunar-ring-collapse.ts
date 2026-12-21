import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { lunarHighlands } from '../../shapes/lunar-halo.ts';
import { lunarSilt } from '../../shapes/lunar-silt.ts';

function contract(u: number, power: number) {
  const t = Math.min(1, Math.max(0, (u - 0.04) / 0.79));
  return Math.pow(t * t * (3 - 2 * t), power);
}

export default defineEffect({
  id: 'cosmic.lunar-ring-collapse',
  title: 'Shrinking lunar ring in dust',
  category: 'cosmic',
  use: 'Centre on a lunar spell as a luminous ring draws loose powder inward and closes against the moon.',
  find: {
    en: ['shrinking lunar ring in dust', 'contracting moon halo', 'dust pulled into moon', 'collapsing moonlight circle', 'lunar dust implosion'],
    zh: ['尘埃中收缩的月环', '月晕向内收拢', '月尘内吸', '月光环塌缩'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once', duration: 2,
  extent: 2.32, extentMax: 3.18,
  kind: 'rings', objects: ['moon'], elemental: true,
  params: {
    radius: { default: 1.68, min: 1.2, max: 2.15, about: 'Opening radius of the luminous rim in units.' },
    moonSize: { default: 0.34, min: 0.22, max: 0.5, about: 'Moon radius as a fraction of the opening radius.' },
    width: { default: 0.058, min: 0.032, max: 0.095, about: 'Thickness of the rim relative to its opening radius.' },
    spread: { default: 0.21, min: 0.11, max: 0.29, about: 'Depth of the powder banks relative to the starting radius.' },
    count: { default: 112, min: 40, max: 210, about: 'Number of loose dust grains around the front.' },
    grain: { default: 0.052, min: 0.035, max: 0.083, about: 'Half-width of the largest grains in units.' },
    pull: { default: 1.25, min: 0.64, max: 2.2, about: 'Higher values delay the pull and quicken the final contraction.' },
    shadow: { default: 0.24, min: 0.02, max: 0.72, about: 'Depth of the shadow on the lunar surface.' },
  },
  variants: {
    bloodMoon: {
      about: 'A heavy red ring squeezes down on a large eclipsed moon.',
      colors: ['#ff7247', '#70223c', '#ffba53', '#fff1cb'], params: { moonSize: 0.47, shadow: 0.7, width: 0.091, pull: 1.9 },
    },
    frost: {
      about: 'A thin silver arc draws a sparse halo of ice crystals to a small moon.',
      colors: ['#8eeaff', '#506aca', '#c3a6ff', '#f4ffff'], params: { width: 0.033, moonSize: 0.23, count: 48, grain: 0.071, spread: 0.115 },
      speed: 0.78,
    },
    sandstorm: {
      about: 'A broad amber dust bank rushes in early through a dense spray of grit.',
      colors: ['#ffa642', '#97482c', '#ffe084', '#fff3cd'], params: { count: 202, grain: 0.068, spread: 0.285, pull: 0.69 }, speed: 1.28,
    },
  },
  build(fx) {
    const { radius, moonSize, width, spread, count, grain, pull, shadow } = fx.p as Record<
      'radius' | 'moonSize' | 'width' | 'spread' | 'count' | 'grain' | 'pull' | 'shadow', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const calm = fx.reduced;
    const start = calm ? 0.74 : 1;
    const bandWidth = width * (1.23 + 0.36 * fx.look.solid);
    const limit = moonSize + bandWidth * 0.55;
    const phase = fx.rand.next() * TAU;
    const dur = 1.82;
    const front = (u: number) => start - (start - limit) * contract(u, pull);
    const gather = keys([0, 1], [0.82, 1], [0.92, 0.52], [1, 0]);
    const bank = (u: number) => spread * (1 - 0.45 * contract(u, pull));
    const frame = (u: number) => front(u) + 1.35 * bank(u);

    fx.shape(lunarSilt, {
      name: 'powder', space: 'ground', dur, size: u => r * frame(u) * gather(u),
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.18,
      p: { radius: u => front(u) / frame(u), spread: u => bank(u) / frame(u), phase,
        drift: u => (calm ? 0 : 0.84 * contract(u, pull)) },
    });
    // The outer grains lag behind the rim, then disappear behind the lunar disc.
    for (let i = 0; i < 7; i++) {
      const lane = start + (i + fx.rand.next() - 2.6) * spread * 0.29;
      const drift = (u: number) => {
        const settle = Math.max(0, (0.95 - u) / 0.13);
        return (1 - 0.88 * moonSize * Math.min(1, settle) / lane) * contract(u * (1 - 0.016 * i), pull + i * 0.085);
      };
      fx.sprites({
        name: 'dust', sprite: 'mote', count: count * fx.intensity / 7,
        from: { shape: 'ring', r: r * lane }, life: [dur * 0.94, dur], emit: 0.08,
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 1.75 * r * spread } },
        orbit: calm ? 0 : [-0.17, 0.22],
        pull: { to: [0, 0], over: drift },
        each(p) {
          // Apply radial travel after launch so grains near a sphere pole never flip across the ring.
          const travel = 1 + (0.11 * p.r[0] - 0.085) * p.age / lane;
          if (p.z === 0) {
            p.x *= travel;
            p.y *= travel;
            return;
          }
          const remaining = 1 - drift(p.u);
          const scale = r * lane * travel * remaining / Math.max(0.0001, Math.hypot(p.x, p.y));
          const lift = calm ? 0 : r * spread * p.r[1] * Math.sin(Math.PI * remaining);
          const height = Math.abs(p.z) * remaining + lift;
          p.x *= scale;
          p.z = -p.y * scale;
          p.y = height;
        },
        size: [grain * 0.56 * k, grain * 1.18 * k], sizeOver: keys([0, 0], [0.09, 1], [0.72, 1], [0.9, 0]),
        color: i >= 4 ? ['secondary', 'secondary', 'accent'] : ['core', 'accent', 'primary'], glow: 0.65,
      });
    }
    fx.shape(ring, {
      name: 'rim', space: 'ground', dur, size: u => r * front(u) * gather(u) / 0.78,
      color: fx.recoloured('rim', true) ? 'primary' : 'core', color2: 'secondary', glow: 0.65,
      p: { radius: 0.78, width: u => 0.78 * bandWidth / Math.sqrt(front(u)), bloom: 0.78 },
    });
    const face = keys([0, 0.6], [0.09, 1], [0.76, 1], [0.82, 1.06], [0.93, 0.48], [1, 0]);
    const moonRadius = (u: number) => r * moonSize * face(u);
    if (!fx.look.solid) fx.shape(glow, {
      name: 'moonlight', space: 'ground', dur: 1.94, size: u => moonRadius(u) * 1.3,
      color: 'primary', color2: 'core', alpha: 0.48, glow: 0.35,
    });
    // The moon is a solid sphere made of two hemispheres over the floor, so it reads as a lit orb in space.
    // The flat 30-degree view places a solid at screen y = 0.5 * away + 0.866 * height: the fixed height and the
    // radial track keep its centre on the original drawn y, and the radius keeps its drawn size.
    const moonR0 = r * moonSize;
    const FLAT = Math.sqrt(0.75);
    const moonH = 1.16 * moonR0 / FLAT;
    const moonReach = (u: number) => 2 * (FLAT * moonH - moonRadius(u) * 1.16);
    const moonColor3 = fx.recoloured('moon', true) ? 'primary' as const : 'core' as const;
    const moonShadow = shadow > 0.45 ? 'dark' as const : 'secondary' as const;
    const moonRim = 0.45 + 0.7 * shadow;
    const moonEmissive = 0.03 + 0.22 * (1 - shadow);
    for (const lower of [false, true]) {
      fx.mesh({
        name: 'moon', dur: 1.94, count: 1, variation: 0,
        geometry: 'dome', size: (u: number) => moonRadius(u),
        pos: [0, 0, moonH], radius: moonReach, rot: -Math.PI / 2,
        tilt: lower ? Math.PI : 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
        color: 'primary', color2: moonShadow, color3: moonColor3,
        rim: moonRim, emissive: moonEmissive, alpha: 1,
        fallback: lower ? 'none' : {
          shape: lunarHighlands,
          spec: {
            name: 'moon', space: 'view', dur: 1.94, size: (u: number) => moonRadius(u) / 0.86,
            pos: (u: number) => [0, moonRadius(u) * 1.16] as [number, number],
            color: 'primary', color2: 'secondary', color3: moonColor3,
            glow: 0, p: { shadow, relief: 0.95 },
          },
        },
      });
    }
    // Dark maria: low solid caps just under the front of the sphere, following its radius and centre.
    for (const [mx, my, cap] of [[0.78, -0.63, 0.30], [0.10, -0.995, 0.21], [-0.82, -0.57, 0.25]] as const) {
      const mxAt = (u: number) => moonRadius(u) * mx * 0.93;
      const myAt = (u: number) => 2 * (moonRadius(u) * 1.16 - FLAT * moonH) + moonRadius(u) * my * 0.93;
      fx.mesh({
        name: 'moon', dur: 1.94, count: 1, variation: 0,
        geometry: 'dome', size: (u: number) => moonRadius(u) * cap,
        pos: [0, 0, moonH],
        radius: (u: number) => Math.hypot(mxAt(u), myAt(u)),
        rot: (u: number) => Math.atan2(myAt(u), mxAt(u)),
        tilt: Math.PI / 2, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
        color: 'secondary', color2: 'dark', color3: 'secondary',
        rim: 0.18, emissive: 0.02, alpha: 1, fallback: 'none',
      });
    }
    fx.sound('portal', { pitch: 0.82, volume: 0.23 });
    fx.sound('hit', { at: dur * 0.83, pitch: 1.4, volume: 0.13 });
  },
});
