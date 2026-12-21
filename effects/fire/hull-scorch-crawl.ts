import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { burnSlope, burnY, crawlEmber, scorchedHull } from '../../shapes/hull-scorch-crawl.ts';

type Params = 'length' | 'burn' | 'trail' | 'spot' | 'sparks' | 'smoke' | 'rise' | 'heat';

// Two seconds: whole frames at 15 fps (toon) and 12 fps (pixel), so the smouldering loop closes seamlessly.
const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.1;
const RATIO = 0.62;
const BURN_X0 = -0.87;
const BURN_X1 = 0.87;
const EMBER_GROUPS = 6;
const SMOKE_GROUPS = 4;
const SLAB_DEPTH = 0.14;
const SLAB_BEVEL = 0.015;
const SLAB_HALF_D = SLAB_DEPTH * 0.5;

/** Unit-scaled bowed silhouette matching scorchedHull's outline, slightly inset so the textured face hides it in 2D. */
function makeHullOutline(): Vec2[] {
  const cx = 0.875;
  const r = 0.066;
  const bow = (x: number): number => 0.085 * x * x;
  const cy = (x: number): number => 0.508 - 0.03 * x;
  const pts: Vec2[] = [];
  const push = (x: number, y: number): void => {
    pts.push([x, y * RATIO]);
  };
  // Bottom sheer edge left to right, corners rounded slightly inside the shader plate.
  for (let i = 0; i <= 6; i += 1) {
    const x = -cx + (2 * cx * i) / 6;
    push(x, bow(x) - cy(x) - r);
  }
  push(cx + r * 0.71, bow(cx + r * 0.71) - cy(cx) - r * 0.71);
  push(cx + r, bow(cx + r) - cy(cx));
  push(cx + r, bow(cx + r) + cy(cx));
  push(cx + r * 0.71, bow(cx + r * 0.71) + cy(cx) + r * 0.71);
  for (let i = 6; i >= 0; i -= 1) {
    const x = -cx + (2 * cx * i) / 6;
    push(x, bow(x) + cy(x) + r);
  }
  push(-cx - r * 0.71, bow(-cx - r * 0.71) + cy(-cx) + r * 0.71);
  push(-cx - r, bow(-cx - r) + cy(-cx));
  push(-cx - r, bow(-cx - r) - cy(-cx));
  push(-cx - r * 0.71, bow(-cx - r * 0.71) - cy(-cx) - r * 0.71);
  return pts;
}

const HULL_SLAB = {
  kind: 'extrude' as const,
  outline: makeHullOutline(),
  depth: SLAB_DEPTH,
  bevel: SLAB_BEVEL,
};

