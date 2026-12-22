import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { inwardRipple, moonGlade, moonMirror } from '../../shapes/moon-inward-ripples.ts';

const duration = 3;
const TAU = Math.PI * 2;
type Param = 'moonSize' | 'reach' | 'ripples' | 'rippleTime' | 'width' | 'wobble' | 'chop' | 'glade' | 'sparkle';

// A reflected moon on still water while ripples sweep inward across the pond and collapse into the reflection.
function buildLayers(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.3 : 1;
  const phase = fx.rand.range(0, TAU);
  const flat = fx.look.solid > 0;
  const moonR = p.moonSize * k;
  const reach = p.reach * k;
  const moonX = fx.rand.range(-0.12, 0.12) * reach * 0.25;
  const moonY = fx.rand.range(-0.08, 0.08) * reach;
  const moonPos: [number, number] = [moonX, moonY];

  const moonIn = keys([0, 0], [0.13, 1], [0.8, 1], [0.97, 0]);
  const gladeIn = keys([0, 0], [0.16, 1], [0.78, 1], [0.96, 0]);
  const poolIn = keys([0, 0], [0.14, 1], [0.82, 1], [0.97, 0]);

  // 1. A pool of moonlight on the water under the reflection (soft themes only: flat themes have no see-through paint).
  if (!flat) {
    fx.shape(glow, {
      name: 'reflection', space: 'ground', dur: duration, pos: moonPos,
      size: moonR * 2.3 + 0.55,
      color: 'secondary', color2: 'primary', alpha: u => poolIn(u) * 0.8,
      p: { radius: 1, power: 2 }, glow: 0.38,
    });
  }

  // 2. The moonlight path on the water: broken dashes running from the moon toward the viewer.
  const gH = p.glade * 0.62 * k;
  const gW = 1.05 * k;
  const gladePos: [number, number] = [moonX, moonY - (moonR * 0.72 + gH * 0.98)];
  fx.shape(moonGlade, {
    name: 'glade', space: 'ground', dur: duration, pos: gladePos, size: [gW, gH],
    color: 'core', color2: 'primary', color3: 'accent',
    p: { phase: u => phase * 0.7 + 7.6 * motion * u, rows: 8, spread: 1 },
    alpha: gladeIn, glow: 0.42,
  });

  // 3. Ripples converge on the reflection from the edge of the pond and vanish at its rim.
  const n = calm ? Math.min(2, Math.round(p.ripples)) : Math.round(p.ripples);
  const ringTime = Math.min(duration - 0.15, p.rippleTime * (calm ? 1.15 : 1));
  const stagger = n > 1 ? Math.min(0.3, Math.max(0.05, (duration - ringTime - 0.16) / (n - 1))) : 0;
  const quad = reach * 1.22;
  const rOut = 0.76;
  const rIn = Math.max(0.05, (moonR * 0.82 + 0.05 * k) / quad);
  for (let i = 0; i < n; i++) {
    const at = i * stagger;
    const life = Math.max(0.2, Math.min(ringTime, duration - at - 0.04));
    const bias = i / Math.max(1, n - 1);
    const strength = 1 - 0.32 * bias;
    const ph = phase + i * 1.37;
    const radius = (u: number) => rOut + (rIn - rOut) * (calm ? ease.inOut(u) * 0.85 : ease.inOut(u));
    const odd = i % 2 === 1;
    fx.shape(inwardRipple, {
      name: 'ripples', space: 'ground', at, dur: life, pos: moonPos, size: quad,
      color: odd ? 'primary' : 'core', color2: odd ? 'secondary' : 'primary', color3: 'accent',
      p: {
        radius,
        width: u => p.width * (0.55 + 0.45 * strength) * (1 - 0.3 * u),
        wobble: p.wobble,
        phase: u => ph + 4.6 * motion * u,
        echo: 1,
      },
      alpha: keys([0, 0], [0.12, 1], [0.78, 1], [1, 0]),
      glow: odd ? 0.2 : 0.26,
    });
  }

  // 4. The reflected moon itself, squeezed and bitten as the rings arrive.
  fx.shape(moonMirror, {
    name: 'reflection', space: 'ground', dur: duration, pos: moonPos,
    size: moonR / 0.8,
    color: 'core', color2: 'primary', color3: 'secondary',
    p: { phase: u => phase + 5.2 * motion * u, chop: p.chop * (calm ? 0.55 : 1) },
    alpha: moonIn, glow: 0.3,
  });

  // 5. Moonlight glints lift off the water around the rings in a shallow slab of space.
  fx.field({
    name: 'motes', space: 'ground', sprite: 'mote', count: Math.round(p.sparkle * fx.intensity),
    emit: 0.85, life: [0.75, 1.2],
    from: { shape: 'disc', r: reach * 0.7 },
    from3d: { shape: 'box', w: reach * 1.4, h: reach * 1.4, d: 0.14, at: [moonX, moonY, 0.08] },
    tilt: 0.85, spread: TAU, speed: [0.25 * k, 0.75 * k], drag: 2, dragZ: 1.5,
    gravity: 0, gravityZ: -0.42,
    size: [0.045 * k, 0.09 * k], sizeOver: u => 0.75 + 0.35 * Math.sin(Math.PI * u),
    aspect: [1, 1.5], spin: [-1.2, 1.2],
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.12, 0.55), glow: 0.9,
  });

  fx.light({
    name: 'reflection', color: 'primary', radius: reach * 1.05, pos: [moonX, 0.55, moonY],
    intensity: keys([0, 0], [0.16, 0.85], [0.8, 0.85], [0.97, 0]),
  });

  fx.sound('water', { at: 0, pitch: 0.72, volume: 0.24 });
  fx.sound('shimmer', { at: 0.18, pitch: 0.7, volume: 0.2 });
  fx.sound('drip', { at: Math.min(duration * 0.6, ringTime * 0.92), pitch: 1.08, volume: 0.12 });
}

