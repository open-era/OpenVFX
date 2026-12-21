import { defineEffect, fade, keys, lerp, TAU, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { marshLantern, reedLightFan } from '../../shapes/lantern-reeds.ts';

type Param = 'sway' | 'height' | 'blades' | 'stalks' | 'lampSize' | 'swing' | 'glow' | 'rays' | 'motes';

const BASE_Y = -2.45;
const PIVOT_Y = 2.68;
const ARM = 1.48;

function buildScene(fx: Fx<Param>, calm: boolean): void {
  const { sway, height, blades, stalks, lampSize, swing, glow: glowAmt, rays, motes } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel;
  const motion = calm ? 0.16 : 1;
  const k = Math.sqrt(fx.intensity);

  const seedPhase = fx.rand.range(0, TAU);
  const lampPhase = fx.rand.range(0, TAU);

  // The lantern swings like a pendulum from a pivot that drifts a little with the wind.
  const hs = 0.62 * lampSize * k;
  const swingAmp = swing * motion;
  const pivotAt = (u: number): [number, number] => [sway * motion * 0.1 * Math.sin(TAU * u + seedPhase * 0.7), PIVOT_Y];
  const tiltAt = (u: number): number =>
    Math.asin(Math.max(-0.92, Math.min(0.92, (swingAmp * Math.sin(TAU * u + lampPhase)) / ARM)));
  const lampPos = (u: number): [number, number] => {
    const th = tiltAt(u);
    return [pivotAt(u)[0] + ARM * Math.sin(th), PIVOT_Y - ARM * Math.cos(th)];
  };
  const flicker = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * 2 * u + lampPhase * 1.3);

  // Closing curves: flat themes shrink away early so no ghost or checker patch lingers.
  const hinge = keys([0, 1], [0.24, 0.94], [0.78, 0], [1, 0]);
  const vanish = keys([0, 1], [0.42, 1], [0.75, 0], [1, 0]);
  const shapeClose = { size: hinge, alpha: vanish };
  const ribbonClose = { size: keys([0, 1], [0.24, 0.95], [0.78, 0], [1, 0]), alpha: vanish };
  const flatClose = { size: hinge };
  const moteClose = { size: keys([0, 1], [0.34, 0], [1, 0]), alpha: keys([0, 1], [0.5, 1], [0.7, 0], [1, 0]) };

  // ---- 1. Lantern halo, painted behind everything
  const haloR = 1.0 * glowAmt * (0.72 + 0.28 * lampSize) * k;
  const glassCentre = (u: number): [number, number] => {
    const c = lampPos(u);
    return [c[0] + 0.04 * hs * Math.sin(tiltAt(u)), c[1] - 0.05 * hs];
  };
  if (!flat) {
    fx.shape(glow, {
      name: 'glow', pos: glassCentre,
      size: (u) => haloR * (1.0 + 0.055 * Math.sin(TAU * u + lampPhase)),
      color: 'primary', color2: 'accent',
      alpha: (u) => 0.44 + 0.12 * flicker(u), glow: 0.85,
      p: { radius: 1.0, power: 2.0 },
      close: { size: hinge, alpha: vanish },
    });
    fx.shape(glow, {
      name: 'glow', pos: glassCentre,
      size: (u) => haloR * 0.55 * (1.0 + 0.07 * flicker(u)),
      color: 'accent', color2: 'core',
      alpha: (u) => 0.6 + 0.14 * flicker(u), glow: 0.7,
      p: { radius: 1.0, power: 2.4 },
      close: { size: hinge, alpha: vanish },
    });
  } else {
    fx.shape(disc, {
      name: 'glow', pos: glassCentre,
      size: (u) => haloR * 0.5 * (1.0 + 0.05 * Math.sin(TAU * u + lampPhase)),
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: 0.86, hole: -0.1 },
      close: flatClose,
    });
    fx.shape(solidRing, {
      name: 'glow', pos: glassCentre,
      size: (u) => haloR * (0.86 + 0.06 * Math.sin(TAU * 2 * u + lampPhase)),
      color: 'accent', color2: 'primary', glow: 0,
      p: { radius: 0.6, width: 0.11 },
      close: flatClose,
    });
  }

  // ---- 2. Light shafts fanning sideways from the lantern through the reeds
  const fanSize = 1.7 * haloR;
  fx.shape(reedLightFan, {
    name: 'shafts', pos: lampPos,
    rot: (u) => 0.22 * tiltAt(u),
    size: fanSize,
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : (u) => 0.56 + 0.12 * flicker(u),
    glow: soft ? 0.6 : 0,
    p: { rays: Math.max(1, Math.round(rays)), reach: 1, sway: calm ? 0.18 : 1, soft: soft ? 1 : 0 },
    close: flat ? flatClose : shapeClose,
  });

  // ---- 3. The hanging lantern: cord, body and tassel
  const topRing = (u: number): [number, number] => {
    const th = tiltAt(u);
    const c = lampPos(u);
    return [c[0] - 0.96 * hs * Math.sin(th), c[1] + 0.96 * hs * Math.cos(th)];
  };
  fx.ribbon({
    name: 'lantern', segments: 4,
    path: (s, u) => {
      const p0 = pivotAt(u);
      const t = topRing(u);
      return [lerp(p0[0], t[0], s), lerp(p0[1], t[1], s)];
    },
    width: 0.036 + 0.012 * pix, color: ['secondary', 'primary'], close: ribbonClose,
  });
  fx.shape(marshLantern, {
    name: 'lantern', pos: lampPos, rot: tiltAt, size: hs,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0,
    p: { lit: (u) => 0.86 + 0.16 * flicker(u) },
    close: flat ? flatClose : shapeClose,
  });
  fx.ribbon({
    name: 'lantern', segments: 5,
    path: (s, u) => {
      const th = tiltAt(u);
      const c = lampPos(u);
      const bx = c[0] + 0.76 * hs * Math.sin(th);
      const by = c[1] - 0.76 * hs * Math.cos(th);
      const lag = Math.sin(TAU * u + lampPhase - 0.85);
      const tx = bx + (0.16 * swingAmp + 0.08 * hs) * lag * Math.min(1, s * 1.4);
      const ty = by - (0.34 * hs + 0.08) * s;
      return [lerp(bx, tx, s ** 1.3), ty];
    },
    width: 0.075 + 0.02 * lampSize + 0.012 * pix,
    taper: (s) => 1 - 0.55 * s,
    color: ['accent', 'primary', 'secondary'], close: ribbonClose,
  });

  // ---- 4. Reed stand: stalks, arching blades, seed heads and two bowing reeds over the gap
  const windAt = (phase: number, lag: number, u: number): number =>
    Math.sin(TAU * u + phase - lag) + 0.24 * Math.sin(2 * TAU * u + phase * 1.7 - lag * 1.5);
  const perSide = Math.max(1, Math.round(stalks));
  type Reed = { side: number; ht: number; path: (s: number, u: number) => [number, number]; phase: number; swayK: number };
  for (const side of [-1, 1] as const) {
    const reeds: Reed[] = [];
    for (let i = 0; i < perSide; i += 1) {
      const slot = perSide === 1 ? 0.5 : i / (perSide - 1);
      const xb = side * (0.82 + 0.42 * slot ** 0.85 + fx.rand.range(-0.07, 0.07));
      const ht = height * (0.62 + 0.38 * fx.rand.next());
      const lean = side * (0.08 + 0.16 * fx.rand.next() + 0.08 * slot);
      const phase = seedPhase + fx.rand.range(-1.1, 1.1);
      const swayK = sway * motion * (0.45 + 0.35 * (ht / height));
      const path = (s: number, u: number): [number, number] => {
        const y = BASE_Y + ht * s;
        const x = xb + lean * s ** 1.5 * 1.15 + swayK * s ** 1.75 * windAt(phase, 0, u);
        return [x, y];
      };
      reeds.push({ side, ht, path, phase, swayK });
    }
    for (const r of reeds) {
      const w = 0.078 + 0.018 * (r.ht / height) + 0.012 * pix;
      fx.ribbon({
        name: 'reeds', path: r.path, segments: 10,
        width: w, taper: (s) => (1 - 0.5 * s) * Math.min(1, s * 12),
        color: ['secondary', 'primary', 'accent'], close: ribbonClose,
      });
    }
    for (const [ri, r] of reeds.entries()) {
      for (let j = 0; j < 4; j += 1) {
        const rootS = 0.24 + 0.17 * j + fx.rand.range(0.0, 0.09);
        const inward = j % 2 === 1 && (ri > 0 || perSide > 1);
        const span = (0.4 + 0.26 * fx.rand.next()) * (0.85 + 0.3 * (r.ht / height)) * (inward ? 0.78 : 1);
        const dir = inward ? -side * 0.85 : side;
        const bPhase = r.phase + fx.rand.range(-0.5, 0.5);
        const bladeW = blades * (r.ht / height) * (inward ? 0.85 : 1) + 0.012 * pix;
        fx.ribbon({
          name: 'reeds', segments: 8, width: bladeW,
          color: inward ? ['primary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
          taper: (s) => Math.sin(Math.PI * s) ** 0.75 * (1.25 - 0.65 * s),
          close: ribbonClose,
          path: (s, u) => {
            const root = r.path(rootS, u);
            const wind = windAt(bPhase, 0.5 * s, u);
            const x = root[0] + dir * span * s ** 1.35 + r.swayK * 0.5 * wind * s ** 1.6;
            const y = root[1] + span * (0.42 * Math.sin(Math.PI * s * 0.9) - 0.22 * s * s);
            return [x, y];
          },
        });
      }
    }
    const sorted = [...reeds].sort((a, b) => b.ht - a.ht);
    for (const r of sorted.slice(0, Math.max(1, Math.floor(reeds.length / 2)))) {
      const plumeW = 0.17 + 0.05 * fx.rand.next() + 0.012 * pix;
      fx.ribbon({
        name: 'reeds', segments: 6, width: plumeW,
        color: ['secondary', 'primary', 'core'],
        taper: (s) => Math.sin(Math.PI * s) ** 0.3,
        close: ribbonClose,
        path: (s, u) => r.path(0.78 + 0.19 * s, u),
      });
    }
    // A tuft of marsh grass rising from the base beside the stalks.
    for (let g = 0; g < 5; g += 1) {
      const gx = side * (0.94 + 0.34 * fx.rand.next());
      const len = (1.25 + 1.05 * fx.rand.next()) * (0.8 + 0.2 * (height / 4.0));
      const spread = 0.3 + 0.34 * fx.rand.next();
      const gPhase = seedPhase + fx.rand.range(-1.2, 1.2);
      const gSway = sway * motion * (0.5 + 0.35 * fx.rand.next());
      const gw = 0.055 + 0.03 * fx.rand.next() + 0.012 * pix;
      fx.ribbon({
        name: 'reeds', segments: 8, width: gw,
        color: ['secondary', 'primary', 'accent'],
        taper: (s) => Math.sin(Math.PI * s) ** 0.7 * (1.2 - 0.4 * s),
        close: ribbonClose,
        path: (s, u) => {
          const wind = windAt(gPhase, 0.45 * s, u);
          const x = gx + side * spread * s ** 1.8 + gSway * 0.55 * wind * s ** 1.7;
          const y = BASE_Y + len * (s - 0.1 * s ** 3);
          return [x, y];
        },
      });
    }
  }

  // ---- 5. Drifting fireflies among the reeds
  fx.sprites({
    name: 'motes', sprite: 'mote',
    from: { shape: 'box', w: 3.0, h: 2.3, at: [0, 0.05] },
    rate: motes * fx.intensity, life: [1, 2],
    size: [0.05, 0.09],
    speed: [0.12, 0.4], dir: Math.PI / 2, spread: 0.95,
    gravity: -0.22, drag: 0.5, wobble: { amp: 0.1, freq: 0.8 },
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.15, 0.35), glow: 0.8,
    each: (p) => { p.alpha *= 0.55 + 0.45 * Math.sin(p.age * 4.2 + p.r[0] * TAU); },
    close: moteClose,
  });

  fx.sound('wind', { loop: true, pitch: 1.06, volume: 0.14 });
}

