import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { paddedPatch, patchGlint } from '../../shapes/padded-emblem-flip.ts';

type Controls = 'radius' | 'depth' | 'flipTime' | 'stitches' | 'crest' | 'band' | 'glint';
const life = 1.65;

function build(fx: Fx<Controls>): void {
  const { radius, depth, flipTime, stitches, crest, band, glint } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(-1.4, 1.4);
  const lean = fx.rand.range(-0.14, 0.14);
  const scale = radius * Math.sqrt(fx.intensity) / 0.8;
  const progress = (t: number) => Math.max(0, Math.min(1, (t - 0.1) / flipTime));
  const side = (u: number) => calm ? 1 : -Math.cos(Math.PI * progress(u * life));
  const reveal = flipTime + 0.1;
  const sweep = (u: number) => calm ? -0.24 : Math.max(-1.25, Math.min(1.25, (u * life - reveal - 0.18) * 4.4));
  const size = (u: number) => {
    const t = life * u;
    const pop = ease.outCubic(Math.min(1, t / (calm ? 0.4 : 0.24)));
    const release = 1 - ease.inOut(Math.max(0, Math.min(1, (t - 1.27) / 0.34)));
    const bounce = calm ? 0 : 0.085 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - reveal + 0.15) / 0.32)));
    return scale * pop * release * (1 + bounce);
  };
  const rot = (u: number) => lean + (calm ? 0 : 0.21 * (progress(u * life) - 1));
  const p = { side, depth, stitches: Math.round(stitches), crest, band, sweep, phase };
  const cushionDepth = (u: number) => depth * 0.85 * size(u);
  for (let i = 8; i >= 0; i--) {
    const rear = i > 0
      ? { color: 'secondary' as const, color2: 'secondary' as const, color3: 'primary' as const }
      : { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const };
    fx.shape(paddedPatch, { name: 'cushion', dur: life, facing: 'upright',
      pos: u => [0, 0, (-i / 8) * cushionDepth(u)], size, rot, ...rear, glow: 0, p: { ...p, layer: 0 } });
  }
  for (let i = 2; i >= 0; i--) {
    const rear = i > 0
      ? { color: 'secondary' as const, color2: 'secondary' as const, color3: 'primary' as const }
      : { color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const };
    fx.shape(paddedPatch, { name: 'star', dur: life, facing: 'upright',
      pos: u => [0, 0, (0.14 - i * 0.055) * depth * size(u)], size, rot, ...rear, glow: 0, p: { ...p, layer: 1 } });
  }
  fx.shape(paddedPatch, { name: 'shine', dur: life, facing: 'upright',
    pos: u => [0, 0, 0.18 * depth * size(u)], size, rot, color: 'core', color2: 'accent',
    glow: fx.look.solid > 0 ? 0 : 0.48, p: { ...p, layer: 2 },
    alpha: calm ? u => 0.46 * Math.sin(Math.PI * u) : 1 });

  // The last bit of reflected light catches the binding, then its neighbour.
  for (let i = 0; i < 2; i++) {
    const angle = lean + (i === 0 ? 0.68 : 0.3) + fx.rand.range(-0.06, 0.06);
    const reach = scale * (0.76 - 0.035 * Math.cos(10 * (angle - lean) + phase));
    fx.shape(patchGlint, { name: 'glints', at: reveal + 0.13 + 0.085 * i, dur: 0.34, facing: 'upright',
      pos: [Math.cos(angle) * reach, Math.sin(angle) * reach, 0.22 * depth * scale],
      size: u => scale * glint * (i === 0 ? 1 : 0.52) * (calm ? 0.5 : 1) * Math.sin(Math.PI * u) ** 2,
      rot: u => lean + (calm ? 0 : 0.65 * (u - 0.5)), color: 'core', color2: 'accent', glow: 0.65 });
  }
  fx.sound('pop', { at: 0.04, pitch: 0.94, volume: 0.42 });
  fx.sound('sparkle', { at: reveal + 0.15, pitch: 1.12, volume: 0.55 });
}

export default defineEffect({
  id: 'ui.padded-emblem-flip', title: 'Padded emblem flip', category: 'ui',
  use: 'Play at the centre of a reward slot when a quilted badge flips over to reveal a shining star.',
  find: {
    en: ['padded emblem flipping with shine', 'plush badge flip', 'quilted patch reveal', 'stitched star insignia', 'shiny fabric medal'],
    zh: ['软垫徽章翻转闪光', '绗缝布章翻面', '星形徽章亮相', '刺绣勋章扫光'],
  },
  timing: 'once', duration: life, extent: 1.64, extentMax: 2.36,
  events: ['achievement'], kind: 'sweep', objects: ['cushion', 'star'],
  params: {
    radius: { default: 1.14, min: 0.74, max: 1.58, about: 'Radius of the sewn patch in units.' },
    depth: { default: 0.28, min: 0.14, max: 0.48, about: 'Thickness of the stuffing seen edge on, relative to the face.' },
    flipTime: { default: 0.58, min: 0.36, max: 0.74, about: 'Seconds from the first tilt to the star facing forward.' },
    stitches: { default: 28, min: 14, max: 42, about: 'Number of stitches around the binding.' },
    crest: { default: 0.46, min: 0.3, max: 0.56, about: 'Reach of the raised star inside the seam.' },
    band: { default: 0.17, min: 0.09, max: 0.31, about: 'Half-width of the moving reflection relative to the patch.' },
    glint: { default: 0.27, min: 0.15, max: 0.38, about: 'Length of the glint tips on the binding.' },
  },
  variants: {
    velvet: { about: 'A thick crimson cushion with a large golden star turns slowly for a grand prize.',
      colors: ['#df3851', '#691535', '#ffbd44', '#fff3b6'], params: { depth: 0.47, flipTime: 0.73, crest: 0.55, band: 0.24 } },
    lapel: { about: 'A little quick-turning pin with coarse thread marks a small achievement.',
      params: { radius: 0.78, depth: 0.15, stitches: 15, flipTime: 0.37, glint: 0.18 }, speed: 1.2 },
    frost: { about: 'A cool silver and blue patch throws a broad gleam and two long ice-blue glints.',
      colors: ['#4f87cc', '#1b305f', '#8deaff', '#f0fcff'], params: { band: 0.31, glint: 0.38, crest: 0.34, stitches: 40 } },
  },
  build, reduced: build,
});
