import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { clotheslineCast } from '../../shapes/clothesline-cast.ts';

type Knob = 'radius' | 'count' | 'span' | 'height' | 'length' | 'breadth' | 'sway' | 'flutter' | 'lean' | 'tilt' | 'shade' | 'tufts';

const S_QW = 1.9;
const S_PIN = 0.72;
const ROW = 0.64;
const ROW_SHIFT = -0.1;
const SAG = 0.05;
const BOW_Z = 0.07;

const WIDTH_FACTOR = [1.0, 1.06, 0.94, 1.0] as const;
const LENGTH_FACTOR = [1.0, 0.86, 1.04, 0.98] as const;
const FABRIC: readonly Role[] = ['primary', 'accent', 'secondary', 'accent'];
const shadeOf = (fabric: Role): Role => (fabric === 'secondary' ? 'primary' : 'secondary');

function build(fx: Fx<Knob>) {
  const { radius, count: countParam, span, height, length, breadth, sway, flutter, lean, tilt, shade, tufts } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = radius * k;
  const count = Math.max(2, Math.round(countParam));
  const seed = fx.rand.range(1, 24);
  const start = fx.rand.range(0, TAU);
  const phase = (u: number) => start + TAU * u;
  const motion = fx.reduced ? 0.22 : 1;
  const swayA = sway * motion;
  const flutterA = flutter * (fx.reduced ? 0.35 : 1);
  // Flat themes shrink each solid part shut (no grey ghost) and fade its alpha to zero; reduced motion shrinks the
  // parts in place so a whole-screen fade never reads as a flash. Soft themes otherwise fade over the release.
  const shrink = (v: number): number => Math.max(0, 1 - 1.15 * v * v) ** 2;
  const close = fx.look.solid > 0
    ? { size: shrink, alpha: (v: number) => Math.max(0, 1 - 1.25 * v * v) }
    : fx.reduced ? { size: shrink } : undefined;

  const rowInner = span * ROW;
  const stepN = 2 * rowInner / Math.max(count - 1, 1);
  const slotX0 = (i: number) => -rowInner + 2 * rowInner * i / Math.max(count - 1, 1);
  const slotX = (i: number) => slotX0(i) + ROW_SHIFT;
  const slotXR = (i: number) => slotX0(i) / Math.max(span, 0.01);
  const slotTop = (i: number) => height - SAG * (1 - slotXR(i) * slotXR(i));
  const slotZ = (i: number) => BOW_Z * (1 - slotXR(i) * slotXR(i));
  const slotHalfW = (i: number) => Math.min(breadth * stepN, 0.2) * WIDTH_FACTOR[i % 4]!;
  const slotDrop = (i: number) => Math.min(Math.max(length * LENGTH_FACTOR[i % 4]!, 0.04), Math.max(height - 0.03, 0.05));

  const shared = {
    seed, phase, count, span, line: height, length, breadth,
    sway: swayA, flutter: flutterA, lean, tilt, shade, tufts,
  };
  const onGround = (layer: number, name: string, color: Role, color2: Role, color3: Role): void => {
    fx.shape(clotheslineCast, {
      name, space: 'ground', size, close, glow: 0, color, color2, color3,
      p: { ...shared, layer, index: 0, tint: fx.recoloured(name) ? 1 : 0 },
    });
  };

  const grass: Role = fx.recoloured('lawn') ? 'primary' : 'good';
  const bladeGrass: Role = fx.recoloured('blades') ? 'primary' : 'good';
  const shadeRole: Role = fx.recoloured('shadows') ? 'secondary' : 'dark';
  onGround(0, 'lawn', grass, 'secondary', 'accent');
  onGround(1, 'shadows', shadeRole, grass, 'accent');

  const poleH = (height + 0.05) * size;
  const poleX = span * size;
  const poleOutline: readonly (readonly [number, number])[] = [
    [-0.05, 0], [0.05, 0], [0.05, 0.94], [0.032, 1], [-0.032, 1], [-0.05, 0.94],
  ];
  fx.mesh({
    name: 'clothesline', geometry: { kind: 'extrude', outline: poleOutline, depth: 0.06, bevel: 0.012 },
    count: 2, radius: poleX, rot: 0, variation: 0, pos: [ROW_SHIFT * size, 0, 0], size: poleH,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.05,
    close, fallback: 'none',
  });
  onGround(2, 'blades', 'accent', 'secondary', bladeGrass);

  fx.ribbon({
    name: 'clothesline', segments: 28, taper: () => 1, width: 0.042 * size, glow: 0, close,
    color: ['secondary', 'primary', 'secondary'],
    path: (s) => {
      const t = 2 * s - 1;
      return [(ROW_SHIFT + t * span) * size, (height - SAG * (1 - t * t)) * size, BOW_Z * (1 - t * t) * size];
    },
  });

  for (let i = 0; i < count; i++) {
    const prof = i % 4;
    const fabric = FABRIC[prof]!;
    const x = slotX(i) * size;
    const top = slotTop(i) * size;
    const drop = slotDrop(i) * size;
    const hw = slotHalfW(i) * size;
    const hh = drop / (2 * S_PIN);
    const z = slotZ(i) * size;
    fx.shape(clotheslineCast, {
      name: 'laundry', pos: [x, top - drop / 2, z], facing: 'upright', size: [hw * S_QW, hh],
      color: fabric, color2: shadeOf(fabric), color3: 'core', glow: 0, close,
      p: { ...shared, layer: 3, index: i, tint: fx.recoloured('laundry') ? 1 : 0 },
    });
  }
  fx.sound('wind', { loop: true, volume: 0.06, pitch: 0.66 });
}

