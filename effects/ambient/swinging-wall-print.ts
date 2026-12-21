import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { wallPrint } from '../../shapes/swinging-wall-print.ts';

// The print hangs on a wall in space: its cast shadow lies on the wall behind it, the nail and wire sit
// just behind the moulding, the frame face stands upright at the reference plane, and the landscape print
// and its glass stand just in front of it. Every part is the same drawn card stood upright on its own depth
// plane, so the camera sees it turn and the layers separate in depth; flat hosts ignore z and facing, so the
// 2D picture keeps its exact place, size, colour and timing.
const DEPTH = { shadow: -0.22, hanger: -0.1, frame: 0, landscape: 0.03, glass: 0.07 } as const;
const facing = 'upright' as const;

function picture(swing: number, drop: number, span: number, rail: number, sun: number, reflection: number,
  size: number, phase: number, sky: number, intensity: number) {
  const arc = swing * Math.min(1.08, Math.sqrt(intensity));
  const angle = (u: number) => arc * Math.cos(2 * Math.PI * u + phase);
  const shine = (u: number) => (span - rail) * (-0.27 + reflection * angle(u) * 1.85);
  const close = { size: (u: number) => Math.max(0, 1 - u * 1.22) ** 2 };
  const p = { angle, drop, span, rail, sun, sky, shine };
  return [
    { name: 'shadow', size, close, pos: [0, 0, DEPTH.shadow] as Vec3, facing, p: { ...p, pass: 0 }, color: 'dark', glow: 0 },
    { name: 'hanger', size, close, pos: [0, 0, DEPTH.hanger] as Vec3, facing, p: { ...p, pass: 1 }, color: 'primary', color2: 'secondary', color3: 'core', glow: 0 },
    { name: 'frame', size, close, pos: [0, 0, DEPTH.frame] as Vec3, facing, p: { ...p, pass: 2 }, color: 'accent', color2: 'secondary', color3: 'core', glow: 0 },
    { name: 'landscape', size, close, pos: [0, 0, DEPTH.landscape] as Vec3, facing, p: { ...p, pass: 3 }, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 },
    { name: 'glass', size, close, pos: [0, 0, DEPTH.glass] as Vec3, facing, p: { ...p, pass: 4 }, color: 'core', glow: 0 },
  ] as const;
}

export default defineEffect({
  id: 'ambient.swinging-wall-print',
  title: 'Swinging framed wall print',
  category: 'ambient',
  use: 'Place at the centre of a wall decoration to rock a framed mountain print on its nail after a heavy knock.',
  find: {
    en: ['swinging framed wall print', 'hanging picture sways', 'rocking painting', 'picture frame on a nail', 'pendulum wall art', 'wobbling landscape poster'],
    zh: ['摇摆的装框挂画', '墙上的画框晃动', '挂在钉子上的风景画', '摇晃的相框'],
  },
  events: ['hit.heavy'],
  timing: 'loop',
  duration: 2,
  release: 0.44,
  extent: 1.8,
  extentMax: 2.2,
  kind: 'figure',
  objects: ['hanger', 'frame', 'landscape'],
  params: {
    swing: { default: 0.32, min: 0.06, max: 0.43, about: 'How far the frame swings to either side of vertical in radians.' },
    drop: { default: 0.83, min: 0.65, max: 0.96, about: 'Distance from the nail to the centre of the print.' },
    span: { default: 0.62, min: 0.4, max: 0.69, about: 'Half the outside width of the frame.' },
    rail: { default: 0.075, min: 0.045, max: 0.13, about: 'Thickness of the bevel around the paper mat.' },
    sun: { default: 0.32, min: 0.15, max: 0.44, about: 'Radius of the printed sun relative to the half height of the image.' },
    reflection: { default: 0.68, min: 0.18, max: 0.95, about: 'How far the stripes of reflected light slide across the glass.' },
    size: { default: 1.8, min: 1.35, max: 2.2, about: 'Overall size of the hanging picture and wire together.' },
  },
  variants: {
    tremor: { about: 'A hard jolt sends the picture through a quick, wide arc.', speed: 1.5, params: { swing: 0.43, drop: 0.94, reflection: 0.94 } },
    gallery: { about: 'A broad gallery print swings slowly in a thin frame.', speed: 0.65, params: { span: 0.69, rail: 0.045, swing: 0.12, sun: 0.18 } },
    keepsake: { about: 'A small square keepsake hangs from a short wire in a heavy frame.', params: { span: 0.44, drop: 0.67, rail: 0.11, size: 1.4, sun: 0.43 } },
  },
  build(fx) {
    const { swing, drop, span, rail, sun, reflection, size } = fx.p as Record<'swing' | 'drop' | 'span' | 'rail' | 'sun' | 'reflection' | 'size', number>;
    for (const layer of picture(swing, drop, span, rail, sun, reflection, size, fx.rand.range(-0.48, 0.48), fx.rand.range(0.29, 0.52), fx.intensity)) {
      fx.shape(wallPrint, layer);
    }
    fx.sound('hit', { volume: 0.13 });
  },
  reduced(fx) {
    const { swing, drop, span, rail, sun, reflection, size } = fx.p as Record<'swing' | 'drop' | 'span' | 'rail' | 'sun' | 'reflection' | 'size', number>;
    for (const layer of picture(swing * 0.13, drop, span, rail, sun, reflection, size, fx.rand.range(-0.48, 0.48), fx.rand.range(0.29, 0.52), fx.intensity)) {
      fx.shape(wallPrint, layer);
    }
    fx.sound('hit', { volume: 0.13 });
  },
});
