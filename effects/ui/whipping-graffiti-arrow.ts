import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';

const sat = (x: number) => Math.max(0, Math.min(1, x));
const curve = (a: number, b: number, c: number, d: number, t: number) => {
  const q = 1 - t;
  return q * q * q * a + 3 * q * t * (q * b + t * c) + t * t * t * d;
};

// The return stroke coils in front of the upstroke before sweeping back behind the bowl to the tip.
function curl(s: number, bend: number, slant: number): Vec3 {
  if (s < 0.36) {
    const t = s / 0.36;
    return [
      curve(-1.79, -1.03, 0.11, -0.75, t),
      bend * curve(-0.64, 1.51, 0.98, 0.01, t),
      bend * curve(0.34, 0.25, -0.35, -0.22, t),
    ];
  }
  if (s < 0.61) {
    const t = (s - 0.36) / 0.25;
    return [
      curve(-0.75, -1.35, -1.61, -0.57, t),
      bend * curve(0.01, -0.66, 0.69, -0.04, t),
      bend * curve(-0.22, 0.32, 0.56, 0.22, t),
    ];
  }
  const t = (s - 0.61) / 0.39;
  return [
    curve(-0.57, 0.16, 0.37, 1.74, t),
    curve(-0.04 * bend, -0.55 * bend, slant - 0.52, slant + 0.09, t),
    curve(0.22 * bend, -0.1, -0.24, 0, t),
  ];
}

function paint(calm: boolean) {
  return (fx: Fx) => {
    const { bend, width, barb, drawTime, flecks, drip, offset } = fx.p as Record<
      'bend' | 'width' | 'barb' | 'drawTime' | 'flecks' | 'drip' | 'offset', number>;
    const k = Math.sqrt(fx.intensity);
    const slant = fx.rand.range(0.27, 0.47);
    const loop = bend * fx.rand.range(0.94, 1.06);
    const tooth = fx.rand.range(0, 6.28);
    const snap = drawTime / fx.duration;
    const travel = keys([0, 0], [0.33, 0.36], [0.63, 0.61], [1, 1]);
    const recoil = keys([0, 0], [0.82, -0.14], [1, 0.13], [1.18, -0.035], [1.36, 0]);
    const nib = (u: number) => calm ? 1 : travel(sat(u / snap));
    // Finish the wipe before the last held drawing in stepped styles.
    const dry = (u: number) => calm ? sat(u / 0.15) * sat((0.9 - u) / 0.31) : sat((0.9 - u) / 0.22);
    const lift = (u: number) => calm ? 0 : ease.outCubic(sat((u - 0.65) / 0.25));
    const flick = (u: number) => calm ? 0 : recoil(u / snap);
    const zShift = (shift: number) => shift > 0 ? -shift * 1.5 : -shift * 0.6;
    const stroke = (s: number, u: number, shift: number): Vec3 => {
      const [x, y, z] = curl(s, loop, slant);
      const whip = flick(u);
      return [k * (x - shift * 0.43), k * (y - shift + whip * s ** 4), k * (z + zShift(shift) + whip * 0.4 * s ** 3)];
    };
    const pressure = (s: number) => (0.13 + 0.87 * sat(s * 6)) *
      (0.76 + 0.26 * Math.sin(12 * s - 0.4) + 0.52 * s + 0.06 * Math.sin(51 * s + tooth)) * sat(10 * (1 - s));

    // Both barbs meet at the same moving tip and sweep back in depth. The upper one folds back further like a chisel cut.
    const wing = (s: number, u: number, side: number, shift: number): Vec3 => {
      const x = -barb * s * (side > 0 ? 1.13 : 0.94);
      const y = side * barb * s * (0.47 + 0.31 * s);
      const z = -barb * s * (side > 0 ? 0.28 : 0.4);
      const whip = flick(u);
      return [k * (1.74 + 0.94 * x - 0.34 * y - shift * 0.43),
        k * (slant + 0.09 + 0.34 * x + 0.94 * y - shift + whip),
        k * (z + zShift(shift) + whip * 0.4)];
    };
    const spread = (u: number) => (calm ? 1 : ease.outCubic(sat((u / snap - 1) / 0.31))) *
      (1 - sat((u - 0.77) / 0.13) ** 2);
    const cut = (s: number) => Math.min(1.65 * s, 1.48 * (1 - s)) * (1.2 + 0.09 * Math.sin(13 * s + tooth));
    for (const back of [true, false]) {
      const shift = back ? offset : 0;
      const name = back ? 'shadow' : 'paint';
      const weight = back ? 1.26 : 1;
      fx.ribbon({ name, segments: 94, path: (s, u) => stroke(s, u, shift),
        head: nib, tail: lift, width: u => width * k * weight * dry(u), taper: pressure,
        color: back ? 'secondary' : ['accent', 'primary', 'primary'], glow: 0.04 });
      for (const side of [1, -1]) {
        fx.ribbon({ name, segments: 24, path: (s, u) => wing(s, u, side, shift), head: spread,
          width: u => (0.49 * barb + 0.66 * width) * weight * k * dry(u) * fall(0.79)(u),
          taper: cut, color: back ? 'secondary' : ['primary', 'accent', 'accent'], glow: 0.04 });
      }
    }

    // Thin skips in the nib leave separate streaks rather than a continuous centre line.
    for (const [start, end] of [[0.05, 0.235], [0.43, 0.53], [0.65, 0.92]] as const) {
      fx.ribbon({ name: 'streaks', segments: 20, path: (s, u) => {
        const t = start + (end - start) * s;
        return stroke(t, u, -width * pressure(t) * 0.24);
      }, head: u => sat((nib(u) - start) / (end - start)), tail: u => sat((lift(u) - start) / (end - start)),
      width: u => width * k * 0.21 * dry(u), taper: s => Math.sin(Math.PI * s), color: 'core', glow: 0.12 });
    }
    fx.ribbon({ name: 'streaks', path: (s, u) => wing(0.14 + 0.7 * s, u, 1, -0.07 * barb),
      head: spread, width: u => 0.085 * k * barb * dry(u) * fall(0.74)(u), taper: s => Math.sin(Math.PI * s),
      color: 'core', glow: 0.12 });

    // Wet vertical runs are attached to the painted surface at its local depth, not airborne particles.
    for (const [place, length, thick] of [[0.255, 0.46, 0.22], [0.68, 1, 0.33], [0.706, 0.56, 0.19], [0.899, 0.69, 0.25]] as const) {
      const run = length * drip * fx.rand.range(0.82, 1.18);
      const [x, y, z] = curl(place, loop, slant);
      const base = y - width * pressure(place) * 0.36;
      fx.ribbon({ name: 'runs', segments: 14, path: (s, u) => [k * x, k * (base + flick(u) * place ** 4 - run * s), k * (z + flick(u) * 0.4 * place ** 3)],
        head: u => calm ? 1 : ease.outCubic(sat((u - snap * place) / 0.46)),
        width: u => 1.48 * width * thick * k * dry(u) * fall(0.58)(u) * sat((place - lift(u)) * 14),
        taper: s => 0.61 + 0.49 * Math.exp(-6 * s) + 0.87 * Math.exp(-260 * (s - 0.94) ** 2),
        color: ['primary', 'secondary'], glow: 0 });
    }
    for (const place of [0.18, 0.52, 0.78, 0.96]) {
      const [x, y, z] = curl(place, loop, slant);
      fx.sprites({ name: 'spray', at: drawTime * place, sprite: 'mote', count: flecks * fx.intensity / 4,
        from: { shape: 'disc', r: 0.15 * k, at: [x * k, y * k] }, life: [0.27, 0.53],
        speed: calm ? 0 : [0.65 * k, 2.8 * k], drag: 4.5, gravity: calm ? 0 : 1.8,
        depthOffset: p => k * z + (calm ? 0 : (p.r[3] - 0.5) * 0.8 * k * p.u),
        size: [0.021 * k, 0.069 * k], sizeOver: fall(0.49), color: ['accent', 'primary', 'secondary'], glow: 0.12 });
    }
    fx.sound('pop', { at: drawTime, volume: 0.44, pitch: 1.35 });
    fx.signal('point', drawTime);
  };
}

