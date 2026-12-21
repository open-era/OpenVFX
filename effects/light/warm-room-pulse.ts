import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bulbHalo, floorPool, pendantLamp, pulseRings, roomSpill } from '../../shapes/warm-room-pulse.ts';

type Params = 'radius' | 'lampSize' | 'pulse' | 'shift' | 'beats' | 'rings' | 'ringReach' | 'motes';

const PERIOD = 4;
const RELEASE = 0.7;
/** Height of the ceiling the pendant hangs from, in effect units. */
const CEILING = 2.28;
/** Distance from the fixture's centre down to the glowing bulb. */
const BULB_DROP = 0.38;

/** Shared builder for the full play and its calmer reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { radius, lampSize, pulse, shift, beats, rings, ringReach, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = lampSize * Math.pow(fx.intensity, 0.25);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const tilt = fx.rand.range(-0.05, 0.05);
  const beatCount = Math.max(1, Math.round(beats));
  const ringCount = Math.max(2, Math.round(rings));
  const depth = pulse * (calm ? 0.45 : 1);
  const swing = shift * (calm ? 0.7 : 1);
  const sway = tilt * (calm ? 0.35 : 1);
  const reach = radius * k;
  // The fixture hangs from the ceiling; the bulb swings a little under it with the seed.
  const posY = CEILING - size;
  const bulbX = Math.sin(sway) * BULB_DROP * size;
  const bulbY = posY - Math.cos(sway) * BULB_DROP * size;
  const ringSpan = ringReach * k * (calm ? 0.72 : 1);
  const haloSize = size * 0.92;
  const poolSize = reach * 0.6;
  const close = { size: keys([0, 1], [0.28, 0.95], [0.7, 0.14], [0.86, 0]) };
  const poolClose = { size: keys([0, 1], [0.32, 0.95], [0.74, 0.12], [0.88, 0]) };

  // 1. Floor pool: lamplight gathered on the ground under the pendant, rippling and shifting hue.
  fx.shape(floorPool, {
    name: 'pool', space: 'ground', pos: [0, 0], size: [poolSize, poolSize],
    color: 'gold', color2: 'secondary', color3: 'accent', glow: soft ? 0.5 : 0,
    p: { phase, beats: beatCount, shift: swing, pulse: depth }, close: poolClose,
  });

  // 2. Diffuse room spill: a broad wash of lit air around the bulb that shifts through warm hues.
  fx.shape(roomSpill, {
    name: 'spill', pos: [bulbX, bulbY], size: [reach, reach * 0.5],
    color: 'gold', color2: 'secondary', color3: 'accent', glow: soft ? 0.75 : 0,
    p: { phase, beats: beatCount, shift: swing, pulse: depth, hot: 0.5 }, close,
  });

  // 3. Bulb halo: the soft bloom of the glass itself, breathing with the pulse.
  fx.shape(bulbHalo, {
    name: 'halo', pos: [bulbX, bulbY], size: haloSize,
    color: 'gold', color2: 'secondary', color3: 'core', glow: soft ? 0.85 : 0,
    p: { phase, beats: beatCount, pulse: depth, shift: swing }, close,
  });
  fx.light({
    name: 'halo', pos: [bulbX, bulbY], color: 'gold', radius: reach * 1.35,
    intensity: u => fx.intensity * (calm ? 0.72 : 1) * (0.86 + 0.22 * (0.5 + 0.5 * Math.cos(Math.PI * 2 * (u * beatCount + phase)))),
    close: { alpha: keys([0, 1], [0.35, 0.95], [0.75, 0]) },
  });

  // 4. Pulse rings: distinct rings of light pushed outward from the bulb on every pulse.
  fx.shape(pulseRings, {
    name: 'rings', pos: [bulbX, bulbY], size: ringSpan * 1.04,
    color: 'gold', color2: 'accent', color3: 'core', glow: soft ? 0.72 : 0,
    p: { count: ringCount, beats: beatCount, phase, reach: 0.9, thick: 0.05, shift: swing }, close,
  });

  // 5. Dust motes: specks hanging in the warm air of the room, drifting upward on their buoyancy.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.55 : 1))),
    life: [1, 2],
    from3d: { shape: 'box', w: 2.4 * k, h: 1.4, d: 1.15 * k, at: [0, 0.78, 0] },
    dir: Math.PI / 2, spread: 2.4,
    speed: [0.02, 0.08], gravity: -0.06, drag: 0.35,
    size: [0.042 * k, 0.085 * k],
    sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
    alpha: soft ? 0.85 : 1,
    alphaOver: keys([0, 0], [0.22, 1], [0.7, 0.8], [1, 0]),
    flow: { strength: 0.07, scale: 0.55, scroll: 0.55, z: 0.03 },
    color: ['core', 'gold', 'accent'],
    glow: soft ? 0.72 : 0,
    close: { size: keys([0, 1], [0.28, 1], [0.72, 0.1], [0.86, 0]) },
  });

  // 6. The pendant lamp itself: ceiling rose, flex, shade, socket and glowing bulb.
  fx.shape(pendantLamp, {
    name: 'lamp', pos: [0, posY], size, rot: sway,
    color: 'secondary', color2: 'gold', color3: 'core', glow: 0,
    p: { heat: 0.55 + 0.35 * (0.5 + 0.5 * Math.cos(Math.PI * 2 * phase)) }, close,
  });

  fx.sound('hum', { loop: true, volume: 0.11, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.warm-room-pulse',
  title: 'Warm room light pulsing softly',
  category: 'light',
  use: 'Hang from the ceiling of a quiet interior when a warm pendant bulb should breathe softly with rings and shifting room light.',
  find: {
    en: ['warm room light pulsing softly', 'pulsing warm room lamp', 'soft pulsing ceiling bulb', 'cozy room glow pulse', 'warm pendant light rings'],
    zh: ['暖色房间柔和脉动灯光', '温暖房间灯光呼吸', '柔和脉冲吊灯', '室内暖光光晕'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.25,
  extent: 1.76, extentMax: 1.97, center: [0, 0.75],
  kind: 'glow', objects: ['lamp'], needs: ['light'],
  params: {
    radius: { default: 1.55, min: 1.15, max: 1.92, about: 'Reach of the diffuse spill of lamplight across the room.' },
    lampSize: { default: 0.95, min: 0.78, max: 1.12, about: 'Size of the hanging shade and bulb, and how low the bulb hangs from the ceiling.' },
    pulse: { default: 0.3, min: 0.12, max: 0.55, about: 'How deeply the light dims at the bottom of each soft pulse.' },
    shift: { default: 0.8, min: 0, max: 1, about: 'How far the room spill and pool shift colour through each pulse; 0 keeps one warm tone.' },
    beats: { default: 2, min: 1, max: 3, about: 'Soft pulses the light makes in each four-second loop.' },
    rings: { default: 3, min: 2, max: 5, about: 'Distinct rings of light travelling out from the bulb at once.' },
    ringReach: { default: 1.2, min: 0.85, max: 1.42, about: 'Distance the pulse rings travel from the bulb in units.' },
    motes: { default: 9, min: 3, max: 22, about: 'Dust motes drifting in the warm air per second.' },
  },
  variants: {
    amberHearth: {
      about: 'A wide, deep amber lamp breathes slowly with one long pulse and plenty of drifting dust.',
      colors: ['#ffb347', '#b8501e', '#ffd98a', '#fff6dc'],
      speed: 0.82,
      params: { radius: 1.85, beats: 1, pulse: 0.42, shift: 0.55, rings: 2, ringReach: 1.35, motes: 18 },
    },
    shortPendant: {
      about: 'A large shade hangs low with quick tight rings and a shallow breath of light.',
      colors: ['#ffe08a', '#c96a2c', '#fff3c4', '#fffaf0'],
      params: { lampSize: 1.12, radius: 1.2, rings: 5, ringReach: 0.9, beats: 3, pulse: 0.18, shift: 0.95, motes: 6 },
    },
    duskCandle: {
      about: 'A small dim bulb pulses once like a candle and paints the room in deep rose and amber.',
      colors: ['#ff8a5c', '#7a2a4a', '#ffc07a', '#ffe9c9'],
      speed: 0.72,
      params: { lampSize: 0.78, radius: 1.42, beats: 1, pulse: 0.5, shift: 1, rings: 2, ringReach: 0.95, motes: 4 },
    },
    steadyStudio: {
      about: 'A broad bright bulb shifts gently between warm gold and pale cream with four even rings.',
      colors: ['#fff1c9', '#d0a36a', '#ffe6a8', '#ffffff'],
      params: { radius: 1.92, lampSize: 0.95, pulse: 0.14, shift: 0.35, beats: 3, rings: 4, ringReach: 1, motes: 20 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
