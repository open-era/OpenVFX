import { defineEffect, ease } from '../../core/index.ts';
import {
  UV_FOOT, waxCenter, waxContact, waxFlameSolid, waxPillarSolid, waxRibSolid, waxRimSolid, waxWickSolid, waxZ, WAX_LIFT,
} from '../../shapes/liquid-melting-candle-wax-ridges.ts';

type Knob = 'radius' | 'height' | 'count' | 'reach' | 'thickness' | 'meltTime' | 'flameSize';

export default defineEffect({
  id: 'liquid.melting-candle-wax-ridges',
  title: 'Melting candle wax ridges',
  category: 'liquid',
  use: 'When a lit candle is set down, play at its centre to show the molten rim spilling into raised, glossy trails.',
  find: {
    en: ['melting candle wax ridges', 'dripping pillar candle', 'wax runs', 'molten wax rivulets', 'candle tears', 'wax pooling around wick'],
    zh: ['蜡烛融化蜡痕', '烛泪流淌', '蜡油挂壁', '烛芯熔池', '滴蜡', '蜡烛表面凸起的蜡条'],
  },
  events: ['item.drop'],
  kind: 'drops',
  objects: ['pillar'],
  timing: 'once',
  duration: 3.6,
  extent: 1.65,
  extentMax: 2.1,
  params: {
    radius: { default: 0.93, min: 0.62, max: 1.18, about: 'Half-width of the wax column and its rolled lip.' },
    height: { default: 1.24, min: 0.91, max: 1.52, about: 'Half-height of the column below the flame.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of individual ridges fed by the melting rim.' },
    reach: { default: 1, min: 0.51, max: 1.14, about: 'How far the longest wax fingers creep down the side.' },
    thickness: { default: 1, min: 0.71, max: 1.2, about: 'Thickness of each ridge relative to the gap between runs.' },
    meltTime: { default: 0.73, min: 0.43, max: 0.88, about: 'Fraction of the play until the wax stops advancing.' },
    flameSize: { default: 0.37, min: 0.25, max: 0.48, about: 'Size of the wick flame above the pool.' },
  },
  variants: {
    beeswax: {
      about: 'A squat honey candle with four broad, slow streams of wax.',
      colors: ['#ffb740', '#994018', '#ffe68a', '#fff4cc'],
      params: { radius: 1.14, height: 0.94, count: 4, thickness: 1.17, meltTime: 0.87 },
    },
    vigil: {
      about: 'A tall red vigil candle with narrow, nearly full-length tears.',
      colors: ['#df3655', '#68123c', '#ff8959', '#ffecd1'],
      params: { radius: 0.67, height: 1.49, count: 5, reach: 1.13, thickness: 0.79, flameSize: 0.29 },
    },
    frost: {
      about: 'A blue votive with a short fringe of icy wax and no flame.',
      colors: ['#81cfff', '#344ba2', '#b0faff', '#f0ffff'],
      params: { count: 8, reach: 0.57, meltTime: 0.46 },
      parts: { flame: { off: true } },
    },
    glowingTrickles: {
      about: 'A slender lit candle whose warm golden wax runs in long glowing trickles.',
      colors: ['#ffc95a', '#8f3f12', '#fff3a8', '#fffff0'],
      glow: 1.8,
      params: { radius: 0.78, height: 1.36, count: 7, reach: 1.08, thickness: 0.78, meltTime: 0.86, flameSize: 0.33 },
      parts: { ridges: { glow: 1.5 } },
    },
  },
  build(fx) {
    const { radius, height, count, reach, thickness, meltTime, flameSize } = fx.p as Record<Knob, number>;
    const phase = fx.rand.next() * Math.PI * 2;
    const k = Math.sqrt(fx.intensity);
    const env = (u: number) => ease.outCubic(Math.min(1, u / 0.095))
      * ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / 0.18)));
    const melt = (u: number) => Math.min(1, u / meltTime);
    const breathe = (u: number) => Math.sin(phase + 16 * u) * 0.64 + Math.sin(phase + 27 * u) * 0.36;
    const shrink = (u: number): number => k * env(u);
    const retract = (u: number): number => Math.min(1, Math.max(0, (env(u) - 0.4) / 0.3));
    const centerZ = waxCenter(height) * k;
    const footY = -UV_FOOT * height * k;
    const flick = (u: number): number => 1 + 0.07 * breathe(u);

    // 0. Soft contact shadow flat beneath the candle foot.
    fx.shape(waxContact, {
      name: 'pillar', facing: 'floor', pos: [0, footY, 0], color: 'secondary', color2: 'secondary', color3: 'secondary',
      size: [(u: number) => 1.12 * radius * k * env(u) * retract(u), (u: number) => 0.4 * radius * k * env(u) * retract(u)],
      p: { edge: 0.86 },
    });

    // 1. The candle body: a lathe-turned solid standing on the floor, with a domed foot and a flat
    //    pool surface at the top. It is authored around its own mid-height and shrinks in place.
    fx.mesh({
      name: 'pillar', geometry: waxPillarSolid(radius, height), size: shrink, pos: [0, 0, centerZ],
      color: 'primary', color2: 'secondary', color3: 'secondary', rim: 0.42, emissive: 0.14, fallback: 'none',
    });

    // 2. The melted rim: a solid wrapped lip around the pool, belonging to the ridges part.
    fx.mesh({
      name: 'ridges', geometry: waxRimSolid(radius, height), size: shrink, pos: [0, 0, centerZ],
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.18, fallback: 'none',
    });

    // 3. Wax ribs spaced across the front arc of the pillar. Each is a solid teardrop hanging from
    //    the rim and growing downward as the wax melts, at its own angle around the cylinder.
    const n = Math.max(1, Math.round(count));
    const spacing = 1.65 / n;
    const R_cyl = 0.84 * radius;
    const mountZ = waxZ(0.7, height) * k;
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.47 + phase;
      const lane = (i + 0.5) * spacing - 0.825 + 0.085 * spacing * Math.sin(a * 1.4);
      const thickBase = spacing * (0.31 + 0.046 * Math.cos(a));
      const thickUv = thickBase * thickness;
      const coef = 0.64 + 0.37 * Math.sin(a) + 0.1 * Math.cos(4.7 * i);
      const cap = 1.39 - 1.3 * thickUv;
      const runFinal = Math.min(0.12 + reach * coef, cap);
      if (runFinal > 0.02) {
        const t0 = 0.02 + 0.23 * (0.5 + 0.5 * Math.cos(a));
        const t1 = 0.83 + 0.16 * Math.sin(a);
        const rate = (u: number): number => {
          const q = Math.min(1, Math.max(0, (melt(u) - t0) / (t1 - t0)));
          return q * q * (3 - 2 * q);
        };
        const runAt = (u: number): number => Math.min(0.12 + reach * coef * (0.15 + 0.85 * rate(u)), cap);
        const grow = (u: number): number => Math.max(0, runAt(u) / runFinal);
        const phi = Math.asin(Math.max(-0.98, Math.min(0.98, lane / 0.84)));
        fx.mesh({
          name: 'ridges', geometry: waxRibSolid(thickBase * radius, runFinal * height * WAX_LIFT / thickness),
          size: (u: number) => k * grow(u) * env(u) * thickness * retract(u),
          rot: phi - Math.PI / 2, radius: (u: number) => R_cyl * k * env(u), pos: [0, 0, mountZ],
          color: 'accent', color2: 'secondary', color3: 'secondary', rim: 0.62, emissive: 0.16, fallback: 'none',
        });
      }
    }

    // 4. The flame: a solid lathe tongue standing above the pool, breathing and swaying with the
    //    same flicks as the drawn wick, and the thin dark wick rising from the pool.
    fx.mesh({
      name: 'flame', geometry: waxFlameSolid(height, flameSize), size: (u: number) => k * env(u) * flick(u),
      pos: [0, 0, centerZ], tilt: (u: number) => 0.028 * breathe(u),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.82, fallback: 'none',
    });
    fx.mesh({
      name: 'flame', geometry: waxWickSolid(height, flameSize), size: shrink,
      pos: [-0.0243 * flameSize * k, 0, centerZ],
      color: 'secondary', color2: 'secondary', color3: 'secondary', rim: 0.12, emissive: 0.02, fallback: 'none',
    });
    fx.sound('whoosh', { at: 0.05, volume: 0.11 });
  },
});
