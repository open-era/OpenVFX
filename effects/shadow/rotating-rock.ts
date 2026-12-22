import { defineEffect } from '../../core/index.ts';
import { rotatingRock } from '../../shapes/rotating-rock.ts';

function turn(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, height, depth, length, lift, squash, sway } = fx.p as Record<'radius' | 'height' | 'depth' | 'length' | 'lift' | 'squash' | 'sway', number>;
  const phase = fx.rand.range(0, 2 * Math.PI);
  const angle = (u: number) => phase + (calm ? 0.09 * Math.sin(2 * Math.PI * u)
    : 2 * Math.PI * u + sway * Math.sin(2 * Math.PI * u));
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.max(0, 1 - u * u * 1.65) ** 2 };
  const geometry = { angle, height, depth, cast: length, lift, squash };
  // The cast shadow and its penumbra sit on a plane well behind the boulder; the boulder itself stands upright with
  // narrower dark slices behind it, so it has body thickness in depth. All 2D positions stay unchanged.
  const planeZ = [-0.4, -0.38, 0] as const;
  for (const [pass, name] of ['penumbra', 'shadow', 'rock'].entries()) {
    const tinted = fx.recoloured(name);
    const tone = tinted ? 1 : (pass === 2 ? 0.14 : 0.34);
    if (pass === 2) {
      for (const [z, s] of [[-0.24, 0.84], [-0.12, 0.92]] as const) {
        fx.shape(rotatingRock, {
          name, dur: 4, size: size * s, close, pos: [0, 0, z], facing: 'upright', glow: 0,
          color: 'dark', color2: 'dark', color3: 'dark',
          p: { ...geometry, pass, tone: 0.5 },
        });
      }
    }
    fx.shape(rotatingRock, {
      name, dur: 4, size, close, glow: 0, pos: [0, 0, planeZ[pass]!], facing: 'upright',
      color: pass === 1 ? 'secondary' : 'primary',
      ...(pass === 2 ? { color2: 'secondary' as const, color3: 'accent' as const } : {}),
      p: { ...geometry, pass, tone },
    });
  }
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
}

export default defineEffect({
  id: 'shadow.rotating-rock',
  title: 'Rotating rock shadow',
  category: 'shadow',
  use: 'Place beneath a hovering boulder to show its turning shadow, hiding the stone when the game supplies its own.',
  find: {
    en: ['rotating rock shadow', 'spinning boulder cast shadow', 'hovering stone silhouette', 'turning faceted rock'],
    zh: ['旋转岩石的影子', '悬浮石块投影', '旋转巨石阴影'],
  },
  events: [],
  timing: 'loop', duration: 4, release: 0.45,
  extent: 1.9, extentMax: 2.35,
  kind: 'shadow', objects: ['rock'],
  params: {
    radius: { default: 1.9, min: 1.3, max: 2.35, about: 'Half size of the stone and its projected shadow together.' },
    height: { default: 0.82, min: 0.5, max: 1, about: 'Thickness of the boulder from base to crown.' },
    depth: { default: 0.65, min: 0.45, max: 0.94, about: 'Depth of the short axis as it turns into view.' },
    length: { default: 0.56, min: 0.14, max: 0.72, about: 'Sideways cast per unit of elevation under the sun.' },
    lift: { default: 1.16, min: 0.91, max: 1.36, about: 'Height of the turning stone above its shadow.' },
    squash: { default: 0.48, min: 0.3, max: 0.63, about: 'Apparent depth of the cast silhouette on the floor.' },
    sway: { default: 0.33, min: 0.04, max: 0.8, about: 'Ease in and out of the turn as the heavy end swings around.' },
  },
  variants: {
    sunlit: { about: 'A sunlit sandstone boulder turns a golden crown toward the light above a short shadow.',
      colors: ['#d89551', '#775344', '#fff3ab'], params: { height: 0.98, length: 0.22, depth: 0.84, lift: 1.04 } },
    slate: { about: 'A thin slab of blue slate swings low over a long, narrow shadow.',
      colors: ['#7292af', '#34304c', '#c5ebff'], params: { height: 0.51, depth: 0.47, lift: 0.93, length: 0.71, squash: 0.33 } },
    overhead: { about: 'Only the turning shadow crosses the ground beneath an unseen overhead rock.',
      colors: ['#657da0', '#9aafd0'], parts: { rock: { off: true } },
      params: { depth: 0.5, squash: 0.62, length: 0.18, sway: 0.72 } },
    clay: { about: 'A terracotta clay maquette turns slowly on a turntable, casting a soft rounded shadow.',
      colors: ['#b55f38', '#5e3328', '#e0a878'], speed: 0.55,
      params: { height: 0.92, depth: 0.88, length: 0.42, lift: 1.06, squash: 0.56, sway: 0.1 } },
  },
  build(fx) { turn(fx, false); },
  reduced(fx) { turn(fx, true); },
});
