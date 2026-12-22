import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx, Particle, SpritesSpec } from '../../core/index.ts';

type Params = 'count' | 'width' | 'size' | 'tumble' | 'fall' | 'linger' | 'grains' | 'scatter' | 'grainSize';

function shed(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(3, Math.round(p.count * Math.sqrt(fx.intensity) * (calm ? 0.66 : 1)));
  const motion = calm ? 0.32 : 1;
  const flat = fx.look.solid > 0;
  const shade = (part: string) => {
    const silver = !fx.recoloured(part);
    return (mark: Particle, value: number) => {
      if (!silver) return;
      const c = mark.rgb;
      const grey = (c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2) * value;
      for (const j of [0, 1, 2] as const) c[j] = 0.09 * c[j] + 0.91 * grey;
    };
  };
  const face = shade('petals');
  const crease = shade('folds');
  const ash = shade('dust');
  const shrink = fall(0.52, ease.inOut);
  const grain = fade(0.12, 0.64);
  for (let i = 0; i < n; i++) {
    // Stagger neighbouring petals across the breeze, keeping two different depths of fall.
    const x = ((i + fx.rand.range(0.18, 0.82)) / n * 2 - 1) * p.width;
    const y = 0.78 + (i % 2 ? 0.38 : -0.38) + fx.rand.range(-0.27, 0.27);
    const zBase = (i % 2 ? 1 : -1) * (0.28 + 0.34 * ((i + 0.5) / n)) * (calm ? 0.6 : 1);
    const at = fx.rand.range(0, 0.23);
    const life = p.linger * fx.rand.range(0.82, 1.08);
    const vx = motion * fx.rand.range(-0.54, 0.54);
    const spin = motion * p.tumble * fx.rand.sign() * fx.rand.range(0.65, 1.15);
    const rot = fx.rand.angle();
    const zPetal = (m: Readonly<Particle>) => zBase + (calm ? 0.04 : 0.18) * Math.sin(rot + spin * m.age);
    // Soft-edged marks lose much of their silhouette to the feathered rim.
    const size = p.size * fx.rand.range(0.9, 1.18) / Math.sqrt(fx.look.chunk)
      * (flat ? 1 : 1.58) * (calm ? 1.15 : 1);
    const drift = {
      at, from: { shape: 'point', at: [x, y] }, dir: vx < 0 ? Math.PI : 0,
      speed: Math.abs(vx), spread: 0, gravity: p.fall * (calm ? 0.42 : 1) * fx.rand.range(0.8, 1.1),
    } as const;
    const petal: SpritesSpec = {
      ...drift, sprite: 'petal', count: 1, life, rot, spin, size,
      sizeOver: u => (0.4 + 0.6 * ease.out(clamp01(u * 7))) * shrink(u),
      aspect: 0.68, color: ['primary', 'primary', 'secondary', 'accent', 'accent', 'accent'],
    };
    // A short second lobe runs down the fold, both turning edge-on together.
    const fold = (m: Particle) => {
      const width = 0.63 + 0.37 * Math.abs(Math.cos(rot + spin * m.age));
      m.size *= width;
      m.aspect /= width;
    };
    fx.sprites({
      ...petal, name: 'petals', depthOffset: zPetal,
      each(m) { fold(m); face(m, fx.look.backdrop === 'light' ? 0.76 : 1.4); },
    });
    fx.sprites({
      ...petal, name: 'folds', rot: rot - 0.32, size: size * 0.48, aspect: 1.16,
      depthOffset: m => zPetal(m) + 0.03,
      color: ['primary', 'primary', 'secondary', 'accent', 'accent', 'accent'],
      each(m) { fold(m); crease(m, 0.68); },
    });
    // Grains follow nearly parallel paths from the same birth point. Reveal them only as
    // the face crumbles so a gust or a gravity change carries both parts together.
    fx.sprites({
      ...drift, name: 'dust', sprite: 'mote',
      count: p.grains * Math.sqrt(fx.intensity) * (fx.look.theme.pixel ? 0.45 : 1),
      life: Math.min(life + 0.78, 2.13 - at), dir: 0, speed: [vx - motion * p.scatter, vx + motion * p.scatter],
      spread: 1.4, size: [p.grainSize * 0.75, p.grainSize * (flat ? 1.2 : 2.3)],
      depthOffset: m => zPetal(m) + (m.r[3] - 0.5) * 0.75 * (0.2 + 0.8 * m.u),
      color: ['primary', 'secondary', 'accent', 'primary'], glow: flat ? 0 : 0.12,
      each(m) {
        const birth = (0.49 + 0.42 * m.r[0]) * life;
        const elapsed = clamp01((m.age - birth) / (m.life - birth));
        const envelope = grain(clamp01(elapsed * (1 + 0.32 * m.r[1])));
        m.size *= flat ? envelope : Math.sqrt(envelope);
        m.alpha *= flat ? 1 : envelope;
        ash(m, 1.08);
      },
    });
  }
  fx.sound('sweep', { at: 0.06, pitch: 0.84, volume: 0.24 });
  fx.sound('whoosh', { at: p.linger * 0.53, pitch: 1.42, volume: 0.28 });
}

