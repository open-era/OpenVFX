import { defineEffect, ease, keys } from '../../core/index.ts';
import { gardenBell, meadowBloom } from '../../shapes/bell-wave-flowers.ts';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

// 3D-first build. The meadow stands on the floor in ground space: the drawing's x is ground right and its y is
// ground away/depth, so every layer keeps the drawn x/y that flat hosts project, while heights put the flowers,
// the hanging bell and its sound rings into real space above the floor.
const GROW = 1; // height a stem gains per unit of its drawn rise
const WAVE_RISE = 0.3; // how much a ring climbs as it spreads
const WAVE_ARCH = 1; // how high a ring's crest lifts at the middle of its arc
const FLAT = 0.8660254037844386; // flat hosts project heights at cos 30 degrees
const BELL_SPAN = 1.7355; // height of the bell profile, mouth bottom to hanging eye, pre-scaled by 1 / FLAT
const BELL_HALF = 0.8678; // half of BELL_SPAN: how far the bell's centre hangs below its eye

// Turned bell body, [radius, height] from the mouth's bottom up to the hanging eye (origin at the eye). Heights
// are divided by the flat 30-degree projection factor so the solid's flat silhouette keeps the drawing's height.
const BELL_PROFILE: readonly (readonly [number, number])[] = [
  [0, -1.7355], [0.823, -1.6374], [0.62, -1.3856], [0.51, -1.1085], [0.485, -0.9007],
  [0.4, -0.6466], [0.13, -0.3811], [0.2, -0.1963], [0, 0],
];
// The clapper: a small turned drop hanging just inside the bell's mouth.
const CLAPPER_PROFILE: readonly (readonly [number, number])[] = [
  [0, -0.3811], [0.158, -0.2714], [0.165, -0.1906], [0.1, -0.0762], [0, 0],
];

// A crest travels a little slower as it spreads. Invert the same curve at each blossom.
function crossing(distance: number, reach: number, travel: number) {
  const f = clamp((distance - 0.36) / (reach - 0.36));
  return travel * (1.3 - Math.sqrt(1.69 - 1.2 * f)) / 0.6;
}

function response(seconds: number) {
  if (seconds <= 0 || seconds >= 0.68) return 0;
  if (seconds < 0.16) return Math.sin(seconds * Math.PI / 0.32);
  const t = (seconds - 0.16) / 0.52;
  return Math.cos(t * Math.PI * 1.7) * (1 - t) ** 2;
}