/** Shared builder for the full play and its calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, burn, trail, spot, sparks, smoke, rise, heat } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const halfW = length;
  const halfH = halfW * RATIO;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const ownSmoke = fx.recoloured('smoke');

  const frontZ = SLAB_HALF_D * halfW;
  // Grounded mesh effects originate on the floor; lift the plate so its bottom edge rests cleanly on y = 0.
  const liftY = 0.605 * halfH;
  const burnPoint = (s: number): Vec2 => {
    const xn = BURN_X0 + (BURN_X1 - BURN_X0) * s;
    return [xn * halfW, liftY + burnY(xn) * halfH];
  };
  const burnPoint3 = (s: number, lift = 0): Vec3 => {
    const xn = BURN_X0 + (BURN_X1 - BURN_X0) * s;
    return [xn * halfW, liftY + burnY(xn) * halfH, frontZ + 0.032 + 0.045 * Math.sin(Math.PI * s) + lift];
  };
  const burnRot = (s: number): number => {
    const xn = BURN_X0 + (BURN_X1 - BURN_X0) * s;
    return Math.atan(burnSlope(xn) * RATIO);
  };

  const spotR = spot * k * (0.92 + 0.08 * heat);
  const trailW = (0.20 + 0.10 * Math.min(1.4, heat)) * (0.80 + 0.20 * (spot / 0.44));
  const sAt = (u: number): number => (calm ? 0.5 + 0.14 * Math.sin(TAU * u) : clamp01((u - 0.06) / 0.82));
  const appear = (u: number): number =>
    calm ? 0.82 + 0.18 * Math.cos(TAU * u) : ease.smooth(clamp01((u - 0.04) / 0.10)) * ease.smooth(clamp01((0.98 - u) / 0.12));

  // ---- 1. The scorched hull plate: an extruded beveled armor slab backing the riveted textured front face.
  const plateClose = keys([0, 1], [0.12, 1.02], [0.74, 0], [1, 0]);
  fx.mesh({
    name: 'hullPlate',
    geometry: HULL_SLAB,
    pos: [0, 0, liftY],
    size: halfW,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.35,
    emissive: soft ? 0.04 : 0,
    fallback: 'none',
    close: { size: plateClose },
  });
  fx.shape(scorchedHull, {
    name: 'hullPlate',
    pos: [0, liftY, frontZ + 0.008],
    facing: 'upright',
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    p: { burn, crack: 1 },
    close: { size: plateClose },
  });

  // ---- 2. A cooling ember wake clinging to the burn line behind the crawling hot spot.
  fx.ribbon({
    name: 'emberTrail',
    path: (s) => burnPoint3(s),
    tail: (u) => clamp01(sAt(u) - (calm ? trail * 0.5 : trail)),
    head: (u) => (calm ? clamp01(sAt(u) + trail * 0.5) : clamp01(sAt(u))),
    width: (u) => trailW * (calm ? 0.82 + 0.18 * appear(u) : appear(u)),
    taper: (s) => 0.16 + 0.84 * s,
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : (u) => (calm ? 0.74 + 0.26 * appear(u) : 0.66 + 0.34 * appear(u)),
    glow: flat ? 0 : 0.55 + 0.35 * heat,
    segments: 22,
    close: { size: keys([0, 1], [0.42, 0], [1, 0]), alpha: keys([0, 1], [0.34, 0.55], [0.64, 0]) },
  });

  // ---- 3. The hot ember knot crawling left to right along the existing burn, with a soft halo on soft themes.
  if (soft) {
    fx.shape(glow, {
      name: 'hotSpot',
      pos: (u) => burnPoint3(sAt(u), 0.01),
      facing: 'upright',
      size: (u) => spotR * appear(u) * (1.8 + 0.4 * heat),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => (calm ? 0.5 : 0.32 + 0.14 * appear(u)) * Math.min(1.2, heat),
      p: { power: 2 },
      close: { size: keys([0, 1], [0.36, 0], [1, 0]) },
    });
  }
  fx.shape(crawlEmber, {
    name: 'hotSpot',
    pos: (u) => burnPoint3(sAt(u), 0.024),
    facing: 'upright',
    rot: (u) => burnRot(sAt(u)),
    size: (u) => spotR * appear(u) * 1.42,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.85 + 0.35 * heat : 0,
    alpha: flat ? 1 : (u) => 0.88 + 0.12 * appear(u),
    p: {
      radius: 0.72,
      core: 0.35 + 0.05 * (heat - 1),
      flicker: calm ? 0.18 : 0.7 + 0.28 * heat,
      phase,
      bloom: soft ? 0.7 + 0.4 * heat : 0,
      tail: 0.22 + 0.55 * trail,
    },
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
  });

  // ---- 4. Small ember sparks shed off the burn as the hot spot passes along it (real negative gravity = buoyant).
  if (sparks > 0) {
    const perGroup = Math.max(1, Math.round((sparks * fx.intensity) / EMBER_GROUPS));
    const emberSize = (0.052 + 0.016 * Math.min(1.5, heat)) * (0.86 + 0.22 * Math.min(1.6, chunk));
    for (let i = 0; i < EMBER_GROUPS; i += 1) {
      const s = 0.13 + 0.66 * (i / (EMBER_GROUPS - 1));
      const at = (0.06 + 0.82 * s) * PERIOD;
      fx.sprites({
        name: 'embers',
        sprite: 'spark',
        at,
        count: perGroup,
        emit: 0.07,
        life: [0.22, 0.44],
        from: { shape: 'disc', at: burnPoint(s), r: 0.05 + spot * 0.06 },
        depthOffset: (p) => frontZ + 0.065 + (0.28 + p.r[3] * 0.85) * (0.4 + 0.6 * rise) * Math.sqrt(p.u),
        dir: Math.PI / 2 + 0.28,
        spread: 1.65,
        speed: calm ? [0.28, 0.9] : [0.55, 1.9],
        gravity: -1.45 * rise,
        drag: 1.15,
        size: [emberSize, emberSize * 1.6],
        aspect: [1.35, 2.4],
        sizeOver: flat ? keys([0, 0.6], [0.18, 1], [0.7, 0.72], [1, 0]) : fall(0.35),
        alphaOver: flat ? undefined : fade(0.05, 0.35),
        color: ['core', 'primary', 'secondary'],
        glow: flat ? 0 : 0.9,
        close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
      });
    }
  }

  // ---- 5. Thin smoke wisps lifting off the smouldering hull as the ember moves past.
  if (smoke > 0) {
    const perGroup = Math.max(1, Math.round((smoke * fx.intensity) / SMOKE_GROUPS));
    const smokeColor: Role[] = ownSmoke ? ['secondary', 'primary', 'primary'] : ['secondary', 'dark', 'dark'];
    for (let i = 0; i < SMOKE_GROUPS; i += 1) {
      const s = 0.16 + 0.51 * (i / (SMOKE_GROUPS - 1));
      const at = (0.06 + 0.82 * s) * PERIOD;
      fx.sprites({
        name: 'smoke',
        sprite: 'puff',
        at,
        count: perGroup,
        emit: 0.08,
        life: [0.34, 0.5],
        from: { shape: 'disc', at: burnPoint(s), r: 0.05 + spot * 0.045 },
        depthOffset: (p) => frontZ + 0.08 + (0.24 + p.r[3] * 0.85) * (0.45 + 0.55 * rise) * Math.sqrt(p.u),
        dir: Math.PI / 2 + 0.1,
        spread: 0.62,
        speed: calm ? [0.16, 0.42] : [0.28, 0.72],
        gravity: -0.85 * rise,
        drag: 1.1,
        wobble: calm ? undefined : { amp: 0.06, freq: 1.7 },
        size: [0.12, 0.19],
        sizeOver: flat ? keys([0, 0.4], [0.22, 1], [0.68, 0.74], [1, 0]) : keys([0, 0.3], [0.25, 1], [0.74, 0.72], [1, 0]),
        alphaOver: flat ? undefined : fade(0.14, 0.34),
        color: smokeColor,
        alpha: flat ? 1 : 0.62,
        glow: 0,
        close: { size: keys([0, 1], [0.34, 0], [1, 0]) },
      });
    }
  }

  // ---- 6. Warm light pulsing along the hull plate.
  fx.light({
    name: 'light',
    pos: [0, liftY],
    color: 'primary',
    intensity: (u) => (calm ? 0.78 : 0.45 + 0.55 * appear(u)) * (0.7 + 0.45 * heat),
    radius: halfW * 1.5 + 0.6,
    close: { alpha: fall(0.15, ease.out) },
  });

  fx.sound('hiss', { loop: true, volume: 0.24, pitch: 1.08 });
  fx.sound('fire', { loop: true, volume: 0.18, pitch: 0.92 });
  fx.sound('sparkle', { at: 0.42, volume: 0.2, pitch: 1.15 });
  fx.sound('sparkle', { at: 1.12, volume: 0.16, pitch: 1.25 });
  fx.sound('whoosh', { when: 'stop', volume: 0.22, pitch: 0.8 });
}

export default defineEffect({
  id: 'fire.hull-scorch-crawl',
  title: 'Glow crawling along ship scorch',
  category: 'fire',
  use: 'Place over a scorched ship hull while a smouldering ember crawls along the existing burn scar; stop it when the hull cools.',
  find: {
    en: [
      'glow crawling along ship scorch',
      'glow crawling along hull burn',
      'ember crawling along scorch',
      'smouldering hull burn',
      'ship hull scorch glow',
      'creeping ember on hull',
      'crawling burn seam',
    ],
    zh: ['沿船体焦痕爬行的火光', '船壳灼痕余烬', '焦痕上的游走火光', '船体烧伤微光'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.7],
  extent: 2.55,
  extentMax: 3.25,
  elemental: true,
  kind: 'pathpulse',
  objects: ['hullPlate'],
  params: {
    length: { default: 1.85, min: 1.45, max: 2.35, about: 'Half-width of the scorched hull plate and the burn path, in units.' },
    burn: { default: 1, min: 0.55, max: 1.5, about: 'Width and darkness of the existing charred burn band across the hull.' },
    trail: { default: 0.3, min: 0.16, max: 0.44, about: 'Length of the cooling ember wake trailing behind the crawling hot spot, as a share of the burn.' },
    spot: { default: 0.44, min: 0.28, max: 0.62, about: 'Radius of the glowing hot spot crawling along the burn, in units.' },
    sparks: { default: 18, min: 0, max: 36, about: 'Ember sparks shed along the burn each loop; 0 for none.' },
    smoke: { default: 6, min: 0, max: 16, about: 'Thin smoke puffs lifting off the smouldering hull each loop; 0 for none.' },
    rise: { default: 1, min: 0.35, max: 1.7, about: 'How strongly shed embers and smoke rise off the hull.' },
    heat: { default: 1, min: 0.55, max: 1.5, about: 'Brightness, glow and size of the ember, its wake and the light on the hull.' },
  },
  variants: {
    smoldering: {
      about: 'A slow, dim smoulder: a small ember crawls over a broad dark burn under thick smoke.',
      colors: ['#ff7a2a', '#8f2a12', '#ffb347', '#fff0b8'],
      speed: 0.72,
      params: { heat: 0.68, spot: 0.36, trail: 0.22, sparks: 10, smoke: 14, burn: 1.2 },
    },
    flareUp: {
      about: 'A fierce flare: a large white-hot ember races along the burn throwing a long wake and a shower of sparks.',
      colors: ['#ffc24a', '#ff4a1a', '#fff3a0', '#ffffff'],
      speed: 1.25,
      params: { heat: 1.45, spot: 0.58, trail: 0.42, sparks: 34, smoke: 2, rise: 1.45 },
    },
    bareHull: {
      about: 'Just the crawling ember, wake, sparks and smoke for a hull scorch your game already draws.',
      colors: ['#6ff2ff', '#2b58c8', '#ff9ff0', '#ffffff'],
      objects: false,
      params: { trail: 0.4, spot: 0.48, sparks: 26, heat: 1.15 },
    },
    ghostFire: {
      about: 'An eerie blue-violet spectral ember glides silently down a cold scorch with no smoke.',
      colors: ['#64d8ff', '#5a2be0', '#a8fff4', '#ffffff'],
      params: { heat: 1.25, spot: 0.46, trail: 0.36, sparks: 24, smoke: 0, rise: 1.3 },
    },
    wideScar: {
      about: 'A long, deeply charred hull section with a steady, measured crawl and sparse smoke.',
      params: { length: 2.25, burn: 1.45, trail: 0.34, spot: 0.42, heat: 1.05, sparks: 14, smoke: 8 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
