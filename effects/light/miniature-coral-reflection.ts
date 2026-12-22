import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { coralGlint, coralMound, coralPane, coralSheen, coralSprig } from '../../shapes/miniature-coral-reflection.ts';

type Params = 'radius' | 'height' | 'colonies' | 'coralHeight' | 'spread' | 'shimmer' | 'echo' | 'glintSize';

interface Piece {
  mound: boolean;
  x: number;
  y: number;
  h: number;
  w: number;
  spread: number;
  seed: number;
  lean: number;
  phase: number;
}

function buildWith(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { radius, height, colonies, coralHeight, spread, shimmer, echo, glintSize } =
      fx.p as Record<Params, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const H = r * height;
    const h = r * coralHeight * 0.47;
    const flat = fx.look.solid > 0;
    const dur = fx.duration;
    const n = Math.max(1, Math.round(colonies));
    const open = (u: number) => ease.outCubic(clamp01((u - 0.015) / 0.1));
    const settle = (u: number) => ease.smooth(clamp01((0.96 - u) / 0.13));
    const env = (u: number) => open(u) * settle(u);
    const fade = (u: number) => ease.smooth(clamp01(u / 0.1)) * ease.smooth(clamp01((0.95 - u) / 0.14));
    const reveal = (u: number) => ease.outCubic(clamp01(u / 0.12)) * ease.smooth(clamp01((0.94 - u) / 0.13));
    const sweep = (u: number) => (calm ? 0.08 : -1.45 + 2.9 * ease.inOut(u));

    const dz = r / 2.3;
    fx.shape(coralPane, {
      name: 'pane', facing: 'upright', pos: (u: number): [number, number, number] => [0, 0, -0.34 * dz * env(u)],
      dur, size: [(u: number) => r * env(u), (u: number) => H * env(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { reveal, rim: 0.02, gleam: glintSize },
      alpha: flat ? 1 : (u: number) => 0.92 * fade(u),
    });

    // The miniature reef stands along a low shelf in the lower half of the pane, leaving open glass above the branches.
    const xMax = Math.max(0.12 * r, 0.78 * r - 0.49 * r * coralHeight);
    const baseY = -0.54 * H;
    const pieces: Piece[] = [];
    for (let i = 0; i < n; i++) {
      const slot = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
      const jitter = fx.rand.range(-0.06, 0.06);
      const x = Math.max(-xMax, Math.min(xMax, xMax * (slot + jitter)));
      const mound = i % 2 === 1;
      const scale = fx.rand.range(0.74, 1.04) * (mound ? 1 : 1 - 0.1 * Math.abs(slot));
      const hp = h * scale;
      const aspect = fx.rand.range(0.82, 1);
      const fan = Math.min(0.72, spread * fx.rand.range(0.8, 1.2));
      const seed = fx.rand.range(0.5, 9.5);
      const lean = fx.rand.range(-0.16, 0.16);
      const phase = fx.rand.range(0, TAU);
      pieces.push({ mound, x, y: baseY + 0.86 * hp, h: hp, w: hp * aspect, spread: fan, seed, lean, phase });
    }
    const echoX = echo * r * 0.7;
    const echoY = -echo * r * 0.38;
    for (const [idx, piece] of pieces.entries()) {
      const { mound, x, y, h: hp, w, spread: fan, seed, lean, phase } = piece;
      const sway = (u: number) => (calm ? 0 : shimmer * 1.3 * Math.sin(TAU * 1.35 * u + phase));
      const drift = (u: number) => (calm ? 0 : shimmer * 0.065 * r * Math.sin(TAU * 1.05 * u + phase + 0.8));
      const tilt = (u: number) => lean + (calm ? 0 : shimmer * 0.16 * Math.sin(TAU * 1.2 * u + phase));
      const zMain = ((mound ? -0.02 : 0.14) + ((idx % 3) - 1) * 0.12) * dz;
      const zEcho = (-0.2 + (mound ? -0.04 : 0.04)) * dz;
      const sizeAt = [(u: number) => w * env(u), (u: number) => hp * env(u)] as const;
      const echoSize = [(u: number) => w * 0.94 * env(u), (u: number) => hp * 0.94 * env(u)] as const;
      const posMain = (u: number): [number, number, number] => [x + drift(u), y, zMain * env(u)];
      const posEcho = (u: number): [number, number, number] => [x + echoX + drift(u) * 1.12, y + echoY, zEcho * env(u)];
      const echoAlpha = flat ? 1 : (u: number) => 0.5 * fade(u);
      if (mound) {
        const moundP = { seed, sway: (u: number) => 0.8 * sway(u) };
        fx.shape(coralMound, {
          name: 'reflections', facing: 'upright', dur, pos: posMain, size: sizeAt, color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: flat ? 1 : fade, glow: flat ? 0.16 : 0.3, p: moundP,
        });
        if (n < 5) {
          fx.shape(coralMound, {
            name: 'echo', facing: 'upright', dur, pos: posEcho, size: echoSize, color: 'accent', color2: 'primary', color3: 'secondary',
            alpha: echoAlpha, glow: flat ? 0.08 : 0.16, p: { seed, sway: (u: number) => 0.8 * sway(u) },
          });
        }
      } else {
        const sprigP = { spread: fan, seed, sway, lean };
        fx.shape(coralSprig, {
          name: 'reflections', facing: 'upright', dur, pos: posMain, size: sizeAt, rot: tilt, color: 'primary', color2: 'secondary',
          color3: 'accent', alpha: flat ? 1 : fade, glow: flat ? 0.16 : 0.3, p: sprigP,
        });
        fx.shape(coralSprig, {
          name: 'echo', facing: 'upright', dur, pos: posEcho, size: echoSize, rot: (u: number) => tilt(u) + 0.025, color: 'accent',
          color2: 'primary', color3: 'secondary', alpha: echoAlpha, glow: flat ? 0.08 : 0.16, p: sprigP,
        });
      }
    }

    fx.shape(coralSheen, {
      name: 'sheen', facing: 'upright', pos: (u: number): [number, number, number] => [0, 0, 0.34 * dz * env(u)],
      dur, size: [(u: number) => r * env(u), (u: number) => H * env(u)],
      color: 'accent', color2: 'core', color3: 'accent', glow: 0.25,
      p: { offset: sweep, breadth: 0.35 * glintSize + 0.012, lean: 0.55 },
      alpha: flat ? 1 : (u: number) => 0.6 * fade(u),
    });

    for (let i = 0; i < 5; i++) {
      const gx = fx.rand.range(-0.64, 0.64) * r;
      const gy = fx.rand.range(-0.1, 0.52) * H;
      const gz = (0.28 + (i % 3) * 0.09) * dz;
      const gscale = fx.rand.range(0.72, 1.25);
      const phase = fx.rand.range(0, TAU);
      const cycles = fx.rand.range(1, 2.2);
      const tiltG = fx.rand.range(-0.5, 0.5);
      const pulse = (u: number) => (calm ? 0.9 : 0.68 + 0.42 * Math.sin(TAU * cycles * u + phase));
      const radiusG = glintSize * r * gscale;
      fx.shape(coralGlint, {
        name: 'glints', facing: 'upright', dur, pos: (u: number): [number, number, number] => [gx, gy, gz * env(u)],
        size: (u: number) => radiusG * pulse(u) * env(u),
        rot: (u: number) => tiltG + (calm ? 0 : 0.35 * Math.sin(TAU * 0.5 * u + phase)),
        color: i % 2 === 0 ? 'core' : 'accent', color2: i % 2 === 0 ? 'accent' : 'core', color3: 'core',
        alpha: flat ? 1 : (u: number) => 0.9 * fade(u), glow: flat ? 0.35 : 0.9, p: { rays: 0.55 },
      });
    }

    fx.sound('shimmer', { at: 0.18, pitch: 1.08, volume: 0.28 });
    fx.sound('sparkle', { at: 0.74, pitch: 1.15, volume: 0.24 });
    fx.sound('chime', { at: 1.55, pitch: 1.28, volume: 0.16 });
  };
}

export default defineEffect({
  id: 'light.miniature-coral-reflection',
  title: 'Miniature coral reflected in glass',
  category: 'light',
  use: 'Place on a window or mirror pane to show a tiny coral reef and its fainter second reflection shimmering on the glass.',
  find: {
    en: ['miniature coral reflections on glass', 'tiny reef reflected in a glass pane', 'small coral mirror reflection', 'glass window with miniature coral'],
    zh: ['玻璃上的微型珊瑚倒影', '玻璃窗中的小珊瑚礁', '镜面微型珊瑚映影'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4,
  extent: 2.3,
  extentMax: 3,
  elemental: true,
  kind: 'reflect',
  objects: ['pane'],
  params: {
    radius: { default: 2.3, min: 1.6, max: 3, about: 'Half-width of the glass pane in world units.' },
    height: { default: 0.74, min: 0.55, max: 0.95, about: 'Height of the pane relative to its width.' },
    colonies: { default: 4, min: 3, max: 6, about: 'Number of miniature coral pieces reflected across the glass.' },
    coralHeight: { default: 0.92, min: 0.55, max: 1, about: 'Scale of every reflected coral colony.' },
    spread: { default: 0.32, min: 0.15, max: 0.5, about: 'How wide the coral fans spread their branching fingers.' },
    shimmer: { default: 0.3, min: 0.1, max: 0.7, about: 'Strength of the glass ripple that sways the reflections.' },
    echo: { default: 0.07, min: 0.02, max: 0.15, about: 'Distance of the fainter back-surface reflection from the coral.' },
    glintSize: { default: 0.085, min: 0.045, max: 0.13, about: 'Size of the twinkling glints and sheen streaks relative to the pane width.' },
  },
  variants: {
    deepSea: {
      about: 'Cool blue-teal reef with a dense low colony and a quiet shimmer.',
      colors: ['#2ec7e8', '#1d328f', '#9bffd8', '#e8ffff'], speed: 0.78,
      params: { colonies: 6, coralHeight: 0.6, spread: 0.46, shimmer: 0.18, glintSize: 0.09 },
    },
    sunlit: {
      about: 'Warm orange and red branching coral under lively glass glints.',
      colors: ['#ff6b3d', '#9c2349', '#ffe078', '#fffbe0'], speed: 1.2,
      params: { colonies: 3, coralHeight: 0.98, spread: 0.25, shimmer: 0.5, echo: 0.1, glintSize: 0.08 },
    },
    moonlit: {
      about: 'A pale violet reef with dim glints and no sweeping sheen.',
      colors: ['#b79bff', '#3f3284', '#efe4ff', '#ffffff'], speed: 0.85,
      params: { colonies: 4, coralHeight: 0.72, spread: 0.22, shimmer: 0.12, echo: 0.13, glintSize: 0.045 },
      parts: { sheen: { off: true } },
    },
    overgrown: {
      about: 'A crowded reef of tall wide coral filling the pane edge to edge.',
      colors: ['#ff5f95', '#6a1f7a', '#ffd76b', '#fff6cf'], speed: 1.05,
      params: { colonies: 6, coralHeight: 1, spread: 0.5, shimmer: 0.4, echo: 0.14, glintSize: 0.12 },
    },
  },
  build: buildWith(false),
  reduced: buildWith(true),
});
