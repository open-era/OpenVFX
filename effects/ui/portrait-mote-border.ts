import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { portraitMoteFrame } from '../../shapes/portrait-mote-frame.ts';

type Param =
  | 'width'
  | 'height'
  | 'corner'
  | 'thickness'
  | 'motes'
  | 'moteSize'
  | 'drift'
  | 'spread'
  | 'glints'
  | 'glintSize'
  | 'halo';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
// Seconds the border and its motes take to gather in and to collapse away after stop().
const RELEASE = 0.6;
// The longest particle life of each stream divides PERIOD, so the streams repeat cleanly.
const MOTE_LIFE: readonly [number, number] = [0.55, 1];
const GLINT_LIFE: readonly [number, number] = [0.35, 0.5];

interface Edge {
  from: Vec2;
  to: Vec2;
  dir: number;
  len: number;
}

/** The four straight stretches of the border, walked clockwise from the top edge. */
function borderEdges(w: number, h: number): Edge[] {
  return [
    { from: [-w, h], to: [w, h], dir: 0, len: 2 * w },
    { from: [w, h], to: [w, -h], dir: -Math.PI / 2, len: 2 * h },
    { from: [w, -h], to: [-w, -h], dir: Math.PI, len: 2 * w },
    { from: [-w, -h], to: [-w, h], dir: Math.PI / 2, len: 2 * h },
  ];
}

