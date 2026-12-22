import { defineEffect } from '../../core/index.ts';

type Point = [number, number];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export default defineEffect({
  id: 'light.skyline-searchlight',
  title: 'Skyline searchlight',
  category: 'light',
  use: 'Place at the centre of a newly discovered city to draw its skyline with a searchlight from below.',
  find: {
    en: ['searchlight drawing building outlines', 'spotlight tracing a skyline', 'city scan reveal', 'beam sketching skyscrapers', 'illuminated rooftops'],
    zh: ['探照灯勾勒建筑轮廓', '光束描绘城市天际线', '城市扫描显现', '楼顶描边', '点亮高楼窗户'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.8,
  extent: 2.65,
  extentMax: 3.25,
  kind: 'sweep',
  objects: ['buildings', 'windows', 'projector'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of towers across the block.' },
    span: { default: 4.5, min: 3.6, max: 5.5, about: 'Width of the whole city block.' },
    height: { default: 2.55, min: 1.65, max: 3.1, about: 'Height of the tallest roof above street level.' },
    spread: { default: 0.76, min: 0.38, max: 1.25, about: 'Full width of the cone at the roof.' },
    stroke: { default: 0.075, min: 0.045, max: 0.11, about: 'Weight of the illuminated building edges.' },
    sweep: { default: 0.68, min: 0.48, max: 0.78, about: 'Share of the play spent drawing the block.' },
    offset: { default: -0.38, min: -1.3, max: 1.3, about: 'Horizontal position of the searchlight below the street.' },
  },
  variants: {
    downtown: { about: 'Seven tall towers and a thin ice-blue beam mark a dense city centre.', params: { count: 7, height: 3, span: 5.3, spread: 0.46 }, colors: ['#57e6ff', '#4460ee', '#aaffeb'] },
    oldTown: { about: 'A broad amber light picks out three low buildings for a small settlement.', params: { count: 3, height: 1.8, span: 3.8, spread: 1.1, offset: 1.1 }, colors: ['#ffb84a', '#d96031', '#fff499'] },
    blueprint: { about: 'A fast green survey leaves only the structural lines for a map overlay.', params: { sweep: 0.49, stroke: 0.055, offset: -1.2 }, parts: { windows: { off: true } }, colors: '#3dffa3' },
  },
  build(fx) {
    const { count, span, height, spread, stroke: lineWeight, sweep, offset } = fx.p as Record<'count' | 'span' | 'height' | 'spread' | 'stroke' | 'sweep' | 'offset', number>;
    const stroke = lineWeight + (fx.look.theme.pixel > 0 ? 0.036 : 0);
    const n = Math.round(count), pitch = span / n;
    const k = Math.sqrt(fx.intensity), flat = fx.look.solid > 0;
    const street = -0.68, lamp = -1.65;
    // The block stands along a shallow curved street: the middle tower sits on the origin plane and the
    // ends recede, while the projector stands in front of it. Depth only; x and y keep the 2D drawing.
    const depth = (x: number) => -0.82 * (x / (span / 2)) ** 2;
    const lampZ = 0.72;
    const roof: Point[] = [[-span / 2, street]];
    const distances = [0];
    const towers: { x: number; top: number; start: number; end: number }[] = [];
    let length = 0;
    function line(x: number, y: number) {
      const [px, py] = roof[roof.length - 1]!;
      length += Math.hypot(x - px, (y - py) * 0.64);
      roof.push([x, y]);
      distances.push(length);
    }
    for (let i = 0; i < n; i++) {
      const x = pitch * i - span / 2;
      const central = i === Math.floor(n / 2);
      const tall = central || (i + Math.floor(n / 2)) % 2 === 0;
      const h = height * ((central ? 0.97 : tall ? 0.68 : 0.43) + fx.rand.range(-0.07, 0.03));
      const crown = central ? h * 0.16 : tall ? h * 0.09 : 0;
      const top = street + h - crown;
      line(x, top);
      const start = length;
      if (crown > 0) {
        line(x + pitch * 0.22, top);
        line(x + pitch * 0.22, top + crown);
        line(x + pitch * 0.78, top + crown);
        line(x + pitch * 0.78, top);
      }
      line(x + pitch, top);
      towers.push({ x, top, start, end: length });
    }
    line(span / 2, street);
    const progress = (u: number) => length * clamp((u - 0.035) / sweep);
    const fade = (u: number) => smooth((0.94 - u) / 0.085);
    const weight = (u: number) => smooth(u / 0.055) * smooth((0.94 - u) / 0.13);
    const power = (u: number) => weight(u) * smooth((sweep + 0.17 - u) / 0.135);
    function tip(u: number): [number, number, number] {
      const d = progress(u);
      let i = 1;
      while (i < roof.length - 1 && distances[i]! < d) i++;
      const [x, y] = roof[i - 1]!, [a, b] = roof[i]!;
      const f = clamp((d - distances[i - 1]!) / (distances[i]! - distances[i - 1]!));
      const px = x + (a - x) * f;
      return [px, y + (b - y) * f, depth(px)];
    }
    function axis(s: number, u: number): [number, number, number] {
      const [x, y, z] = tip(u);
      return [k * (offset + (x - offset) * s), k * (lamp + (y - lamp) * s), k * (lampZ + (z - lampZ) * s)];
    }
    fx.ribbon({ alpha: u => power(u) * (flat ? 1 : 0.52), name: 'beam', path: axis, segments: 6, width: u => k * spread * power(u),
      taper: s => 0.09 + 0.91 * s, color: ['core', 'primary', 'secondary'], glow: 0.5 });
    fx.ribbon({ alpha: fade, name: 'beam', path: axis, segments: 6, width: u => k * spread * 0.24 * power(u),
      taper: s => 0.15 + 0.85 * s, color: ['core', 'accent', 'primary'], glow: 0.8 });

    // Stop each segment at the exact point where the moving light touches the roof.
    for (let i = 1; i < roof.length; i++) {
      const [x, y] = roof[i - 1]!, [a, b] = roof[i]!;
      const begin = distances[i - 1]!, run = distances[i]! - begin;
      fx.ribbon({ alpha: fade, name: 'buildings', segments: 2, taper: () => 1, path: s => {
        const px = x + (a - x) * s;
        return [k * px, k * (y + (b - y) * s), k * depth(px)];
      },
        head: u => clamp((progress(u) - begin) / run), width: u => k * stroke * weight(u), color: 'primary', glow: 0.55 });
    }
    for (let i = 0; i < n; i++) {
      const { x, top, start, end } = towers[i]!;
      const reveal = (u: number) => smooth((progress(u) - start) / (end - start));
      if (i > 0) {
        const join = Math.min(top, towers[i - 1]!.top);
        fx.ribbon({ alpha: fade, name: 'buildings', segments: 2, taper: () => 1, path: s => [k * x, k * (join + (street - join) * s), k * depth(x)],
          head: reveal, width: u => k * stroke * 0.72 * weight(u), color: 'secondary', glow: 0.35 });
      }
      fx.ribbon({ alpha: fade, name: 'buildings', segments: 2, taper: () => 1, path: s => {
        const px = x + pitch * s;
        return [k * px, k * street, k * depth(px)];
      },
        head: reveal, width: u => k * stroke * weight(u), color: 'primary', glow: 0.4 });
      const rows = Math.max(1, Math.round((top - street) / 0.39) - 1);
      for (let j = 0; j < rows; j++) {
        const y = top - (top - street) * (j + 1) / (rows + 1);
        const side = fx.rand.range(0, 1) < 0.5 ? 0.2 : 0.49;
        const lit = (u: number) => smooth((u - 0.035 - sweep * end / length - j * 0.017) / 0.055);
        fx.ribbon({ alpha: fade, name: 'windows', segments: 2, taper: () => 1, path: s => {
          const px = x + pitch * (side + s * 0.31);
          return [k * px, k * y, k * depth(px)];
        },
          width: u => k * stroke * 1.35 * lit(u) * weight(u), color: 'accent', glow: 0.65 });
      }
    }
    fx.ribbon({ alpha: fade, name: 'projector', segments: 2, path: s => [k * offset, k * (lamp - 0.18 - 0.17 * s), k * lampZ],
      taper: s => 0.44 + 0.56 * s, width: u => k * 0.34 * weight(u), color: 'secondary', glow: 0.2 });
    fx.ribbon({ alpha: fade, name: 'projector', segments: 2, path: s => [k * (offset + (s - 0.5) * 0.58), k * (lamp - 0.35), k * lampZ],
      taper: () => 1, width: u => k * 0.085 * weight(u), color: 'primary', glow: 0.45 });
    for (const atRoof of [false, true]) {
      const name = atRoof ? 'spot' : 'projector';
      const on = atRoof ? power : weight;
      fx.ribbon({ alpha: fade, name, segments: 24, taper: () => 1, path: (s, u) => {
        const [x, y, z] = atRoof ? tip(u) : [offset, lamp, lampZ];
        const r = (atRoof ? 0.17 : 0.19) * on(u);
        const px = x + r * Math.cos(s * 2 * Math.PI);
        return [k * px, k * (y + r * Math.sin(s * 2 * Math.PI)), k * (atRoof ? depth(px) : z)];
      }, width: u => k * 0.066 * on(u), color: atRoof ? 'accent' : 'secondary', glow: 0.65 });
      fx.ribbon({ alpha: fade, name, segments: 4, path: (s, u) => {
        const [x, y, z] = atRoof ? tip(u) : [offset, lamp, lampZ];
        const px = x + (s - 0.5) * 0.25 * on(u);
        return [k * px, k * y, k * (atRoof ? depth(px) : z)];
      }, width: u => k * 0.14 * on(u), taper: s => Math.sin(Math.PI * s), color: 'core', glow: 1 });
    }
    fx.sound('hit', { at: 2.8 * (sweep + 0.035), volume: 0.24 });
  },
});
