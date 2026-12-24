import { defineEffect, keys } from '../../core/index.ts';
import { shelfFrame, shelfLight, shelfReflection } from '../../shapes/shelf-cabinet.ts';

function boxSolid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const positions = [
    // Front (-away)
    x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1,
    // Back (+away)
    x1, y1, z0, x0, y1, z0, x0, y1, z1, x1, y1, z1,
    // Right (+x)
    x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1,
    // Left (-x)
    x0, y1, z0, x0, y0, z0, x0, y0, z1, x0, y1, z1,
    // Top (+z)
    x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
    // Bottom (-z)
    x0, y1, z0, x1, y1, z0, x1, y0, z0, x0, y0, z0,
  ];
  const normals = [
    0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
    0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
    -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
  ];
  const indices: number[] = [];
  for (let f = 0; f < 6; f += 1) {
    const b = f * 4;
    indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { kind: 'custom' as const, positions, normals, indices };
}

function cabinet(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { rows, width, height, rail, span, depth, stagger, duty, bulbs } = fx.p as Record<'rows' | 'width' | 'height' | 'rail' | 'span' | 'depth' | 'stagger' | 'duty' | 'bulbs', number>;
  const k = Math.sqrt(fx.intensity);
  const halfDepth = Math.min(width, height) * 0.075;
  const cabinetDepth = Math.min(width, height) * 0.35;
  const common = {
    facing: 'upright' as const,
    size: [width * k, height * k] as [number, number],
    close: { size: keys([0, 1], [0.15, 0.94], [0.62, 0.18], [0.82, 0], [1, 0]) },
  };
  const inputs = {
    rows: Math.round(rows), span, phase: stagger, duty,
    power: fx.rand.range(0.92, 1.08), calm: calm ? 1 : 0,
  };
  // The flat view projects height at 30 degrees. Set each board's centre
  // farther back as it rises, keeping its front edge flush with the trim.
  const projection = Math.sqrt(0.75);
  const frameClose = { size: common.close.size, alpha: keys([0, 1], [0.08, 0.78], [0.2, 0], [1, 0]) };
  const edge = 0.8 + rail;
  const cap = 0.805 + 0.64 * rail;
  const opening = 0.77 - 0.43 * rail;
  const rack = (y: number) => y * height * (1 - projection) * 2;
  function board(left: number, right: number, bottom: number, top: number) {
    const back = rack((bottom + top) * 0.5);
    const low = bottom * height, high = top * height;
    const x = left * width, end = right * width;
    const x0 = Math.min(x, end), x1 = Math.max(x, end);
    fx.mesh({ name: 'cabinet', size: k, pos: [0, back * k, 0], close: frameClose,
      geometry: boxSolid(x0, x1, -halfDepth - back, -halfDepth + cabinetDepth - back, low, high),
      color: 'secondary', color2: 'accent', color3: 'accent', rim: 0.62, emissive: 0.16,
      fallback: 'none' });
  }
  for (const side of [-1, 1]) {
    board(side * 0.8, side * edge, -opening, opening);
    board(side * 0.64, side * 0.84, -0.946, -cap);
  }
  board(-edge - 0.045, edge + 0.045, -cap, -opening);
  board(-edge - 0.045, edge + 0.045, opening, cap);
  for (let i = 1; i < inputs.rows; i++) {
    const y = 0.77 - i * 1.54 / inputs.rows;
    board(-0.8, 0.8, y - 0.43 * rail, y + 0.43 * rail);
  }
  fx.shape(shelfLight, {
    ...common, pos: [0, 0, 0.87 * halfDepth * k], name: 'strips', color: 'primary', color2: 'secondary', color3: 'core', glow: 0.42,
    p: { ...inputs, rail, depth, bulbs: Math.round(bulbs), offset: 0.18 },
  });
  fx.shape(shelfReflection, {
    ...common, pos: [0, 0, 0.77 * halfDepth * k], name: 'reflections', color: 'accent', color2: 'accent', glow: 0.18,
    p: { ...inputs, offset: 0.15 },
  });
  fx.shape(shelfFrame, {
    ...common, pos: [0, 0, 1.01 * halfDepth * k], name: 'cabinet', color: 'secondary', color2: 'accent', glow: 0,
    p: { rows: inputs.rows, rail },
  });
  fx.sound('click' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.blinking-shelf-cabinet-glow',
  title: 'Blinking shelf cabinet glow',
  category: 'light',
  use: 'Place at the foot of a selected display cabinet for staggered blinking shelf lights and ledge reflections; stop when the selection moves or set a hold for a brief cue.',
  find: {
    en: ['blinking shelf cabinet glow', 'flashing display case lights', 'under shelf LED strip', 'cupboard lighting', 'illuminated shelves'],
    zh: ['闪烁的橱柜灯光', '展示柜灯带', '货架发光', '层板灯'],
  },
  events: ['ui.select'],
  timing: 'loop', duration: 2, release: 0.38,
  extent: 1.65, extentMax: 2.65,
  kind: 'glow', objects: ['cabinet'],
  params: {
    rows: { default: 3, min: 1, max: 4, about: 'Number of independently lit shelf bays.' },
    width: { default: 1.55, min: 1, max: 2.2, about: 'Half width of the cabinet in world units.' },
    height: { default: 1.65, min: 1, max: 2.2, about: 'Half height of the cabinet in world units.' },
    rail: { default: 0.085, min: 0.05, max: 0.12, about: 'Thickness of the side rails and shelf fronts.' },
    span: { default: 0.64, min: 0.38, max: 0.75, about: 'Half length of each strip relative to the cabinet half width.' },
    depth: { default: 0.86, min: 0.42, max: 1, about: 'How far the light reaches down each bay.' },
    stagger: { default: 0.32, min: 0.04, max: 0.48, about: 'Fraction of a blink cycle between adjacent shelves.' },
    duty: { default: 0.51, min: 0.24, max: 0.76, about: 'Share of each cycle spent brightly lit.' },
    bulbs: { default: 6, min: 3, max: 10, about: 'Number of luminous segments along each strip.' },
  },
  variants: {
    boutique: { about: 'Two warm gold shelves with long, slowly blinking strips for a shop display.', colors: ['#ffb64b', '#954939', '#ffe198'], speed: 0.74, params: { rows: 2, span: 0.75, duty: 0.7 } },
    freezer: { about: 'A narrow bank of four icy blue lights blinks almost in unison.', colors: ['#55deff', '#2462bc', '#d4fffc'], params: { width: 1.1, height: 2, rows: 4, stagger: 0.05, bulbs: 9 } },
    counter: { about: 'One wide pink strip illuminates a low counter without drawing a cabinet.', colors: ['#ff61ab', '#9423ba', '#ffbd89'], parts: { cabinet: { off: true } }, params: { rows: 1, width: 2, height: 1, bulbs: 4, depth: 1 } },
  },
  build(fx) { cabinet(fx, false); },
  reduced(fx) { cabinet(fx, true); },
});
