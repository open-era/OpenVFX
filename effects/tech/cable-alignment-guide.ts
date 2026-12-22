import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { cableFerrule, cableSight } from '../../shapes/cable-alignment-guide.ts';

type Control = 'reach' | 'gauge' | 'bend' | 'plugSize' | 'steps' | 'width' | 'radius' | 'clearance' | 'tempo';

function guide(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const close = {
    size: keys([0, 1], [0.3, 0.64], [0.56, 0], [1, 0]),
    alpha: keys([0, 1], [0.35, 1], [0.56, 0], [1, 0]),
  };
  const unplug = { size: keys([0, 1], [0.26, 0.95], [0.55, 0], [1, 0]) };
  const retract = {
    size: keys([0, 1], [0.2, 0.51], [0.3, 0], [1, 0]),
    alpha: keys([0, 1], [0.16, 1], [0.3, 0], [1, 0]),
  };
  const phase = fx.rand.angle();
  const plug = 0;
  const end = p.reach;
  const start = plug + p.plugSize;
  const stop = end - p.radius;
  const count = Math.round(p.steps);
  const beat = (u: number) => calm ? 0 : Math.sin(TAU * u * Math.round(p.tempo) + phase);
  const wave = (s: number, u: number) => calm ? 0.45 : (0.5 + 0.5 * Math.cos(TAU * (s - u * Math.round(p.tempo)) + phase)) ** 4;
  const band = { close, taper: () => 1, segments: 2, glow: 0 };

  // The jacket bends into the back of the connector with a horizontal tangent.
  const cable = (offset: number) => (s: number, u: number): Vec2 => {
    const t = 1 - s;
    const bow = (p.bend + 0.045 * beat(u)) * (1 - Math.cos(t * 1.48 * Math.PI)) * 0.5;
    return [k * (plug - p.plugSize * 0.68 - t * (1.83 - p.plugSize * 0.68)), k * (offset - bow)];
  };
  fx.ribbon({ ...band, close: retract, name: 'cable', path: cable(0), segments: 28, width: k * p.gauge,
    color: ['secondary', 'primary', 'secondary'] });
  fx.ribbon({ ...band, close: retract, name: 'cable', path: cable(0.19 * p.gauge), segments: 28,
    width: k * p.gauge * 0.26, color: ['primary', 'core', 'primary'] });
  fx.shape(cableFerrule, { name: 'plug', close: unplug, pos: [plug * k, 0], size: p.plugSize * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });

  // Each bar thickens in turn, so the route stays legible between sweeps.
  const pitch = (stop - start) / count;
  for (let i = 0; i < count; i++) {
    const x = start + (i + 0.5) * pitch;
    fx.ribbon({ ...band, name: 'guide', path: s => [k * (x + (s - 0.5) * pitch * 0.67), 0],
      width: u => k * p.width * (0.86 + 0.88 * wave(i / count, u)),
      color: i % 2 ? 'primary' : 'accent', glow: 0.24 });
  }

  // Mirrored jaws frame the alignment corridor, not the cable itself.
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const x = edge < 0 ? start : stop;
      fx.ribbon({ ...band, name: 'jaws', segments: 8, color: ['secondary', 'primary', 'accent'],
        path: (s, u) => [k * (x - edge * Math.max(0, s - 0.35) * (stop - start) * 0.33),
          side * k * (p.clearance * (1 - 0.11 * beat(u)) - 0.52 * Math.max(0, 0.35 - s))],
        width: k * p.width * 0.92 });
    }
  }
  fx.shape(cableSight, { name: 'target', close, pos: [end * k, 0], size: k * p.radius,
    p: { gap: u => 0.16 + 0.056 * beat(u) }, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.12 });
  fx.sound('pop', { volume: 0.26, pitch: 1.35 });
}

export default defineEffect({
  id: 'tech.cable-alignment-guide',
  title: 'Cable alignment guide line',
  category: 'tech',
  use: 'Place at the centre of the cable plug and aim along +x toward the socket while routing a wire.',
  find: {
    en: ['cable alignment guide line', 'cable routing preview', 'wire snap guide', 'align plug with socket', 'dashed connector path'],
    zh: ['电缆对齐引导线', '接线预览', '插头插座对准', '布线辅助虚线'],
  },
  events: ['ui.target'],
  timing: 'sustained', duration: 2, release: 0.34,
  center: [0.88, 0], extent: 2.94, extentMax: 3.85,
  kind: 'hud', objects: ['cable', 'plug'],
  params: {
    reach: { default: 2.9, min: 2.43, max: 3.83, about: 'Distance from the plug to the socket centre.' },
    gauge: { default: 0.23, min: 0.13, max: 0.32, about: 'Thickness of the insulated lead.' },
    bend: { default: 0.87, min: 0.19, max: 1.48, about: 'Depth of the loose cable bow behind the plug.' },
    plugSize: { default: 0.52, min: 0.38, max: 0.65, about: 'Half length of the two-pin connector.' },
    steps: { default: 5, min: 3, max: 8, about: 'Number of dashed marks on the alignment axis.' },
    width: { default: 0.135, min: 0.085, max: 0.18, about: 'Weight of the centre marks and alignment jaws.' },
    radius: { default: 0.68, min: 0.47, max: 0.86, about: 'Radius of the socket registration sight.' },
    clearance: { default: 0.4, min: 0.28, max: 0.68, about: 'Space between the guide axis and each jaw.' },
    tempo: { default: 2, min: 1, max: 4, about: 'Whole sweeps of the guide marks per two seconds.' },
  },
  variants: {
    patchCord: { about: 'A thin, loose lead with a short guide for nearby patch points.', params: { gauge: 0.14, bend: 1.42, plugSize: 0.39, reach: 2.45, steps: 3 }, colors: ['#37dfb7', '#197d96', '#f2d269'] },
    powerFeed: { about: 'A thick taut cable with a wide, slow sight for heavy power connections.', params: { bend: 0.24, gauge: 0.32, plugSize: 0.65, radius: 0.84, clearance: 0.6, tempo: 1 }, colors: ['#ffaa38', '#e85227', '#ffd48a'] },
    routeOnly: { about: 'A long dotted route and reticle to overlay an existing cable sprite.', parts: { cable: { off: true }, plug: { off: true } }, params: { steps: 8, reach: 3.81, width: 0.17, clearance: 0.48, radius: 0.83 }, colors: ['#1387db', '#6843c2', '#df5085'] },
    solidBlue: { about: 'A continuous solid blue lead running from the plug into the socket, with the dashed marks gone.', parts: { guide: { off: true }, cable: { offset: [-0.38, 0], rotation: Math.PI, stretch: [1.8, 0.45] } }, params: { bend: 0.19, gauge: 0.28 }, colors: ['#0080ff', '#0057d9', '#8fd0ff'] },
  },
  build(fx) { guide(fx, false); },
  reduced(fx) { guide(fx, true); },
});
