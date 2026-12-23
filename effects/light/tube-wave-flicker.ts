import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tubeDischarge, tubeGlass } from '../../shapes/tube-wave-flicker.ts';

type Controls = 'length' | 'radius' | 'speed' | 'wake' | 'bands' | 'flicker' | 'collar';

function tube(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { length, radius, speed, wake, bands, flicker, collar } = fx.p as Record<Controls, number>;
    const power = Math.sqrt(fx.intensity);
    const halfLen = length * 0.5;
    const rTube = radius * power;
    const size: [number, number] = [length * 0.62, radius * 2.5 * power];
    const close = { size: keys([0, 1], [0.18, 0.94], [0.65, 0.12], [0.82, 0]) };
    const ribbonClose = { size: keys([0, 1], [0.1, 0]), alpha: keys([0, 1], [0.09, 1], [0.1, 0]) };
    const seed = fx.rand.next();
    const passes = calm ? 1 : Math.round(speed);
    const tail = calm ? 1.15 : wake;
    const bandCount = calm ? 1 : Math.round(bands);
    const soft = fx.look.edge > 0.2;
    // Leave room for the entire wake to exit before a fresh front enters the sleeve.
    const head = (u: number) => {
      const cycle = (u * passes + seed * 0.09) % 1;
      return -1.25 + (2.52 + tail) * cycle;
    };
    const wave = {
      head, tail, bands: bandCount, ripple: calm ? 0.08 : flicker,
      phase: (u: number) => seed + (calm ? 0 : 0.14 * Math.sin(2 * Math.PI * passes * u)),
    };
    const termProfile = (sgn: 1 | -1): [number, number][] => {
      const x0 = 0.97 * halfLen;
      const cLen = collar * halfLen;
      const pts: [number, number][] = [
        [1.26 * rTube, x0],
        [1.26 * rTube, x0 + 0.22 * cLen],
        [1.03 * rTube, x0 + 0.32 * cLen],
        [1.03 * rTube, x0 + cLen],
        [0.42 * rTube, x0 + cLen],
        [0.42 * rTube, x0 + 1.31 * cLen],
      ];
      return sgn > 0 ? pts : pts.slice().reverse().map(([r, h]) => [r, -h] as [number, number]);
    };
    const collarW = Math.max(0.03, collar * halfLen * 0.22);
    const collarProfile: [number, number][] = [[1.3 * rTube, -collarW * 0.5], [1.3 * rTube, collarW * 0.5]];
    fx.shape(tubeDischarge, {
      name: 'spill', facing: 'upright', pos: [0, 0, 0], size, close, color: 'primary', color2: 'accent', glow: 0.85,
      alpha: fx.look.solid > 0 ? 1 : 0.78, p: { ...wave, layer: 0, spread: fx.look.solid > 0 ? 0.86 : 1 },
    });
    fx.mesh({
      name: 'glass',
      geometry: { kind: 'lathe', profile: [[rTube, -halfLen], [rTube, halfLen]], segments: 16 },
      size: 1, tilt: Math.PI / 2, close,
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: soft ? 0.32 : 1, rim: 0.85, emissive: 0.14,
      fallback: { shape: tubeGlass, spec: { size, close, color: 'secondary', color2: 'primary', color3: 'core', glow: 0 } },
    });
    // Specular reflection highlight strip running along the upper-front wall of the glass tube.
    fx.ribbon({
      name: 'glass', close: ribbonClose,
      path: (s) => [(-0.94 + s * 1.88) * halfLen, rTube * 0.66, rTube * 0.7],
      width: rTube * 0.16,
      taper: (s) => Math.sin(Math.PI * s) ** 0.25,
      color: ['primary', 'core', 'primary'],
      alpha: soft ? 0.75 : 1,
      glow: soft ? 0.55 : 0,
      segments: 12,
    });
    fx.shape(tubeDischarge, {
      name: 'wake', facing: 'upright', pos: [0, 0, 0], size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.2,
      p: { ...wave, layer: 1 },
    });
    // A 3D helical plasma ribbon threading the glass bore behind the moving front.
    fx.ribbon({
      name: 'wake', close: ribbonClose,
      path: (s, u) => {
        const h = head(u);
        const x0 = Math.max(-0.97, h - tail);
        const x1 = Math.min(0.97, h);
        const qx = x0 + (x1 - x0) * s;
        const twist = 2 * Math.PI * (s * bandCount + wave.phase(u));
        const r = rTube * (0.28 + 0.3 * Math.sin(Math.PI * s));
        return [qx * halfLen, Math.sin(twist) * r, Math.cos(twist) * r];
      },
      width: (u) => rTube * 0.24 * (head(u) > -0.95 && head(u) - tail < 0.95 ? 1 : 0),
      taper: (s) => Math.sin(Math.PI * s) ** 0.5,
      color: ['primary', 'accent', 'core'],
      alpha: (u) => (head(u) > -0.95 && head(u) - tail < 0.95 ? (soft ? 0.85 : 1) : 0),
      glow: soft ? 0.8 : 0,
      segments: 24,
    });
    fx.shape(tubeDischarge, {
      name: 'front', facing: 'upright', pos: [0, 0, 0], size, close, color: 'core', color2: 'accent', glow: 0.42, p: { ...wave, layer: 2 },
    });
    // A bright 3D ionisation ring sweeping down the inside of the glass bore at the leading edge.
    // Odd segment count keeps samples off the exact top/bottom poles so tangent sign never flips under float offset.
    fx.ribbon({
      name: 'front', close: ribbonClose,
      path: (s, u) => {
        const ang = s * Math.PI * 2;
        const r = rTube * 0.76;
        return [head(u) * halfLen, Math.sin(ang) * r, Math.cos(ang) * r];
      },
      width: (u) => rTube * 0.22 * (Math.abs(head(u)) < 0.97 ? 1 : 0),
      taper: () => 1,
      color: ['accent', 'core', 'accent'],
      alpha: (u) => (Math.abs(head(u)) < 0.97 ? 1 : 0),
      glow: soft ? 0.95 : 0,
      segments: 17,
    });
    fx.mesh({
      name: 'terminals',
      geometry: { kind: 'lathe', profile: termProfile(-1), segments: 12 },
      size: 1, tilt: Math.PI / 2, close,
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: 1, rim: 0.65, emissive: 0.22,
      fallback: {
        shape: tubeGlass,
        spec: { size, close, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, p: { terminal: 1, collar } },
      },
    });
    fx.mesh({
      name: 'terminals',
      geometry: { kind: 'lathe', profile: termProfile(1), segments: 12 },
      size: 1, tilt: Math.PI / 2, close,
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: 1, rim: 0.65, emissive: 0.22,
      fallback: 'none',
    });
    for (const sgn of [-1, 1] as const) {
      fx.mesh({
        name: 'terminals',
        geometry: { kind: 'lathe', profile: collarProfile, segments: 12 },
        pos: [sgn * (0.96 * halfLen + collarW * 0.5), 0, 0],
        size: 1, tilt: Math.PI / 2, close,
        color: 'accent', color2: 'core', color3: 'primary',
        alpha: 1, rim: 0.85, emissive: 0.45,
        fallback: 'none',
      });
    }
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, pitch: 0.86 + 0.09 * passes, volume: 0.25 });
  };
}

