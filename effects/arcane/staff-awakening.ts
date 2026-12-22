import { defineEffect, keys } from '../../core/index.ts';
import { staffGroundGlow, wakingStaffDepth, wakingStaffSolid } from '../../shapes/arcane-staff-awakening-depth.ts';

function step(a: number, b: number, u: number) {
  const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// The staff stands on the floor through the effect origin: its foot rests at y = 0 and its crown rises above it.
// `center` lifts the declared square with the artwork so the 2D projection reads where it always did.
const DUR = 1.8;
const CY = 1.36;
// The staff turns about its own vertical axis in space: more side-on at rest, a three-quarter view when awake.
const YAW_REST = 1.0;
const YAW_AWAKE = 0.52;

export default defineEffect({
  id: 'arcane.staff-awakening',
  title: 'Dormant staff awakening',
  category: 'arcane',
  use: 'Play at the middle of a staff as it is picked up, so the grip warms first and the crystal catches light last.',
  find: {
    en: ['dormant staff warming when lifted', 'magic staff wakes up', 'raise enchanted staff', 'crystal staff pickup', 'light climbs the shaft'],
    zh: ['举起沉睡的法杖逐渐发热', '魔杖苏醒', '拾取水晶法杖', '光沿杖身向上蔓延'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DUR,
  extent: 1.65,
  extentMax: 1.65,
  center: [0, CY],
  kind: 'pathpulse',
  objects: ['staff'],
  elemental: true,
  params: {
    lift: { default: 0.44, min: 0.22, max: 0.56, about: 'How far the staff rises from its resting place.' },
    lean: { default: 0.72, min: 0.32, max: 1.16, about: 'Initial tilt in radians before the staff comes upright.' },
    shaft: { default: 0.068, min: 0.048, max: 0.095, about: 'Half width of the shaft and its leather binding.' },
    gem: { default: 0.23, min: 0.17, max: 0.31, about: 'Height of each half of the cut crystal in the fork.' },
    warmup: { default: 0.52, min: 0.4, max: 0.62, about: 'Fraction of the play before the rising light reaches the crown.' },
    radius: { default: 0.5, min: 0.32, max: 0.58, about: 'Reach of the shining cross and drifting flecks around the crown.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of bright flecks released by the jewel.' },
  },
  variants: {
    hearth: { about: 'A heavy fire staff smoulders slowly before the amber stone lights up.', colors: ['#fc9137', '#713526', '#ffd664'], params: { shaft: 0.092, warmup: 0.61, gem: 0.29 }, speed: 0.82 },
    frost: { about: 'A slim ice wand snaps upright with a spray of blue crystals.', colors: ['#71eeff', '#3558b6', '#ccfaff'], params: { count: 8, lean: 1.1, shaft: 0.05, warmup: 0.41 }, speed: 1.3 },
    hush: { about: 'A quiet violet relic wakes close to the hand without scattering light.', colors: ['#c189ff', '#57368e', '#fdadeb'], params: { lift: 0.24, lean: 0.36, radius: 0.34 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { lift, lean, shaft, gem, warmup, radius, count } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const rise = (u: number) => step(0.09, 0.48, u);
    const ignite = (u: number) => step(warmup - 0.06, warmup + 0.11, u);
    const sizeScale = (u: number) => (0.84 + 0.16 * step(0, 0.1, u)) * (1 - step(0.79, 0.98, u));
    const size = (u: number) => 1.65 * k * sizeScale(u);
    // The staff rests on the floor, then rises by `lift` and comes upright about its middle.
    const tilt = (u: number) => lean * (1 - rise(u)) - 0.1 * rise(u);
    const yaw = (u: number) => YAW_AWAKE + (YAW_REST - YAW_AWAKE) * (1 - rise(u));
    const bob = (u: number) => 0.035 * Math.sin(Math.PI * step(0.32, 0.72, u));
    const ring = shaft * 1.42;
    // Height of the staff's butt ring above the floor: 0 while it rests, `lift` once awake.
    const clearance = (u: number) => lift * rise(u) + bob(u) + Math.abs(Math.sin(tilt(u))) * ring;
    const baseY = (u: number) => 1.075 * Math.cos(tilt(u)) + clearance(u);
    const footX = (u: number) => -1.075 * Math.sin(tilt(u));
    const heat = (u: number) => step(0.14, warmup + 0.04, u);
    const crownLight = (u: number) => ignite(u) * (1 - 0.58 * step(warmup + 0.12, 0.85, u));
    const at = (u: number): [number, number] => [0, CY * k * sizeScale(u)];
    const atZ = (zOff: number) => (u: number): [number, number, number] => [0, CY * k * sizeScale(u), zOff * k * sizeScale(u)];
    const body = { tilt, yaw, base: baseY, origin: CY, shaft, gem, heat };
    fx.mesh({
      name: 'staff', dur: DUR, geometry: wakingStaffSolid(shaft, gem),
      size: (u: number) => k * sizeScale(u),
      pos: (u: number): [number, number, number] => [0, 0, baseY(u) * k * sizeScale(u)],
      tilt,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.14,
      fallback: {
        shape: wakingStaffDepth,
        spec: { dur: DUR, pos: at, size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...body, layer: 0, bloom: 0 } },
      },
    });
    fx.shape(wakingStaffDepth, {
      name: 'inlay', dur: DUR, pos: atZ(shaft * 1.45), facing: 'upright', size, color: 'core', color2: 'primary', glow: 0.55,
      p: { ...body, layer: 1, bloom: 0 },
    });
    fx.shape(wakingStaffDepth, {
      name: 'radiance', dur: DUR, pos: atZ(gem * 0.78), facing: 'upright', size, color: 'accent', color2: 'primary', glow: 0.78,
      p: { ...body, layer: 3, bloom: crownLight },
    });
    fx.shape(wakingStaffDepth, {
      name: 'crystalLight', dur: DUR, pos: atZ(gem * 0.74), facing: 'upright', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.35,
      p: { ...body, layer: 2, bloom: ignite },
    });
    // The floor mark under the staff foot: a contact shadow while it rests, then a pool of grip warmth and crown
    // light. It shares the 'radiance' part so the named parts stay the same.
    const contact = (u: number) => 1 - step(0.09, 0.36, clearance(u));
    fx.shape(staffGroundGlow, {
      name: 'radiance', dur: DUR, space: 'ground', glow: 0.55,
      pos: (u: number): [number, number] => [footX(u) * k * sizeScale(u), 0],
      size: [(u: number) => 0.62 * k * sizeScale(u), (u: number) => 0.31 * k * sizeScale(u)],
      color: 'accent', color2: 'primary', color3: 'secondary',
      p: { glow: crownLight, heat, contact },
    });
    // A light at the waking crown sends its spill onto the lit floor around the staff.
    fx.light({
      name: 'radiance', color: 'accent', pos: [-0.08 * k, 2.34 * k], radius: 2.6 * k,
      intensity: keys([0, 0], [Math.max(0.06, warmup - 0.04), 0.12], [warmup + 0.05, 1.15], [0.82, 0.72], [0.95, 0]),
    });
    // Flecks are real motes shed from the crown into the air around it: a spatial field launched radially from the
    // crystal, buoyant and answering the scene's gravity and wind.
    const tWarm = Math.max(0.05, 0.91 - warmup);
    const emitAt = DUR * Math.max(0, warmup - 0.02);
    const emitDur = Math.min(DUR * 0.21 * tWarm, Math.max(0.05, DUR - emitAt - 0.06));
    const lifeBase = DUR * 0.78 * tWarm;
    const lifeMax = Math.min(lifeBase, DUR - emitAt - emitDur - 0.02);
    const lifeMin = Math.max(0.08, lifeMax * 0.78);
    const crownAt = (u: number): [number, number] => {
      const t = tilt(u);
      return [Math.sin(t) * 0.79 * k * sizeScale(u), (baseY(u) + Math.cos(t) * 0.79) * k * sizeScale(u)];
    };
    const [crownX, crownY] = crownAt((emitAt + emitDur * 0.5) / DUR);
    fx.field({
      name: 'flecks', sprite: 'flare', at: emitAt, emit: emitDur,
      count: Math.max(1, Math.round(count * fx.intensity)),
      life: [lifeMin, lifeMax],
      from3d: { shape: 'sphere', at: [crownX, crownY, 0], r: 0.65 * gem * k },
      speed: [0.9 * radius * k, 1.6 * radius * k],
      drag: 1.6, dragZ: 1.6, gravity: -0.3 * k,
      flow: { strength: 0.14 * k, scale: 0.42, scroll: 1, z: 0.4 },
      size: [0.08 * k, 0.14 * k],
      sizeOver: keys([0, 0], [0.16, 0.85], [0.5, 1], [0.82, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.95], [1, 0]),
      color: ['accent', 'core'], glow: 0.55,
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 1.8 * warmup });
  },
});
