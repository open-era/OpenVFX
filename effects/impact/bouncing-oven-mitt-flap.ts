import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { buildOvenCuffSolid, ovenMitt, ovenMittSolid } from '../../shapes/oven-mitt.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 1.48;

function flap(fx: Builder, calm: boolean) {
  const { height, swing, squeeze, tempo, quilt, cuff, thumb, size } = fx.p as Record<'height' | 'swing' | 'squeeze' | 'tempo' | 'quilt' | 'cuff' | 'thumb' | 'size', number>;
  const power = Math.sqrt(fx.intensity);
  const motion = calm ? 0.18 : 1;
  const unitScale = size * power;
  const meshCenterY = 0.71 * unitScale;
  const shapeCenterY = 0.89 * unitScale;
  const back = meshCenterY * (2 - Math.sqrt(3));
  const midZ = -back;
  const frontFaceZ = midZ + 0.18 * unitScale;
  const phase = (u: number) => (u - 0.09) * tempo;
  const beat = (u: number, t: number, w: number) => Math.max(0, 1 - Math.abs(phase(u) - t) / w) ** 2;
  const jump = (u: number, start: number, length: number) => {
    const v = Math.max(0, Math.min(1, (phase(u) - start) / length));
    return 4 * v * (1 - v);
  };
  const lift = (u: number) => motion * height * (jump(u, 0, 0.33) + 0.45 * jump(u, 0.33, 0.21) + 0.15 * jump(u, 0.54, 0.13));
  const press = (u: number) => motion * squeeze * (0.75 * beat(u, 0, 0.09) + beat(u, 0.33, 0.08) + 0.6 * beat(u, 0.54, 0.07) + 0.3 * beat(u, 0.67, 0.06));
  const bend = (u: number) => motion * swing * Math.sin(phase(u) * 16 - 1.1) * Math.exp(-2.9 * Math.max(0, phase(u) - 0.15));
  const env = (u: number) => {
    const v = Math.max(0, Math.min(1, u / 0.105, (0.968 - u) / 0.19));
    return v * (2 - v);
  };
  const scale = (u: number) => 1.42 * unitScale * env(u);
  const meshSize = (u: number) => unitScale * env(u);
  const cuffSolid = buildOvenCuffSolid(cuff);
  const pose = { lift, bend, press, cuff, quilt, thumb: (u: number) => thumb * motion * Math.sin(phase(u) * 23 - 0.7) * Math.exp(-2.3 * Math.max(0, phase(u))) };

  // Emit 3D plush mitt and cuff meshes across the opening sit, three parabolic hops, and final settle.
  const tOpen = 0.09 * duration;
  const spans: readonly (readonly [number, number, number])[] = [
    [0, tOpen, 0],
    [tOpen, (0.33 / tempo) * duration, motion * height * unitScale],
    [tOpen + (0.33 / tempo) * duration, (0.21 / tempo) * duration, 0.45 * motion * height * unitScale],
    [tOpen + (0.54 / tempo) * duration, (0.13 / tempo) * duration, 0.15 * motion * height * unitScale],
    [tOpen + (0.67 / tempo) * duration, Math.max(0.05, duration - (tOpen + (0.67 / tempo) * duration)), 0],
  ];
  for (const [at, dur, peak] of spans) {
    if (at < duration - 0.01) {
      const d = Math.min(dur, duration - at);
      const v0 = peak > 0 ? (4 * peak) / d : 0;
      const g = peak > 0 ? (8 * peak) / (d * d) : 0;
      const sizeCurve = (u: number) => {
        const tu = (at + u * d) / duration;
        return meshSize(tu) * (1 - press(tu) * 0.72);
      };
      const tiltCurve = (u: number) => bend((at + u * d) / duration) * 0.48;
      fx.mesh({
        name: 'mitt', at, dur: d, pos: [0, back, meshCenterY], geometry: ovenMittSolid,
        size: sizeCurve, variation: 0, speed: 0, lift: v0, gravity: g, tilt: tiltCurve,
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45,
        emissive: fx.look.solid ? 0.04 : 0.14, fallback: 'none',
      });
      fx.mesh({
        name: 'binding', at, dur: d, pos: [0, back, meshCenterY], geometry: cuffSolid,
        size: sizeCurve, variation: 0, speed: 0, lift: v0, gravity: g, tilt: tiltCurve,
        color: 'accent', color2: 'secondary', color3: 'core', rim: 0.45,
        emissive: fx.look.solid ? 0.04 : 0.12, fallback: 'none',
      });
    }
  }

  fx.shape(ovenMitt, { name: 'shadow', facing: 'upright', pos: [0, shapeCenterY, midZ] as Vec3, dur: duration, size: scale, color: 'secondary', glow: 0, p: { layer: 2, lift, press } });
  fx.shape(ovenMitt, { name: 'mitt', facing: 'upright', pos: [0, shapeCenterY, frontFaceZ] as Vec3, dur: duration, size: scale, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: pose });
  fx.shape(ovenMitt, { name: 'binding', facing: 'upright', pos: [0, shapeCenterY, frontFaceZ + 0.03 * unitScale] as Vec3, dur: duration, size: scale, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...pose, layer: 1 } });
  for (const t of [0, 0.33, 0.54]) {
    const at = (0.09 + t / tempo) * duration;
    const lead = 0.038 / tempo;
    const dur = 0.22 / tempo;
    fx.shape(ovenMitt, {
      name: 'taps', facing: 'upright', pos: [0, shapeCenterY, frontFaceZ + 0.06 * unitScale] as Vec3, at: at - lead, dur, size: u => scale((at - lead + u * dur) / duration), color: 'accent', color2: 'primary', glow: 0.14,
      p: { layer: 3, kick: u => Math.min(1, u ** 1.5 + 0.26 * t) },
    });
    fx.sound('hit', { at, volume: 0.32 * (1 - t), pitch: 1.35 + t });
  }
}