export default defineEffect({
  id: 'water.moon-reflection-ripples-inward',
  title: 'Moon reflection ripples inward',
  category: 'water',
  use: 'Place on calm night water where moonlight gathers: rings sweep inward and fold into the reflected moon.',
  find: {
    en: ['moon reflection ripples inward', 'inward ripples on moonlit water', 'ripples converging on a moon reflection', 'moonlight rings collapsing inward on a pond'],
    zh: ['月光倒影涟漪向内', '水面向内聚拢的月光涟漪', '月影内收水环', '月光倒影汇聚波纹'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration,
  extent: 2.35,
  extentMax: 2.9,
  center: [0, -0.15],
  kind: 'reflect',
  objects: [],
  elemental: true,
  params: {
    moonSize: { default: 0.66, min: 0.46, max: 0.92, about: 'Radius of the reflected moon.' },
    reach: { default: 2.1, min: 1.45, max: 2.65, about: 'Outer radius of the ripples sweeping inward.' },
    ripples: { default: 4, min: 2, max: 6, about: 'Number of ripple rings converging on the reflection.' },
    rippleTime: { default: 1.65, min: 1.1, max: 2.2, about: 'Seconds each ring takes to travel inward.' },
    width: { default: 0.085, min: 0.045, max: 0.14, about: 'Thickness of each ripple crest relative to its reach.' },
    wobble: { default: 0.04, min: 0.01, max: 0.09, about: 'How far water currents bend the rings out of round.' },
    chop: { default: 0.6, min: 0.15, max: 1, about: 'How strongly the incoming ripples squeeze and bite the reflection.' },
    glade: { default: 1.15, min: 0.6, max: 1.65, about: 'Length of the glittering moonlight path below the moon.' },
    sparkle: { default: 30, min: 8, max: 48, about: 'Number of moonlight glints lifting off the water.' },
  },
  variants: {
    stillPond: {
      about: 'A broad glassy moon with two slow rings barely stirring the dark water.',
      params: { ripples: 2, rippleTime: 2.2, wobble: 0.015, chop: 0.25, glade: 0.85, reach: 2.2 },
      speed: 0.8,
    },
    silverGather: {
      about: 'Six fast bright rings race inward and the glade throws up a flurry of sparkles.',
      params: { ripples: 6, rippleTime: 1.2, reach: 2.5, width: 0.1, sparkle: 46, chop: 0.8 },
      speed: 1.15,
    },
    bloodMoon: {
      about: 'A copper eclipse reflection gathers deep red rings while sparks drift off the dark water.',
      colors: ['#ff9a5c', '#7a1f2b', '#ffcf6b', '#fff3d6'],
      params: { moonSize: 0.78, chop: 0.9, ripples: 5, width: 0.095, rippleTime: 1.4 },
      speed: 0.9,
    },
    miniPuddle: {
      about: 'A small moon in a shallow puddle with short quick rings and few glints.',
      scale: 0.72,
      params: { reach: 1.55, moonSize: 0.5, glade: 0.7, rippleTime: 1.3, ripples: 3, sparkle: 16 },
    },
  },
  build(fx) { buildLayers(fx, false); },
  reduced(fx) { buildLayers(fx, true); },
});
