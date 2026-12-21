import { bump, clamp01, defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'speed' | 'wakeLength' | 'spread' | 'sparkDensity' | 'fadeTime' | 'ribbonWidth' | 'bowGlow' | 'ripple';

/** Three seconds: a whole number of drawings at 12 and 15 a second, so the stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.7;
// How far across the boat's line the wake arms start, in units.
const BEAM = 0.12;

/**
 * Both versions share one builder; `calm` is the reduced-motion one: the wake holds its shape and does not ripple.
 * The boat points along +x with its bow at the origin, and the wake streams back along -x, so the effect is drawn in
 * the boat's own frame. The game moves the effect with the boat and sets the live number `speed` (0 to 1).
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const speed = (): number => clamp01(fx.input('speed', fx.p.speed));
  // How long the lit wake is at the speed the hull has now: a crawling boat leaves a short one.
  const reach = (): number => fx.p.wakeLength * (0.45 + 0.55 * speed());
  const ripple = calm ? 0 : fx.p.ripple;
  const long = fx.p.wakeLength;
  const life = fx.p.fadeTime;
  const shut = { size: keys([0, 1], [0.55, 0]) };
  const shutRibbon = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.6, 0]) };

  // The wake: two arms of a V trailing from the bow, hot at the bow and cooling to a deep blue at the stern. Each
  // arm ripples along its length, the ripples running astern.
  for (const side of [1, -1]) {
    fx.ribbon({
      name: 'wake', close: shutRibbon,
      path: (s, u) => {
        const x = -reach() * (1 - s);
        return [x, side * (BEAM + fx.p.spread * -x) + ripple * 0.05 * (1 - s) * Math.sin(TAU * (3 * s + 2 * u))];
      },
      width: () => fx.p.ribbonWidth * (0.55 + 0.9 * speed()),
      alpha: () => 0.55 + 0.45 * speed(),
      color: ['secondary', 'accent', 'primary', 'core'], glow: 0.9, segments: 28,
    });
  }
  // The churned water straight behind the hull: a broader, dimmer band along the middle that is lit by the sparks.
  fx.ribbon({
    name: 'wash', close: shutRibbon,
    path: (s, u) => [-reach() * 0.8 * (1 - s), ripple * 0.06 * (1 - s) * Math.sin(TAU * (2 * s + u))],
    width: () => fx.p.ribbonWidth * (1.4 + 1.6 * speed()),
    alpha: () => 0.3 + 0.35 * speed(),
    color: ['secondary', 'accent', 'primary'], glow: 0.8, segments: 20,
  });

  // The bow: a bright knot of light where the hull parts the water, swelling with speed.
  const knot = 0.55 * fx.p.bowGlow;
  const flat = fx.look.solid > 0;
  // A soft pool of light round the bow on glowing styles; flat styles have no soft paint, so they get the disc alone.
  if (!flat) {
    fx.shape(glow, {
      name: 'bow', size: () => 1.3 * knot * (0.7 + 0.8 * speed()), color: 'primary', color2: 'core', glow: 1, alpha: 0.7, p: { power: 1.8 }, close: shut,
    });
  }
  fx.shape(disc, {
    name: 'bow', size: () => (flat ? 0.6 : 0.3) * knot * (0.7 + 0.6 * speed()), color: 'primary', color2: 'core', glow: 0.8,
    p: { radius: 0.8, hole: -1, bloom: 0 }, close: shut,
  });
  fx.light({ name: 'bow', color: 'primary', intensity: () => 0.4 + 1.0 * speed(), radius: 2.5 * fx.p.bowGlow });

  // Plankton that flash as the water is disturbed, along both arms and the wash. They drift astern with the water,
  // flare and go out. Speed thins them out live: the slower the hull, the fewer of them show, and none show past the
  // lit part of the wake.
  const gate = (p: Particle): void => {
    if (p.r[0] > 0.12 + 0.95 * speed() || -p.x > reach() + 0.3) {
      p.size = 0;
      p.alpha = 0;
    }
  };
  const flash = (name: 'port' | 'starboard' | 'centre'): void => {
    const side = name === 'port' ? 1 : -1;
    const x1 = -long;
    const origin = name === 'centre'
      ? { shape: 'line' as const, from: [-0.2, -0.1] as [number, number], to: [-long * 0.8, 0.1] as [number, number] }
      : { shape: 'line' as const, from: [-0.1, side * (BEAM + fx.p.spread * 0.1)] as [number, number], to: [x1, side * (BEAM + fx.p.spread * long)] as [number, number] };
    fx.sprites({
      name: 'sparks', sprite: 'flare', rate: fx.p.sparkDensity * (name === 'centre' ? 0.2 : 0.4) * fx.intensity, life: [0.45 * life, life],
      from: origin, dir: Math.PI, spread: 0.8, speed: [0.4, 1.2], drag: 0.6,
      size: [0.08, 0.16], sizeOver: bump(0.3), alphaOver: bump(0.35), spin: calm ? 0 : [-2, 2],
      color: ['core', 'accent', 'primary'], glow: 1, each: gate, close: { size: fall(0, (e) => Math.min(1, e * 3)) },
    });
  };
  flash('port');
  flash('starboard');
  flash('centre');
  // Fine blue specks, a denser, smaller second sort of plankton, in the main colour.
  fx.sprites({
    name: 'sparks', sprite: 'mote', rate: fx.p.sparkDensity * 0.8 * fx.intensity * k, life: [0.5 * life, life],
    from: { shape: 'line', from: [-0.1, -BEAM], to: [-long, BEAM] }, dir: Math.PI, spread: 1.6, speed: [0.3, 1], drag: 0.6,
    size: [0.04, 0.08], sizeOver: bump(0.3), alphaOver: bump(0.4), color: ['primary', 'secondary'], glow: 1, each: gate,
    close: { size: fall(0, (e) => Math.min(1, e * 3)) },
  });

  fx.sound('whoosh', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.bioluminescence',
  title: 'Bow wake glow',
  category: 'earth',
  kind: 'trail',
  objects: ['bow'],
  use: 'A boat or swimmer pushes through dark water and sets off a cold ribbon of living light. Play it at the bow, pointing along +x, move it with the boat and set the live number "speed" (0 to 1) with handle.set.',
  find: {
    en: ['bioluminescence', 'glowing wake', 'boat wake', 'bow wave', 'plankton glow', 'glowing water', 'night sea', 'light trail on water', 'swimming glow'],
    zh: ['生物发光', '夜光海', '船尾波', '发光水痕', '荧光浮游生物', '蓝眼泪'],
  },
  events: ['ambient.fireflies'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  elemental: true,
  extent: 2.2,
  center: [-1.3, 0],
  extentMax: 3.8,
  source: 'bioluminescence/bow-wake-blaze',
  params: {
    speed: { default: 0.75, min: 0.2, max: 1, about: 'Hull speed from 0 to 1 when the game sets none with handle.set("speed", n); it brightens, lengthens and thickens the wake.' },
    wakeLength: { default: 3.2, min: 1.5, max: 4.5, about: 'Length of the wake behind the bow at full speed, in units.' },
    spread: { default: 0.45, min: 0.15, max: 0.7, about: 'How wide the V of the wake opens: 0.15 is a narrow channel, 0.7 a broad fan.' },
    sparkDensity: { default: 34, min: 0, max: 60, about: 'Plankton flashes per second along the wake; 0 for none.' },
    fadeTime: { default: 1, min: 0.5, max: 2, about: 'How long each flash takes to die away, as a share of the usual second: longer leaves a lingering glitter astern.' },
    ribbonWidth: { default: 0.22, min: 0.08, max: 0.5, about: 'Thickness of the glowing wake lines, in units.' },
    bowGlow: { default: 1, min: 0.4, max: 2, about: 'Size of the bright knot of light at the bow.' },
    ripple: { default: 0.5, min: 0, max: 1.5, about: 'How much the wake waves from side to side as it runs astern; 0 is smooth.' },
  },
  variants: {
    abyss: {
      about: 'A deep, cold cyan glow for a night sea, with a long, lingering wake.',
      colors: ['#1fa8ff', '#0b4fd6', '#b8f4ff'], params: { fadeTime: 1.6, wakeLength: 4, sparkDensity: 40 },
    },
    jade: {
      about: 'A green plankton glow with a tight wake and plenty of flickering flashes, for a warm lagoon.',
      colors: ['#4dffb0', '#0f9d6b', '#e6ffd8'], params: { spread: 0.25, sparkDensity: 50, ribbonWidth: 0.14 },
    },
    skiff: {
      about: 'A small boat or a swimmer: a short, narrow wake with a small knot of light and a few flashes.',
      params: { wakeLength: 1.8, ribbonWidth: 0.12, bowGlow: 0.6, sparkDensity: 12, spread: 0.3 },
    },
    liner: {
      about: 'A big ship: a wide, thick wake with a blazing bow and a long fan of lit water.',
      params: { wakeLength: 4.4, ribbonWidth: 0.42, bowGlow: 1.8, spread: 0.65, ripple: 1.2, sparkDensity: 55 }, volume: 1.3,
    },
    afterglow: {
      about: 'A soft blue wake trails behind the bow, with a few pale flecks that linger as the light fades.',
      colors: ['#83c8de', '#1a2950', '#5284ac'], speed: 0.58, intensity: 0.65,
      params: { speed: 0.6, wakeLength: 4.4, spread: 0.15, sparkDensity: 18, fadeTime: 2, ribbonWidth: 0.49, bowGlow: 0.65, ripple: 0.18 },
    },
    frostWake: {
      about: 'A blue ship wake spreads into two bands of white frost with ice flecks trailing astern.',
      colors: ['#4897bb', '#ffffff', '#f4ffff', '#174462'], glow: 0, speed: 0.55,
      params: { speed: 0.92, wakeLength: 3.2, spread: 0.32, ribbonWidth: 0.49, ripple: 0.24, bowGlow: 0.4, sparkDensity: 55, fadeTime: 1.9 },
      parts: { sparks: { colors: ['#f8ffff', '#c6f3ff', '#ffffff', '#c1eeff'], size: 1.12 } },
    },
    still: {
      about: 'A calm, drifting glow with a smooth wake and no flashes, for a quiet night scene.',
      params: { ripple: 0, sparkDensity: 0, speed: 0.4 }, parts: { sparks: { off: true } }, volume: 0.5,
    },
    handSweep: {
      about: 'Dense underwater sparks drift off a short, narrow sweep of water, with no broad wake behind them.',
      colors: ['#3dffd2', '#0c74ff', '#edffff'], density: 1.15, glow: 1.1,
      params: { speed: 0.95, wakeLength: 1.5, spread: 0.15, sparkDensity: 60, fadeTime: 1.4, ribbonWidth: 0.08, bowGlow: 0.4, ripple: 0 },
      parts: { wake: { off: true }, wash: { size: 0.65 }, sparks: { colors: ['#eaffff', '#66ffe4', '#2fb8ff'], size: 1 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
