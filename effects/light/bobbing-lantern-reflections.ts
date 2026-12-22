import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { bobbingLantern, bobbingReflection, bobbingSand, bobbingSwell } from '../../shapes/bobbing-lantern-reflections.ts';

type Controls = 'count' | 'row' | 'size' | 'bob' | 'reflection' | 'sway' | 'crest' | 'glitter' | 'turns';

const SCENE_W = 3.0;
const WAVE_K = 5.0;
const SHORE_Y = 0.29;
const LANTERN_Y = 0.86;

function make(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, row, size, bob, reflection, sway, crest, glitter, turns } = fx.p as Record<Controls, number>;
    const n = Math.max(2, Math.round(count));
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0 : 1;
    const turnCount = calm ? 0 : Math.round(turns);
    const wavePhase = fx.rand.range(0, TAU);
    const flat = fx.look.solid > 0;
    const close = calm
      ? { alpha: (u: number) => Math.max(0, 1 - 1.25 * u) }
      : { size: (u: number) => Math.max(0, 1 - 2.9 * u) ** 2 };

    const lanterns = Array.from({ length: n }, (_, i) => {
      const qx = n > 1 ? (i / (n - 1) - 0.5) * 2 * row / SCENE_W : 0;
      const x = qx * SCENE_W * k;
      const r = size * (0.94 + fx.rand.next() * 0.12);
      const phaseAt = WAVE_K * qx + wavePhase;
      const timeAt = (u: number) => phaseAt - TAU * turnCount * u;
      const bobAt = (u: number) => timeAt(u) - 0.58;
      const y = (u: number) => (LANTERN_Y + bob * motion * Math.sin(bobAt(u))) * k;
      const flick = (u: number) => 0.88 + motion * (0.08 * Math.sin(2 * timeAt(u) + 1.1) + 0.04 * Math.sin(3 * timeAt(u) + 0.4));
      const zLantern = -(0.42 + 0.14 * Math.abs(qx)) * k;
      return {
        qx, x, r, phaseAt, timeAt,
        pos: (u: number): [number, number, number] => [x, y(u), zLantern],
        haloPos: (u: number): [number, number, number] => [x, y(u), zLantern - 0.04 * k],
        tilt: (u: number) => motion * bob * 1.3 * Math.cos(bobAt(u) + 0.5),
        flick,
      };
    });

    fx.shape(bobbingSand, {
      name: 'sand', space: 'ground', size: [SCENE_W * k, 1.25 * k], pos: [0, -0.79 * k, 0.01],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close,
      p: { phase: wavePhase, turns: turnCount, sparkle: glitter },
    });

    for (const l of lanterns) {
      const refL = 1.45 * reflection * (0.8 + 0.2 * l.r) * k;
      const refW = (0.40 * l.r + 1.35 * sway + 0.07) * k;
      fx.shape(bobbingReflection, {
        name: 'reflections', space: 'ground', pos: [l.x, (SHORE_Y + 0.02) * k - refL / 2, 0.032],
        size: [refW, refL / 2 + 0.09 * k],
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.35, close,
        p: { phase: l.phaseAt, turns: turnCount, power: l.flick, sway: sway * k, width: 0.34 * l.r * k, length: refL, glitter },
      });
    }

    fx.shape(bobbingSwell, {
      name: 'waves', space: 'ground', size: [SCENE_W * k, 0.95 * k], pos: [0, 1.10 * k, 0.02],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close,
      p: { phase: wavePhase, turns: turnCount, crest, freq: WAVE_K },
    });

    for (const l of lanterns) {
      if (flat) {
        fx.shape(ring, {
          name: 'halos', facing: 'upright', pos: l.haloPos, size: 0.62 * l.r * k,
          color: 'primary', color2: 'core', p: { radius: 0.86, width: 0.14, bloom: 0 }, glow: 0, close,
        });
      } else {
        fx.shape(glow, {
          name: 'halos', facing: 'upright', pos: l.haloPos, size: 0.66 * l.r * k,
          color: 'primary', color2: 'core', glow: 0.85, alpha: (u: number) => 0.40 * l.flick(u), p: { radius: 1, power: 2.0 }, close,
        });
      }
    }

    for (const l of lanterns) {
      fx.shape(bobbingLantern, {
        name: 'lanterns', facing: 'upright', pos: l.pos, rot: l.tilt,
        size: 0.56 * l.r * k, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.25, close,
        p: { power: l.flick },
      });
    }

    fx.sound('water', { loop: true, volume: 0.14, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'light.bobbing-lantern-reflections',
  title: 'Bobbing lantern reflections',
  category: 'light',
  use: 'Place at the waterline on a night beach as a row of paper lanterns bobs on the waves and throws swaying broken reflections across the wet sand.',
  find: {
    en: ['bobbing lantern reflections on sand', 'lantern reflections on wet sand', 'shore lanterns swaying on waves', 'paper lanterns floating on surf', 'tide lantern light on beach'],
    zh: ['沙滩上摇曳的灯笼倒影', '波浪中漂浮的灯笼', '湿沙上的灯光倒影', '海边灯笼倒影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 3.05, center: [0, 0],
  kind: 'reflect', objects: ['sand', 'waves', 'lanterns'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of lanterns floating on the waves, rounded to a whole lantern.' },
    row: { default: 1.35, min: 0.85, max: 1.95, about: 'Half-width of the row of lanterns along the shore.' },
    size: { default: 1, min: 0.78, max: 1.25, about: 'Scale of each lantern, its halo and its reflection.' },
    bob: { default: 0.16, min: 0.05, max: 0.27, about: 'Height each lantern bobs on the swell.' },
    reflection: { default: 1, min: 0.7, max: 1.35, about: 'Length of the lantern reflections across the wet sand.' },
    sway: { default: 0.2, min: 0.06, max: 0.32, about: 'Sideways sway of each reflection in effect units.' },
    crest: { default: 1, min: 0.55, max: 1.35, about: 'Boldness of the rolling crests and foam at the shoreline.' },
    glitter: { default: 0.65, min: 0, max: 1, about: 'Brightness and number of wet-sand glints around the reflections; 0 for none.' },
    turns: { default: 2, min: 1, max: 3, about: 'Whole wave cycles per loop, rounded to a whole number.' },
  },
  variants: {
    festival: {
      about: 'Four bright lanterns on a high swell throw long warm reflections across the sand.',
      params: { count: 4, row: 1.9, size: 1.12, bob: 0.22, reflection: 1.3, sway: 0.26, crest: 1.3, glitter: 1, turns: 3 },
      colors: ['#ff5a36', '#7a1e5c', '#ffd76a', '#fff3cf'],
    },
    quiet: {
      about: 'Two cool lanterns drift on one slow, low swell with long pale reflections.',
      params: { count: 2, row: 1.1, size: 0.9, bob: 0.08, reflection: 1.1, sway: 0.1, crest: 0.7, glitter: 0.35, turns: 1 },
      colors: ['#7fb6ff', '#2c3a78', '#b6f4ff', '#f4fbff'],
    },
    choppy: {
      about: 'Four small lanterns toss on steep fast swells with broken thin reflections and no halos.',
      params: { count: 4, row: 1.5, size: 0.82, bob: 0.27, reflection: 0.95, sway: 0.3, crest: 1.35, glitter: 0.85, turns: 3 },
      colors: ['#ff8a4a', '#214a6b', '#ffd76a', '#fff6dd'], parts: { halos: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
