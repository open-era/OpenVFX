import { defineEffect } from '../../core/index.ts';

// A shallow keyed joint. The ramp between the two flats is also the seat of the cross seam.
function slope(x: number, key: number) {
  return Math.max(-1, Math.min(1, (x - key) / 0.13));
}

function settle(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return 1 - t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.seam-fade',
  title: 'Glowing seams fading flat',
  category: 'light',
  use: 'Center on a repaired panel as the luminous edges of its joints sink flush and go dark.',
  find: {
    en: ['glowing seam lines fading flat', 'panel seams dimming', 'fading weld lines', 'luminous joints sealing flush'],
    zh: ['发光接缝变平淡去', '面板缝隙熄灭', '焊缝余光消退', '接缝闭合'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 1,
  extent: 1.85,
  extentMax: 2.45,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of interlocking horizontal seams.' },
    span: { default: 1.65, min: 1.15, max: 2.25, about: 'Half the length of the longest seam.' },
    spacing: { default: 0.64, min: 0.5, max: 0.85, about: 'Distance between adjacent joints.' },
    bevel: { default: 0.22, min: 0.08, max: 0.31, about: 'Depth of the angled step as a share of the spacing.' },
    width: { default: 0.15, min: 0.1, max: 0.2, about: 'Width of the luminous strip between the lips.' },
    hold: { default: 0.18, min: 0.05, max: 0.36, about: 'Fraction of the active ribbon time before the seams begin to settle.' },
    bloom: { default: 2.25, min: 1.55, max: 2.9, about: 'Spread of the colored light relative to the strip.' },
  },
  variants: {
    weld: { about: 'Two heavy orange welds cool slowly after a repair.', colors: ['#ff8429', '#b63228', '#ffca55'], speed: 0.75, params: { count: 2, width: 0.2, hold: 0.32 } },
    circuitry: { about: 'Four fine green traces shut down in quick succession.', colors: ['#51ffc0', '#166e82', '#afff73'], speed: 1.35, params: { count: 4, width: 0.1, spacing: 0.5, bevel: 0.3 } },
    porcelain: { about: 'Short violet joints settle almost straight on a small tile.', colors: ['#b78aff', '#5e44af', '#ffacd9'], params: { span: 1.15, bevel: 0.08, bloom: 1.6, spacing: 0.54 } },
  },
  build(fx) {
    const { count, span, spacing, bevel, width, hold, bloom } = fx.p;
    const rows = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const w = width * k;
    const paths: Array<(s: number, u: number) => [number, number, number]> = [];
    const keys = Array.from({ length: rows }, (_, i) => (i % 2 ? 1 : -1) * fx.rand.range(0.16, 0.34));
    // Leave room for the two facing shoulders even on a closely spaced, broad weld.
    const shoulder = width * bloom * (flat ? 0.72 : 0.55);
    const depth = bevel * Math.min(spacing, Math.max(0.12, (spacing - shoulder) * 1.4));
    const y = (i: number, x: number, u: number) => k * (
      spacing * ((rows - 1) / 2 - i) + (i % 2 ? -1 : 1) * depth * slope(x, keys[i]!) * settle(u, hold * 0.42, hold + 0.35)
    );
    // Raised bevel height above the panel floor, sinking flush to zero as the joint settles.
    const z = (i: number, x: number, u: number) => {
      const s = settle(u, hold * 0.42, hold + 0.35);
      return 0.02 + k * (0.14 + 0.16 * (0.5 + 0.5 * (i % 2 ? -1 : 1) * slope(x, keys[i]!))) * s;
    };
    for (let i = 0; i < rows; i++) {
      const inset = Math.abs(i - (rows - 1) / 2) * 0.115;
      paths.push((s, u) => {
        const x = (2 * s - 1) * (1 - inset);
        return [x * span * k, y(i, x, u), z(i, x, u)];
      });
      if (i + 1 < rows) {
        const x = (i % 2 ? -1 : 1) * fx.rand.range(0.48, 0.62);
        paths.push((s, u) => [
          x * span * k,
          y(i, x, u) * (1 - s) + y(i + 1, x, u) * s,
          z(i, x, u) * (1 - s) + z(i + 1, x, u) * s,
        ]);
      }
    }
    // Paint each pass across the whole network on the floor so junctions share one continuous raised core.
    const bands = paths.map((path, i) => {
      const cross = i % 2 === 1;
      const delay = i * 0.15 / (paths.length - 1);
      const end = cross ? 0.54 : 0.83;
      const cool = (u: number) => settle(u, hold + delay, end + delay);
      const taper = (s: number) => cross ? 0.78 : 0.48 + 0.52 * Math.min(1, Math.min(s, 1 - s) * 16);
      return { band: { space: 'ground' as const, path, taper, dur: 0.9, head: 1, tail: 0 }, cool, end, delay, cross };
    });
    for (const { band, cool } of bands) {
      fx.ribbon({ ...band, path: (s, u) => { const [px, py] = band.path(s, u); return [px, py, 0.015]; },
        name: 'spill', color: 'secondary', glow: 0.45,
        width: u => w * bloom * (flat ? 0.72 : 1) * cool(u), alpha: flat ? 1 : u => 0.52 * cool(u) });
    }
    for (const { band, cool, end, delay, cross } of bands) {
      fx.ribbon({ ...band, name: 'seams', color: cross ? ['primary', 'core', 'primary'] : ['accent', 'primary', 'primary', 'accent'], glow: 0.55,
        width: u => w * cool(u), alpha: flat ? 1 : cool });
      if (!cross) {
        fx.ribbon({ ...band, path: (s, u) => { const [px, py, pz] = band.path(s, u); return [px, py, pz + 0.025]; },
          name: 'filament', color: ['primary', 'core', 'core', 'primary'], glow: 0.9,
          width: u => w * 0.43 * settle(u, hold * 0.6 + delay, end * 0.72 + delay) });
      }
    }
    fx.sound('heal');
  },
});
