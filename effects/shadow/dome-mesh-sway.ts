import { defineEffect } from '../../core/index.ts';
import { domeFace, domeNet } from '../../shapes/dome-net.ts';

export default defineEffect({
  id: 'shadow.dome-mesh-sway', category: 'shadow',
  title: 'Swaying mesh shadow on a dome',
  use: 'Place at the centre of a cupola base to cast the moving shadow of loose netting over its curved roof.',
  find: {
    en: ['swaying mesh shadow on dome', 'windblown netting shade', 'moving lattice shadow on cupola', 'diamond net shadow'],
    zh: ['穹顶上摇曳的网影', '圆顶网格阴影', '随风摆动的菱形网影'],
  },
  events: ['ambient.dust'], kind: 'shadow', objects: ['cupola', 'rim'],
  timing: 'loop', duration: 4, release: 0.6, extent: 2.15, extentMax: 2.95,
  params: {
    radius: { default: 1.85, min: 1.1, max: 2.55, about: 'Radius of the dome at its base.' },
    count: { default: 4, min: 2.25, max: 6, about: 'Mesh pitches per radius of the dome.' },
    cord: { default: 0.061, min: 0.034, max: 0.105, about: 'Half the thickness of each cord as a fraction of the pitch.' },
    sway: { default: 0.24, min: 0.05, max: 0.46, about: 'Sideways travel of the net in dome radii.' },
    twist: { default: 0.16, min: 0.035, max: 0.34, about: 'How far the loose edge lags the swing.' },
    slant: { default: 0.18, min: -0.45, max: 0.55, about: 'Lateral slope of the casting light over the roof.' },
    softness: { default: 0.065, min: 0.025, max: 0.14, about: 'Width of the penumbra as a fraction of mesh pitch.' },
  },
  variants: {
    fishingNet: { about: 'Broad rope diamonds heave in a harbour breeze.', params: { count: 2.4, cord: 0.09, sway: 0.4, twist: 0.3 } },
    gauze: { about: 'A fine veil drifts slowly over a small skylight.', speed: 0.65, params: { radius: 1.45, count: 5.8, cord: 0.036, sway: 0.1 } },
    sundown: { about: 'Low amber light throws long oblique shadows across a copper roof.', colors: ['#ffb461', '#7a3742', '#ffdc8a'], params: { slant: -0.45, softness: 0.12, twist: 0.08 } },
  },
  build(fx) {
    const { radius, count, cord, sway, twist, slant, softness } = fx.p as Record<'radius' | 'count' | 'cord' | 'sway' | 'twist' | 'slant' | 'softness', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const offset = fx.rand.range(0, 1);
    const motion = fx.reduced ? 0.12 : 1;
    const angle = (u: number) => phase + u * Math.PI * 2;
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 };
    fx.mesh({ name: 'rim', geometry: 'ring3', size: 1.085*r, color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.3, emissive: 0, close,
      fallback: { shape: domeFace, spec: { size: 1.1*r, p: { lip: 1 }, color: 'accent', color2: 'secondary', close } } });
    fx.mesh({ name: 'cupola', geometry: 'dome', size: r, color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.45, emissive: 0, close,
      fallback: { shape: domeFace, spec: { size: 1.1*r, color: 'primary', color2: 'secondary', color3: 'accent', close } } });
    fx.shape(domeFace, { name: 'cupola', size: 1.1*r, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { lip: 2 }, close });
    fx.shape(domeNet, { name: 'netShadow', size: 1.045*r, color: 'secondary', color2: 'primary', color3: 'accent', close,
      p: { count, cord, slant, offset, softness,
        drift: u => motion * sway * (Math.sin(angle(u)) + 0.14*Math.sin(2*angle(u)+0.8)),
        twist: u => motion * twist * Math.cos(angle(u)-0.4),
      } });
    fx.sound('wind', { loop: true, volume: 0.065 });
  },
});