export default defineEffect({
  id: 'light.lantern-between-reeds',
  title: 'Lantern light between swaying reeds',
  category: 'light',
  kind: 'glow',
  objects: ['reeds', 'lantern'],
  use: 'Place at the marsh edge to hang a warm lantern in a gap between tall swaying reeds for an ambient night scene.',
  find: {
    en: ['lantern light between swaying reeds', 'hanging lantern in marsh reeds', 'swamp lantern glow at night', 'fireflies among cattails'],
    zh: ['芦苇间摇摆的灯笼光', '沼泽挂灯夜光', '芦苇丛中的灯笼', '萤火虫与香蒲'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.7, attack: 0.3,
  extent: 2.75, extentMax: 3.3, center: [0, 0.15],
  params: {
    sway: { default: 0.24, min: 0.06, max: 0.5, about: 'Sideways travel of the tallest reed tips in a gust.' },
    height: { default: 4.15, min: 3.7, max: 4.6, about: 'Height of the tallest reed above the marsh base.' },
    blades: { default: 0.16, min: 0.09, max: 0.26, about: 'Breadth of the arching reed leaves.' },
    stalks: { default: 3, min: 2, max: 4, about: 'Reed stalks on each side of the lantern, rounded to a whole number.' },
    lampSize: { default: 1, min: 0.65, max: 1.35, about: 'Size of the hanging lantern body and its tassel.' },
    swing: { default: 0.2, min: 0.06, max: 0.42, about: 'Sideways swing of the hanging lantern from its resting point.' },
    glow: { default: 1.1, min: 0.7, max: 1.4, about: 'Reach of the lantern halo and the light shafts around it.' },
    rays: { default: 6, min: 3, max: 9, about: 'Number of light shafts fanning out on each side of the lantern.' },
    motes: { default: 7, min: 0, max: 14, about: 'Drifting fireflies released each second; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'Cool blue-white lantern light hangs over silver reeds with only a few drifting fireflies.',
      colors: ['#7fb8ff', '#22335c', '#c9f2ff', '#f4fbff'],
      params: { glow: 1.35, motes: 3, sway: 0.12, rays: 5 }, speed: 0.7,
    },
    gale: {
      about: 'A gusty night whips tall reed blades and swings the lantern hard while its rays streak through.',
      colors: ['#ff8a3c', '#8f2f1e', '#ffd166', '#fff2c8'],
      params: { sway: 0.48, swing: 0.38, rays: 9, blades: 0.22, motes: 4 }, speed: 1.4,
    },
    fireflies: {
      about: 'A small dim lantern sits in still reeds with a crowd of green-gold fireflies drifting around it.',
      colors: ['#d7ff7a', '#3a5a2a', '#ffe066', '#f8ffe0'],
      params: { motes: 14, lampSize: 0.75, glow: 0.8, sway: 0.16, rays: 4 },
    },
    spirit: {
      about: 'The lantern is gone and only a violet will-o-glow with its light fan remains between the reeds.',
      colors: ['#c9a7ff', '#3c2a6e', '#7cf0d0', '#f4e8ff'],
      parts: { lantern: { off: true } },
      params: { motes: 12, glow: 1.3, swing: 0.12, rays: 7 },
    },
  },
  build(fx) { buildScene(fx, false); },
  reduced(fx) { buildScene(fx, true); },
});
