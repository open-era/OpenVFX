import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { faceBust } from '../../shapes/letters-around-face.ts';

type Params = 'count' | 'radius' | 'rise' | 'letterSize' | 'turns' | 'faceSize' | 'radiance' | 'motes' | 'trail';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.5;
// How much of the face quad its head and shoulders fill.
const FACE_SPAN = 1.06;
const UP = Math.PI / 2;
// Letters picked when the play gives none (a bare number such as '+25' is not lettering).
const FALLBACK = ['A', 'E', 'I', 'O', 'U', 'S', 'R', 'N', 'T', 'L'];

const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** The letters the play shows: the text's own letters, or the fallback set. */
function glyphsOf(label: string): string[] {
  const trimmed = label.trim();
  const letters = /^[+-]?\d+$/.test(trimmed) || trimmed === '' ? [] : Array.from(trimmed).filter((c) => c.trim() !== '');
  return letters.length > 0 ? letters : FALLBACK;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, rise, letterSize, turns, faceSize, radiance, motes, trail } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const climb = rise * (calm ? 0.35 : 1) * k;
  const whole = Math.max(1, Math.round(turns));
  const baseY = 0.04;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const glyphs = glyphsOf(fx.label);
  const startA = -UP + fx.rand.range(-0.35, 0.35);
  const swirlA = fx.rand.angle();
  const roles: readonly Role[] = ['primary', 'accent', 'core'];
  const faceSpan = FACE_SPAN * faceSize;
  const arc = 0.15 * (calm ? 0.55 : 1);

  // ---- 1. Soft halo behind the head (glowing themes only, so flat themes stay crisp).
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: PERIOD, pos: [0, baseY + 0.04], size: faceSpan * 1.5,
      color: 'primary', color2: 'core', glow: 0.85,
      alpha: (u) => radiance * (calm ? 0.34 : 0.3 + 0.09 * Math.sin(TAU * u)),
      p: { radius: 0.95, power: 1.9 },
      close: { alpha: keys([0, 1], [0.55, 0]), size: keys([0, 1], [0.7, 1.2]) },
    });
  }

  // ---- 2. The face the letters circle: a calm bust with soft hair, eyes that blink and a faint rim light.
  const blink = keys([0, 0], [0.56, 0], [0.6, 1], [0.66, 0], [1, 0]);
  const faceClose = flat
    ? { size: keys([0, 1], [0.5, 1], [0.8, 0], [1, 0]) }
    : { size: keys([0, 1], [0.6, 1], [1, 1.04]), alpha: keys([0, 1], [0.45, 1], [0.9, 0]) };
  fx.shape(faceBust, {
    name: 'face', dur: PERIOD,
    pos: (u) => [0, baseY + (calm ? 0 : 0.022 * Math.sin(TAU * u))],
    size: faceSpan,
    color: 'core', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.2,
    p: { blink: (u) => (calm ? 0 : blink(u)), glance: (u) => (calm ? 0.012 : 0.022 * Math.sin(TAU * u)), rim: flat ? 0.25 : 0.55 },
    close: faceClose,
  });

  // ---- 3. A luminous swirl trailing round the face where the letters ride.
  if (trail > 0.01) {
    const halfArc = Math.PI * 0.92;
    const swirlPath = (s: number, u: number): [number, number] => {
      const phi = swirlA + TAU * whole * u + (s - 0.5) * halfArc;
      return [Math.cos(phi) * R * 0.99, baseY + Math.sin(phi) * R * 0.76 + climb * (u - 0.5)];
    };
    const bandW = 0.15 * trail * (flat ? 1.15 : 1);
    fx.ribbon({
      name: 'swirl', dur: PERIOD, segments: 24,
      path: swirlPath,
      width: (u) => bandW * keys([0, 0], [0.12, 1], [0.84, 1], [1, 0])(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.72,
      color: ['secondary', 'primary', 'accent'], glow: 0.8,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.9], [0.82, 0.9], [1, 0]),
      close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // ---- 4. The glowing letters spiralling up around the face, each with its own phase and tilt.
  const cap = letterSize * k;
  for (let i = 0; i < n; i += 1) {
    // Each letter holds its own place round the ring, so the ring stays evenly spread as it climbs.
    const lane = i / n;
    const a0 = startA + lane * TAU + fx.rand.range(-0.22, 0.22) / n;
    const rad = R * fx.rand.range(0.93, 1.07);
    const tilt = fx.rand.range(-0.09, 0.09);
    const glyph = glyphs[i % glyphs.length]!;
    const role = roles[i % roles.length]!;
    const env = fade(0.16, 0.26);
    const flatEnv = (u: number): number => smooth(u / 0.14) * smooth((1 - u) / 0.24);
    const angle = (u: number): number => a0 + TAU * whole * u;
    const pos = (u: number): [number, number] => {
      const a = angle(u);
      return [Math.cos(a) * rad * 0.97, baseY + 0.05 + Math.sin(a) * rad * 0.73 + climb * (u - 0.5)];
    };
    fx.text({
      name: 'letters', text: glyph, dur: PERIOD, loop: true,
      pos,
      size: (u) => cap * (flat ? flatEnv(u) : 0.86 + 0.14 * env(u)),
      rot: (u) => Math.cos(angle(u) + TAU * 0.25) * arc + tilt,
      color: role,
      alpha: flat ? 1 : env,
      close: flat ? { size: keys([0, 1], [0.5, 1], [0.78, 0], [1, 0]) } : { alpha: keys([0, 1], [0.5, 0]) },
    });
  }

  // ---- 5. Small motes lifting around the face, lit by the letters.
  if (motes > 0) {
    const rate = motes * fx.intensity * (calm ? 0.5 : 1);
    fx.sprites({
      name: 'motes', sprite: 'mote', dur: PERIOD, rate,
      life: [0.5, 1], from: { shape: 'ring', r: R * 0.96, at: [0, baseY + 0.05] },
      dir: UP, spread: 1.15, speed: [0.16 * k, 0.4 * k], gravity: -0.38, drag: 1.25,
      size: [0.05, 0.085], sizeOver: keys([0, 0.2], [0.2, 1], [0.76, 0.72], [1, 0]),
      alphaOver: flat ? undefined : fade(0.16, 0.34),
      wobble: calm ? undefined : { amp: 0.035, freq: 1.3 },
      color: ['core', 'primary', 'accent'], glow: 0.92,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.sound('sparkle', { loop: true, volume: 0.28, pitch: 1.12 });
  fx.sound('sweep', { when: 'stop', volume: 0.32, pitch: 1.1 });
}

export default defineEffect({
  id: 'text.letters-around-face',
  title: 'Glowing letters rising around a face',
  category: 'text',
  use: 'Place at the centre of a character portrait or face as glowing letters swirl upward around the head, and stop it when the charm or blessing ends.',
  find: {
    en: ['glowing letters rising around face', 'letters spiralling around a head', 'luminous alphabet circling a face', 'glowing glyphs orbiting a portrait', 'floating letters rising around someone'],
    zh: ['发光字母绕脸上升', '字母环绕面部漂浮', '光辉字符绕人像升起', '环绕脸庞的发光文字'],
  },
  events: ['buff.attack', 'buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.05,
  extentMax: 2.85,
  needs: ['text'],
  kind: 'glyph',
  objects: ['face'],
  params: {
    count: { default: 8, min: 4, max: 10, about: 'Number of glowing letters spread around the face.' },
    radius: { default: 0.95, min: 0.72, max: 1.15, about: 'Radius of the letters’ orbit around the face in units.' },
    rise: { default: 1.0, min: 0.35, max: 1.5, about: 'How far a letter climbs during one loop.' },
    letterSize: { default: 0.37, min: 0.22, max: 0.48, about: 'Cap height of each glowing letter in units.' },
    turns: { default: 1, min: 1, max: 2, about: 'Whole turns the letters make around the face per loop.' },
    faceSize: { default: 0.95, min: 0.74, max: 1.12, about: 'Half-size of the head-and-shoulders bust in units.' },
    radiance: { default: 0.75, min: 0.2, max: 1.3, about: 'Strength of the soft halo glowing behind the face.' },
    motes: { default: 12, min: 0, max: 26, about: 'Glowing motes rising around the face per second; 0 for none.' },
    trail: { default: 0.75, min: 0, max: 1.2, about: 'Width of the luminous swirl trailing the letters; 0 for none.' },
  },
  variants: {
    goldenHymnal: {
      about: 'Warm gold letters rise slowly around a softly lit face in a broad halo.',
      colors: ['#ffcf52', '#8a3f2a', '#fff0b8'],
      speed: 0.82,
      params: { rise: 1.3, radius: 1.08, letterSize: 0.36, radiance: 1.15, motes: 20 },
    },
    violetCharm: {
      about: 'A close ring of violet letters winds twice around the face with a bright swirl.',
      colors: ['#b17cff', '#3a1f82', '#7cf2ff'],
      params: { turns: 2, count: 10, radius: 0.84, rise: 0.8, letterSize: 0.28, trail: 1.1 },
    },
    quietWhisper: {
      about: 'Six pale rose letters drift gently upward around the face with few motes.',
      colors: ['#ff9ec4', '#6b2a55', '#ffe8f1'],
      params: { count: 6, rise: 0.6, letterSize: 0.26, motes: 6, trail: 0, radiance: 0.5 },
      parts: { swirl: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
