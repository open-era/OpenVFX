import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { ropeScan, scanBeam, scanRipple, seaCaustics } from '../../shapes/underwater-rope-scan.ts';

type Params = 'span' | 'thickness' | 'sag' | 'twist' | 'beamWidth' | 'travel' | 'bubbles' | 'snow' | 'silt' | 'caustic';

const DUR = 2.4;

/** Shared builder for the full and reduced-motion plays; `calm` parks the beam mid-rope and quiets the drift. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { span, thickness, sag, twist, beamWidth, travel, bubbles, snow, silt, caustic } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  // The beam sweeps from the sinker end of the rope to its far end over `travel` of the play.
  // In the calm build it rests a third of the way along, lighting one stretch of rope.
  const scanX = (u: number): number => {
    const t = calm ? 0.34 : Math.min(1, Math.max(0, (u - 0.07) / Math.max(0.05, travel)));
    const e = t * t * (3 - 2 * t);
    return -span + 0.45 + (2 * span - 0.9) * e;
  };
  const power = calm
    ? keys([0, 0], [0.12, 0.95], [0.78, 0.95], [0.93, 0])
    : keys([0, 0], [0.06, 1], [0.78, 0.95], [0.93, 0]);
  const causticFade = keys([0, 0], [0.12, 1], [0.8, 1], [0.95, 0]);
  const reveal = keys([0, 0], [0.11, 1], [0.8, 1], [0.96, 0]);
  const siltLife = 2.2;
  const siltAt = 0.1;
  const siltU = (u: number): number => Math.min(1, Math.max(0, (siltAt + u * siltLife) / DUR));
  const siltHalfH = (u: number): number => (0.28 + 0.22 * silt) * (0.55 + 0.45 * u);

  // 1. Caustic net on the seabed plane (floor contact: space 'ground').
  fx.shape(seaCaustics, {
    name: 'caustics', space: 'ground', dur: DUR, pos: [0, 0], size: [3.3, 0.95],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.35 : 0,
    alpha: causticFade,
    p: {
      strength: (u) => caustic * causticFade(u),
      drift: calm ? 0.35 : 1, phase,
    },
  });

  // 2. Sonar pool and rings on the seabed under the beam foot (space 'ground').
  fx.shape(scanRipple, {
    name: 'ripple', space: 'ground', dur: DUR, pos: [0, 0], size: [3.95, 0.95],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.55 : 0,
    alpha: power,
    p: { scan: scanX, power, rings: calm ? 0.45 : 1, phase },
  });

  // 3. Marine snow drifting through the water column above the seabed (3D volume via from3d).
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(snow * fx.intensity * (calm ? 0.6 : 1)),
    emit: 0.9, life: [0.9, 1.4],
    from3d: { shape: 'box', w: 2 * span + 0.6, h: 2.5, d: 1.5, at: [0, 1.75, 0] },
    dir: 0.25, tilt: 0.3, spread: 1.4,
    speed: calm ? [0.01, 0.05] : [0.02, 0.11],
    gravity: 0.04, drag: 0.5,
    size: [0.022 * k, 0.055 * k],
    sizeOver: keys([0, 0.6], [0.3, 1], [1, 0.75]),
    alpha: soft ? 0.75 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.7, 0.85], [1, 0]),
    flow: { strength: calm ? 0.05 : 0.12, scale: 0.55, scroll: 0.5, z: 0.08 },
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.72 : 0,
  });

  // 4. The mooring rope and its seabed sinker: the object the scan reads.
  fx.shape(ropeScan, {
    name: 'rope', dur: DUR, pos: [0, 0], size: [3.65, 1.4],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: reveal,
    p: { span, gauge: thickness, sag, twist, scan: scanX, spread: 0.36, power },
  });

  // 5. The scanning beam fan and its impact flare on the rope.
  fx.shape(scanBeam, {
    name: 'beam', dur: DUR, pos: [0, 1.5], size: [3.55, 1.7],
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.72 : 0,
    alpha: power,
    p: { scan: scanX, power, width: beamWidth, span, sag, baseY: 1.5 },
  });

  // 6. Silt cloud kicked up from the seabed as the beam passes (3D volume with its billow-shape fallback).
  fx.volume({
    name: 'silt', material: 'earth', fallback: billow,
    at: siltAt, dur: siltLife,
    pos: (u) => [scanX(siltU(u)), siltHalfH(u) * k],
    size: [
      (u) => (0.34 + 0.3 * silt) * (0.55 + 0.55 * u) * k,
      (u) => siltHalfH(u) * k,
    ],
    thickness: 0.8,
    density: (u) => (0.55 + 0.45 * silt) * keys([0, 0], [0.2, 1], [0.65, 0.85], [1, 0])(u),
    turbulence: 0.95, flow: 0.5,
    color: 'core', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.16, 0.85], [0.62, 0.7], [1, 0]),
    p: { age: (u) => 0.12 + 0.86 * u, light: (u) => 2.2 - 0.5 * u, relief: 1 },
  });

  // 7. Bubbles seeping from the rope and rising through the beam (3D burst via from3d, buoyant).
  fx.field({
    name: 'bubbles', sprite: 'mote', at: 0.12,
    count: Math.round(bubbles * fx.intensity * (calm ? 0.5 : 1)),
    emit: 1.25, life: [0.5, 0.95],
    from3d: { shape: 'box', w: 2 * span - 0.5, h: 0.62, d: 0.9, at: [0, 0.8, 0] },
    dir: Math.PI / 2, tilt: 0.12, spread: 0.42,
    speed: [0.35, 0.95], gravity: -0.5, drag: 0.35,
    size: [0.045 * k, 0.1 * k],
    sizeOver: keys([0, 0.55], [0.25, 1.25], [1, 1.05]),
    alpha: soft ? 0.9 : 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.9], [1, 0]),
    flow: { strength: calm ? 0.1 : 0.3, scale: 0.45, scroll: 1.1, z: 0.12 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
  });

  fx.sound('bubble', { at: 0.12, pitch: 1.35, volume: 0.4 });
  fx.sound('sweep', { at: 0.05, pitch: 1.2, volume: 0.32 });
}

export default defineEffect({
  id: 'beam.underwater-rope-scan',
  title: 'Underwater rope scan',
  category: 'beam',
  use: 'Place along a submerged mooring rope on the seabed when a scanning beam sweeps its length and lights up the strands, bubbles and silt around it.',
  find: {
    en: ['underwater rope beam scan', 'submerged rope scan', 'sonar scan along seabed rope', 'scanning beam over underwater cable', 'deep sea tether inspection'],
    zh: ['水下绳索光束扫描', '水下绳缆扫描', '海底缆绳光束检测', '水下探测绳扫描'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DUR,
  elemental: true,
  extent: 3.25,
  extentMax: 4,
  center: [0, 1.45],
  kind: 'sweep',
  objects: ['rope'],
  params: {
    span: { default: 2.35, min: 1.55, max: 3.05, about: 'Half-length of the mooring rope from its sinker to its far end.' },
    thickness: { default: 0.12, min: 0.08, max: 0.17, about: 'Half-thickness of the twisted rope.' },
    sag: { default: 0.3, min: 0.06, max: 0.42, about: 'How far the rope hangs between its two ends.' },
    twist: { default: 3.2, min: 1.6, max: 4.6, about: 'Number of strand twists per unit of rope.' },
    beamWidth: { default: 0.42, min: 0.2, max: 0.72, about: 'Half-width of the scan beam where it meets the rope.' },
    travel: { default: 0.64, min: 0.4, max: 0.82, about: 'Fraction of the play the beam takes to sweep the rope.' },
    bubbles: { default: 30, min: 8, max: 48, about: 'Bubbles seeping from the rope during the scan.' },
    snow: { default: 46, min: 12, max: 80, about: 'Specks of marine snow drifting through the water.' },
    silt: { default: 1, min: 0.35, max: 1.7, about: 'Size and thickness of the silt cloud kicked up along the seabed.' },
    caustic: { default: 1, min: 0.35, max: 1.8, about: 'Brightness of the caustic light rippling over the seabed.' },
  },
  variants: {
    abyssal: {
      about: 'A deep teal trench scan with a wide beam, heavy bubbles and bright caustics.',
      colors: ['#5fe4ff', '#0d3b6e', '#3dffd2', '#f2ffff'],
      params: { bubbles: 44, snow: 72, caustic: 1.6, beamWidth: 0.62, thickness: 0.13 },
    },
    murk: {
      about: 'Brown-green silty water where thick silt half buries a slow, faint scan.',
      colors: ['#b8dd7a', '#2f4220', '#e4f29a', '#f8ffe6'],
      params: { silt: 1.7, caustic: 0.4, travel: 0.78, bubbles: 14, snow: 60 },
      speed: 0.85,
    },
    swiftProbe: {
      about: 'A narrow quick sonar sweep over tightly twisted rope with few bubbles.',
      colors: ['#9fe9ff', '#1a4c6e', '#ffe86b', '#ffffff'],
      params: { travel: 0.4, beamWidth: 0.23, bubbles: 10, snow: 22, twist: 4.38, thickness: 0.085 },
      speed: 1.25,
    },
    crimsonScan: {
      about: 'A warm red-orange fault scan over a short slack rope with no drifting snow.',
      colors: ['#ff9666', '#5c1622', '#ffd166', '#fff4e2'],
      params: { span: 1.8, sag: 0.12, beamWidth: 0.55, bubbles: 32, silt: 0.7 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