export default defineEffect({
  id: 'light.tube-wave-flicker',
  title: 'Flicker wave down a tube',
  category: 'light',
  use: 'Center on a powered conduit and point its positive x axis downstream to send fast flickering bands of light along the glass.',
  find: {
    en: ['fast wave flicker down tube', 'flicker wave down a tube', 'fluorescent tube rolling flicker', 'light racing through a conduit', 'travelling neon discharge', 'plasma pulse along a pipe'],
    zh: ['灯管快速波动闪烁', '荧光管滚动频闪', '沿管道流动的光脉冲', '霓虹灯管放电波', '等离子光波穿过管道'],
  },
  events: ['objective'],
  timing: 'loop', duration: 2, attack: 0.1, release: 0.36,
  extent: 2.5, extentMax: 3.5, elemental: true,
  kind: 'pathpulse', objects: ['glass', 'terminals'],
  params: {
    length: { default: 4, min: 2.5, max: 5.6, about: 'Length of the glass between the terminals in units.' },
    radius: { default: 0.29, min: 0.18, max: 0.46, about: 'Radius of the bore and its luminous front in units.' },
    speed: { default: 4, min: 2, max: 5, about: 'Number of discharges sent down the tube every two seconds, rounded to whole passes.' },
    wake: { default: 1.05, min: 0.56, max: 1.55, about: 'Length of the trailing glow in half tube lengths.' },
    bands: { default: 3, min: 1, max: 5, about: 'Number of bright ribs in the wake, rounded to the nearest whole rib.' },
    flicker: { default: 0.83, min: 0.15, max: 1, about: 'Depth of the dark gaps that interrupt the luminous wake.' },
    collar: { default: 0.13, min: 0.07, max: 0.19, about: 'Length of each crimped terminal in half tube lengths.' },
  },
  variants: {
    coolant: {
      about: 'A broad turquoise wave rolls slowly through a thick coolant line.',
      colors: ['#19eab8', '#104d67', '#70fff2', '#ebfff8'], params: { radius: 0.43, speed: 2, wake: 1.48, bands: 2, flicker: 0.35 },
    },
    faultySign: {
      about: 'Short fractured pink pulses chase across a narrow sign tube with small end caps.',
      colors: ['#ff429c', '#51155e', '#ff9351', '#fff5e0'], params: { radius: 0.2, speed: 5, wake: 0.75, bands: 4, flicker: 1, collar: 0.08 },
    },
    powerCell: {
      about: 'Amber charge builds in a short wide cell with heavy terminals and a single trailing band.',
      colors: ['#ffa323', '#67322d', '#ffe859', '#fffde9'], params: { length: 2.65, radius: 0.39, collar: 0.19, bands: 1, wake: 1.3, speed: 3 },
    },
    waveCrest: {
      about: 'A foam-white highlight races along a long edgeless sea-blue crest with a smooth trailing swell.',
      colors: ['#2ed6ff', '#0a456e', '#7dffe6', '#f4ffff'], params: { length: 4.8, radius: 0.36, collar: 0.07, speed: 5, wake: 1.55, bands: 1, flicker: 0.15 },
    },
  },
  build: tube(false),
  reduced: tube(true),
});