export default defineEffect({
  id: 'ui.whipping-graffiti-arrow',
  title: 'Whipping graffiti arrow',
  category: 'ui',
  use: 'Centre this curling spray-paint tag beside a new target or menu choice, pointing along +x toward it.',
  find: {
    en: ['whipping graffiti arrow', 'spray paint pointer', 'looping brush arrow', 'street art direction marker', 'hand drawn arrow swipe'],
    zh: ['甩笔涂鸦箭头', '喷漆箭头', '手绘指向标记', '街头涂鸦指示', '卷曲笔刷箭头'],
  },
  events: ['ui.select'], timing: 'once', duration: 1.2, extent: 2.05, extentMax: 2.25,
  kind: 'trace', objects: [],
  params: {
    bend: { default: 1, min: 0.67, max: 1.39, about: 'Height of the loop and the dip in the return stroke.' },
    width: { default: 0.24, min: 0.15, max: 0.34, about: 'Width of the marker nib in units.' },
    barb: { default: 0.94, min: 0.69, max: 1.18, about: 'Length of the two swept arrowhead cuts.' },
    drawTime: { default: 0.34, min: 0.21, max: 0.48, about: 'Seconds for the brush to whip round and reach the point.' },
    flecks: { default: 32, min: 12, max: 68, about: 'Number of spray flecks thrown from the stroke.' },
    drip: { default: 0.54, min: 0.22, max: 0.86, about: 'Length of wet paint runs below the lettering.' },
    offset: { default: 0.105, min: 0.04, max: 0.18, about: 'Distance between the face and its offset paint shadow.' },
  },
  variants: {
    fatCap: { about: 'A chunky hot pink tag with long wet runs for a loud callout.', colors: ['#ff3486', '#531565', '#ffbd21'],
      params: { width: 0.33, drip: 0.82, flecks: 62, barb: 1.13 } },
    quickSketch: { about: 'A fast narrow dry stroke to point out a small choice.', speed: 1.28, scale: 0.85,
      params: { width: 0.16, bend: 0.74, drawTime: 0.22, offset: 0.045 }, parts: { runs: { off: true } } },
    highLoop: { about: 'A tall lime and violet flourish for a hidden route.', colors: ['#bdfc3b', '#711ad8', '#1ae6b1'],
      params: { bend: 1.37, drawTime: 0.46, barb: 0.77, offset: 0.17 }, speed: 0.86 },
  },
  build: paint(false), reduced: paint(true),
});