export default defineEffect({
  id: 'shadow.clothesline-sway',
  title: 'Swaying laundry shadows across a lawn',
  category: 'shadow',
  kind: 'shadow',
  objects: ['lawn', 'blades', 'clothesline', 'laundry'],
  events: ['ambient.dust'],
  use: 'Place on a sunlit lawn where a row of washing sways on a clothesline and throws its moving shadows across the grass.',
  find: {
    en: ['laundry shadows swaying across lawn', 'clothesline shadow on grass', 'hanging washing swaying shadow', 'row of laundry shadows in the breeze', 'clothes line swaying over a lawn'],
    zh: ['晾衣绳上的衣服在草坪上投下摇曳的影子', '晾晒衣物的影子扫过草地', '一排衣服随风摆动', '草坪上的衣架影子'],
  },
  timing: 'loop',
  duration: 5,
  attack: 0,
  release: 0.7,
  extent: 3,
  extentMax: 4.1,
  params: {
    radius: { default: 3, min: 2.2, max: 4.2, about: 'Half span of the lawn patch in world units.' },
    count: { default: 3, min: 2, max: 6, about: 'Number of garments pegged along the clothesline.' },
    span: { default: 0.72, min: 0.56, max: 0.78, about: 'Half-width of the clothesline as a share of the patch radius.' },
    height: { default: 0.64, min: 0.54, max: 0.72, about: 'Height of the clothesline above the grass as a share of the patch radius.' },
    length: { default: 0.46, min: 0.32, max: 0.56, about: 'Drop of the hanging clothes as a share of the patch radius.' },
    breadth: { default: 0.54, min: 0.34, max: 0.64, about: 'Breadth of each garment relative to the spacing between them.' },
    sway: { default: 0.5, min: 0.18, max: 0.8, about: 'Sideways travel of each swinging hem in garment half-widths.' },
    flutter: { default: 0.085, min: 0.025, max: 0.16, about: 'Depth of the ripple travelling along each hem.' },
    lean: { default: 0.42, min: 0.22, max: 0.65, about: 'Sideways slant of the cast shadows in patch radii per unit of height.' },
    tilt: { default: 0.6, min: 0.36, max: 0.74, about: 'How far the cast shadows stretch away from the line in patch radii per unit of height.' },
    shade: { default: 0.82, min: 0.5, max: 0.94, about: 'Darkness of the cast shadow on the grass.' },
    tufts: { default: 9, min: 5, max: 12, about: 'Grass clumps per patch radius.' },
  },
  variants: {
    noon: {
      about: 'A high midday sun keeps the washing shadows short and tight over bright clover-green grass.',
      colors: ['#8fcf52', '#2f4d63', '#ffd67a', '#fff6d6'],
      speed: 0.75,
      params: { tilt: 0.38, lean: 0.28, height: 0.68, count: 2, length: 0.38, breadth: 0.56, sway: 0.34, flutter: 0.05, shade: 0.72, span: 0.66 },
    },
    gust: {
      about: 'A blustery gust whips five narrow clothes about and drags long shadows fast across the lawn.',
      colors: ['#79b7a0', '#253a66', '#f4e08a', '#ffffff'],
      speed: 1.5,
      params: { count: 5, sway: 0.8, flutter: 0.15, breadth: 0.46, tilt: 0.68, lean: 0.62, length: 0.4, shade: 0.86, span: 0.76, height: 0.62 },
    },
    evening: {
      about: 'A low amber sun throws deep violet shadows far across the grass under four swaying garments.',
      colors: ['#d79a3e', '#49305f', '#ffb37a', '#ffedc2'],
      speed: 0.8,
      params: { count: 4, height: 0.58, length: 0.52, sway: 0.42, flutter: 0.07, lean: 0.65, tilt: 0.74, shade: 0.92, breadth: 0.54, span: 0.72 },
    },
  },
  build,
  reduced: build,
});
