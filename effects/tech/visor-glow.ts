import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Knob = 'span' | 'wrap' | 'thickness' | 'feather' | 'halo' | 'pulse' | 'motes' | 'buoyancy';

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'tech.visor-glow',
  title: 'Visor glow',
  category: 'tech',
  use: 'Place at eye height on a helmet or visor when a narrow light strip powers on and breathes, its feathered ends fading softly on both sides.',
  find: {
    en: ['visor glow with feathered ends', 'glowing visor slit', 'feathered visor light strip', 'helmet visor glow', 'narrow eye slit light'],
    zh: ['面罩发光带羽化两端', '护目镜发光条', '头盔面罩光带', '两端渐隐的狭长光', '科幻护目镜光'],
  },
  events: ['buff.attack', 'charge.gather', 'invincible'],
  timing: 'sustained',
  duration: 2,
  attack: 0.3,
  release: 0.45,
  extent: 1.4,
  extentMax: 1.85,
  kind: 'glow',
  objects: [],
  params: {
    span: { default: 1.05, min: 0.7, max: 1.45, about: 'Half-length of the visor light in units.' },
    wrap: { default: 0.34, min: 0.08, max: 0.7, about: 'How far the visor ends wrap back in depth and lift upward.' },
    thickness: { default: 0.16, min: 0.08, max: 0.3, about: 'Height of the light band at its middle.' },
    feather: { default: 0.3, min: 0.1, max: 0.5, about: 'Share of each end that feathers softly away to nothing.' },
    halo: { default: 1, min: 0.35, max: 1.8, about: 'Width of the soft outer halo against the band.' },
    pulse: { default: 0.16, min: 0, max: 0.4, about: 'Breathing depth of the glow; 0 leaves a steady light.' },
    motes: { default: 14, min: 0, max: 34, about: 'Drifting motes shed into the air per second; 0 for none.' },
    buoyancy: { default: 0.45, min: 0.1, max: 1.1, about: 'Upward pull on the shed motes.' },
  },
  variants: {
    alert: {
      about: 'A hot red-orange warning slit, thicker and wider with extra shed sparks.',
      colors: ['#ff5a3c', '#c81e3a', '#ffe6b8'],
      params: { span: 1.3, wrap: 0.5, thickness: 0.23, halo: 1.35, feather: 0.36, pulse: 0.3, motes: 28, buoyancy: 0.7 },
    },
    narrow: {
      about: 'A slim, short calibration line glowing quietly with almost no breathing.',
      params: { span: 0.88, wrap: 0.2, thickness: 0.13, halo: 0.9, feather: 0.2, pulse: 0.04, motes: 6, buoyancy: 0.25 },
    },
    wide: {
      about: 'A broad wrap-around visor bar with a generous halo and a full feather at both ends.',
      params: { span: 1.42, wrap: 0.66, thickness: 0.26, halo: 1.65, feather: 0.47, pulse: 0.24, motes: 30, buoyancy: 0.9 },
    },
  },
  build(fx) {
    const { span, wrap, thickness, feather, halo, pulse, motes, buoyancy } = fx.p as Record<Knob, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const light = fx.look.backdrop === 'light';
    const add = flat || light ? 0 : 1;
    const S = span * k;
    const T = thickness * k;
    const H = halo;
    const phase = fx.rand.range(0, TAU);
    const lean = fx.rand.range(0.9, 1.1);

    // The strip wraps the front of the visor in space: a shallow circular arc that recedes in z toward both ends
    // and lifts slightly, so the 2D silhouette is a gentle curve and the 3D view turns in depth.
    const lift = S * wrap * 0.22 * lean;
    const back = S * wrap;
    const radius = (S * S + back * back) / (2 * Math.max(0.001, back));
    const path = (s: number): Vec3 => {
      const u = 2 * s - 1;
      const x = S * u;
      const z = Math.sqrt(Math.max(0, radius * radius - x * x)) - radius;
      return [x, lift * u * u, z];
    };

    // Feather both ends: width falls smoothly to zero over `feather` of the band at each side.
    const featherAt = (s: number): number => smooth(Math.min(s, 1 - s) / Math.max(0.05, feather));
    const breathe = (u: number): number => 1 + (calm ? pulse * 0.14 : pulse * 0.26) * Math.sin(TAU * u + phase);
    const closeBand = { size: keys([0, 1], [0.5, 0.9], [0.8, 0], [1, 0]), alpha: keys([0, 1], [0.45, 1], [0.8, 0], [1, 0]) };

    // Opening flare: the strip ignites at its centre once, then holds.
    fx.shape(burst, {
      name: 'visorGlow', loop: false, dur: 0.5, pos: [0, 0, 0.03],
      size: u => (T * 2.2 + 0.14) * (0.25 + 0.9 * ease.outCubic(Math.min(1, u * 2))) * Math.max(0, 1 - u * u),
      rot: u => phase + TAU * 0.5 * u,
      color: 'core', color2: 'primary', glow: add * 0.9,
      alpha: flat ? 1 : fall(0.18, ease.out),
      p: { spikes: 6, inner: 0.25, sharp: 1.8, jitter: 0.2 },
    });

    // Wide soft halo around the whole strip.
    fx.ribbon({
      name: 'visorGlow', path, segments: 32,
      width: u => T * (flat ? 1.6 : 2.3) * H * breathe(u),
      taper: s => Math.pow(featherAt(s), 0.85),
      color: 'secondary',
      alpha: flat ? 1 : 0.42,
      glow: add * 0.55,
      close: closeBand,
    });

    // The main light band: hot core colour through the middle, feathering out through primary to secondary.
    fx.ribbon({
      name: 'visorGlow', path, segments: 32,
      width: u => T * breathe(u),
      taper: featherAt,
      color: ['secondary', 'primary', 'core', 'core', 'primary', 'secondary'],
      alpha: 1,
      glow: add * 0.85,
      close: closeBand,
    });

    // A thin white-hot filament along the spine of the band.
    fx.ribbon({
      name: 'visorGlow', path, segments: 32,
      width: u => T * 0.36 * breathe(u),
      taper: s => Math.pow(featherAt(s), 1.6),
      color: ['primary', 'core', 'core', 'primary'],
      alpha: 1,
      glow: add,
      close: closeBand,
    });

    // A soft bloom hugging the middle of the strip in the soft themes only.
    if (soft) {
      fx.shape(glow, {
        name: 'visorGlow', pos: [0, 0, 0.02],
        size: [S * 0.8, T * (1.5 + 0.9 * H)],
        color: 'primary', color2: 'core', glow: 0.7,
        alpha: u => 0.34 + 0.12 * Math.sin(TAU * u + phase),
        close: { alpha: keys([0, 1], [0.6, 1], [0.85, 0], [1, 0]) },
      });
    }

    // Soft glowing caps on the two feathered tips, placed at the real arc ends in space, softening both ends.
    // Flat themes get a small crisp star so the tip stays in the style.
    for (const side of [-1, 1]) {
      const tip = path(side < 0 ? 0 : 1);
      const pulseTip = (u: number): number => 0.8 + 0.2 * Math.sin(TAU * u + phase + (side < 0 ? 0 : 1.7));
      const closeTip = { size: keys([0, 1], [0.55, 0.9], [0.85, 0], [1, 0]) };
      if (soft) {
        fx.shape(glow, {
          name: 'endGlints', at: 0.06, pos: [tip[0], tip[1], tip[2] + 0.02],
          size: u => (T * 1.25 + 0.08) * pulseTip(u),
          color: 'core', color2: 'primary',
          alpha: u => 0.62 + 0.3 * Math.sin(TAU * u + phase + (side < 0 ? 0 : 1.7)),
          glow: add * 0.9, p: { power: 2.3 },
          close: { ...closeTip, alpha: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) },
        });
      } else {
        fx.shape(burst, {
          name: 'endGlints', at: 0.06, pos: [tip[0], tip[1], tip[2] + 0.02],
          size: u => (T * 0.66 + 0.04) * pulseTip(u),
          rot: u => phase + (calm ? 0 : TAU * 0.25 * u) * side,
          color: 'core', color2: 'primary',
          p: { spikes: 4, inner: 0.34, sharp: 1.5, jitter: 0 },
          close: closeTip,
        });
      }
    }

    // Fine motes shed from the strip into the air around it, rising on a real buoyant gravity.
    fx.field({
      name: 'visorMotes', sprite: 'mote', rate: motes * fx.intensity * (flat ? 0.45 : 1), life: [0.5, 1],
      from: { shape: 'box', w: S * 1.75, h: T * 0.5, at: [0, T * 1.5] },
      from3d: { shape: 'box', at: [0, T * 1.5 + lift * 0.1, -back * 0.4], w: S * 1.75, h: T * 0.5, d: back * 0.8 + T },
      dir: Math.PI / 2, spread: 1.1, speed: [0.12, 0.4],
      gravity: -buoyancy * 1.5, drag: 0.9, dragZ: 0.9,
      flow: { strength: 0.06, scale: 0.45, scroll: 0.5, z: 0.06 },
      size: [0.02, 0.05], sizeOver: fall(0.35),
      alphaOver: fade(0.12, 0.45),
      color: ['core', 'primary', 'secondary'], glow: add * 0.8,
      close: { size: keys([0, 1], [0.4, 1], [0.75, 0]) },
    });

    // A soft light from the strip on hosts that light the scene.
    fx.light({
      name: 'visorGlow', color: 'primary', pos: [0, 0, 0.1],
      radius: 2.4 * Math.sqrt(S / 1.05),
      intensity: u => (0.85 + 0.4 * pulse * Math.sin(TAU * u + phase)) * Math.sqrt(S / 1.05),
      close: { alpha: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) },
    });

    fx.sound('hum', { loop: true, volume: 0.4, pitch: 1.12 });
    fx.sound('charge', { at: 0, volume: 0.22, pitch: 1.35 });
    fx.sound('pop', { when: 'stop', volume: 0.3, pitch: 1.2 });
  },
});