export default defineEffect({
  id: 'nature.bell-wave-flowers',
  title: 'Bell sound waves bending flowers',
  category: 'nature',
  use: 'Place the bell between two banks of wildflowers when a chime sends a bow travelling through the meadow.',
  find: {
    en: ['bell sound waves bending flowers', 'flowers bow as the bell rings', 'ringing bell ripples through a meadow', 'sound pulse sways flower stems'],
    zh: ['钟声的声波压弯花朵', '铃声掠过花丛', '花朵随声波依次低头', '鸣钟花田波纹'],
  },
  events: ['ui.ready', 'enemy.alert'],
  timing: 'once', duration: 2.6, extent: 4.15, extentMax: 5.1,
  kind: 'wave', objects: ['bell', 'stems', 'leaves', 'flowers'],
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Number of flowers on each side of the bell.' },
    reach: { default: 3.8, min: 3.25, max: 4.45, about: 'Distance each sound wave travels from the bell.' },
    travel: { default: 0.94, min: 0.66, max: 1.12, about: 'Seconds a crest takes to cross the flower bed.' },
    bend: { default: 0.86, min: 0.38, max: 1.12, about: 'Outward bow of a struck stem in radians.' },
    height: { default: 1.84, min: 1.48, max: 2.13, about: 'Height of the standing stems before the chime.' },
    bloom: { default: 0.355, min: 0.26, max: 0.43, about: 'Radius of the six-petalled flower heads.' },
    bellSize: { default: 0.96, min: 0.7, max: 1.18, about: 'Size of the suspended bell and its clapper.' },
    thickness: { default: 0.102, min: 0.061, max: 0.158, about: 'Thickness of the leading sound arcs.' },
  },
  variants: {
    vesper: { about: 'A deep, slow evening toll across four tall violet flowers.', colors: ['#ecaeff', '#613da8', '#ffc965'], params: { pairs: 2, height: 2.1, bloom: 0.43, travel: 1.1, bellSize: 1.17 }, pitch: 0.8 },
    spring: { about: 'A quick bright chime shakes a crowded bed of little pink blooms.', colors: ['#ff7298', '#18836b', '#ffbf42'], params: { pairs: 4, reach: 4.42, travel: 0.68, bellSize: 0.71, bloom: 0.27, bend: 0.55 } },
    peal: { about: 'A broad heavy wave bows the short stems almost to the ground.', params: { bend: 1.12, height: 1.49, thickness: 0.158, reach: 3.32, bellSize: 1.15 }, speed: 1.18, hue: 135 },
  },
  build(fx) {
    const { pairs, reach, travel, bend, height, bloom, bellSize, thickness } = fx.p as Record<
      'pairs' | 'reach' | 'travel' | 'bend' | 'height' | 'bloom' | 'bellSize' | 'thickness', number>;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(pairs);
    const D = fx.duration - 0.09; // Last outer stem retracts at 2.51 seconds.
    const calm = fx.reduced;
    const weight = fx.look.theme.pixel > 0 ? 1.88 : 1.36;
    const mouth = 0.56;
    const strikes = [0.23, 0.91];
    const turn = fx.rand.sign();
    const show = keys([0, 0], [0.056, 1], [0.82, 1], [0.95, 0]);
    const swing = (u: number) => {
      const t = u * D;
      return turn * (calm ? 0.055 : 0.31) * (response(t - 0.07) - 0.82 * response(t - 0.75));
    };
    // Bell heights in space, and the depths that keep the solid's flat 30-degree silhouette on the drawing's bell:
    // flat hosts place a ground solid at screen y = 0.5 * away + FLAT * height, so solving away keeps the 2D view's
    // bell at the drawn place while the 3D bell hangs above the flowers over the sound rings.
    const bellSizeAt = (u: number) => k * bellSize * show(u);
    const bellH3 = k * (1.9 + 1.4 * bellSize); // height of the hanging eye above the floor
    const bellMouth3 = bellH3 - BELL_SPAN * k * bellSize; // height of the bell's mouth rim
    const eye2d = k * (mouth + 1.421 * bellSize); // drawn height of the eye top in the 2D sheet
    const bellAway = 2 * (eye2d - FLAT * bellH3);
    const clapTop3 = bellMouth3 + 0.12 * k; // clapper hangs from just inside the mouth
    const tongue2d = k * (mouth - 0.09 * bellSize); // drawn centre of the tongue in the 2D sheet
    const clapAway = 2 * (tongue2d - FLAT * clapTop3 + 0.165 * k * bellSize);

    for (const at of strikes) {
      fx.sound('coin', { at, pitch: at < 0.5 ? 0.73 : 0.87, volume: 0.68 });
      fx.sound('sparkle', { at: at + 0.055, pitch: 0.78, volume: 0.21 });
      for (const side of [-1, 1]) {
        // Open arcs leave the flower bed visible even when the two peals overlap.
        for (let j = 0; j < (calm ? 1 : 2); j++) {
          const strength = (j ? 0.45 : 1) * (calm ? 0.66 : 1);
          fx.ribbon({
            name: 'waves', at: at + j * 0.092, dur: travel, segments: 20, space: 'ground',
            path: (s, u) => {
              const r = 0.36 + (reach - 0.36) * u * (1.3 - 0.3 * u);
              const a = (s - 0.5) * (j ? 1.47 : 1.94) * (1 - 0.36 * u ** 3);
              // The arcs become sound rings spreading around the bell at mouth height, lifting their crests as they go.
              return [k * side * r * Math.cos(a), k * (mouth + r * Math.sin(a)),
                bellMouth3 + k * (WAVE_RISE * u + WAVE_ARCH * Math.sin(Math.PI * s) * Math.min(1, u * 4))];
            },
            width: u => k * weight * thickness * strength * Math.min(1, u * 9, (1 - u) * 4),
            taper: s => Math.sin(Math.PI * s) ** 0.42,
            color: j ? 'secondary' : ['accent', 'primary', 'core', 'primary', 'accent'], glow: j ? 0.18 : 0.52,
          });
        }
      }
    }

    // The bell is a solid of revolution hung from its eye above the sound rings' centre, rocking on that pivot
    // (tilt about the depth axis). Its original drawing stays as the Canvas 2D fallback, so Canvas 2D draws the old
    // cast bell with its shine, eye and swinging tongue; flat WebGL2/three hosts see the solid's front silhouette,
    // placed and sized on the drawing by the depths solved above.
    fx.mesh({
      name: 'bell', dur: D, size: bellSizeAt, count: 1, variation: 0,
      pos: [0, bellAway, bellH3], tilt: u => -swing(u),
      geometry: { kind: 'lathe', profile: BELL_PROFILE, segments: 9 },
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.3,
      fallback: {
        shape: gardenBell,
        spec: {
          name: 'bell', dur: D, size: bellSizeAt, rot: swing,
          pos: u => [k * bellSize * 0.65 * Math.sin(swing(u)), k * (mouth + bellSize * (0.54 + 0.65 * (1 - Math.cos(swing(u)))))],
          color: 'accent', color2: 'secondary', color3: 'core', p: { tongue: u => -swing(u) * 0.76 },
        },
      },
    });
    fx.mesh({
      name: 'bell', dur: D, size: bellSizeAt, count: 1, variation: 0,
      pos: [0, clapAway, clapTop3], tilt: u => swing(u) * 1.5,
      geometry: { kind: 'lathe', profile: CLAPPER_PROFILE, segments: 8 },
      color: 'secondary', color2: 'accent', color3: 'core', rim: 0.35, emissive: 0.22,
      fallback: 'none',
    });

    // Keep the field of stems in a single ribbon batch, with all petals in front.
    const heads: Array<() => void> = [];
    for (const side of [-1, 1]) {
      for (let i = count - 1; i >= 0; i--) {
        const f = i / (count - 1);
        const x = 0.98 + (reach * 0.765 - 0.98) * f + fx.rand.range(-0.047, 0.047);
        const foot = -1.67 + 0.27 * f + fx.rand.range(-0.09, 0.09);
        const h = height * fx.rand.range(0.95, 1.05) * (0.84 + 0.19 * f);
        const room = (reach * 0.765 - 0.98) / (count - 1);
        const flex = bend * Math.min(1, 1.42 * room / h + 0.21);
        const tilt = fx.rand.range(-0.085, 0.105);
        const phase = fx.rand.range(-0.5, 0.5);
        const radius = bloom * fx.rand.range(0.9, 1.07);
        const arrival = crossing(Math.hypot(x + tilt * h * 0.5, foot + h - mouth), reach, travel);
        const bow = (u: number) => {
          const t = u * D - arrival;
          return tilt + (calm ? 0.22 : 1) * flex * (response(t - strikes[0]!) + 0.84 * response(t - strikes[1]!));
        };
        const grow = (u: number) => ease.outCubic(clamp((u * D - 0.055 * f) / 0.24)) *
          (1 - ease.outCubic(clamp((u * D - 2.14 - 0.09 * f) / 0.28)));
        // Integrating the turning tangent holds the root still and keeps stem length constant.
        const stem = (s: number, u: number): [number, number] => {
          const angle = bow(u) * 1.54;
          const len = h * grow(u);
          const dx = Math.abs(angle) < 0.0001 ? 0 : (1 - Math.cos(s * angle)) / angle;
          const dy = Math.abs(angle) < 0.0001 ? s : Math.sin(s * angle) / angle;
          return [side * k * (x + len * dx), k * (foot + len * dy)];
        };
        const stemHeight = (s: number, u: number): number => {
          const angle = bow(u) * 1.54;
          const dy = Math.abs(angle) < 0.0001 ? s : Math.sin(s * angle) / angle;
          return GROW * k * h * grow(u) * dy;
        };
        fx.ribbon({ name: 'stems', dur: D, space: 'ground', segments: 16,
          path: (s, u) => { const [px, py] = stem(s, u); return [px, py, stemHeight(s, u)]; },
          width: u => 0.105 * weight * k * grow(u),
          taper: s => 1 - 0.22 * s, color: ['secondary', 'primary'] });
        for (const direction of [-1, 1]) {
          const node = direction < 0 ? 0.28 : 0.49;
          const length = h * fx.rand.range(0.24, 0.31);
          fx.ribbon({ name: 'leaves', dur: D, space: 'ground', segments: 10,
            path: (s, u) => {
              const [px, py] = stem(node, u);
              const a = direction * (0.65 + 0.68 * s) + side * bow(u) * node;
              const reach2 = k * length * grow(u) * s;
              return [px + reach2 * Math.sin(a), py + reach2 * Math.cos(a),
                stemHeight(node, u) + GROW * reach2 * Math.cos(a) + 1.1 * reach2 * Math.sin(Math.PI * s)];
            },
            width: u => length * 0.42 * k * grow(u), taper: s => Math.sin(s * Math.PI) ** 0.8,
            color: ['secondary', 'primary'],
          });
        }
        // Upright bloom cards fanned outward in yaw and tipped a little toward the sky, at each stem top's depth.
        const yaw = side * (0.14 + 0.1 * f);
        const nx = Math.sin(yaw);
        const ny = 0.16;
        const nz = Math.cos(yaw);
        const norm = Math.hypot(nx, ny, nz);
        const facing: [number, number, number] = [nx / norm, -nz / norm, ny / norm];
        heads.push(() => fx.shape(meadowBloom, { name: 'flowers', dur: D, space: 'ground', facing,
          pos: u => { const [px, py] = stem(1, u); return [px, py, stemHeight(1, u)]; },
          size: u => k * radius * grow(u), rot: u => phase - side * bow(u) * 1.54,
          color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
          p: { heart: u => 0.252 + 0.092 * Math.max(0, bow(u)) },
        }));
      }
    }
    for (const draw of heads) draw();
  },
});