export default defineEffect({
  id: 'impact.bouncing-oven-mitt-flap',
  title: 'Bouncing oven mitt flap',
  category: 'impact',
  use: 'Play at the centre of a cooking reward or kitchen mishap to spring a quilted oven mitt up and flap its thumb on each landing.',
  find: {
    en: ['bouncing oven mitt flap', 'floppy kitchen glove', 'quilted potholder bounce', 'oven glove tapping', 'springy baking mitt'],
    zh: ['弹跳的烤箱手套', '隔热手套拍打', '烘焙手套弹起', '厨房手套抖动'],
  },
  events: ['hit.light'],
  kind: 'deform',
  objects: ['mitt', 'binding'],
  timing: 'once',
  duration,
  center: [0, 0.89],
  extent: 1.42,
  extentMax: 1.75,
  params: {
    height: { default: 0.54, min: 0.24, max: 0.7, about: 'Height of the first bounce above the contact shadow.' },
    swing: { default: 0.34, min: 0.12, max: 0.49, about: 'How far the padded fingertips bend past the wrist.' },
    squeeze: { default: 0.27, min: 0.1, max: 0.42, about: 'Compression of the filling when the cuff lands.' },
    tempo: { default: 1, min: 0.88, max: 1.35, about: 'Speed of the three rebounds before settling.' },
    quilt: { default: 3.4, min: 2, max: 5, about: 'Number of diagonal quilt seams per unit of fabric.' },
    cuff: { default: 0.135, min: 0.085, max: 0.19, about: 'Half the depth of the bound wrist flap.' },
    thumb: { default: 0.14, min: 0.045, max: 0.22, about: 'Reach of the loose thumb as it flaps.' },
    size: { default: 1, min: 0.72, max: 1.22, about: 'Size of the mitt and the marks under it.' },
  },
  variants: {
    gingham: { about: 'Red berry cloth with close quilting and a wide cream cuff for bakery rewards.', colors: ['#ee4554', '#982039', '#ffc771', '#fff4d6'], params: { quilt: 4.7, cuff: 0.18 } },
    heavy: { about: 'A broad, deeply padded blue mitt gives a short squashy thump.', colors: ['#499ada', '#174270', '#5bcdb9'], params: { size: 1.16, squeeze: 0.41, height: 0.28, tempo: 0.9, quilt: 2.2 } },
    skittish: { about: 'A little mitt flaps fast and high for a surprise in the kitchen.', params: { size: 0.76, height: 0.69, swing: 0.46, thumb: 0.22, tempo: 1.32 }, mirror: true },
  },
  build(fx) { flap(fx, false); },
  reduced(fx) { flap(fx, true); },
});
