import { defineEffect, type Fx } from '../../core/index.ts';
import { mailboxSwing } from '../../shapes/mailbox-swing.ts';

type Control = 'radius' | 'swing' | 'reach' | 'box' | 'flag' | 'tufts' | 'shade' | 'linger';

function build(fx: Fx<Control>) {
  const { radius, swing, reach, box, flag, tufts, shade, linger } = fx.p as Record<Control, number>;
  const drift = fx.rand.range(-0.09, 0.09);
  const seed = fx.rand.range(1, 18);
  const angle = (u: number) => {
    const sun = Math.cos(2 * Math.PI * u);
    return drift + swing * (fx.reduced ? 0.33 : sun * (1 + linger * (1 - sun * sun)));
  };
  const size = radius * Math.sqrt(fx.intensity);
  const close = fx.reduced ? { p: { aperture: (u: number) => 1 - 1.35 * u } }
    : { size: (u: number) => Math.max(0, 1 - 1.5 * u * u) ** 3 };
  for (const [layer, name] of (['grass', 'shadow', 'mailbox'] as const).entries()) {
    fx.shape(mailboxSwing, {
      name, size, space: layer === 2 ? undefined : 'ground', glow: 0, close,
      color: layer === 0 && !fx.recoloured(name) ? 'good' : 'primary', color2: 'secondary', color3: 'accent',
      p: { layer, angle, seed, reach, box, flag, tufts, shade, aperture: 1.04, daylight: fx.reduced ? 0.58 : 1 },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.045, pitch: 0.55 });
}

export default defineEffect({
  id: 'shadow.mailbox-swing', title: 'Mailbox shadow swinging across grass', category: 'shadow',
  use: 'Place at the foot of a roadside mailbox to swing its shadow across the lawn as the light changes.',
  find: {
    en: ['mailbox shadow swings across grass', 'mailbox shadow sweeping the lawn', 'moving shadow of a rural mailbox', 'letterbox post shadow with raised flag'],
    zh: ['邮箱的影子在草地上摆动', '信箱投影扫过草坪', '乡间邮箱杆影', '带旗信箱的移动阴影'],
  },
  events: [], kind: 'shadow', objects: ['grass', 'mailbox'],
  timing: 'loop', duration: 6, attack: 0, release: 0.6, extent: 2.6, extentMax: 3.5,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.5, about: 'Half width of the grassy verge in world units.' },
    swing: { default: 0.91, min: 0.34, max: 1.14, about: 'Angle in radians on each side of the post.' },
    reach: { default: 0.45, min: 0.28, max: 0.51, about: 'Length of the post shadow as a fraction of the verge radius.' },
    box: { default: 1, min: 0.73, max: 1.16, about: 'Scale of the arched mail compartment and its projection.' },
    flag: { default: 0.16, min: 0.09, max: 0.21, about: 'Height of the signal flag above the roof in lawn radii.' },
    tufts: { default: 5.8, min: 3.5, max: 9, about: 'Clumps of grass per lawn radius.' },
    shade: { default: 0.85, min: 0.58, max: 0.97, about: 'Depth of the moving shadow over the blades.' },
    linger: { default: 0.21, min: -0.4, max: 0.47, about: 'How long the shadow lingers at the edges of its swing.' },
  },
  variants: {
    afternoon: { about: 'A long, slow shadow crosses dry amber grass under a low sun.', speed: 0.56,
      colors: ['#d5b059', '#51355b', '#ffdf89'], params: { reach: 0.51, swing: 1.12, linger: 0.45, tufts: 6 } },
    spring: { about: 'A small mailbox casts a short shadow over a freshly cut green lawn.',
      colors: ['#78c957', '#254566', '#ffe98b'], params: { box: 0.78, reach: 0.3, swing: 0.56, tufts: 9 } },
    headlights: { about: 'A passing beam swings a sharp silhouette quickly across blue night grass.', speed: 1.7,
      colors: ['#539cb6', '#291c57', '#b3fff6'], params: { shade: 0.96, swing: 1.14, flag: 0.21, box: 1.12, linger: -0.24 } },
  },
  build, reduced: build,
});
