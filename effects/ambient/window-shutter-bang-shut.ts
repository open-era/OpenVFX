import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { seamBurst, shutterWindow } from '../../shapes/window-shutter.ts';

type P = Record<'gap' | 'slam' | 'span' | 'count' | 'puff' | 'speed' | 'spread' | 'grit' | 'fall' | 'slats', number>;

function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p as P;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const dur = fx.duration;
    const pace = calm ? 0.82 : 1;
    const halfW = 1.05 * p.span;
    const halfH = 1.38 * p.span;
    const slam = p.slam;
    const s = slam / dur;
    const dustDur = Math.max(0.5, dur - slam - 0.03);
    const kick = p.speed * k * pace;
    const fan = p.spread * (calm ? 0.85 : 1);

    // The leaves start nearly shut and accelerate together, meet at t = slam, rattle to rest and fade.
    const gapAt = keys([0, p.gap], [s * 0.5, p.gap * 0.74], [s * 0.82, p.gap * 0.34], [s, 0],
      [s + 0.04, 0.055], [s + 0.085, 0], [s + 0.13, 0.022], [s + 0.18, 0], [1, 0]);
    const joltAt = keys([0, 0], [s * 0.93, 0], [s, 0.036], [s + 0.03, -0.03], [s + 0.065, 0.022],
      [s + 0.1, -0.014], [s + 0.15, 0.007], [s + 0.22, 0], [1, 0]);
    const sheenAt = keys([0, -1.6], [Math.max(0.02, s * 0.85), -1.15], [Math.min(0.98, s + 0.3), 1.55], [1, 1.6]);

    // 1. The casement window and its two hinged louvred shutter leaves (the object).
    fx.shape(shutterWindow, {
      name: 'shutters', dur, pos: [0, 0],
      size: [halfW, halfH],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: keys([0, 1], [0.84, 1], [0.995, 0], [1, 0]),
      p: {
        gap: u => gapAt(u) / halfH,
        jolt: u => joltAt(u) / halfH,
        slats: p.slats,
        sheen: sheenAt,
      },
    });

    // 2. A thin elliptical pressure ring of dust thrown out along the wall from the seam.
    fx.shape(ring, {
      name: 'dust', at: slam, dur: 0.54 * pace,
      pos: [0, 0],
      size: [u => (0.3 + 0.72 * ease.outCubic(u)) * k * p.span,
        u => (0.45 + 0.96 * ease.outCubic(u)) * k * p.span],
      color: 'secondary', color2: 'primary', color3: 'primary', glow: 0.35,
      alpha: keys([0, 0], [0.06, 0.74], [0.45, 0.46], [1, 0]),
      p: { radius: ramp(0.12, 0.94, ease.outCubic), width: keys([0, 0.3], [0.35, 0.12], [1, 0.02]) },
    });

    // 3. The main billowing dust cloud, an upright procedural volume with a soft bank fallback.
    fx.volume({
      name: 'dust', material: 'earth', fallback: billow,
      at: slam, dur: dustDur,
      pos: u => [0, 0.04 + 0.26 * ease.outCubic(u)],
      size: u => p.puff * k * p.span * (0.62 + 1.28 * ease.outCubic(u)),
      thickness: 0.9, density: 1.2, turbulence: 1, flow: 0.55,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      alpha: keys([0, 0], [0.07, 0.96], [0.55, 0.78], [1, 0]),
      p: { age: u => u, light: keys([0, 2.5], [0.45, 1.8], [1, 0.72]), relief: 1 },
    });

    for (const side of [-1, 1] as const) {
      const dir = side === 1 ? 0 : Math.PI;
      const lean = fx.rand.range(-0.09, 0.09);
      const load = fx.rand.range(0.9, 1.1);

      // 4. Billowing dust puffs kicked out of the seam in a 3D fan along the wall.
      fx.field({
        name: 'dust', sprite: 'puff', at: slam, emit: 0.14 * pace,
        count: Math.max(1, Math.round(p.count * 0.5 * fx.intensity)),
        life: [0.5, 1.02],
        from3d: { shape: 'box', w: 0.1, h: 1.72 * p.span, d: 0.12, at: [0, 0, 0] },
        dir: dir + side * lean, spread: fan, tilt: 0.36,
        speed: [kick * 0.3, kick * load],
        gravity: -0.45, drag: 2.3, dragZ: 1.9,
        flow: { strength: 0.22, scale: 0.62, scroll: 1.2, z: 0.24 },
        size: [p.puff * 0.48 * k, p.puff * (flat ? 1.1 : 1.45) * k],
        sizeOver: keys([0, 0.16], [0.16, 0.66], [0.42, 1], [0.72, 0.9], [1, 0]),
        alphaOver: keys([0, 0], [0.08, 0.92], [0.55, 0.7], [1, 0]),
        color: ['secondary', 'primary', 'core'], glow: 0,
      });

      // 5. Fine grit grains shaken out of the frame and seam, falling under gravity.
      fx.field({
        name: 'grit', sprite: 'mote', at: slam, emit: 0.11 * pace,
        count: Math.max(1, Math.round(p.grit * 0.5 * fx.intensity)),
        life: [0.34, 0.58],
        from3d: { shape: 'box', w: 0.08, h: 1.78 * p.span, d: 0.1, at: [0, 0, 0] },
        dir: dir - side * lean * 0.5, spread: fan * 1.12, tilt: 0.3,
        speed: [kick * 0.42, kick * 1.1],
        gravity: 4.6 * p.fall, drag: 1.75,
        size: [0.034 * k, 0.078 * k],
        sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
        alphaOver: keys([0, 0], [0.06, 0.95], [0.6, 0.82], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.2,
      });

      // 6. Small dry wood flecks tumbling out of the shutter leaves.
      fx.field({
        name: 'flecks', sprite: 'shard', at: slam, emit: 0.07 * pace,
        count: Math.max(1, Math.round(Math.max(3, p.grit * 0.16) * 0.5 * fx.intensity)),
        life: [0.46, 0.62],
        from3d: { shape: 'box', w: 0.06, h: 1.66 * p.span, d: 0.08, at: [0, 0, 0] },
        dir, spread: fan * 0.95, tilt: 0.34,
        speed: [kick * 0.48, kick * 0.98],
        gravity: 5.6 * p.fall, drag: 1.35, spin: [-9, 9],
        size: [0.036 * k * p.span, 0.075 * k * p.span],
        aspect: [1.1, 1.9],
        sizeOver: keys([0, 0.6], [0.15, 1], [0.8, 0.95], [1, 0]),
        alphaOver: keys([0, 0], [0.05, 0.96], [0.72, 0.9], [1, 0]),
        color: ['primary', 'secondary', 'accent'], glow: 0,
      });
    }

    // 7. The bright seam flash as the two leaves meet.
    const flashW = p.span * k;
    fx.shape(seamBurst, {
      name: 'flash', at: slam, dur: 0.3 * pace,
      pos: [0, 0],
      size: [u => (0.16 + 0.32 * ease.outCubic(u)) * flashW,
        u => (0.44 + 0.72 * ease.outCubic(u)) * flashW],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
      alpha: keys([0, 0], [0.06, 1], [0.36, 0.7], [1, 0]),
      p: { width: keys([0, 0.85], [0.3, 0.42], [1, 0.08]), reach: ramp(0.28, 0.78, ease.outCubic) },
    });

    if (!calm) fx.feel({ at: slam, shake: 0.12, hitstop: 14 });
    fx.sound('heavy', { at: slam, pitch: 0.78, volume: 0.68 });
    fx.sound('click', { at: slam, pitch: 0.86, volume: 0.34 });
    fx.sound('whoosh', { at: slam + 0.021, pitch: 1.05, volume: 0.26 });
  };
}