/** Shared builder for the full-motion and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const w = p.width;
  const h = p.height;
  const corner = Math.min(p.corner, Math.min(w, h) * 0.45);
  const thickness = p.thickness;
  const span = Math.max(w, h) + thickness * 1.6 + 0.26;
  const phase = fx.rand.next();
  const edges = borderEdges(w, h);
  const totalLen = 4 * (w + h);
  const drift = p.drift * (calm ? 0.35 : 1);
  const moteSize = p.moteSize * k;
  const glintSize = p.glintSize * k;
  const motesRate = p.motes * fx.intensity;
  const glintRate = p.glints * fx.intensity;
  const flat = fx.look.solid > 0;
  const glowR = Math.min(0.24, (0.085 + thickness * 0.9) / span);
  const stud = (0.065 + thickness * 0.7) / span;

  // 1. The portrait border object: a rounded edge with corner studs and a sheen travelling around it.
  fx.shape(portraitMoteFrame, {
    name: 'frame',
    size: span,
    facing: [0, 0, 1],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.55,
    p: {
      hw: w / span,
      hh: h / span,
      corner: corner / span,
      line: (thickness * 0.5 / span) * (flat ? 1.2 : 1),
      stud,
      glow: glowR,
      bloom: p.halo,
      phase,
    },
    close: { size: keys([0, 1], [0.36, 1.04], [0.86, 0], [1, 0]) },
  });

  // 2. Motes drifting clockwise along each edge of the frame, never filling the portrait.
  // 3. Twinkling glints resting on the border between them.
  for (const e of edges) {
    const share = e.len / totalLen;
    if (motesRate > 0) {
      fx.sprites({
        name: 'motes',
        sprite: 'mote',
        rate: motesRate * share,
        life: [MOTE_LIFE[0], MOTE_LIFE[1]],
        from: { shape: 'line', from: e.from, to: e.to },
        depthOffset: (pt) => (pt.r[0] - 0.5) * 0.62 * (0.45 + 0.55 * Math.sin(pt.u * Math.PI)),
        dir: e.dir,
        spread: p.spread,
        speed: [0.55 * drift, 1.25 * drift],
        drag: 0.18,
        gravity: -0.28,
        orbit: [-0.2, -0.07],
        wobble: { amp: 0.042, freq: calm ? 0.9 : 1.8 },
        size: [moteSize * 0.62, moteSize],
        sizeOver: keys([0, 0], [0.15, 1], [0.7, 0.84], [1, 0]),
        alphaOver: fade(0.12, 0.36),
        color: ['core', 'primary', 'accent', 'secondary'],
        glow: 0.85,
        close: {
          size: keys([0, 1], [0.32, 1.12], [0.86, 0], [1, 0]),
          alpha: keys([0, 1], [0.4, 1], [0.86, 0], [1, 0]),
        },
      });
    }
    if (glintRate > 0) {
      fx.sprites({
        name: 'glints',
        sprite: 'flare',
        rate: glintRate * share,
        life: [GLINT_LIFE[0], GLINT_LIFE[1]],
        from: { shape: 'line', from: e.from, to: e.to },
        depthOffset: (pt) => (pt.r[0] - 0.5) * 0.34 + 0.04,
        dir: e.dir,
        spread: 0.5,
        speed: [0.03 * drift, 0.22 * drift],
        drag: 0.4,
        size: [glintSize * 0.58, glintSize],
        sizeOver: keys([0, 0], [0.3, 1], [0.62, 0.58], [1, 0]),
        alphaOver: fade(0.2, 0.45),
        rot: [-0.35, 0.35],
        spin: calm ? [-0.25, 0.25] : [-1.1, 1.1],
        color: ['core', 'accent', 'primary'],
        glow: 0.95,
        close: {
          size: keys([0, 1], [0.26, 1.1], [0.84, 0], [1, 0]),
          alpha: keys([0, 1], [0.3, 1], [0.84, 0], [1, 0]),
        },
      });
    }
  }

  fx.sound('sparkle', { loop: true, volume: calm ? 0.16 : 0.2, pitch: 1.08 });
}

export default defineEffect({
  id: 'ui.portrait-mote-border',
  title: 'Portrait border motes',
  category: 'ui',
  use: 'Play it centred on a character portrait or portrait frame so small motes drift around the border edge while the centre stays clear; stop it when the portrait is deselected.',
  find: {
    en: [
      'drifting motes around portrait border',
      'portrait border motes',
      'motes around frame edge',
      'portrait frame dust drift',
      'character portrait border sparkle',
      'ambient motes frame',
    ],
    zh: ['肖像边框飘浮光点', '头像边框微粒', '边框边缘飘尘', '角色头像框光点', '环绕画框的尘埃', '肖像框星尘'],
  },
  events: ['ui.target', 'ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.05,
  extentMax: 2.75,
  elemental: true,
  kind: 'motes',
  objects: ['frame'],
  params: {
    width: { default: 1.05, min: 0.78, max: 1.3, about: 'Half-width of the portrait border in units.' },
    height: { default: 1.35, min: 1, max: 1.65, about: 'Half-height of the portrait border in units.' },
    corner: { default: 0.14, min: 0.02, max: 0.32, about: 'Rounded corner radius of the border in units.' },
    thickness: { default: 0.055, min: 0.035, max: 0.09, about: 'Thickness of the luminous border line and its corner studs, in units.' },
    motes: { default: 48, min: 14, max: 96, about: 'Drifting motes born along the border each second.' },
    moteSize: { default: 0.08, min: 0.052, max: 0.12, about: 'Half-width of the largest drifting motes, in units.' },
    drift: { default: 0.36, min: 0.12, max: 0.6, about: 'Drift speed of the motes around the border, in units per second.' },
    spread: { default: 0.4, min: 0.12, max: 0.75, about: 'Angular fan of the mote drift around the border tangent, in radians.' },
    glints: { default: 12, min: 4, max: 26, about: 'Twinkling glints appearing on the border each second.' },
    glintSize: { default: 0.105, min: 0.07, max: 0.15, about: 'Half-width of each twinkling glint, in units.' },
    halo: { default: 1, min: 0.35, max: 1.8, about: 'Strength of the soft light around the border in soft themes.' },
  },
  variants: {
    gilded: {
      about: 'A gilded heirloom frame with thick warm brass lines and large slow golden motes.',
      colors: ['#ffd166', '#b4641c', '#fff3c2'],
      params: { thickness: 0.082, corner: 0.21, motes: 32, moteSize: 0.09, drift: 0.24, spread: 0.32, glints: 16, glintSize: 0.125, halo: 1.25 },
    },
    spirit: {
      about: 'A cool spectral aura with dense quick cyan motes swirling briskly around a slim frame.',
      colors: ['#8fe9ff', '#3659cf', '#f2fcff'],
      params: { thickness: 0.042, motes: 82, moteSize: 0.06, drift: 0.56, spread: 0.52, glints: 24, glintSize: 0.085, halo: 1.45 },
    },
    ember: {
      about: 'A hearth-warm portrait border with copper embers lifting more strongly around a medium frame.',
      colors: ['#ffb34d', '#a72f17', '#fff0c6'],
      params: { width: 0.94, height: 1.22, thickness: 0.066, motes: 38, moteSize: 0.095, drift: 0.3, spread: 0.48, glints: 8, glintSize: 0.11, halo: 1.1 },
    },
    quiet: {
      about: 'A restrained minimal indigo frame with slow sparse motes and no sparkles.',
      colors: ['#7f8cff', '#303c94', '#dce4ff'],
      parts: { glints: { off: true } },
      params: { thickness: 0.044, motes: 22, moteSize: 0.066, drift: 0.2, spread: 0.3, halo: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
