import { defineEffect, ease, keys } from '../../core/index.ts';
import { billow, flow } from '../../shapes/matter.ts';
import { frostPlate } from '../../shapes/frost-plate-sublimation.ts';

export default defineEffect({
  id: 'ice.frost-plate-sublimation',
  title: 'Frost plate shrinking into vapour',
  category: 'ice',
  use: 'Place at the centre of an expiring ice platform as its frozen surface shrinks away into drifting vapour.',
  find: {
    en: ['frost plate shrinking into vapour', 'ice slab evaporates', 'disappearing frozen platform', 'ice tile sublimation', 'dry ice turning to vapor'],
    zh: ['霜板缩小化成雾气', '冰块升华', '冰面蒸发消失', '干冰冒雾', '冰平台消散'],
  },
  events: ['hit.light'], elemental: true,
  timing: 'once', duration: 2.1,
  extent: 1.94, extentMax: 2.55, center: [0, 0.38],
  kind: 'vapour', objects: ['plate'],
  params: {
    radius: { default: 1.65, min: 1.05, max: 2.12, about: 'Half width of the starting ice plate in game units.' },
    thickness: { default: 0.2, min: 0.09, max: 0.36, about: 'Depth of the cut front edge relative to the plate radius.' },
    fern: { default: 0.66, min: 0.38, max: 0.79, about: 'Reach of the branched frost pattern across the face.' },
    shrinkTime: { default: 1.35, min: 0.95, max: 1.51, about: 'Seconds until the last of the solid ice is gone.' },
    height: { default: 1.08, min: 0.68, max: 1.36, about: 'Length of the rising vapour curls in game units.' },
    mistWidth: { default: 0.48, min: 0.32, max: 0.68, about: 'Width of each plume at the evaporating rim.' },
    count: { default: 27, min: 12, max: 54, about: 'Number of ice grains caught in the rising mist.' },
  },
  variants: {
    thinIce: { about: 'A fragile tile vanishes quickly with only a thread of mist.', params: { radius: 1.17, thickness: 0.1, shrinkTime: 0.97, mistWidth: 0.33, count: 13 }, speed: 1.25 },
    glacier: { about: 'A thick blue shelf slowly exhales two broad clouds of frost.', params: { radius: 2.06, thickness: 0.35, shrinkTime: 1.5, mistWidth: 0.65, height: 1.31 }, colors: ['#65caff', '#2554a6', '#d3fcff', '#faffff'], speed: 0.8 },
    hoarfrost: { about: 'Large silver frost branches disperse into a dense spray of crystals.', params: { fern: 0.79, count: 53, height: 0.79 }, colors: ['#a4b8e2', '#6356b2', '#eeffff', '#fffafa'] },
    crystalFog: { about: 'A faceted crystal plate loosens into a broad bank of fog instead of scattering gems.', params: { radius: 1.52, thickness: 0.3, fern: 0.79, shrinkTime: 1.22, height: 1.36, mistWidth: 0.68, count: 12 }, colors: ['#cfe9ff', '#4f7cff', '#ffffff', '#dff6ff'], speed: 0.92 },
  },
  build(fx) {
    const { radius, thickness, fern, shrinkTime, height, mistWidth, count } = fx.p as Record<'radius' | 'thickness' | 'fern' | 'shrinkTime' | 'height' | 'mistWidth' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const phase = fx.rand.range(-2.8, 2.8);
    const shrink = (u: number) => 1 - ease.smooth(u);
    // The face is centred half an edge above the prism centre in the artwork.
    // Offset it along the tilted surface so the fern stays over the origin.
    const slope = 0.84;
    const inset = 0.77 * slope;
    const plateZ = (size: number) => size * inset * thickness * 0.5;
    // Each pair of vents starts on the receding shoulders of the prism.
    for (let i = 0; i < 5; i++) {
      const t = 0.035 + i * 0.18;
      const reach = r * shrink(t);
      for (const side of [-1, 1]) {
        const x = reach * side * fx.rand.range(0.32, 0.74);
        const at = t * shrinkTime + (side === 1 ? 0.065 : 0) + fx.rand.range(0, 0.044);
        const dur = fx.rand.range(0.68, 0.81);
        const drift = fx.rand.range(-0.22, 0.1) * side * k;
        const lift = height * k * fx.look.gravity * (fx.reduced ? 0.36 : fx.rand.range(0.68, 0.98));
        const width = mistWidth * k * fx.rand.range(0.96, 1.31);
        const rim = Math.min(0.49 * reach, 0.97 * (0.94 * reach - Math.abs(x)));
        const z = (i % 2 ? side : -side) * inset * rim;
        fx.volume({
          name: 'mist', material: 'steam', fallback: billow, at, dur,
          pos: u => [x + drift * u + fx.look.wind * 0.5 * (dur * u) ** 2, reach * 0.09 + lift * u, z],
          size: u => width * ease.outCubic(u) * (1.5 - 0.5 * u) * (1 - u ** 5),
          thickness: 0.86, density: 1, turbulence: 1.0, flow: 0.5,
          color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.06,
          p: { age: u => u * u, light: u => 0.8 * (1 - u) },
          alpha: keys([0, 0], [0.22, 0.84], [0.52, 0.7], [1, 0]),
        });
      }
    }
    // A single broad curl lifts out of the last remnant of the plate.
    const rise = height * k * fx.look.gravity * (fx.reduced ? 0.32 : 1);
    fx.volume({
      name: 'lastWisp', material: 'steam', fallback: flow, at: 0.7 * shrinkTime, dur: 0.93,
      size: [u => height * k * (0.21 + 0.49 * u), u => mistWidth * k * (0.44 + 0.54 * u)],
      pos: u => [fx.look.wind * 0.43 * u * u + Math.sin(phase + 4 * u) * mistWidth * k * u * 0.32, rise * (0.1 + u)],
      rot: u => Math.PI * 0.5 + 0.18 * Math.sin(phase + u * 4),
      thickness: 0.74, density: 1, turbulence: 0.86, flow: 0.54,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      alpha: keys([0, 0], [0.24, 0.86], [0.48, 0.68], [1, 0]),
      p: { width: 0.78, speed: fx.reduced ? 0.18 : 0.64, erosion: u => 0.14 + 0.86 * u * u },
    });
    fx.shape(frostPlate, {
      name: 'plate', dur: shrinkTime, size: [u => r * shrink(u), u => r * 0.77 * shrink(u)],
      facing: [0, slope, Math.sqrt(1 - slope * slope)], pos: u => [0, 0, plateZ(r * shrink(u))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { phase, thickness, fern, wear: u => 0.012 + 0.22 * u * u },
    });
    for (let j = 0; j < 4; j++) {
      const t = 0.12 + j * 0.23;
      const edge = r * shrink(t) * 0.81;
      fx.sprites({
        name: 'crystals', sprite: 'shard', count: count * fx.intensity / 4, at: t * shrinkTime,
        emit: 0.14, life: [0.3, 0.61], from: { shape: 'line', from: [-edge, 0], to: [edge, 0] },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: edge }, tilt: 0.52, dragZ: 0.85, flowZ: 0.17 * k },
        speed: [0.12, 0.58], gravity: -5.1 * height * k, drag: 0.85,
        size: [0.038 * k, 0.078 * k], aspect: [1.1, 1.7], spin: [-4, 4],
        sizeOver: keys([0, 0], [0.19, 1], [0.64, 0.74], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.38,
      });
    }
    fx.sound('hit', { at: shrinkTime * 0.14, pitch: 1.8, volume: 0.12 });
  },
});
