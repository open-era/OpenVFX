import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { lightValve } from '../../shapes/light-valve.ts';
import { solidRing } from '../../shapes/solid.ts';

// Three seconds: a whole number of drawings at 12 fps (pixel) and 15 fps (toon). The beats are whole numbers inside it.
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.7;
// The valve's opening inside its quad: the quad is sized so the opening lands on `radius` units, with room for the glow.
const OPEN = 0.7;
// The pressure rings' quad is this many openings wide, so a ring leaving the valve is never cut by its quad.
const WAVE = 2.2;

export default defineEffect({
  id: 'light.circulation',
  title: 'Heart valve beat',
  category: 'light',
  kind: 'figure',
  use: 'A beating heart valve for a body, a medical or a biology scene: two flaps swing shut across a dark round opening on every beat and slide open again. Place it on the organ; it runs until stopped.',
  find: {
    en: ['heart valve', 'heartbeat', 'heart beat', 'circulation', 'pulse', 'leaflets', 'valve shutter', 'blood flow', 'cardiac'],
    zh: ['心脏瓣膜', '心跳', '血液循环', '瓣膜', '脉搏', '心脏'],
  },
  events: ['objective', 'player.lowhealth'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  // The widest valve: its pressure rings and cells reach 2.2 openings out.
  extentMax: 4.4,
  params: {
    beats: { default: 3, min: 2, max: 6, about: 'Beats every three seconds, rounded to a whole number: 3 is a calm pulse, 6 a racing one.' },
    swing: { default: 1, min: 0.3, max: 1.3, about: 'How far the leaflets swing between shut and open: low and they only stir, high and they fold right back to the wall.' },
    radius: { default: 1.2, min: 0.7, max: 1.9, about: 'Radius of the round opening, in units.' },
    leaflet: { default: 1, min: 0.5, max: 2, about: 'Thickness of the two flaps, as a share of the usual thickness.' },
    shimmer: { default: 1, min: 0.2, max: 2, about: 'Strength of the light that shimmers where the flap edges meet.' },
    hold: { default: 1, min: 0.4, max: 1.6, about: 'How long the flaps stay shut within each beat, as a share of the usual time.' },
    depth: { default: 0.75, min: 0.2, max: 1, about: 'How dark the opening is; 1 is a deep black well.' },
    wave: { default: 1, min: 0.4, max: 2, about: 'Strength and thickness of the pressure rings that follow each beat.' },
    cells: { default: 7, min: 1, max: 20, about: 'Small bright cells drifting out of the opening per second.' },
  },
  variants: {
    racing: {
      about: 'A racing heart: quick beats, flaps that barely stay shut and a hot red glow.',
      colors: ['#ff4d4d', '#8c1226', '#ffb199', '#fff0e6'], params: { beats: 6, hold: 0.5, swing: 0.7, cells: 14 },
    },
    sleeping: {
      about: 'A slow, deep beat: wide flaps that stay shut a long time over a dark, cold opening.',
      colors: ['#6fa8ff', '#1d3a8c', '#b7d6ff', '#f2f8ff'], params: { beats: 2, hold: 1.5, depth: 1, wave: 1.5, cells: 3 },
    },
    stiff: {
      about: 'A stiff, calcified valve: thick flaps that barely open, with no pressure rings.',
      colors: ['#d9c58a', '#6b5a2a', '#fff0b3', '#fffdf0'], params: { leaflet: 2, swing: 0.35, shimmer: 0.3 }, parts: { rings: { off: true } },
    },
    glass: {
      about: 'A glassy, clean valve: thin flaps swinging wide round a clear opening and a bare wall of light.',
      colors: ['#7cf2d0', '#1a7d6b', '#c9fff0', '#ffffff'], params: { leaflet: 0.5, swing: 1.3, depth: 0.2 }, parts: { glow: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const { radius: R, beats: tempo, hold, swing, leaflet, shimmer, depth, wave: thick, cells } = fx.p as Record<
      'radius' | 'beats' | 'hold' | 'swing' | 'leaflet' | 'shimmer' | 'depth' | 'wave' | 'cells', number>;
    const beats = Math.round(tempo);
    const flow = fx.rand.range(0.85, 1.15);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const quad = R / OPEN;
    // Flat themes draw a thicker wall and flaps so they read.
    const valve = {
      radius: OPEN, wall: Math.max(0.14 * Math.sqrt(chunk), pix ? 0.12 / R : 0), beats, swing, leaf: 0.05 * leaflet * Math.sqrt(chunk),
      shimmer, depth, hold,
    };
    // Where in a beat (0..1) the valve is shut, as the shape reads it: the rings leave when it has just shut.
    const beatAt = (u: number): number => (u * beats) % 1;

    // ---- the soft glow round the valve: a warm pool breathing with the beat. Soft styles only: see-through light is a grey ghost in
    // toon and a dot grid in pixel.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', facing: 'upright', pos: [0, 0, -0.22 * R], size: 1.9 * R, color: 'secondary', color2: 'accent', glow: 1,
        alpha: (u) => 0.16 + 0.2 * Math.max(0, Math.cos((beatAt(u) - 0.12) * Math.PI * 2)) ** 3, p: { power: 1.5 },
        close: { alpha: keys([0, 1], [0.7, 0]) },
      });
    }

    // The dark well sits behind the wall. The leaflet plane tilts about the horizontal hinge line,
    // so the tips rise towards the viewer when open and meet at the rim when closed.
    const valveClose = keys([0, 1], [0.7, 1], [1, 0]);
    for (const layer of [0, 1, 2]) {
      fx.shape(lightValve, {
        name: 'valve', size: quad, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.6,
        facing: layer === 1 ? [0, -0.32, 1] : 'upright',
        pos: [0, 0, layer === 0 ? -R * (0.06 + 0.1 * depth) : layer === 1 ? 0 : 0.025 * R],
        p: { ...valve, layer }, close: { size: valveClose },
      });
    }

    // ---- the pressure ring that leaves the valve after each shut, thinning as it widens
    const ringAt = (u: number): number => Math.max(0, (beatAt(u) - 0.2) / 0.7);
    const ringPos = (u: number): [number, number, number] => [0, 0, R * (0.04 + 0.64 * ringAt(u))];
    if (flat) {
      fx.shape(solidRing, {
        name: 'rings', facing: 'upright', pos: ringPos, size: R * WAVE, color: 'accent', color2: 'primary', glow: 0,
        p: {
          radius: (u) => (0.5 + 0.45 * ease.out(ringAt(u))) / WAVE * 1.3,
          width: (u) => (ringAt(u) > 0 && ringAt(u) < 0.95 ? 0.06 * chunk * thick * (1 - 0.9 * ringAt(u)) : 0),
        },
        close: { size: keys([0, 1], [0.5, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', facing: 'upright', pos: ringPos, size: R * WAVE, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
        alpha: (u) => bump(0.2)(Math.min(1, ringAt(u))) * (ringAt(u) > 0 && ringAt(u) < 1 ? 0.8 : 0),
        p: { radius: (u) => (0.5 + 0.45 * ease.out(ringAt(u))) / WAVE * 1.3, width: (u) => (0.07 - 0.05 * ringAt(u)) * thick / WAVE * 1.3, bloom: 0.7 },
        close: { alpha: keys([0, 1], [0.6, 0]) },
      });
    }

    // ---- cells drifting out of the opening: bright flecks the beat pushes through, hot at the opening and cooling to red
    fx.sprites({
      name: 'cells', sprite: 'mote', rate: cells * n, life: [0.6, 1.5], from: { shape: 'disc', r: 0.5 * R },
      depthOffset: (p) => R * (0.02 + flow * (0.35 + p.r[3]! * 0.85) * p.u),
      speed: [0.3 * R, 0.9 * R], drag: 0.8, size: [0.05, 0.09], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.8, 0.9], [1, 0]) : bump(0.35),
      alphaOver: pix ? undefined : fade(0.12, 0.4), color: ['core', 'accent', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.light({ name: 'light', color: 'primary', intensity: (u) => 0.4 + 0.35 * Math.max(0, Math.cos((beatAt(u) - 0.1) * Math.PI * 2)) ** 3, radius: 2.8 * R + 1 });

    fx.sound('pop', { loop: true, volume: 0.25, pitch: 0.7 });
  },
});
