import { defineEffect, keys } from '../../core/index.ts';
import { riftBeds } from '../../shapes/seafloor-rift-beds.ts';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'earth.seafloor-rift-uplift',
  title: 'Seafloor rift uplift',
  category: 'earth',
  use: 'Place at the original seabed level where an undersea quake pushes up a ridge and releases trapped gas.',
  find: {
    en: ['seafloor bulging upward along rift', 'seabed uplift', 'ocean floor swelling', 'submarine fault heave', 'undersea earthquake', 'bending rock strata'],
    zh: ['海底沿裂谷向上隆起', '海床抬升', '海底地震', '海底断层隆起', '岩层拱起'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.65, extentMax: 3.45, center: [0, 0.62],
  kind: 'deform', objects: ['seabed'], elemental: true,
  params: {
    span: { default: 2.55, min: 1.85, max: 3.35, about: 'Half span of the affected seabed in units.' },
    height: { default: 1.36, min: 0.65, max: 1.95, about: 'Peak upward displacement of the rift in units.' },
    breadth: { default: 0.68, min: 0.39, max: 0.94, about: 'Share of the bed that bends up around the fault.' },
    depth: { default: 0.74, min: 0.4, max: 1.14, about: 'Thickness of sediment below the original floor.' },
    riseTime: { default: 0.98, min: 0.6, max: 1.32, about: 'Seconds from the first tremor to maximum uplift.' },
    fracture: { default: 0.027, min: 0.012, max: 0.056, about: 'Width of the vent relative to the width of the bed.' },
    bubbles: { default: 18, min: 6, max: 38, about: 'Gas bubbles released along the fault.' },
    bubbleSize: { default: 0.145, min: 0.09, max: 0.195, about: 'Radius of the largest bubbles in units.' },
  },
  variants: {
    shelf: { about: 'A long, shallow swell for a distant continental shelf.', params: { breadth: 0.92, height: 0.75, span: 3.3, riseTime: 1.28, bubbles: 8 } },
    volcanic: { about: 'A narrow, hot fissure thrusts a tall ridge up in a single jolt.', colors: ['#cb5b34', '#44233d', '#ffac43', '#fff3bd'], params: { height: 1.88, breadth: 0.47, riseTime: 0.64, fracture: 0.052 } },
    gasPocket: { about: 'Large gas bubbles stream out of a small blue ridge.', colors: ['#239aa0', '#143564', '#70e8bf'], params: { bubbles: 36, bubbleSize: 0.14, depth: 0.48, span: 2.12, height: 1.02 } },
  },
  build(fx) {
    const { span, height, breadth, depth, riseTime, fracture, bubbles, bubbleSize } = fx.p as Record<
      'span' | 'height' | 'breadth' | 'depth' | 'riseTime' | 'fracture' | 'bubbles' | 'bubbleSize', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lift = height * (fx.reduced ? 0.63 : 1);
    const dur = 2.28;
    const rise = (u: number) => smooth((u * dur - 0.12) / riseTime) * (1 - smooth((u - 0.67) / 0.3));
    const thickness = (u: number) => 2.2 * k * smooth(u / 0.085) * (1 - smooth((u - 0.78) / 0.22));
    const spanOver = (u: number) => span * k * smooth(u / 0.095) * (1 - smooth((u - 0.81) / 0.17));
    const size = [spanOver, thickness] as const;
    const p = { phase, depth: depth / 2.2, breadth, fracture, rise: (u: number) => lift * rise(u) / 2.2 };
    fx.shape(riftBeds, { name: 'seabed', dur, size, p, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(riftBeds, {
      name: 'fault', dur, size, color: 'core', color2: 'accent', glow: 0.42,
      p: { ...p, seam: 1, fracture: u => fracture * (0.23 + 0.77 * rise(u)) },
    });

    // Emit short groups from successive positions on the moving crest.
    for (let i = 0; i < 3; i++) {
      const at = 0.12 + riseTime * (0.57 + 0.21 * i);
      const y = lift * rise(at / dur) * k;
      fx.sprites({
        name: 'bubbles', sprite: 'ring', count: Math.round(bubbles * fx.intensity / 3), at, emit: 0.24 - 0.055 * i,
        from: { shape: 'disc', at: [(i - 1) * 0.12 * k, y], r: 0.26 * k }, life: [0.51, 0.8],
        dir: Math.PI / 2, spread: 2.15, speed: [0.76, 1.65], gravity: fx.reduced ? -1.1 : -2.6, drag: 1.1,
        size: [bubbleSize * 0.52, bubbleSize], sizeOver: keys([0, 0.25], [0.25, 1], [0.68, 0.86], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.22,
      });
    }
    // The outer vents break through partway up the flanks, before the crest.
    for (const side of [-1, 1]) {
      const at = 0.12 + riseTime * (side < 0 ? 0.48 : 0.68);
      fx.sprites({
        name: 'sideVents', sprite: 'ring', count: Math.max(1, Math.round(bubbles * fx.intensity * 0.24)),
        at, emit: 0.24, life: [0.54, 0.87],
        from: { shape: 'disc', at: [side * span * breadth * 0.58 * k, lift * rise(at / dur) * 0.43 * k], r: 0.12 * k },
        dir: Math.PI / 2 - side * 0.45, spread: 0.8, speed: [0.62, 1.1], gravity: fx.reduced ? -0.8 : -2.1, drag: 0.86,
        size: [bubbleSize * 0.42, bubbleSize * 0.8], sizeOver: keys([0, 0.3], [0.35, 1], [0.67, 0.91], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0.24,
      });
    }
    fx.feel({ at: 0.12 + riseTime * 0.56, shake: 0.16 });
    fx.sound('hit', { at: 0.12, pitch: 0.54, volume: 0.65 });
  },
});
