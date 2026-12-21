import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { liverModel } from '../../shapes/liver-engraving-sequence.ts';

// Cubic cuts, in model coordinates. The first two follow the lower and upper
// margins of the large lobe; the last follows the narrowing opposite tip.
const cuts = [
  [-0.13, -0.075, -0.45, -0.12, -0.50, -0.49, -0.72, -0.31],
  [-0.22, 0.015, -0.49, -0.03, -0.72, -0.24, -0.80, 0.025],
  [-0.10, 0.09, -0.34, 0.30, -0.62, 0.04, -0.72, 0.25],
  [-0.09, 0.20, -0.23, 0.48, -0.46, 0.29, -0.52, 0.43],
  [0.18, 0.19, 0.29, 0.36, 0.40, 0.22, 0.53, 0.25],
  [0.21, 0.075, 0.39, -0.01, 0.56, 0.15, 0.75, 0.17],
] as const;

const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'light.liver-engraving-sequence', category: 'light',
  title: 'Liver model engraving sequence',
  use: 'Centre on an anatomy display to trace the engraved channels of a liver model one by one as a puzzle is solved.',
  find: {
    en: ['liver model engravings lighting sequentially', 'illuminated hepatic grooves', 'anatomy model light sequence', 'glowing etched paths on liver lobes'],
    zh: ['肝脏模型刻纹依次亮起', '肝叶纹路逐条发光', '解剖模型发光凹槽'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 3, extent: 2.7, extentMax: 3.6,
  kind: 'glow', objects: ['liver', 'grooves'], elemental: true,
  params: {
    radius: { default: 2.7, min: 1.9, max: 3.6, about: 'Half width of the model frame in world units.' },
    count: { default: 6, min: 3, max: 6, about: 'Number of separately illuminated channels across the two lobes.' },
    thickness: { default: 0.036, min: 0.024, max: 0.05, about: 'Width of the lit inlay relative to the model radius.' },
    depth: { default: 1, min: 0.78, max: 1.22, about: 'Vertical fullness of the lobes and their engraved pattern.' },
    sweep: { default: 0.56, min: 0.35, max: 0.64, about: 'Fraction of the play spent tracing the channels.' },
    bead: { default: 0.066, min: 0.045, max: 0.09, about: 'Radius of the guiding light at each engraving tip.' },
    bevel: { default: 0.073, min: 0.038, max: 0.14, about: 'Breadth of the polished lip around the model.' },
  },
  variants: {
    anatomy: { about: 'Slow ivory inlays trace a full red teaching model.', speed: 0.74, colors: ['#e76651', '#701c37', '#ffc779', '#fff6dd'], params: { depth: 1.16, sweep: 0.64, thickness: 0.028 } },
    puzzle: { about: 'Three broad amber cuts light quickly on a dark blue puzzle piece.', colors: ['#3779aa', '#16204b', '#ffb42a'], params: { count: 3, thickness: 0.05, bead: 0.086, sweep: 0.38 } },
    projection: { about: 'Fine mint lights cross a compact low-profile holographic model without the recessed outlines.', colors: ['#37ead7', '#1f4e84', '#90ffbd'], parts: { grooves: { off: true } }, params: { radius: 2.1, depth: 0.8, count: 5, bevel: 0.12 } },
  },
  build(fx) {
    const { radius, count, thickness, depth, sweep, bead, bevel } = fx.p as Record<
      'radius' | 'count' | 'thickness' | 'depth' | 'sweep' | 'bead' | 'bevel', number>;
    const n = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const pixelWeight = fx.look.theme.pixel > 0 ? 1.28 : 1;
    const cutWidth = thickness * pixelWeight;
    const dur = fx.duration - 0.14;
    const size = (u: number) => r * smooth(u / 0.115) * smooth((0.975 - u) / 0.17);
    const polish = fx.rand.range(0.35, 0.82);
    // Multi-layered upright sculpted plaque so the organ model reads with solid thickness at 45 degrees.
    for (const slice of [3, 2, 1, 0] as const) {
      fx.shape(liverModel, {
        name: 'liver',
        facing: 'upright',
        pos: u => [0, 0, -slice * 0.042 * size(u)],
        size: [size, u => depth * size(u)],
        dur,
        glow: 0,
        color: slice === 0 ? 'primary' : 'secondary',
        color2: 'secondary',
        color3: slice === 0 ? 'accent' : 'primary',
        p: { bevel, polish },
      });
    }

    const lobeZ = (x: number, y: number): number => {
      const rightLobe = Math.max(0, 1 - ((x + 0.38) / 0.54) ** 2 - (y / 0.58) ** 2);
      const leftLobe = Math.max(0, 1 - ((x - 0.36) / 0.44) ** 2 - ((y - 0.14) / 0.36) ** 2);
      return 0.02 + 0.065 * rightLobe + 0.03 * leftLobe;
    };

    for (let i = 0; i < n; i++) {
      const [ax, ay, bx, by, cx, cy, dx, dy] = cuts[Math.round(i * (cuts.length - 1) / (n - 1))]!;
      const bow = fx.rand.range(-0.032, 0.032);
      const start = 0.125 + i * sweep / n;
      const progress = (u: number) => smooth((u - start) * n / sweep);
      const path = (s: number, u: number, zOff = 0): [number, number, number] => {
        const a = 1 - s;
        const x = ax*a*a*a + 3*bx*a*a*s + 3*cx*a*s*s + dx*s*s*s;
        const y = ay*a*a*a + 3*(by+bow)*a*a*s + 3*(cy+bow)*a*s*s + dy*s*s*s;
        return [x * size(u), y * size(u) * depth, (lobeZ(x, y) + zOff) * size(u)];
      };
      const taper = (s: number) => 0.68 + 0.32 * Math.sin(Math.PI * s);
      const trace = (zOff: number) => ({ path: (s: number, u: number) => path(s, u, zOff), dur, taper, segments: 14 });
      fx.ribbon({ ...trace(0), name: 'grooves', color: 'ink', glow: 0, width: u => size(u)*cutWidth*1.95 });
      fx.ribbon({ ...trace(0.008), name: 'grooves', color: ['secondary', 'primary'], glow: 0, width: u => size(u)*cutWidth*0.78 });
      const head = (u: number) => calm ? 1 : progress(u);
      const weight = (u: number) => size(u) * cutWidth * (calm ? progress(u) : smooth(progress(u)*5));
      fx.ribbon({ ...trace(0.016), name: 'inlays', head, color: 'accent', width: u => weight(u)*1.38, glow: 0.42 });
      fx.ribbon({ ...trace(0.022), name: 'inlays', head, color: 'core', width: u => weight(u)*0.55, glow: 0.3 });
      fx.shape(disc, {
        name: 'tips', dur, pos: u => path(head(u), u, 0.03),
        size: u => size(u) * bead * pixelWeight * smooth(progress(u)*4) * (0.85 + (calm ? 0 : 0.78*Math.sin(Math.PI*progress(u)))),
        color: 'accent', color2: 'core', glow: 0.6, p: { radius: 0.53, hole: -0.1 },
      });
      fx.sound('chime', { at: dur * (start + sweep / n), pitch: 0.8 + 0.55*i/(n-1), volume: 0.24 });
    }
  },
});
