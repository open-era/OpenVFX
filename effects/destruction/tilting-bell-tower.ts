import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { belfry, tollingBell } from '../../shapes/tilting-bell-tower.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'destruction.tilting-bell-tower',
  title: 'Tilting bell tower shedding dust',
  category: 'destruction',
  use: 'Play at the foot of a bell tower as its foundation slips and the masonry leans without falling over.',
  find: {
    en: ['tilting bell tower shedding dust', 'leaning belfry', 'church steeple tipping', 'bell swinging as stone dust falls', 'cracking campanile'],
    zh: ['钟楼倾斜落灰', '摇晃的钟塔', '教堂尖塔歪斜', '石塔掉落碎屑', '钟摆扬尘'],
  },
  events: ['break.stone', 'hit.heavy'], timing: 'once', duration: 2.6,
  extent: 2.22, extentMax: 2.85, center: [0.32, 1.7],
  kind: 'spray', objects: ['tower', 'bell', 'footing'],
  params: {
    height: { default: 1.9, min: 1.6, max: 2.18, about: 'Half-height of the tower including the roof clearance.' },
    width: { default: 1, min: 0.84, max: 1.24, about: 'Width of the masonry and bell chamber.' },
    lean: { default: 0.39, min: 0.15, max: 0.56, about: 'Settled tilt of the tower in radians.' },
    slip: { default: 1.12, min: 0.78, max: 1.35, about: 'Seconds over which the footing slips.' },
    swing: { default: 0.3, min: 0.08, max: 0.49, about: 'Swing of the hanging bell in radians.' },
    count: { default: 16, min: 6, max: 30, about: 'Grains knocked loose per broken seam.' },
    cloud: { default: 0.14, min: 0.08, max: 0.21, about: 'Radius of the larger dust puffs.' },
    spread: { default: 0.93, min: 0.45, max: 1.36, about: 'Outward speed of the loosened grit.' },
  },
  variants: {
    tremor: { about: 'A brief shudder leaves only a slight lean and a little grit.', speed: 1.23, params: { lean: 0.17, count: 7, slip: 0.81, swing: 0.13 } },
    landslide: { about: 'A squat tower tips hard and throws off thick clouds of rubble.', params: { height: 1.64, width: 1.23, lean: 0.55, count: 28, cloud: 0.2, spread: 1.27 } },
    cathedral: { about: 'A slender stone spire tips slowly as its brass bell swings wide.', colors: ['#b5c9db', '#35466e', '#ffbc57'], speed: 0.86, params: { height: 2.14, width: 0.88, slip: 1.33, swing: 0.46 } },
    carvedWood: { about: 'A carved wooden belfry in warm oak tones leans and sheds fine pale sawdust and chips instead of stone rubble.', colors: { primary: '#a8692f', secondary: '#5b3418', accent: '#e9c68b', core: '#fdf2d8' }, speed: 0.94, parts: { rubble: { off: true } }, params: { height: 1.98, width: 0.88, lean: 0.36, slip: 1.08, swing: 0.18, count: 28, cloud: 0.19, spread: 0.62 } },
  },
  build(fx) {
    const { height, width, lean, slip, swing, count, cloud, spread } = fx.p as Record<
      'height' | 'width' | 'lean' | 'slip' | 'swing' | 'count' | 'cloud' | 'spread', number>;
    const calm = fx.reduced;
    const puff = cloud / (1 + 0.62 * fx.look.solid);
    const course = fx.rand.range(0, 1);
    const tilt = lean * fx.rand.range(0.95, 1.05);
    const phase = fx.rand.range(-0.26, 0.26);
    const dur = fx.duration;
    const progress = (u: number) => (dur * u - 0.19) / slip;
    const angle = (u: number) => {
      const s = progress(u);
      if (calm) return tilt * (0.35 + 0.33 * smooth(s));
      return tilt * (0.34 * smooth(s * 2.35) + 0.72 * smooth((s - 0.4) * 1.72) - 0.06 * smooth((s - 1) * 4));
    };
    const scale = (u: number) => height * smooth(u / 0.075) * smooth((0.96 - u) / 0.2);
    // Project a moving point on the facade around the lower edge of the plinth.
    const point = (x: number, y: number, u: number): [number, number] => {
      const a = angle(u), c = Math.cos(a), s = Math.sin(a), h = scale(u);
      return [h * (x * width * c + (y + 0.925) * s), h * ((y + 0.925) * c - x * width * s)];
    };
    const pendulum = (u: number) => {
      const time = Math.max(0, dur * u - 0.19);
      // The yoke limits travel relative to the arch, even on the narrowest tower.
      const swingArc = (calm ? 0.03 : swing) * Math.sin(time * 10 + phase) * smooth(time * 4) * Math.exp(-0.85 * Math.max(0, time - slip));
      return -angle(u) + width * (0.18 * angle(u) + 0.31 * swingArc);
    };
    fx.shape(disc, { name: 'footing', space: 'ground', size: [u => scale(u) * width * 0.58, u => scale(u) * 0.23],
      color: 'secondary', alpha: 0.7, p: { hole: -0.1, radius: 0.71 } });
    fx.shape(belfry, { name: 'tower', size: [u => scale(u) * width * 0.41, scale], pos: u => point(0, 0, u), rot: u => -angle(u),
      color: 'primary', color2: 'secondary', color3: 'accent', p: { split: u => smooth(progress(u) * 1.4), course } });
    fx.shape(tollingBell, { name: 'bell', size: [u => scale(u) * 0.172 * width, u => scale(u) * 0.214],
      pos: u => {
        const [x, y] = point(-0.032, 0.514, u);
        const r = 0.195 * scale(u), a = pendulum(u);
        return [x + r * Math.sin(a), y - r * Math.cos(a)];
      }, rot: pendulum, color: 'accent', color2: 'secondary', color3: 'core' });

    // A joint opens, then the sill and finally the roof drop their loose mortar.
    for (const [x, y, beat] of [[-0.28, -0.54, 0.19], [0.29, 0.02, 0.34], [-0.3, 0.53, 0.49],
      [-0.28, 0.51, 0.68], [0.3, 0.54, 0.8], [-0.28, 0.02, 0.97]] as const) {
      const at = 0.19 + slip * beat;
      const [px, py] = point(x, y, at / dur);
      const side = Math.sign(x);
      const trailing = y > 0.45 && x < 0;
      const speed = spread * (calm ? 0.45 : 1) * (trailing ? 0.54 : 1);
      const grains = count * fx.intensity * (trailing ? 0.55 : 1);
      const from3d = { shape: 'box' as const, at: [px, py, 0.06] as [number, number, number], w: 0.13, h: 0.08, d: 0.48 * width };
      const life = Math.min(0.78, Math.sqrt(2 * py / 8.4));
      fx.field({ name: 'dust', at, from3d, sprite: 'puff', count: Math.ceil(grains * 0.43), emit: 0.14,
        dir: side < 0 ? Math.PI : 0, spread: 1.36, tilt: side * 0.23, speed: [0.24 * speed, speed],
        life: [life * 0.68, life], gravity: 4.5, drag: 1.6, flow: { strength: 0.12, z: 0.24, scale: 0.3 },
        size: [puff * 0.6, puff * 1.28], sizeOver: u => (0.43 + 1.2 * smooth(2.3 * u)) * smooth((1 - u) * 1.7),
        alphaOver: u => 0.86 * (1 - u * u), color: ['primary', 'accent', 'core'], glow: 0.08 });
      fx.field({ name: 'grit', at, from3d, sprite: 'shard', count: Math.ceil(grains), emit: 0.16,
        dir: side < 0 ? Math.PI : 0, spread: 1.48, tilt: fx.rand.range(-0.5, 0.5), speed: [0.25 * speed, 1.35 * speed],
        life: [life * 0.61, life], gravity: 8.4, drag: 0.55, spin: [-8, 8], rot: [0, 6.28],
        size: [0.028, 0.071], sizeOver: u => smooth((1 - u) * 4.2), color: ['core', 'accent', 'primary'], glow: 0.12 });
    }
    fx.mesh({ name: 'rubble', geometry: 'chunks', count: Math.ceil(10 * fx.intensity), at: 0.19 + slip * 0.55, dur: 0.47,
      radius: 0.48 * width, size: u => 0.095 * smooth((1 - u) * 2.6), speed: spread * 0.62, lift: 1.3, gravity: 5.8,
      spin: 5, drag: 1.6, variation: 0.55, color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none' });
    fx.sound('heavy', { at: 0.19, volume: 0.54, pitch: 0.67 });
    fx.sound('chime', { at: 0.19 + slip * 0.39, volume: 0.68, pitch: 0.62 });
    fx.sound('hit', { at: 0.19 + slip, volume: 0.4, pitch: 0.56 });
    fx.feel({ at: 0.19 + slip * 0.6, shake: 0.12 });
  },
});
