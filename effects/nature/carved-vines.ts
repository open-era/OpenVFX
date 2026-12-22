import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { carvedLeaf } from '../../shapes/carved-vines.ts';

type Controls = 'tiers' | 'length' | 'span' | 'sway' | 'curl' | 'thickness' | 'leafSize' | 'bevel';

function carving(motion: number) {
  return function build(fx: Fx) {
    const { tiers, length, span, sway, curl, thickness, leafSize, bevel } = fx.p as Record<Controls, number>;
    const rows = Math.round(tiers);
    const step = length / rows;
    const phase = TAU * fx.rand.next();
    const weight = Math.sqrt(fx.intensity);
    const width = thickness * (0.65 + 0.35 * weight);
    const close = { size: keys([0, 1], [0.16, 0.94], [0.54, 0]), alpha: keys([0, 1], [0.43, 1], [0.54, 0]) };
    const leafClose = { size: keys([0, 1], [0.12, 0.92], [0.32, 0]), alpha: keys([0, 1], [0.21, 1], [0.32, 0]) };
    // The relief is rigid in 3D: every cut follows the same pendulum while curling out in depth.
    const angle = (u: number) => motion * sway * (Math.sin(TAU*u + phase) + 0.14*Math.sin(2*TAU*u + phase));
    const place = (x: number, y: number, z: number, u: number): Vec3 => {
      const a = angle(u);
      return [x*Math.cos(a) - y*Math.sin(a), y*Math.cos(a) + x*Math.sin(a), z + 0.25 * Math.sin(a) * (-y / length)];
    };
    const stem = (s: number) => 0.11 * span * Math.sin(TAU*s) * Math.sin(Math.PI*s);
    const stemZ = (s: number) => 0.32 * Math.sin(Math.PI * s);
    const spine = (dz: number) => (s: number, u: number): Vec3 => place(stem(s), -length*s, stemZ(s) + dz, u);
    const band = { head: 1, tail: 0, glow: 0, close };
    fx.ribbon({ ...band, name: 'spine', path: spine(-0.045), width: width*1.5, segments: 14,
      taper: s => 1.2 - 0.54*s, color: 'secondary' });
    fx.ribbon({ ...band, name: 'spine', path: spine(0.045), width: width*0.82, segments: 14,
      taper: s => 1.2 - 0.54*s, color: ['accent', 'primary', 'accent'] });

    const blades: [number, number, number, number, number, number][] = [];
    const leaf = (x: number, y: number, z: number, tilt: number, size: number, side: number) => {
      const facing = side === 0 ? 'upright' as const : [side * 0.42, 0.14, 0.9] as Vec3;
      fx.shape(carvedLeaf, { name: 'leaves', pos: u => place(x, y, z, u), facing, rot: u => tilt + angle(u),
        size: [size*1.04, size], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: leafClose,
        p: { bevel, shine: u => 0.5 + 0.45*motion*Math.sin(TAU*u+phase+tilt) } });
    };
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.37) / rows;
      const root = stem(t);
      const rootZ = stemZ(t);
      const curlDepth = 0.54 * (1 - 0.25 * i / rows);
      const radius = span * 0.51 * (1 - 0.38*i/rows) * (0.96 + fx.rand.next()*0.08);
      for (const side of [-1, 1]) {
        // A broad sweep out of the central stalk winds outward in depth into a tight volute.
        const scroll = (dz: number) => (s: number, u: number): Vec3 => {
          const a = TAU*curl*s;
          const r = 1 - 0.86*s;
          const z = rootZ + side * curlDepth * Math.sin(Math.PI * 0.88 * s) + dz;
          return place(root + side*radius*(1-r*Math.cos(a)), -length*t - step*0.44*r*Math.sin(a), z, u);
        };
        const cut = { ...band, segments: 24, taper: (s: number) => 1.13 - 0.53*s + 0.38*s**14 };
        fx.ribbon({ ...cut, path: scroll(-0.045), name: 'scrolls', width: 1.38*width, color: 'secondary' });
        fx.ribbon({ ...cut, path: scroll(0.045), name: 'ridges', width: 0.82*width, color: ['primary','accent','primary','accent'] });
        const blade = leafSize * Math.min(1, 0.52 + step*0.4) * (1 - 0.17*i/rows) * (0.9 + 0.1*weight);
        const joint = 0.36*TAU;
        const sJoint = 0.36 / curl;
        const reach = 1 - 0.86*sJoint;
        const x = radius*(1 - reach*Math.cos(joint));
        const y = -length*t - step*0.44*reach*Math.sin(joint);
        const z = rootZ + side * curlDepth * Math.sin(Math.PI * 0.88 * sJoint);
        blades.push([root + side*(x + blade*0.56), y - blade*0.36, z, -side*2.15, blade, side]);
      }
    }
    leaf(0, -length - 0.55*leafSize, 0, Math.PI, leafSize*1.08, 0);
    for (const blade of blades) leaf(...blade);
    fx.sound('whoosh', { loop: true, volume: 0.065, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'nature.carved-vines', title: 'Gently swaying carved vines', category: 'nature',
  use: 'Hang the top of an openwork vine carving from a lintel or shrine and let the relief rock in a breeze.',
  find: {
    en: ['carved vines swaying gently', 'swinging vine relief', 'carved acanthus scrolls', 'wooden vine ornament', 'foliate scrollwork in a breeze'],
    zh: ['轻轻摇曳的雕花藤蔓', '随风摆动的藤蔓浮雕', '木雕卷草纹', '镂空藤叶挂饰'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 5, release: 0.65,
  extent: 2.65, extentMax: 3.65, center: [0, -2.26], kind: 'strips', objects: [], elemental: true,
  params: {
    tiers: { default: 3, min: 2, max: 4, about: 'Number of mirrored pairs of carved scrolls.' },
    length: { default: 3.95, min: 3.2, max: 4.8, about: 'Drop from the suspension point to the last joint.' },
    span: { default: 1.86, min: 1.25, max: 2.35, about: 'Half span of the broadest vine curls.' },
    sway: { default: 0.135, min: 0.045, max: 0.24, about: 'Angle swept to either side of the hanging point in radians.' },
    curl: { default: 1.23, min: 0.88, max: 1.48, about: 'Turns of the spiral cut in each branch.' },
    thickness: { default: 0.155, min: 0.105, max: 0.21, about: 'Width of the stems and their raised fillets.' },
    leafSize: { default: 0.5, min: 0.34, max: 0.65, about: 'Half length of a full carved leaf.' },
    bevel: { default: 0.093, min: 0.035, max: 0.17, about: 'Depth of the chisel bevel around each leaf.' },
  },
  variants: {
    walnut: { about: 'Heavy walnut scrolls in a slow draught under an old arch.',
      colors: ['#b46b39','#502519','#f4bd73'], speed: 0.74, params: { tiers: 2, thickness: 0.2, leafSize: 0.64, sway: 0.08 } },
    gilded: { about: 'A narrow pendant of tightly coiled gilded vines for a ceremonial doorway.',
      colors: ['#e6a743','#854825','#fff1a2'], params: { tiers: 4, span: 1.32, curl: 1.46, thickness: 0.115, length: 4.7 } },
    jade: { about: 'Broad jade leaves swing freely on a short pierced carving.',
      colors: ['#3cbb93','#10494d','#bbf6cc'], params: { span: 2.3, length: 3.3, sway: 0.215, curl: 0.95, bevel: 0.15 } },
  },
  build: carving(1), reduced: carving(0.12),
});
