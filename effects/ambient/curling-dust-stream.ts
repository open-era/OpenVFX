import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Param = 'count' | 'grain' | 'spread' | 'curl' | 'reach' | 'sway' | 'width' | 'turns';

function stream(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const phase = fx.rand.next() * TAU;
  const flat = fx.look.solid > 0;
  const amount = Math.sqrt(fx.intensity);
  // A long intake is tangent to the outer turn. Inside the eddy each turn
  // contracts, drawing the finer grains in close to its eye while coiling in depth.
  function point3(s: number, u: number, lane: number): [number, number, number] {
    const t = Math.max(0, (s - 0.42) / 0.58);
    const lead = Math.max(0, 1 - s / 0.42);
    const a = TAU * p.turns * t;
    const wave = Math.sin(TAU * u + phase - 8 * s) * p.sway * (calm ? 0.15 : 1);
    const waveZ = Math.cos(TAU * u + phase - 8 * s) * p.sway * (calm ? 0.15 : 1);
    const r = p.curl * (1 - 0.88 * t) + (lane * p.spread + wave) * (1 - 0.77 * t) * (1 - 0.33 * Math.sin(a) ** 2);
    const z = lead * lead * p.curl * 0.48 + Math.sin(a) * r * 0.72 + (lane * p.spread * 1.45 + waveZ) * (1 - 0.5 * t) - t * p.curl * 0.52;
    return [
      p.reach * (0.32 - 1.32 * lead) + Math.sin(a) * r,
      0.15 - Math.cos(a) * r + lead * lead * p.curl * 0.73,
      z,
    ];
  }
  function point(s: number, u: number, lane: number): Vec2 {
    const [x, y] = point3(s, u, lane);
    return [x, y];
  }

  for (let j = -1; j <= 1; j++) {
    const lane = j * 0.53;
    fx.ribbon({
      name: 'current', segments: 86, tail: 0, head: 1,
      path: (s, u) => point3(s, u, lane * (1 + (calm ? 0.09 : 0.58) * Math.sin(12 * s - TAU * u + phase))),
      color: j === 0 ? ['secondary', 'primary', 'accent'] : j < 0 ? 'secondary' : 'primary',
      width: u => p.width * (j ? 0.49 : 1) * (flat ? 1.55 : 1) * (1 + 0.14 * Math.sin(TAU * u + j)),
      taper: s => Math.sin(Math.PI * s) ** 0.6 * (1 + 0.24 * Math.sin(23 * s + j)),
      alpha: flat ? 1 : 0.54, glow: 0.28,
      close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.29, 1], [0.45, 0]) },
    });
  }

  const n = Math.max(12, Math.round(p.count * amount));
  const visibility = fade(0.12, 0.14);
  for (const loose of [true, false]) {
    const count = Math.round(n * (loose ? 0.33 : 0.67));
    const grains = Array.from({ length: count }, () => ({
      offset: fx.rand.next(),
      lane: (fx.rand.next() - 0.5) * (loose ? 3.5 : 1.05),
      flicker: TAU * fx.rand.next(),
      size: p.grain * (0.66 + 0.68 * fx.rand.next()) * (loose ? 0.81 : 1) * (flat ? 1.24 : 1.65),
    }));
    fx.sim({
      name: loose ? 'strays' : 'grains',
      init: () => ({ drift: 0, speed: 0 }),
      step(state, dt, _t, _rng, io) {
        // Crosswind pushes the stream aside against the pull of the eddy.
        state.speed += (io.wind - 12 * state.drift - 6 * state.speed) * dt;
        state.drift += state.speed * dt;
      },
      draw(state, pen, time, io) {
        const u = (time / 6) % 1;
        const shrink = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.39) : 1;
        const visible = Math.round(count * io.density);
        for (const [i, g] of grains.entries()) {
          const age = calm ? g.offset : (u + g.offset) % 1;
          const a = TAU * u * 2 + g.flicker;
          const [x, y] = point(age, u, g.lane + (calm ? 0 : 0.22 * Math.sin(a)));
          const size = g.size * visibility(age) * shrink * (1 + (calm ? 0.06 : 0.24) * Math.cos(a));
          if (i < visible && size > 0) pen.mark({
            x: x + state.drift * (loose ? 1 : 0.42), y, size, sprite: 'mote',
            color: i % 4 === 0 ? 'secondary' : i % 4 === 1 ? 'accent' : 'primary',
            glow: loose ? 0.32 : 0.69,
          });
        }
      },
    });
  }
  fx.sound('rain', { loop: true, volume: 0.07, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.curling-dust-stream',
  title: 'Curling dust stream',
  category: 'ambient',
  use: 'Place across a draft in a doorway or shaft of light to show suspended dust curling into a tight eddy.',
  find: {
    en: ['floating dust stream curling', 'swirling dust motes', 'dust caught in an eddy', 'spiralling airborne particles'],
    zh: ['卷曲的浮尘流', '空气中的尘埃漩涡', '飘动的尘粒'],
  },
  kind: 'vortex',
  objects: [],
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 6,
  release: 0.7,
  extent: 2.25,
  extentMax: 3,
  params: {
    count: { default: 94, min: 48, max: 145, about: 'Number of grains along the stream.' },
    grain: { default: 0.056, min: 0.034, max: 0.086, about: 'Radius of a typical dust grain.' },
    spread: { default: 0.22, min: 0.09, max: 0.41, about: 'Distance that stray particles wander from the current.' },
    curl: { default: 1.03, min: 0.64, max: 1.36, about: 'Outer radius of the eddy.' },
    reach: { default: 2.12, min: 1.55, max: 2.8, about: 'Distance to the incoming end of the stream.' },
    sway: { default: 0.14, min: 0.04, max: 0.29, about: 'Amplitude of the wave rolling down the stream.' },
    width: { default: 0.066, min: 0.03, max: 0.19, about: 'Thickness of the current behind the grains.' },
    turns: { default: 1.34, min: 0.86, max: 1.78, about: 'Number of turns before the particles disappear.' },
  },
  variants: {
    lakeCurrent: { about: 'Blue bands of water curl into a broad eddy on a lake.',
      colors: ['#49bfda', '#2573bb', '#a4efe8', '#e5ffff'], stretch: [1, 0.59],
      params: { width: 0.18, count: 56, grain: 0.041, turns: 1.12, curl: 1.31, spread: 0.35 } },
    pollen: { about: 'A loose drift of golden pollen rolls slowly in the breeze.',
      colors: ['#ffd766', '#cb7825', '#ffee99'], speed: 0.65,
      params: { count: 72, spread: 0.4, grain: 0.079, turns: 0.93, sway: 0.22 } },
    ash: { about: 'A dense stream of hot ash coils tightly in a fast draft.',
      colors: ['#ff763c', '#af3c39', '#ffc585'], speed: 1.45,
      params: { count: 140, spread: 0.11, turns: 1.73, curl: 0.81, grain: 0.043 } },
    sunsetDust: { about: 'A warm sunset-lit stream curls and breaks into a wide spray of glowing dust.',
      colors: ['#ff7b3a', '#b6355c', '#ffd26a', '#fff1c9'], speed: 1.2, glow: 1.15,
      params: { width: 0.14, count: 138, grain: 0.068, spread: 0.39, sway: 0.24, curl: 1.16, turns: 1.04 } },
    ceilingVent: { about: 'A pale plume of dust drifts down from a ceiling vent and curls slowly into the room.',
      colors: ['#e2d7c2', '#9a8f7c', '#c9bba0', '#fff8ea'], speed: 0.68, glow: 0.68, density: 1.12,
      params: { count: 138, grain: 0.047, spread: 0.38, curl: 1, reach: 2.28, sway: 0.25, width: 0.1, turns: 1.02 },
      parts: {
        current: { rotation: -Math.PI / 2, offset: [0, 0.35], stretch: [1.06, 0.88], opacity: 0.45, size: 0.9 },
        strays: { rotation: -Math.PI / 2, offset: [0, 0.35], stretch: [1.06, 0.88] },
        grains: { rotation: -Math.PI / 2, offset: [0, 0.35], stretch: [1.06, 0.88] },
      } },
  },
  build(fx) { stream(fx, false); },
  reduced(fx) { stream(fx, true); },
});
