import { defineEffect } from '../../core/index.ts';
import { tautFabric } from '../../shapes/taut-fabric-waves.ts';

const period = 3;
const turn = 2 * Math.PI;

function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
  const { span, depth, folds, lift, sag, hem, thread, surge } = fx.p as Record<
    'span' | 'depth' | 'folds' | 'lift' | 'sag' | 'hem' | 'thread' | 'surge', number>;
  const start = fx.rand.range(0, turn);
  const offset = fx.rand.range(0, 1);
  const calm = fx.reduced;
  const p = {
    depth, folds, sag, hem, thread, lift: lift * (calm ? 0.36 : 1),
    // Three crests pass per cycle. Vary the pace without changing the phase at the seam.
    phase: (u: number) => start + (calm ? 0.22 * Math.sin(turn*u) : 3*turn*u + surge*Math.sin(turn*u)),
    gust: (u: number) => offset + (calm ? 0.025 * Math.sin(turn*u) : u),
  };
  const scale = span * Math.sqrt(fx.intensity);
  const closeSize = (u: number) => Math.max(0, 1 - u / 0.86) ** 2;
  const layer = {
    size: scale, dur: period, glow: 0,
    facing: 'upright' as const,
    close: { size: closeSize },
  };
  fx.shape(tautFabric, { ...layer, name: 'fabric', pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, panel: 0 } });
  fx.shape(tautFabric, { ...layer, name: 'creases', pos: [0, 0, 0.045 * scale], color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, panel: 1 } });
  // Billowing 3D hem ribbons match the shader's top and bottom borders in 2D while surging forward/back in Z in 3D hosts.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'fabric', dur: period, segments: 32,
      path: (s, u) => {
        const x = -1 + 2 * s;
        const tension = 1 - x * x;
        const wave = Math.PI * folds * x - p.phase(u);
        const drive = 0.79 + 0.21 * Math.sin(turn * p.gust(u) - 2.3 * x);
        const disp = p.lift * tension * drive;
        const centre = disp * (Math.sin(wave) + 0.19 * Math.sin(2 * wave + 0.65)) - sag * tension;
        const halfH = depth * (1 - 0.11 * tension) + disp * 0.29 * Math.cos(wave - 0.35);
        const z = disp * 0.45 * Math.cos(wave - 0.25) * scale;
        return [0.81 * x * scale, (centre + side * (halfH - hem * 0.45)) * scale, z];
      },
      width: hem * 0.9 * scale,
      taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['secondary', 'accent', 'secondary'],
      alpha: 0.78,
      glow: 0,
      close: { size: closeSize, alpha: (u: number) => Math.max(0, 1 - u / 0.14) ** 2 },
    });
  }
  fx.shape(tautFabric, { ...layer, name: 'ties', pos: [0, 0, -0.025 * scale], color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, panel: 2 } });
  fx.shape(tautFabric, { ...layer, name: 'gusts', pos: [0, 0, 0.14 * scale], color: 'primary', color2: 'core', p: { ...p, panel: 3 } });
  fx.sound('wind', { loop: true, volume: 0.21, pitch: 1.08 });
}

export default defineEffect({
  id: 'wind.taut-fabric-waves', title: 'Wind waves along taut fabric', category: 'wind',
  use: 'Centre between four tie points to send repeated gusts across a tensioned banner or canvas awning.',
  find: {
    en: ['wind waves along taut fabric', 'wind rippling a stretched banner', 'canvas billowing between ties', 'gusts across a taut sail', 'cloth held at four corners'],
    zh: ['风吹紧绷的布面', '绷紧的横幅随风起伏', '帆布波动', '四角系住的布幔'],
  },
  events: ['weather.storm'], timing: 'loop', duration: period, release: 0.48, elemental: true,
  extent: 2.4, extentMax: 3.2, kind: 'deform', objects: ['fabric', 'ties'],
  params: {
    span: { default: 2.4, min: 1.6, max: 3.2, about: 'Half span of the rigging in effect units.' },
    depth: { default: 0.38, min: 0.22, max: 0.55, about: 'Cloth height as a fraction of the rigging span.' },
    folds: { default: 2.25, min: 1.25, max: 3.8, about: 'Number of wind waves between the two ends.' },
    lift: { default: 0.115, min: 0.045, max: 0.17, about: 'Travel of the hem at the centre, relative to the half span.' },
    sag: { default: 0.045, min: 0.01, max: 0.14, about: 'Downward bow of the cloth between its fixed corners.' },
    hem: { default: 0.053, min: 0.026, max: 0.089, about: 'Width of the woven borders relative to the half span.' },
    thread: { default: 0.015, min: 0.009, max: 0.024, about: 'Weight of the cords and the wind lines beside them.' },
    surge: { default: 1.1, min: 0.2, max: 2.3, about: 'How much the crests speed up and slow down in each gust.' },
  },
  variants: {
    stormSail: { about: 'A broad sea-green sail pulls hard against its ropes in a squall.', colors: ['#2ba8a0', '#123866', '#bcfadb'], speed: 1.35, params: { depth: 0.53, lift: 0.16, folds: 1.65, thread: 0.023, surge: 2.1 } },
    raceBanner: { about: 'A narrow scarlet banner flutters in short fast folds above the finish line.', colors: ['#e93340', '#741839', '#ffcd65'], speed: 1.2, params: { depth: 0.23, folds: 3.6, sag: 0.018, lift: 0.075, hem: 0.038 } },
    linen: { about: 'Loose linen bows gently between its ties in a light breeze.', colors: ['#e7c197', '#986453', '#ffedc3'], speed: 0.52, params: { folds: 1.35, sag: 0.13, lift: 0.058, hem: 0.031 }, parts: { gusts: { off: true } } },
    raceBib: { about: 'A pale race bib with navy print and a yellow safety border flutters on its corner pins in a quick breeze.', colors: ['#f8f5e9', '#2c3e5e', '#ffd23f'], speed: 1.45, scale: 0.86, params: { span: 2.0, depth: 0.34, folds: 3.2, lift: 0.16, sag: 0.026, hem: 0.076, thread: 0.012, surge: 1.9 } },
    glowingTent: { about: 'A warm lantern-lit canvas tent glows amber while broad billows roll through it in the wind.', colors: ['#ffc65c', '#a84312', '#fff6cf'], brightness: 1.06, speed: 0.75, params: { depth: 0.55, folds: 1.4, lift: 0.17, sag: 0.12, hem: 0.075, thread: 0.019, surge: 1.35 } },
  },
  build, reduced: build,
});
