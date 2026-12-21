import { defineEffect } from '../../core/index.ts';
import { hemEmbroidery, hemGlint } from '../../shapes/golden-hem.ts';

const smooth = (t: number) => {
  const a = Math.max(0, Math.min(1, t));
  return a * a * (3 - 2 * a);
};
const DURATION = 2.9;
const SEW_START = 0.12;
const SPAN_UV = 0.86;

export default defineEffect({
  id: 'light.golden-hem-afterimage',
  title: 'Golden afterimage of embroidered hem',
  category: 'light',
  use: 'Centre on the edge of a skirt, cloak or curtain so its gold embroidered hem sews itself stitch by stitch with a drifting golden afterimage.',
  find: {
    en: ['golden afterimage of embroidered hem', 'gold hem sews itself stitch by stitch', 'embroidered hem glowing trail', 'golden stitch afterimage', 'gold embroidery runs along a hem', 'hem embroidery glow'],
    zh: ['绣花裙边金色残影', '金线逐针绣出裙边', '刺绣下摆残影', '金色绣边自动缝合', '裙边逐针绣出金光'],
  },
  events: ['levelup', 'achievement', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.3,
  kind: 'trace',
  objects: ['hem'],
  params: {
    span: { default: 2.35, min: 1.7, max: 2.75, about: 'Half the length of the embroidered hem in units.' },
    stitches: { default: 10, min: 6, max: 16, about: 'Number of herringbone stitches sewn along the hem.' },
    sag: { default: 0.34, min: 0.06, max: 0.5, about: 'Depth the middle of the hem hangs below its ends.' },
    wave: { default: 0.1, min: 0.02, max: 0.18, about: 'Amplitude of the soft ripple along the hem.' },
    folds: { default: 2.2, min: 1.1, max: 3.4, about: 'Number of ripples running along the hem.' },
    drop: { default: 0.48, min: 0.3, max: 0.62, about: 'Height of the folded cloth hem and its stitches.' },
    gauge: { default: 0.085, min: 0.055, max: 0.11, about: 'Radius of the golden embroidery thread.' },
    trail: { default: 0.72, min: 0.28, max: 0.95, about: 'Reach of the afterimage behind the sewing front as a fraction of the hem.' },
    lift: { default: 0.34, min: 0.08, max: 0.55, about: 'How far the fading afterimage copies drift upward.' },
    sewTime: { default: 1.55, min: 1, max: 1.9, about: 'Seconds the needle takes to sew the hem.' },
    glint: { default: 0.34, min: 0.2, max: 0.5, about: 'Half-size of the golden glint at the needle point.' },
  },
  variants: {
    courtGold: { about: 'Dense royal-gold embroidery on a long hanging cloak hem with a broad drifting afterimage.', colors: ['#ffd75a', '#a55a1c', '#fff4b5'], params: { stitches: 14, gauge: 0.072, drop: 0.58, sag: 0.44, wave: 0.12, trail: 0.92, lift: 0.44, sewTime: 1.8 } },
    silverThread: { about: 'Pale silver stitches chase quickly along a lightly rippled hem.', colors: ['#d9efff', '#3b5b9a', '#ffffff'], speed: 1.22, params: { stitches: 7, gauge: 0.102, wave: 0.16, folds: 3.1, trail: 0.44, lift: 0.16, sag: 0.18, drop: 0.42 } },
    shortCuff: { about: 'A short chunky embroidered cuff sews fast with a compact afterimage.', scale: 0.68, speed: 1.32, params: { span: 1.8, stitches: 6, drop: 0.56, gauge: 0.105, trail: 0.5, lift: 0.16, sewTime: 1 } },
    bareVeil: { about: 'A crimson veil shows only the golden stitches and their afterimage, with the cloth band hidden.', colors: ['#ffb347', '#8f2f3f', '#ffe1a1'], params: { sag: 0.3, wave: 0.06, folds: 1.6, lift: 0.24 }, parts: { hem: { off: true } } },
  },
  build(fx) {
    const { span, stitches, sag, wave, folds, drop, gauge, trail, lift, sewTime, glint } = fx.p;
    const n = Math.round(stitches);
    const k = Math.sqrt(fx.intensity);
    const baseBox = span / SPAN_UV;
    const box = baseBox * k;
    const sagL = sag / baseBox;
    const waveL = wave / baseBox;
    const dropL = drop / baseBox;
    const gaugeL = gauge / baseBox;
    const liftL = lift / baseBox;
    const phase = fx.rand.range(0, Math.PI * 2);
    const turn = fx.rand.range(-0.35, 0.35);
    const sew = (u: number) => Math.max(0, Math.min(1, (u * DURATION - SEW_START) / sewTime));
    const sewDone = SEW_START + sewTime;
    const afterglow = (u: number) => 1 - smooth((u * DURATION - sewDone) / 0.45);
    const fadeStart = Math.max(sewDone + 0.42, DURATION - 0.65);
    const fadeU = fadeStart / DURATION;
    const fadeEnd = 0.97;
    const fade = (u: number) => smooth(u / 0.045) * (1 - smooth((u - fadeU) / (fadeEnd - fadeU)));
    const centerLocal = (x: number) => 0.05 - sagL * (1 - x * x) + waveL * Math.sin(folds * x + phase);
    const common = {
      count: n, sag: sagL, wave: waveL, folds, phase, drop: dropL, gauge: gaugeL,
      sew, trail, lift: liftL, afterglow,
    };
    const gSt = fx.recoloured('stitches');
    const gAf = fx.recoloured('afterimage');
    const gGl = fx.recoloured('glints');
    const gNd = fx.recoloured('needle');
    const lightBg = fx.look.backdrop === 'light';

    const zHem = -0.05;
    const zStitch = 0.04;
    const zEcho = -0.26;
    const zGlint = 0.12;
    const zNeedle = 0.11;
    const swayZ = (x: number) => zNeedle + 0.04 * Math.sin(folds * x + phase);

    fx.shape(hemEmbroidery, {
      name: 'hem', dur: DURATION, size: box, alpha: fade,
      pos: [0, 0, zHem], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...common, pass: 0 }, glow: 0,
    });
    fx.shape(hemEmbroidery, {
      name: 'stitches', dur: DURATION, size: box, alpha: fade,
      pos: [0, 0, zStitch], facing: 'upright',
      color: gSt ? 'primary' : 'gold', color2: gSt ? 'secondary' : 'gold',
      color3: gSt ? 'accent' : (lightBg ? 'gold' : 'core'),
      p: { ...common, pass: 1 }, glow: 0.36,
    });
    fx.shape(hemEmbroidery, {
      name: 'afterimage', dur: DURATION, size: box, alpha: fade,
      pos: [0, 0, zEcho], facing: 'upright',
      color: gAf ? 'accent' : 'gold', color2: gAf ? (lightBg ? 'accent' : 'core') : (lightBg ? 'gold' : 'core'),
      color3: gAf ? 'secondary' : 'gold',
      p: { ...common, pass: 2 }, glow: 0.72,
    });
    fx.shape(hemEmbroidery, {
      name: 'glints', dur: DURATION, size: box, alpha: fade,
      pos: [0, 0, zGlint], facing: 'upright',
      color: gGl ? 'accent' : 'gold', color2: gGl ? (lightBg ? 'accent' : 'core') : (lightBg ? 'gold' : 'core'),
      color3: gGl ? 'secondary' : 'gold',
      p: { ...common, pass: 3 }, glow: 0.85,
    });
    const reach = glint * 1.12 * k;
    const needleLife = (u: number) => smooth((u * DURATION - SEW_START + 0.05) / 0.16)
      * (1 - smooth((u * DURATION - sewDone) / 0.12));
    fx.shape(hemGlint, {
      name: 'needle', dur: DURATION, facing: 'upright',
      pos: (u: number) => {
        const t = sew(u);
        const x = -SPAN_UV + 2 * SPAN_UV * t;
        return [x * box, (centerLocal(x) + 0.06 * dropL) * box, swayZ(x)] as const;
      },
      size: (u: number) => reach * needleLife(u),
      rot: (u: number) => turn + 0.16 * Math.sin(u * DURATION * folds * 1.4),
      color: gNd ? 'accent' : 'gold', color2: gNd ? (lightBg ? 'accent' : 'core') : (lightBg ? 'gold' : 'core'),
      color3: gNd ? 'secondary' : 'gold',
      alpha: fade, glow: 0.8, p: { luster: 1 },
    });
    for (let i = 0; i < n; i++) {
      fx.sound('tick', { at: SEW_START + sewTime * (i + 0.82) / n, volume: 0.075, pitch: 0.9 + (i % 5) * 0.055 });
    }
    fx.sound('shimmer', { at: SEW_START, volume: 0.24, pitch: 1.05 });
  },
});
