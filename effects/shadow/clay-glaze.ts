import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { glazeProfile } from '../../shapes/clay-glaze.ts';

const ss = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function vaseRadius(y: number, belly: number, neck: number): number {
  const foot = belly * 0.5;
  const shoulder = ss(0.02, 0.62, y);
  const base = 1 - ss(-0.83, -0.08, y);
  let rad = mix(mix(belly, foot, base), neck, shoulder) + 0.074 * ss(0.66, 0.79, y);
  if (y > 0.717) {
    const ly = (y - 0.81) / 0.093;
    if (Math.abs(ly) <= 1) rad = Math.max(rad, (neck + 0.116) * Math.sqrt(1 - ly * ly));
  }
  if (y < -0.757) {
    const py = (y + 0.83) / 0.073;
    if (Math.abs(py) <= 1) rad = Math.max(rad, (foot + 0.045) * Math.sqrt(1 - py * py));
  }
  return Math.max(0.02, rad);
}

function vaseProfile(belly: number, neck: number): readonly [number, number][] {
  const ys = [
    -0.895, -0.84, -0.76, -0.64, -0.48, -0.3, -0.1, 0.08, 0.26, 0.44, 0.6, 0.72, 0.79, 0.86, 0.895,
  ];
  const pts: [number, number][] = [[0, -0.895]];
  for (const y of ys) pts.push([vaseRadius(y, belly, neck), y]);
  pts.push([0, 0.895]);
  return pts;
}

export default defineEffect({
  id: 'shadow.clay-glaze',
  title: 'Black glaze reveals a clay vase',
  category: 'shadow',
  use: 'Play at the centre of a pottery reward as wet black glaze picks out its silhouette from lip to foot.',
  find: {
    en: ['black glaze reveals clay silhouette', 'glaze a pottery vase', 'wet ceramic coating', 'black lacquer runs down a jar', 'reveal a clay vessel'],
    zh: ['黑釉显出陶器轮廓', '陶瓶上釉', '湿润的釉面反光', '黑釉沿罐身流下', '陶器显形'],
  },
  events: ['achievement', 'chest.open'],
  timing: 'once', duration: 2.4, extent: 1.85, extentMax: 2.5,
  kind: 'creep', objects: ['clay'],
  params: {
    radius: { default: 1.8, min: 1.2, max: 2.45, about: 'Half-size of the vase and glaze in scene units.' },
    belly: { default: 0.65, min: 0.45, max: 0.83, about: 'Width at the fullest part of the thrown clay.' },
    neck: { default: 0.24, min: 0.14, max: 0.35, about: 'Radius of the neck below the flared lip.' },
    sweep: { default: 1.35, min: 0.8, max: 1.65, about: 'Seconds for the glaze to reach the foot.' },
    runs: { default: 5, min: 2, max: 9, about: 'Number of rivulets across the broadest part of the pot.' },
    depth: { default: 0.2, min: 0.08, max: 0.36, about: 'Length of the tongues of glaze at the wet edge.' },
    gloss: { default: 0.9, min: 0.45, max: 1.55, about: 'Width of the light reflected in the wet surface.' },
  },
  variants: {
    inkBottle: { about: 'A small, narrow ink bottle with a swift black wash.', params: { radius: 1.32, belly: 0.48, neck: 0.15, sweep: 0.86, runs: 3 } },
    celadon: { about: 'A round jade pot with a broad mouth and a smooth, pale green glaze.', colors: ['#b7edce', '#286e67', '#86cbb1', '#edfff6'], params: { belly: 0.8, neck: 0.34, depth: 0.09, gloss: 1.4 } },
    oxblood: { about: 'Deep red glaze forms long streaks over a tall copper earthenware jar.', colors: ['#f49455', '#78172b', '#fbc87d', '#ffedd2'], params: { belly: 0.54, sweep: 1.62, depth: 0.35, runs: 7, gloss: 0.6 } },
    creamGlaze: { about: 'Pale cream glaze flows over a warm terracotta clay form, picking out its sculpted curves.', colors: ['#bd6b42', '#f6ebd2', '#d8b98c', '#fffdf3'], params: { radius: 1.55, belly: 0.76, neck: 0.19, sweep: 1.55, runs: 5, depth: 0.33, gloss: 1.35 } },
  },
  build(fx) {
    const { radius, belly, neck, sweep, runs, depth, gloss } = fx.p as Record<'radius' | 'belly' | 'neck' | 'sweep' | 'runs' | 'depth' | 'gloss', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const nRuns = Math.round(runs);
    const size = keys([0, r * 0.92], [0.14, r], [0.77, r], [0.83, r * 0.94], [0.95, 0]);
    const front = keys([0, 1.14], [sweep / 2.4, -0.92], [0.78, -0.96]);
    const shift = fx.reduced ? 0 : keys([0, -0.16], [0.49, -0.025], [0.74, 0.265], [0.87, 0.28]);
    const common = { belly, neck, phase, front, runs: nRuns, depth, gloss, shift };
    const sizeAt = (u: number) => (typeof size === 'function' ? size(u) : size);
    const potGeo = { kind: 'lathe' as const, profile: vaseProfile(belly, neck), segments: 24 };
    const glazeTone = fx.recoloured('glaze') ? 1 : 0.075;
    const clayCard = {
      name: 'clay', facing: 'upright' as const, pos: [0, 0, 0] as const, size, dur: 2.4, glow: 0,
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      p: { ...common, layer: 0 },
    };

    // Turned 3D clay vessel standing on the floor. In a flat host its Canvas fallback is the same painted clay
    // layer drawn below, so the 2D picture stays exactly as before.
    fx.mesh({
      name: 'clay', geometry: potGeo, variation: 0, pos: [0, 0, 0],
      size: (u) => sizeAt(u) * 0.95, dur: 2.4,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.36, emissive: 0, fallback: { shape: glazeProfile, spec: clayCard },
    });
    fx.shape(glazeProfile, clayCard);
    fx.shape(glazeProfile, {
      name: 'glaze', facing: 'upright', pos: [0, 0, 0], size, dur: 2.4, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...common, layer: 1, tone: glazeTone },
    });
    fx.shape(glazeProfile, {
      name: 'reflections', facing: 'upright', pos: [0, 0, 0], size, dur: 2.4, glow: 0,
      color: 'accent', color2: 'primary', color3: 'core',
      p: { ...common, layer: 2 },
    });

    fx.sound('sweep', { volume: 0.24, pitch: 0.72 });
    fx.sound('hit', { at: sweep, volume: 0.11, pitch: 1.45 });
  },
});
