import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cuppedHands, fireflyGlow } from '../../shapes/cupped-hand-fireflies.ts';

/** Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.9;

type Control = 'glow' | 'fireflies' | 'blink' | 'spread' | 'rise' | 'cup' | 'leak' | 'shadow' | 'sway';

function make(fx: Fx<Control>, calm: boolean): void {
  const { glow, fireflies, blink, spread, rise, cup, leak, shadow, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  // Phases fixed per play, so two plays never pulse or swing in step.
  const ph0 = fx.rand.angle();
  const ph1 = fx.rand.angle();
  const ph2 = fx.rand.angle();
  const ph3 = fx.rand.angle();
  // Whole pulses per period so the loop closes, scaled by blink.
  const cycles = Math.max(1, Math.min(5, Math.round(0.8 + 1.6 * blink)));
  const amp = calm ? 0.28 : 0.55 + 0.45 * blink;
  // The swarm's collective light: a soft pulse with quicker flicker riding on top, 0.14..1.12.
  const flick = (u: number): number => {
    const raw = 0.62 + 0.24 * amp * Math.sin(TAU * cycles * u + ph0)
      + 0.11 * amp * Math.sin(TAU * 2 * cycles * u + ph1)
      + 0.07 * amp * Math.sin(TAU * 3 * cycles * u + ph2);
    return Math.min(1.12, Math.max(0.14, raw));
  };
  const shrink = keys([0, 1], [0.38, 0], [1, 0]);
  const swing = calm ? 0 : sway;

  // ---- 1. Light pool the fireflies throw on the ground under the hands (part: glow, ground).
  const glowScale = 0.55 + 0.45 * glow;
  const poolR = 1.55 * k * glowScale * (0.85 + 0.15 * shadow);
  fx.shape(fireflyGlow, {
    name: 'glow', space: 'ground', pos: [0, -0.55 * k], size: [poolR, poolR],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.42,
    p: { power: (u) => 0.42 + 0.5 * flick(u), rays: 10 },
    close: { size: shrink },
  });

  // ---- 2. The cupped-hand shadow thrown across the ground away from the hands (part: shadow, ground).
  const shadowY0 = -0.78 * k;
  const hhBase = 0.98 * k * (0.55 + 0.45 * shadow);
  const lenAt = (u: number): number => hhBase * (calm ? 1 : 0.88 + 0.2 * flick(u));
  fx.shape(cuppedHands, {
    name: 'shadow', space: 'ground',
    pos: (u) => [swing * 0.16 * k * Math.sin(TAU * u + ph3), shadowY0 - 0.909 * lenAt(u)],
    size: [1.30 * k, (u) => lenAt(u)],
    rot: (u) => Math.PI + swing * 0.08 * Math.sin(TAU * u + ph1),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { open: cup, leak, rim: (u) => 0.5 + 0.5 * flick(u), cast: 1 },
    close: { size: shrink },
  });

  // ---- 3. The fireflies' glow bloom behind the hands (part: glow).
  const haloR = 1.5 * k * glowScale;
  fx.shape(fireflyGlow, {
    name: 'glow', pos: [0, 0.28 * k], size: [haloR, haloR],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
    p: { power: (u) => 0.45 + 0.5 * flick(u), rays: 8 },
    close: { size: shrink },
  });

  // ---- 4. The cupped hands, silhouetted against the glow and rim-lit from the hollow (part: hands, object).
  fx.shape(cuppedHands, {
    name: 'hands',
    pos: (u) => [0, 0.30 * k + 0.018 * k * Math.sin(TAU * 2 * u + ph2)],
    size: [1.15 * k, 1.13 * k],
    rot: (u) => 0.022 * Math.sin(TAU * u + ph0) * (calm ? 0.3 : 1),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { open: cup, leak, rim: (u) => 0.55 + 0.45 * flick(u), cast: 0 },
    close: { size: shrink },
  });

  // ---- 5. Fireflies lifting out of the cup: glowing bodies in a 3D cloud (part: fireflies).
  const bornR = 0.42 * k * spread;
  const n = fireflies * fx.intensity;
  fx.field({
    name: 'fireflies', sprite: 'mote', rate: n, life: [0.75, 1.5],
    from3d: { shape: 'sphere', at: [0, 0.48 * k, 0], r: bornR },
    speed: [0.16 * k, 0.80 * k], gravity: -rise * 1.2 * k, drag: 1.1,
    flow: { strength: 0.16 * k, scale: 0.6 * k, scroll: 0.9 },
    size: [0.05 * k, 0.09 * k],
    sizeOver: keys([0, 0.5], [0.12, 1.15], [0.30, 1.0], [0.55, 0.85], [0.80, 0.55], [1, 0]),
    color: ['accent', 'core', 'core', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.08, 0.95], [0.30, 1], [0.74, 0.80], [1, 0]),
    glow: 0.95,
    close: { size: shrink },
  });
  // Soft accent auras around each firefly, only where the theme draws soft light.
  if (fx.look.edge > 0.2) {
    fx.field({
      name: 'fireflies', sprite: 'glow', rate: n, life: [0.75, 1.5],
      from3d: { shape: 'sphere', at: [0, 0.48 * k, 0], r: bornR },
      speed: [0.16 * k, 0.80 * k], gravity: -rise * 1.2 * k, drag: 1.1,
      flow: { strength: 0.16 * k, scale: 0.6 * k, scroll: 0.9 },
      size: [0.14 * k, 0.24 * k],
      sizeOver: keys([0, 0.6], [0.16, 1.2], [0.35, 1.0], [0.70, 0.7], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.10, 0.30], [0.30, 0.36], [0.70, 0.20], [1, 0]),
      glow: 1,
      close: { size: shrink },
    });
  }

  // ---- 6. Brighter flashes at the peak of each firefly's blink (part: fireflies).
  fx.field({
    name: 'fireflies', sprite: 'flare', rate: n * 0.5, life: [0.5, 1.0],
    from3d: { shape: 'sphere', at: [0, 0.52 * k, 0], r: bornR * 0.9 },
    speed: [0.14 * k, 0.65 * k], gravity: -rise * 1.15 * k, drag: 1.2,
    flow: { strength: 0.12 * k, scale: 0.5 * k, scroll: 1.1 },
    size: [0.06 * k, 0.10 * k],
    sizeOver: keys([0, 0.1], [0.12, 1.05], [0.26, 0.95], [0.48, 0.6], [1, 0]),
    color: ['accent', 'core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.06, 1], [0.22, 0.95], [0.5, 0.5], [1, 0]),
    glow: 1,
    close: { size: shrink },
  });

  // ---- 7. A real light for hosts with lighting, breathing with the swarm (part: glow).
  fx.light({
    name: 'glow', color: 'primary', pos: [0, 0.45 * k], radius: 2.1 * k * glowScale,
    intensity: (u) => (0.4 + 0.6 * flick(u)) * (0.45 + 0.55 * glow) * (calm ? 0.85 : 1),
    close: { alpha: shrink },
  });

  fx.sound('shimmer', { loop: true, volume: 0.24, pitch: 0.95 });
  fx.sound('sparkle', { when: 'stop', volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'shadow.cupped-hand-fireflies',
  title: 'Cupped-hand firefly shadow',
  category: 'shadow',
  use: 'Place where fireflies gather in a pair of cupped hands, so their warm light spills over the palms and casts a swaying hand shadow across the ground.',
  find: {
    en: ['fireflies lighting cupped hand shadow', 'cupped hands holding fireflies', 'hand shadow cast by fireflies', 'glowing fireflies in cupped palms', 'firefly glow hand silhouette'],
    zh: ['萤火虫照亮捧起的手掌影子', '双手捧着萤火虫', '萤火虫投下手掌剪影', '手心里的萤火虫光影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  extentMax: 2.7,
  elemental: true,
  kind: 'shadow',
  objects: ['hands'],
  params: {
    glow: { default: 1, min: 0.5, max: 1.6, about: "Brightness and spread of the fireflies' glow behind the hands and across the ground." },
    fireflies: { default: 20, min: 6, max: 36, about: 'How many fireflies drift up out of the cupped hands.' },
    blink: { default: 1, min: 0.4, max: 2, about: "How quickly the swarm's light pulses; higher values flicker more often and more strongly." },
    spread: { default: 0.68, min: 0.4, max: 1, about: 'Radius of the cloud the fireflies are born in inside the cupped palms.' },
    rise: { default: 0.5, min: 0.3, max: 0.9, about: 'How strongly the fireflies drift upward out of the cup.' },
    cup: { default: 0.6, min: 0.3, max: 1, about: 'How open the cupped hands are; larger values spread the fingers apart.' },
    leak: { default: 0.6, min: 0.2, max: 1, about: 'Width of the seam between the palms that lets the firefly light through.' },
    shadow: { default: 1, min: 0.5, max: 1.4, about: 'Length of the cupped-hand shadow thrown across the ground away from the hands.' },
    sway: { default: 0.6, min: 0.2, max: 1, about: 'How far the cast shadow swings and slides as the firefly light flickers.' },
  },
  variants: {
    moonlit: {
      about: 'Cool blue-white fireflies throw a long, slow shadow over the ground.',
      colors: ['#7fdcff', '#2a3f8c', '#c8f5ff', '#f6fdff'],
      speed: 0.8,
      params: { spread: 0.92, rise: 0.72, shadow: 1.28, glow: 1.15, blink: 0.5, sway: 0.75 },
    },
    emberSwarm: {
      about: 'A dense, bright swarm of amber fireflies throws a short bold shadow across a hot pool of light.',
      colors: ['#ffb347', '#7a2410', '#ff7a3d', '#fff3c4'],
      params: { fireflies: 34, glow: 1.45, blink: 1.7, shadow: 0.62, spread: 0.58, cup: 0.76, leak: 0.85 },
    },
    longShade: {
      about: 'A dimmer, small swarm stretches the cupped-hand shadow far across the ground.',
      speed: 0.8,
      params: { glow: 0.62, fireflies: 10, shadow: 1.38, sway: 1, blink: 0.5, rise: 0.4, spread: 0.5 },
    },
    tinyCup: {
      about: 'Small close-cupped hands with a quick spark of a few fireflies suit a decorative spot.',
      scale: 0.72,
      speed: 1.25,
      colors: ['#ffe066', '#8a4b1a', '#fff2a8', '#ffffff'],
      params: { cup: 0.34, leak: 0.36, fireflies: 12, blink: 1.6, shadow: 0.8, glow: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
