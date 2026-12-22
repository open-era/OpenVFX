import { defineEffect } from '../../core/index.ts';
import { dogContact, sleepingDog } from '../../shapes/sleeping-dog.ts';

export default defineEffect({
  id: 'shadow.sleeping-dog',
  title: 'Sleeping dog shadow',
  category: 'shadow',
  use: 'Place at the paws of a sleeping dog to cast a resting hound silhouette that breathes slowly.',
  find: {
    en: ['sleeping dog shadow breathing slowly', 'napping hound silhouette', 'puppy asleep on its paws', 'dog chest rising and falling'],
    zh: ['睡狗的影子缓慢呼吸', '趴着打盹的小狗', '熟睡的猎犬剪影', '狗狗胸口起伏'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 1.65, extentMax: 2.2, center: [0, 0.39],
  kind: 'shadow', objects: [],
  params: {
    size: { default: 1.65, min: 1.1, max: 2.2, about: 'Half length of the resting silhouette in world units.' },
    breath: { default: 0.1, min: 0.042, max: 0.16, about: 'Height the rib cage gains on each breath.' },
    inhale: { default: 0.4, min: 0.28, max: 0.6, about: 'Share of each breath spent drawing air in.' },
    ear: { default: 1, min: 0.65, max: 1.24, about: 'Length of the folded ear beside the cheek.' },
    reach: { default: 1, min: 0.81, max: 1.06, about: 'How far the resting front paws stretch forward.' },
    curl: { default: 0.075, min: 0.01, max: 0.21, about: 'Lift at the tip of the tail behind the rump.' },
    fringe: { default: 0.022, min: 0.01, max: 0.042, about: 'Thickness of the narrow band of light at the shadow edge.' },
    contact: { default: 0.075, min: 0.043, max: 0.125, about: 'Depth of the pool of shade under the paws.' },
  },
  variants: {
    puppy: { about: 'A little pup with oversize ears taking quick, deep breaths.', speed: 1.45, params: { size: 1.18, ear: 1.22, reach: 0.84, breath: 0.13, curl: 0.17 } },
    deepSleep: { about: 'A long, quiet exhale with a limp tail in a cool pool of shadow.', speed: 0.72, colors: ['#485273', '#222444', '#98aedf'], params: { inhale: 0.31, curl: 0.015, contact: 0.11, fringe: 0.014 } },
    hearth: { about: 'A stretched out hound with a broad rim of firelight along its back.', colors: ['#ad5846', '#4d263e', '#ffc767'], params: { size: 1.9, reach: 1.05, fringe: 0.039, breath: 0.08 } },
  },
  build(fx) {
    const { size, breath, inhale, ear, reach, curl, fringe, contact } = fx.p as Record<
      'size' | 'breath' | 'inhale' | 'ear' | 'reach' | 'curl' | 'fringe' | 'contact', number>;
    const radius = size * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 0.18;
    const droop = ear * (0.94 + 0.1 * fx.rand.next());
    const lift = breath * (fx.reduced ? 0.28 : 1);
    const air = (u: number) => {
      const t = (u + phase) % 1;
      const f = t < inhale ? t / inhale : (1 - t) / (1 - inhale);
      return f * f * (3 - 2 * f);
    };
    const p = { breath: (u: number) => lift * air(u), ear: droop, reach, softness: fringe,
      curl: (u: number) => curl + lift * 0.2 * air(u + 0.9) };
    const pose = { size: radius, pos: [0, radius * 0.24] as const, glow: 0,
      close: { size: (u: number) => Math.pow(Math.max(0, 1 - u * u * 1.6), 2) } };
    fx.shape(dogContact, { ...pose, name: 'contact', facing: 'floor', color: 'secondary', color2: 'accent',
      p: { depth: contact, width: (u: number) => 0.91 + 0.25 * lift * air(u) } });
    // The resting hound stands as an upright silhouette with narrower shaded slices behind it, so its body has
    // real thickness in depth; the slices sit inside the front outline and stay hidden in 2D.
    for (const [z, s] of [[-0.24, 0.88], [-0.12, 0.94]] as const) {
      fx.shape(sleepingDog, { ...pose, name: 'silhouette', size: radius * s, pos: [0, radius * 0.24, z * radius], facing: 'upright',
        color: 'dark', color2: 'dark', color3: 'dark', p: { ...p, tone: 0.5 } });
    }
    fx.shape(sleepingDog, { ...pose, name: 'silhouette', pos: [0, radius * 0.24, 0], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, tone: fx.recoloured('silhouette') ? 0.82 : 0.32 } });
    fx.shape(sleepingDog, { ...pose, name: 'rim', pos: [0, radius * 0.24, 0.01 * radius], facing: 'upright', color: 'primary', color2: 'accent', p: { ...p, rim: 1 } });
    fx.sound('hit', { volume: 0.025, pitch: 0.55 });
  },
});