export default defineEffect({
  id: 'ambient.window-shutter-bang-shut',
  title: 'Window shutters bang shut with dust',
  category: 'ambient',
  use: 'Place at the centre of a casement window as its two shutter leaves snap together and kick loose dust from the seam.',
  find: {
    en: ['window shutters bang shut dust', 'shutters slam shut dust puff', 'window shutters snap closed', 'blinds close with a dust puff', 'shutters bang shut'],
    zh: ['百叶窗砰地关合扬尘', '窗扇猛地合上掉灰', '关窗震出灰尘', '窗板砰关尘雾', '窗扇合拢灰尘'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.68,
  extent: 2.85,
  extentMax: 3.4,
  kind: 'vapour',
  objects: ['shutters'],
  params: {
    gap: { default: 0.2, min: 0.06, max: 0.34, about: 'Opening between the shutter leaves before they bang shut, in units.' },
    slam: { default: 0.24, min: 0.14, max: 0.36, about: 'Seconds until the leaves meet and the dust is kicked out.' },
    span: { default: 1, min: 0.8, max: 1.2, about: 'Size of the whole window, frame and shutter leaves.' },
    count: { default: 22, min: 9, max: 34, about: 'Number of billowing dust puffs kicked from the seam.' },
    puff: { default: 0.5, min: 0.3, max: 0.62, about: 'Half size of the dust cloud and its puffs, in units.' },
    speed: { default: 4.8, min: 3, max: 6.4, about: 'Speed the dust, grit and flecks fly out of the seam.' },
    spread: { default: 1.15, min: 0.55, max: 1.7, about: 'Opening angle of the dust fan along the wall, in radians.' },
    grit: { default: 28, min: 12, max: 54, about: 'Number of loose grit grains and wood flecks shaken loose.' },
    fall: { default: 1, min: 0.6, max: 1.4, about: 'Gravity multiplier for the falling grit and wood flecks.' },
    slats: { default: 7, min: 4, max: 10, about: 'Number of louvre slats on each shutter leaf.' },
  },
  variants: {
    storm: {
      about: 'Wide-open shutters batter shut in a gust and throw a broad, fast cloud of dust and grit across the wall.',
      colors: ['#a9bccd', '#3f4f5e', '#e8d3a8', '#fff7e6'],
      params: { gap: 0.32, slam: 0.2, count: 32, puff: 0.58, speed: 6.2, spread: 1.55, grit: 48, fall: 1.3, slats: 8 },
    },
    patio: {
      about: 'Small painted garden shutters tap together quickly and let out a modest warm puff of dust.',
      colors: ['#e3a95c', '#7c4a22', '#ffe2a8', '#fffaf0'],
      scale: 0.86,
      params: { gap: 0.09, slam: 0.16, count: 12, puff: 0.32, speed: 3.4, spread: 0.68, grit: 12, slats: 5 },
    },
    heavyOak: {
      about: 'Tall heavy oak shutters swing slowly shut with a deep bang and a thick settling cloud.',
      colors: ['#b98555', '#4e3018', '#f0c88e', '#fff5e2'],
      params: { gap: 0.27, slam: 0.34, span: 1.12, count: 26, puff: 0.54, speed: 3.7, spread: 1.15, grit: 36, fall: 0.72, slats: 10 },
      speed: 0.85,
    },
    bareWindow: {
      about: 'The dust burst alone, for a window the game already draws on its own.',
      parts: { shutters: { off: true } },
      params: { count: 22, puff: 0.5, speed: 4.9, spread: 1.2 },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