export default defineEffect({
  id: 'nature.petal-dust',
  title: 'Petals turning to dust',
  category: 'nature',
  use: 'Play over a fading blossom or a defeated forest spirit as its grey petals fall apart in the air.',
  find: {
    en: ['grey petals turning to dust', 'gray petals crumble', 'flower fading to ash', 'withered blossom'],
    zh: ['灰色花瓣化为尘埃', '落花成灰', '花瓣凋零'],
  },
  events: ['death.enemy'],
  timing: 'once',
  duration: 2.28,
  extent: 3.5,
  extentMax: 5.4,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 9, min: 5, max: 15, about: 'Number of falling petals.' },
    width: { default: 1.53, min: 0.7, max: 2.1, about: 'Half the width of the petal shower.' },
    size: { default: 0.61, min: 0.39, max: 0.76, about: 'Radius of a petal before it crumbles.' },
    tumble: { default: 3.2, min: 0.6, max: 5.6, about: 'How fast the petals turn and fold.' },
    fall: { default: 1.68, min: 1, max: 2.3, about: 'Downward acceleration of the flower fragments.' },
    linger: { default: 1.16, min: 0.85, max: 1.34, about: 'Seconds for a petal to break down.' },
    grains: { default: 15, min: 6, max: 24, about: 'Dust grains released by each petal.' },
    scatter: { default: 0.49, min: 0.18, max: 0.74, about: 'Speed at which the grains separate.' },
    grainSize: { default: 0.056, min: 0.038, max: 0.08, about: 'Radius of each grain of dust.' },
  },
  variants: {
    turnBrown: {
      about: 'Pink petals turn brown as they fall from a dying blossom.',
      colors: ['#ffb3cf', '#ce7035', '#87441e'],
      params: { linger: 1.34, grains: 6, tumble: 1.6, size: 0.69 },
    },
    frost: {
      about: 'A tight cluster breaks into ice crystals for a frost spell.',
      colors: ['#9decff', '#367bc4', '#ccffff'],
      params: { width: 0.82, linger: 0.9, grains: 21, scatter: 0.7 },
    },
    embers: {
      about: 'A few large crimson petals shed bright cinders over a burned grove.',
      colors: ['#f14a39', '#bd2821', '#ffb92e'],
      params: { count: 5, fall: 1.2, size: 0.74, grainSize: 0.078 },
    },
    goldenGlow: {
      about: 'Gold petals fade slowly into a lingering cloud of glowing golden dust.',
      colors: ['#ffd54a', '#ff9e1c', '#fff2a8'],
      glow: 4,
      speed: 0.62,
      params: { linger: 1.34, fall: 1, grains: 24, scatter: 0.18, grainSize: 0.08 },
      parts: { dust: { glow: 4, size: 1.7, density: 1.2 } },
    },
  },
  build(fx) { shed(fx, false); },
  reduced(fx) { shed(fx, true); },
});
