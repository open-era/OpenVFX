import { defineEffect, keys, TAU } from '../../core/index.ts';
import { waxSealCrumbs } from '../../shapes/wax-seal-crumbs.ts';

// The seal medallion hangs above the origin; crumbs shed from its rim in 3D and fall under gravity.
const SEAL_Y = 0.86;
// Flat 2D previews look down on the ground plane 30 degrees, so mesh height is divided by cos(30).
const VIEW_SQUASH = 0.866;

export default defineEffect({
  id: 'ambient.sparkling-seal-crumbs',
  title: 'Sparkling crumbs falling from seal',
  category: 'ambient',
  use: 'Place over a stamped wax seal, sealed crest or wax-stopped letter as its rim crumbles and sheds glinting crumbs that fall and sparkle away.',
  find: {
    en: ['sparkling crumbs falling from seal', 'glinting crumbs shed from a wax seal', 'wax seal shedding sparkling crumbs', 'gleaming crumb shower off a seal', 'sealed crest trickling sparkling dust', 'wax medallion crumbling into glitter'],
    zh: ['封蜡落下闪亮碎屑', '蜡印掉落闪光碎粒', '封印碎屑飘落', '印章洒落闪亮碎屑', '蜡封掉落金粉', '印章碎屑飘落闪光'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: 2.6,
  center: [0, 0.05],
  extent: 1.62,
  extentMax: 2.5,
  kind: 'grains',
  objects: ['seal'],
  params: {
    sealSize: { default: 0.52, min: 0.38, max: 0.68, about: 'Half size of the wax seal medallion.' },
    crumbs: { default: 16, min: 6, max: 34, about: 'Number of chunky crumbs that break off the rim and tumble down.' },
    crumbSize: { default: 0.105, min: 0.07, max: 0.15, about: 'Half size of a typical chunk crumb.' },
    glints: { default: 64, min: 20, max: 110, about: 'Number of sparkling glints that wink as they fall.' },
    glintSize: { default: 0.06, min: 0.038, max: 0.082, about: 'Half size of a falling glint.' },
    dust: { default: 170, min: 60, max: 320, about: 'Number of fine powder grains crumbled off the seal.' },
    fall: { default: 3.2, min: 1.6, max: 4.2, about: 'Downward acceleration of the falling crumbs.' },
    scatter: { default: 0.78, min: 0.25, max: 1.05, about: 'Sideways scatter of crumbs leaving the rim.' },
    shine: { default: 0.55, min: 0, max: 1, about: 'Strength of the sheen that sweeps across the wax; 0 for no sheen.' },
  },
  variants: {
    gilded: { about: 'A gilded amber wax seal throws a bright shower of warm gold glints.', colors: ['#d9a13c', '#7c4b16', '#ffe28a', '#fff7dc'], params: { glints: 96, glintSize: 0.072, shine: 0.85 } },
    crimson: { about: 'A large red sealing-wax stamp sheds a heavy shower of crumbs and glints.', colors: ['#c92a2a', '#6f1118', '#ff7a5c', '#ffe6d9'], params: { sealSize: 0.62, crumbs: 22, shine: 0.65, fall: 3.5 } },
    dustySpill: { about: 'A slow, fine spill of powder with only a few chunky crumbs breaking away.', params: { dust: 300, crumbs: 8, crumbSize: 0.075, fall: 2, scatter: 0.5, glints: 36 }, speed: 0.9 },
    heavyCrumb: { about: 'Large chunks crack off and drop fast in a short, weighty crumble.', params: { crumbs: 28, crumbSize: 0.14, dust: 80, glints: 26, glintSize: 0.06, fall: 4.2, scatter: 1 }, speed: 1.1 },
  },
  build(fx) {
    const { sealSize, crumbs, crumbSize, glints, glintSize, dust, fall, scatter, shine } = fx.p as Record<
      'sealSize' | 'crumbs' | 'crumbSize' | 'glints' | 'glintSize' | 'dust' | 'fall' | 'scatter' | 'shine', number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const r = sealSize;
    const quad = r * 1.32;
    const seed = fx.rand.range(0.6, 5.4);

    // 1. The wax seal medallion itself (object part `seal`): its lower rim is nibbled away as crumbs fall.
    fx.shape(waxSealCrumbs, {
      name: 'seal', dur: fx.duration, pos: [0, SEAL_Y], size: [quad, quad],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.12 : 0,
      alpha: keys([0, 0], [0.06, 1], [0.8, 1], [0.96, 0], [1, 0]),
      p: {
        seed,
        wear: keys([0, 0], [0.18, 0.05], [0.7, 0.58], [0.97, 0.96], [1, 1]),
        shine: u => -1.1 + 2.7 * u,
        gloss: shine,
      },
    });

    // 2. Chunky crumbs tumble down in 3D from the seal's rim in three waves.
    const waveAt = [0.08, 0.42, 0.78];
    const waveShare = [0.4, 0.34, 0.26];
    for (let w = 0; w < 3; w++) {
      const n = Math.max(1, Math.round(crumbs * (waveShare[w] ?? 1 / 3) * fx.intensity));
      fx.mesh({
        name: 'crumbs', geometry: 'shards', at: (waveAt[w] ?? 0.12) + fx.rand.range(-0.03, 0.03), dur: 1.3,
        count: n, pos: [0, 0, SEAL_Y / VIEW_SQUASH], radius: r * 0.88,
        size: u => crumbSize * k * (1 - 0.15 * u * u),
        speed: scatter * 0.95 + 0.15, lift: 0.26, gravity: fall, drag: 0.75, spin: 5.2,
        variation: 0.4, erode: keys([0, 0], [0.45, 0], [0.78, 0.72], [1, 1]),
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62,
        emissive: soft ? 0.32 : 0.12, fallback: 'none',
      });
    }

    // 3. Sparkling glints wink among the falling crumbs in 3D.
    fx.sprites({
      name: 'glints', sprite: 'star',
      at: 0.06, emit: 1.4, count: Math.max(2, Math.round(glints * fx.intensity)),
      from: { shape: 'ring', r: r * 0.88, at: [0, SEAL_Y] },
      flight: { from3d: { shape: 'sphere', at: [0, SEAL_Y, 0], r: r * 0.82 }, tilt: 0.16, dragZ: 1.1 },
      dir: -Math.PI / 2, spread: 2.75, speed: [0.16, scatter * 1.2],
      life: [0.55, 1.05], gravity: fall * 0.72, drag: 0.9,
      size: [glintSize * 0.6, glintSize * k * 1.1], aspect: [1, 1.3], rot: [-0.5, 0.5], spin: [-1.2, 1.2],
      sizeOver: keys([0, 0], [0.12, 1], [0.72, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.7, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1,
      each(p) {
        const tw = 0.5 + 0.5 * Math.sin(p.age * 30 + p.r[0] * TAU);
        p.alpha *= 0.35 + 0.65 * tw;
      },
    });

    // 4. Fine powder grains crumble off the lower rim in a 3D box volume and drift down.
    fx.field({
      name: 'dust', sprite: 'mote',
      at: 0.08, emit: 1.38, count: Math.max(4, Math.round(dust * fx.intensity)),
      from3d: { shape: 'box', at: [0, SEAL_Y - r * 0.52, 0], w: r * 1.5, h: r * 0.26, d: r * 0.55 },
      dir: -Math.PI / 2, spread: 1.9, speed: [0.1, scatter * 1.1],
      life: [0.55, 1], gravity: fall * 0.85, drag: 1.15,
      size: [0.024, 0.052], sizeOver: keys([0, 0], [0.15, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.68, 1], [1, 0]),
      glow: 0.7,
    });

    fx.sound('sparkle', { at: 0.16, volume: 0.3, pitch: 1.12 });
    fx.sound('sparkle', { at: 0.92, volume: 0.18, pitch: 1.38 });
  },
});
