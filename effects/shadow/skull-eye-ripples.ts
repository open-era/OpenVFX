import { defineEffect, ease, keys } from '../../core/index.ts';
import { hollowSkull, skullBeacon, skullCrest, skullRefraction } from '../../shapes/skull-eye-ripples.ts';

type Control = 'skull' | 'spacing' | 'jaw' | 'iris' | 'count' | 'radius' | 'depth' | 'width' | 'travel' | 'bend';

export default defineEffect({
  id: 'shadow.skull-eye-ripples',
  title: 'Glowing skull eyes ripple the air',
  category: 'shadow',
  use: 'Play between the eye sockets as a skull wakes up and sends waves of pressure through the air.',
  find: {
    en: ['glowing skull eyes ripple air', 'skull gaze shockwaves', 'spectral eyes distort the air', 'undead stare sends out rings', 'pulsing eye sockets'],
    zh: ['骷髅眼睛发光引起空气波纹', '骷髅凝视冲击波', '亡灵双眼扭曲空气', '眼窝发光涟漪'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, extent: 2.51, extentMax: 3.24,
  kind: 'rings', objects: ['skull'], needs: ['scene-image'], elemental: true,
  params: {
    skull: { default: 1.53, min: 1.13, max: 1.86, about: 'Size of the skull and its eyes in world units.' },
    spacing: { default: 0.31, min: 0.275, max: 0.355, about: 'Distance from the nose to each eye in skull units.' },
    jaw: { default: 0.25, min: 0.15, max: 0.36, about: 'Length of the teeth below the cheekbones.' },
    iris: { default: 0.25, min: 0.18, max: 0.33, about: 'Spread of the eye light relative to the skull.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of pressure waves from each socket.' },
    radius: { default: 1.7, min: 1.22, max: 2.17, about: 'Distance a crest travels from its eye in world units.' },
    depth: { default: 0.81, min: 0.58, max: 1, about: 'Height of the ripples relative to their width.' },
    width: { default: 0.075, min: 0.045, max: 0.115, about: 'Thickness of the leading edge of each wave.' },
    travel: { default: 0.88, min: 0.66, max: 1.05, about: 'Seconds for one ripple to spread and dissolve.' },
    bend: { default: 0.034, min: 0.01, max: 0.059, about: 'Waviness of each ring and strength of the air distortion.' },
  },
  variants: {
    banshee: { about: 'A pale screaming skull sends four narrow waves out in rapid succession.',
      colors: ['#84f0ee', '#285480', '#b2ff9e', '#f0fffc'], params: { count: 4, jaw: 0.36, depth: 0.61, width: 0.048, travel: 0.69, radius: 2.1 } },
    deathKnell: { about: 'Two slow, heavy gold ripples swell around a large skull.',
      colors: ['#ecac49', '#6f3132', '#ffdf8e', '#fff4da'], speed: 0.76, params: { count: 2, skull: 1.85, width: 0.112, depth: 1, travel: 1.04, iris: 0.31 } },
    haunted: { about: 'Small violet eyes send ragged, close ripples across a short face.',
      colors: ['#be82ff', '#572f80', '#ff63b5', '#fff3fc'], params: { radius: 1.26, jaw: 0.16, skull: 1.21, bend: 0.058, spacing: 0.35, iris: 0.19 } },
  },
  build(fx) {
    const { skull, spacing, jaw, iris, count, radius, depth, width, travel, bend } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.next() * Math.PI * 2;
    const crack = fx.rand.next() * 0.44 - 0.22;
    const n = calm ? 1 : Math.round(count);
    const launch = 0.21;
    const gap = Math.min(0.42, (1.6 - launch - travel) / Math.max(1, n - 1));
    const life = 1.53;
    const open = keys([0, 0], [0.12, 1], [0.74, 1], [0.95, 0]);
    const face = (u: number) => k * skull * ease.out(open(u));
    // Each change in the gaze leads the crest by a fraction of a beat.
    const power = (u: number) => {
      if (calm) return 0.6 + 0.18 * Math.sin(Math.PI * u);
      const t = (u * life - launch) / gap;
      const beat = Math.min(n - 1, Math.max(0, Math.round(t)));
      return 0.49 + 0.51 * Math.exp(-((t - beat) ** 2) * 13);
    };
    fx.shape(hollowSkull, { name: 'skull', dur: life, facing: 'upright', pos: [0, 0, -0.10 * skull * k], size: face,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { spacing, jaw, crack, light: power } });

    for (let i = 0; i < n; i++) {
      const at = launch + i * gap;
      const dur = calm ? 1.16 : travel;
      const offset = skull * spacing * k;
      const progress = (u: number) => calm ? 0.33 + 0.26 * ease.smooth(u) : 0.36 * u + 0.64 * ease.out(u);
      const front = (u: number) => k * (0.09 + (radius - 0.09) * progress(u));
      const span = (u: number) => front(u) / 0.844;
      const fade = keys([0, 0], [0.075, 1], [0.53, 0.96], [0.93, 0]);
      const wobble = phase + 2.4 * i;
      for (const side of [-1, 1]) {
        // Send each pressure crest forward out of its eye socket into +z space.
        fx.shape(skullCrest, { name: 'ripples', at, dur, facing: 'upright',
          pos: (u) => [side * offset, 0, (0.04 + 0.56 * progress(u)) * k],
          size: [span, u => span(u) * depth], alpha: fade, glow: 0.52,
          color: 'secondary', color2: i % 2 ? 'primary' : 'accent', color3: 'core',
          p: { side, phase: wobble, travel: progress, bend,
            width: u => Math.min(0.16, k * width * (1 - 0.56 * u) / span(u)) } });
      }
      if (!calm) fx.post(skullRefraction, { name: 'ripples', at, dur, anchored: true, fallback: 'none',
        p: { spacing: offset, radius: front, depth, width: width * k * 2.9, force: u => k * bend * 2.8 * fade(u) } });
    }

    for (const side of [-1, 1]) {
      fx.shape(skullBeacon, { name: 'eyes', dur: life, facing: 'upright', pos: u => [side * spacing * face(u), 0, -0.02 * skull * k],
        size: u => iris * face(u) * (0.78 + 0.38 * power(u)), color: 'accent', color2: 'primary', color3: 'core', glow: 0.91,
        p: { power, flare: u => 0.26 + 0.68 * power(u) } });
    }
    fx.sound('sparkle', { at: 0.07, volume: 0.32, pitch: 0.56 });
    fx.sound('hit', { at: launch, volume: 0.31, pitch: 0.64 });
  },
});
