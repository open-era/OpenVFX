import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { twinStar } from '../../shapes/twin-star.ts';

type Param = 'span' | 'starSize' | 'gasCount' | 'swirl' | 'inwardPull' | 'cloud' | 'tilt' | 'wake' | 'rays';

/** Shared builder: the reduced-motion build calms the spin and drops the mutual orbit to one turn per loop. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, starSize, gasCount, swirl, inwardPull, cloud, tilt, wake, rays } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const ySquash = 1 - 0.78 * tilt;
  const turns = calm ? 1 : 2;
  const spinRate = swirl * (calm ? 0.45 : 1);
  const seed = fx.rand.next() * TAU;
  const armSeed = fx.rand.next() * TAU;
  const seedB = fx.rand.next() * TAU;
  const seedC = fx.rand.next() * TAU;

  // Mutual orbit: the two stars circle the barycentre together on a gently breathing spiral, both ploughing
  // through the gas cloud. Integer turns per loop keep the orbit seamless.
  const orbitAngle = (u: number): number => seed + TAU * turns * u;
  const orbitRadius = (u: number): number => span * k * (1 + 0.06 * Math.cos(TAU * u));
  const orbitPos = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a) * ySquash];

  const closeShape = { size: keys([0, 1], [0.3, 0], [1, 0]) };
  const closeRibbon = { size: keys([0, 1], [0.3, 0], [1, 0]), alpha: keys([0, 1], [0.3, 0], [1, 0]) };
  const closeField = { size: keys([0, 1], [0.3, 0], [1, 0]) };

  // ---- 1. Swirling gas cloud: an upright 3D volume whose billow fallback carries the swirl in 2D hosts.
  // It breathes open and tears apart each loop, fading out at the seam so the loop closes cleanly.
  const cloudR = span * 1.25 * cloud * k;
  const breath = (u: number): number => 0.92 + 0.08 * Math.cos(TAU * u);
  fx.volume({
    name: 'gasCloud', material: 'fire', fallback: billow,
    pos: [0, 0],
    size: [u => cloudR * breath(u), u => cloudR * 0.82 * breath(u)],
    thickness: 0.9,
    density: 1,
    turbulence: 0.65 + 0.4 * inwardPull,
    flow: 0.4 + 0.14 * spinRate,
    alpha: keys([0, 0], [0.07, 1], [0.92, 1], [1, 0]),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.35,
    p: {
      age: keys([0, 0], [0.85, 0.55], [1, 0.9]),
      light: u => 2.1 + 0.5 * Math.cos(TAU * u + seedB),
      relief: 1,
    },
    close: closeShape,
  });

  // ---- 2. Gas motes spiralling in through the 3D cloud: a from3d ball where each mote orbits at its own rate,
  // pulls inward over its life and is stirred out of plane by curl eddies (flow.z).
  const swirlR = span * 1.12 * cloud * k;
  const pullPow = 1 + 1.2 * inwardPull;
  fx.field({
    name: 'gasSwirl', sprite: 'mote',
    rate: gasCount * fx.intensity,
    life: [1.4, 2.0],
    from3d: { shape: 'sphere', at: [0, 0, 0], r: swirlR },
    speed: [0, 0],
    orbit: [spinRate * 0.55, spinRate * 1.35],
    pull: { to: [0, 0], over: u => Math.pow(Math.max(0, u), pullPow) },
    flow: { strength: 0.09 * swirlR * (0.4 + 0.6 * inwardPull), scale: 0.6 * swirlR, scroll: 0.7 + 0.35 * spinRate, z: 0.15 },
    dragZ: 1.0,
    size: [0.032 * k, 0.08 * k],
    aspect: [1.0, 1.7],
    spin: [-0.9, 0.9],
    sizeOver: keys([0, 0.5], [0.14, 0.95], [0.6, 0.8], [0.88, 0.25], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.85], [0.7, 0.72], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    glow: 0.7,
    close: closeField,
  });

  // ---- 3. Spiral gas arms winding out through the cloud, rotating once per loop so every arm closes.
  const armR = span * 1.18 * cloud * k;
  const armWidth = armR * 0.32;
  const armCount = 3;
  const wind = 0.5 + 0.55 * inwardPull;
  for (let i = 0; i < armCount; i++) {
    const base = armSeed + (i / armCount) * TAU;
    fx.ribbon({
      name: 'gasArms',
      path: (s, u) => {
        const a = base + TAU * u + TAU * wind * s + 0.12 * Math.sin(TAU * 2 * u + i);
        const rr = armR * (0.16 + 0.84 * Math.pow(s, 0.85));
        return [rr * Math.cos(a), rr * Math.sin(a) * ySquash];
      },
      width: armWidth,
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.65),
      color: ['primary', 'secondary', 'accent', 'primary'],
      alpha: flat ? 1 : 0.5,
      glow: 0.44,
      segments: 56,
      close: closeRibbon,
    });
  }

  // ---- 4. Gas wakes dragged behind each star as it spirals through the cloud: a ribbon riding each orbit.
  const lag = wake;
  const addWake = (side: number, width: number, twist: number): void => {
    fx.ribbon({
      name: 'gasWakes',
      path: (s, u) => {
        const a = orbitAngle(u) + side - lag * (1 - s);
        const r = orbitRadius(u) * (1 + 0.14 * (1 - s));
        return [r * Math.cos(a), r * Math.sin(a) * ySquash];
      },
      width: u => width * (0.85 + 0.15 * Math.cos(TAU * 2 * u + twist)),
      taper: s => Math.pow(s, 0.55) * (0.75 + 0.25 * Math.sin(Math.PI * s)),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.58,
      glow: 0.6,
      segments: 30,
      close: closeRibbon,
    });
  };
  addWake(0, starSize * 1.25 * k, seedB);
  addWake(Math.PI, starSize * 0.95 * k, seedC);

  // ---- 5. The twin stars themselves: shapes riding the spiral path, so they stay on the orbit.
  fx.shape(twinStar, {
    name: 'largeStar',
    pos: u => orbitPos(orbitRadius(u), orbitAngle(u)),
    size: u => 2 * starSize * k * (1 + 0.04 * Math.cos(TAU * u + seedC)),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.5,
    p: { phase: seed, rays, glow: 0.65 },
    close: closeShape,
  });
  fx.shape(twinStar, {
    name: 'smallStar',
    pos: u => orbitPos(orbitRadius(u) * 0.64, orbitAngle(u) + Math.PI),
    size: u => 2 * starSize * 0.66 * k * (1 + 0.05 * Math.cos(TAU * 2 * u + seedB)),
    color: 'core', color2: 'accent', color3: 'secondary',
    glow: 0.58,
    p: { phase: seed + 2.1, rays: rays * 0.82, glow: 0.7 },
    close: closeShape,
  });

  // ---- 6. Starlight for hosts that light their scene, breathing with the orbit.
  fx.light({
    name: 'starlight', color: 'accent',
    radius: (span + 1.5) * 1.1 * k,
    intensity: u => fx.intensity * (0.5 + 0.2 * Math.cos(TAU * 2 * u + seedB)),
    close: { alpha: keys([0, 1], [0.4, 0], [1, 0]) },
  });

  // ---- 7. Sound.
  fx.sound('hum', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'cosmic.twin-stars-in-gas',
  category: 'cosmic',
  title: 'Twin stars in gas',
  use: 'Place at the centre of a swirling gas cloud or nebula where two stars circle each other and plough spiral wakes through the gas.',
  find: {
    en: ['twin stars spiraling through gas', 'binary stars in a gas cloud', 'two stars orbiting in nebula', 'binary star swirl', 'twin suns in swirling gas', 'star pair spiralling through gas'],
    zh: ['双星在气体中螺旋', '两颗恒星在星云中旋转', '双星旋绕气体', '双子星旋涡', '气体中的双星'],
  },
  events: ['portal.open'],
  elemental: true,
  timing: 'loop',
  duration: 4,
  release: 0.7,
  attack: 0.15,
  extent: 1.85,
  extentMax: 2.4,
  kind: 'vortex',
  objects: ['largeStar', 'smallStar'],
  params: {
    span: { default: 1.05, min: 0.85, max: 1.28, about: 'Orbital radius of the larger star in units.' },
    starSize: { default: 0.34, min: 0.25, max: 0.45, about: 'Radius of the larger star; the smaller star is a little over half as wide.' },
    gasCount: { default: 180, min: 90, max: 320, about: 'Gas motes born per second in the swirling cloud.' },
    swirl: { default: 1.7, min: 0.9, max: 3.0, about: 'Angular speed of the gas swirl in radians per second.' },
    inwardPull: { default: 0.8, min: 0.25, max: 1.2, about: 'How quickly the swirling gas spirals in toward the binary and how tightly the arms wind.' },
    cloud: { default: 1.0, min: 0.72, max: 1.25, about: 'Scale of the gas cloud, volume and spiral arms around the stars.' },
    tilt: { default: 0.45, min: 0.12, max: 0.82, about: 'How flat the orbital ellipse is drawn, squashing the orbit vertically.' },
    wake: { default: 1.25, min: 0.5, max: 1.7, about: 'Angular length of the gas wake dragged behind each star, in radians.' },
    rays: { default: 0.82, min: 0.35, max: 1.0, about: 'Reach of the stars\' coronas and diffraction spikes.' },
  },
  variants: {
    tightBinary: {
      about: 'A close, fast pair spinning in a small compact swirl of gas.',
      colors: ['#ffd27a', '#b24a6a', '#7fd8ff', '#fff6e0'],
      params: { span: 0.88, starSize: 0.31, cloud: 0.8, swirl: 2.6, gasCount: 240 },
    },
    nebulaGiant: {
      about: 'A wide, slow pair ploughing through a huge dense cloud with long wakes.',
      colors: ['#ff9b5c', '#7b2e5e', '#ffd76b', '#fff0d0'],
      params: { span: 1.24, starSize: 0.42, cloud: 1.24, swirl: 1.05, gasCount: 300, wake: 1.5 },
      speed: 0.8,
    },
    frostWhirl: {
      about: 'Cool blue twins spiralling tightly through a bright icy whirl of gas.',
      colors: ['#bfe9ff', '#3568d8', '#9f7bff', '#f4fbff'],
      params: { swirl: 2.8, inwardPull: 1.15, wake: 0.6, rays: 0.95, gasCount: 260 },
    },
    amberEmber: {
      about: 'Warm orange embers sweep long glowing wakes around a tight bright pair.',
      colors: ['#ff8a3c', '#a3232e', '#ffd766', '#fff2cf'],
      params: { starSize: 0.43, rays: 1, wake: 1.6, inwardPull: 1.1, tilt: 0.24, swirl: 1.4 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
