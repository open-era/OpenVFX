import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floorSeam, gapCurtain, postColumn } from '../../shapes/flickering-gap-barrier.ts';

type Params =
  | 'width'
  | 'height'
  | 'bars'
  | 'gapOpen'
  | 'flicker'
  | 'blink'
  | 'riseTime'
  | 'flow'
  | 'edgeWeight'
  | 'motes'
  | 'sparks';

// Two seconds: an exact whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Release on stop(): the wall drains back into the floor seam, which shrinks shut cleanly.
const RELEASE = 0.55;
// Inner bounds inside the curtain quad and the post fallback quad.
const SPAN_X = 0.84;
const SPAN_Y = 0.84;
const POST_SPAN_X = 0.84;
const POST_SPAN_Y = 0.9;
// The thin seam left between two bars while its gap is shut.
const GAP_CLOSE = 0.04;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.width;
  const H = fx.p.height;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const OPEN = fx.p.riseTime;

  const bars = Math.max(2, Math.round(fx.p.bars));
  const flow = Math.max(0, Math.round(fx.p.flow));
  const blink = Math.max(1, Math.round(fx.p.blink));
  // Whole blink and flow cycles per layer life keep the standing loop seamless.
  const holdCycles = Math.max(1, calm ? Math.max(1, Math.round(blink * PERIOD * 0.5)) : Math.round(blink * PERIOD));
  const openCycles = Math.max(1, calm ? 1 : Math.round(blink * OPEN));
  const holdFlow = Math.max(0, Math.round(flow * PERIOD));
  const openFlow = Math.max(0, Math.round(flow * OPEN));
  const phase = fx.rand.next();

  // Curtain quad wrappers with clean halo margins.
  const curtainHalfW = (W * 0.5) / SPAN_X;
  const curtainHalfH = (H * 0.5) / SPAN_Y;
  const curtainAspect = curtainHalfW / Math.max(0.1, curtainHalfH);
  const edgeW = Math.min(0.15, (0.048 + 0.014 * Math.max(0, chunk - 1)) * fx.p.edgeWeight);

  // Flanking 3D pylon columns: real cylinders rising from the floor, with a painted fallback for 2D hosts.
  // Cap their height by the wall width so on a narrow, tall barrier the fat cylinders never swallow the bars.
  const postH = Math.min(0.78 * H, 1.25 * W);
  const postR = 0.22 * postH;
  const postHalfW = postR / POST_SPAN_X;
  const postHalfH = (postH * 0.5) / POST_SPAN_Y;
  const postAspect = postHalfW / Math.max(0.05, postHalfH);

  // Floor emitter rail lying on the ground plane.
  const seamHalfW = (W * 0.5) / 0.86;
  const seamHalfD = 0.3;
  const seamAspect = seamHalfW / Math.max(0.05, seamHalfD);
  const seamThick = Math.min(0.36, (0.24 + 0.06 * Math.max(0, chunk - 1)) * fx.p.edgeWeight);

  const riseOpen = ramp(0.03, 1, ease.out);
  const postOpen = ramp(0.04, 1, ease.out);

  // Endings: the curtain drains down into the floor rail, the rail narrows shut, the pylons sink.
  // Everything reaches zero before about 0.7 of the release so no ghost is held in a stepped theme.
  const curtainClose = { p: { rise: keys([0, 1], [0.42, 1], [0.78, 0]) }, alpha: keys([0, 1], [0.55, 1], [0.68, 0]) };
  const seamClose = {
    p: { thick: keys([0, 1], [0.34, 1], [0.66, 0]), span: keys([0, 1], [0.4, 1], [0.7, 0]) },
    alpha: keys([0, 1], [0.6, 1], [0.72, 0]),
  };
  const postClose = { size: keys([0, 1], [0.3, 1], [0.68, 0]) };
  const moteClose = { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.34, 0]) };

  const curtainBase = {
    aspect: curtainAspect,
    bars,
    gapOpen: fx.p.gapOpen,
    gapClose: GAP_CLOSE,
    flicker: fx.p.flicker,
    edgeW,
    solid: flat ? 1 : 0,
    phase,
  };
  const seamBase = {
    aspect: seamAspect,
    thick: seamThick,
    solid: flat ? 1 : 0,
    ticks: bars,
  };

  // ---- 1. Opening: the floor emitter rail zips across the lane and the gap curtain surges up out of it.
  fx.shape(floorSeam, {
    name: 'seam', loop: false, at: 0, dur: OPEN, space: 'ground', pos: [0, 0],
    size: [seamHalfW, seamHalfD], color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.9 : 0.2,
    p: { ...seamBase, span: keys([0, 0.22], [0.2, 0.86], [1, 0.86]), thick: keys([0, seamThick * 0.8], [0.24, seamThick * 1.2], [1, seamThick]), pulse: 0 },
    close: seamClose,
  });

  fx.shape(gapCurtain, {
    name: 'curtain', loop: false, at: 0.04, dur: Math.max(0.12, OPEN - 0.04), pos: [0, H * 0.5],
    size: [curtainHalfW, curtainHalfH], color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0.12,
    p: { ...curtainBase, rise: riseOpen, blink: openCycles, flow: openFlow },
    close: curtainClose,
  });

  // Two flanking energy pylons rise out of the floor with the curtain (3D column meshes with a shape fallback).
  for (const side of [-1, 1] as const) {
    const postX = side * W * 0.5;
    fx.mesh({
      name: 'posts', geometry: 'column', loop: false, at: 0.02, dur: Math.max(0.12, OPEN - 0.02),
      pos: [postX, 0, 0], size: (u) => postH * postOpen(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: 0.35, alpha: 1, variation: 0, gravity: 0, spin: 0,
      fallback: {
        shape: postColumn,
        spec: {
          loop: false, at: 0.02, dur: Math.max(0.12, OPEN - 0.02),
          pos: (u) => [postX, postH * 0.5 * postOpen(u)] as const,
          size: [(u) => postHalfW * postOpen(u), (u) => postHalfH * postOpen(u)] as const,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.22 : 0.05,
          p: { aspect: postAspect, solid: flat ? 1 : 0, flow: openFlow },
        },
      },
    });
  }

  // ---- 2. Standing barrier (starts seamlessly at OPEN, holds with flickering gaps until stop()).
  fx.shape(floorSeam, {
    name: 'seam', at: OPEN, space: 'ground', pos: [0, 0],
    size: [seamHalfW, seamHalfD], color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.9 : 0.2,
    p: { ...seamBase, span: 0.86, pulse: calm ? 0.4 : 1 },
    close: seamClose,
  });

  fx.shape(gapCurtain, {
    name: 'curtain', at: OPEN, pos: [0, H * 0.5],
    size: [curtainHalfW, curtainHalfH], color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0.12,
    p: { ...curtainBase, rise: 1, blink: holdCycles, flow: holdFlow },
    close: curtainClose,
  });

  for (const side of [-1, 1] as const) {
    const postX = side * W * 0.5;
    fx.mesh({
      name: 'posts', geometry: 'column', at: OPEN, pos: [postX, 0, 0], size: postH,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: 0.35, alpha: 1, variation: 0, gravity: 0, spin: 0,
      close: postClose,
      fallback: {
        shape: postColumn,
        spec: {
          at: OPEN, pos: [postX, postH * 0.5], size: [postHalfW, postHalfH],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.22 : 0.05,
          p: { aspect: postAspect, solid: flat ? 1 : 0, flow: holdFlow },
          close: postClose,
        },
      },
    });
  }

  // Opening ignition sparks leaping up off the floor line as the barrier erupts (3D box emitter along the lane).
  // Drawn after the standing layers so flat hosts paint them over the wall, and seeded in front of the curtain in 3D.
  if (fx.p.sparks > 0) {
    fx.field({
      name: 'sparks', loop: false, at: OPEN * 0.1, emit: Math.max(0.1, OPEN * 0.65), sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.sparks * k)), life: [0.32, 0.58],
      from3d: { shape: 'box', w: W * 0.96, h: 0.08, d: 0.26, at: [0, 0.06, -0.22] },
      dir: Math.PI * 0.5, spread: 0.34, speed: [1.7, 3.4], drag: 1.9, gravity: 3.4, tilt: 0.08,
      size: [0.065, 0.11], aspect: [2.4, 4.2], sizeOver: fall(0.32),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  // Rising energy motes drifting up the face of the wall on buoyant negative gravity (3D box emitter).
  if (fx.p.motes > 0) {
    const pace = H * 0.5;
    const moteBoost = soft ? 1.15 : 1;
    fx.field({
      name: 'motes', at: OPEN * 0.6, sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.8, 1.0],
      from3d: { shape: 'box', w: W * 0.9, h: H * 0.5, d: 0.3, at: [0, H * 0.3, -0.2] },
      dir: Math.PI * 0.5, spread: 0.24, speed: [0.3 * pace, 0.6 * pace],
      drag: 1.0, gravity: -1.2 * pace,
      size: [0.065 * moteBoost, 0.11 * moteBoost], sizeOver: keys([0, 0.25], [0.2, 1], [0.75, 0.85], [1, 0]),
      alphaOver: fade(0.15, 0.3),
      color: ['core', 'accent', 'primary'], glow: 0.95, close: moteClose,
    });
  }

  // ---- 3. On stop(): sparks shake loose off the wall as it drains into the floor.
  if (fx.p.sparks > 0) {
    fx.field({
      name: 'sparks', when: 'stop', at: 0.02, emit: 0.12, sprite: 'mote',
      count: Math.max(3, Math.round(fx.p.sparks * 0.7 * k)), life: [0.18, 0.3],
      from3d: { shape: 'box', w: W * 0.92, h: H * 0.5, d: 0.26, at: [0, H * 0.45, -0.22] },
      dir: -Math.PI * 0.5, spread: 0.36, speed: [0.9, 2.2], drag: 2.2, gravity: 4.5,
      size: [0.05, 0.08], sizeOver: keys([0, 0.8], [0.3, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }

  // ---- 4. Wall illumination, feel and sound.
  fx.light({
    name: 'light', pos: [0, H * 0.5], color: 'primary',
    intensity: (u) => (calm ? 0.8 : 0.75 + 0.18 * Math.cos(u * Math.PI * 2)),
    radius: Math.max(2.6, W * 0.85 + H * 0.5),
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });
  fx.feel({ at: 0.02, shake: 0.08, zoom: 0.012 });
  fx.sound('rise', { at: 0.02, volume: 0.6, pitch: 1.05 });
  fx.sound('shield', { volume: 0.85, pitch: 1.05 });
  fx.sound('whoosh', { when: 'stop', volume: 0.55, pitch: 0.85 });
}

export default defineEffect({
  id: 'shield.flickering-gap-barrier',
  title: 'Flickering gap barrier',
  category: 'shield',
  use: 'A defensive blue barrier rises from the floor across a lane or doorway with gaps that blink open and shut as it climbs; place it on the floor and stop it to drain the wall back down.',
  find: {
    en: ['rising barrier', 'flickering gap barrier', 'blue energy wall', 'energy barrier rising', 'shield wall with gaps', 'flickering force wall', 'barrier gate flicker', 'blue shield wall'],
    zh: ['升起的屏障', '闪烁缺口屏障', '蓝色能量墙', '能量屏障升起', '带缺口的护盾墙', '闪烁力场墙', '屏障光门'],
  },
  events: ['shield.on'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.08,
  center: [0, 1.3],
  extent: 2.3,
  extentMax: 4.05,
  elemental: true,
  kind: 'lamprow',
  objects: [],
  params: {
    width: { default: 3.2, min: 1.6, max: 6.0, about: 'Width of the barrier across the lane or doorway, in units.' },
    height: { default: 2.2, min: 1.2, max: 3.6, about: 'Full height the barrier rises to above the floor, in units.' },
    bars: { default: 7, min: 4, max: 12, about: 'How many upright energy bars make up the wall; the blinking gaps sit between them.' },
    gapOpen: { default: 0.56, min: 0.24, max: 0.86, about: 'How wide a gap opens when it blinks on, as a share of one bar cell.' },
    flicker: { default: 0.85, min: 0.2, max: 1, about: 'How strongly the gaps blink open: 1 snaps fully open, low values only crack the bars.' },
    blink: { default: 3, min: 1, max: 6, about: 'Gap blink cycles per second, rounded to whole cycles in each loop.' },
    riseTime: { default: 0.45, min: 0.25, max: 0.8, about: 'Seconds the barrier takes to surge up out of the floor.' },
    flow: { default: 2, min: 0, max: 5, about: 'Upward energy bands travelling along the bars per second; 0 holds them still.' },
    edgeWeight: { default: 1, min: 0.5, max: 2, about: 'Thickness of the bright bar rims, gap rims and the top crest.' },
    motes: { default: 12, min: 0, max: 24, about: 'Rising motes drifting up the face of the wall per second; 0 for none.' },
    sparks: { default: 20, min: 0, max: 32, about: 'Sparks that leap off the floor as the barrier erupts and shake loose on stop; 0 for none.' },
  },
  variants: {
    sapphire: {
      about: 'A deep sapphire barrier gate: narrow, tall and cool blue with bold blinking gaps and a slow rise.',
      colors: ['#2f8bff', '#0b2f9c', '#a8e4ff'],
      params: { width: 2.0, height: 2.7, bars: 6, gapOpen: 0.7, blink: 2, riseTime: 0.55, edgeWeight: 1.2 },
    },
    alarm: {
      about: 'A crimson security alarm wall: wide red barrier whose gaps snap open and shut fast, with no rising motes.',
      colors: ['#ff334b', '#9c0d24', '#ff9aa8'],
      params: { width: 4.6, height: 2.2, bars: 9, gapOpen: 0.78, blink: 5, flicker: 1, flow: 4, motes: 0 },
      parts: { motes: { off: true } },
    },
    goldenWard: {
      about: 'A golden stoneward: a broad warm barrier with slow blinking gaps, gentle bands and many rising sparks.',
      colors: ['#ffd24a', '#e88b1a', '#fff3c4'],
      params: { width: 3.4, height: 2.8, bars: 6, gapOpen: 0.5, blink: 1, flow: 1, sparks: 22, motes: 16 },
    },
    fortress: {
      about: 'A heavy emerald blockade: wide, tall and thick-rimmed with narrow slow gaps and dense motes.',
      colors: ['#42f58d', '#118a4e', '#c8ffdc'],
      params: { width: 5.4, height: 3.2, bars: 11, gapOpen: 0.42, blink: 2, flicker: 0.6, edgeWeight: 1.8, flow: 2, sparks: 26, motes: 14 },
    },
    glitch: {
      about: 'An unstable violet surge: many thin bars whose gaps chatter open and shut almost constantly as it snaps up fast.',
      colors: ['#c86bff', '#5a1fd6', '#ffd6ff'],
      params: { width: 3.0, height: 2.1, bars: 10, gapOpen: 0.82, blink: 6, flicker: 1, flow: 5, riseTime: 0.3, motes: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
