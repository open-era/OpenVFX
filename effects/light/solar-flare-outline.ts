import { defineEffect, ease, fade } from '../../core/index.ts';
import { solarLimb } from '../../shapes/solar-limb.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.solar-flare-outline',
  title: 'Red solar flare outline',
  category: 'light',
  use: 'Center on a sun or a charged target to trace its limb in red as loops of plasma erupt and fold back.',
  find: {
    en: ['red solar flare outline', 'solar prominence', 'sun rim eruption', 'coronal loop', 'eclipse flare'],
    zh: ['红色太阳耀斑轮廓', '日珥', '日冕弧', '日食光环'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.5, extent: 2.35, extentMax: 3.25,
  kind: 'rim', objects: [],
  params: {
    radius: { default: 1.14, min: 0.8, max: 1.55, about: 'Radius of the hollow solar limb.' },
    width: { default: 0.115, min: 0.065, max: 0.19, about: 'Thickness of the incandescent edge and plasma strands.' },
    height: { default: 0.84, min: 0.4, max: 1.24, about: 'Height of the longest prominence above the rim.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of eruption sites around the sun.' },
    curl: { default: 0.36, min: 0.16, max: 0.58, about: 'Angular spread of the plasma loops at their crowns.' },
    shadow: { default: 0.1, min: 0.06, max: 0.38, about: 'Seconds of shadow before the rim ignites.' },
    sparks: { default: 22, min: 8, max: 38, about: 'Number of incandescent fragments thrown off the edge.' },
  },
  variants: {
    afterShadow: {
      about: 'Hold an eclipse shadow before a gold solar corona breaks out in tall arcs.',
      colors: ['#ff922e', '#ff5221', '#fff08a', '#fffadb'], params: { shadow: 0.38, height: 1.15, count: 7 },
    },
    filament: {
      about: 'Use three narrow blue loops and a hairline rim for a quiet stellar pulse.',
      colors: ['#3edaff', '#5865fd', '#9cfcff'], params: { width: 0.07, count: 3, curl: 0.2, sparks: 10 }, speed: 0.8,
    },
    nova: {
      about: 'Throw a dense crown of broad, short loops from a small sun for a quick detonation.',
      params: { radius: 0.84, count: 8, height: 0.54, curl: 0.46, width: 0.16, sparks: 36 }, speed: 1.4,
    },
    dimArch: {
      about: 'Show a dim, slow amber solar arch pulsing up and draining back from a hairline rim.',
      colors: ['#d4643a', '#6b2430', '#f0b46c'],
      params: { radius: 1.2, width: 0.075, height: 1.24, count: 3, curl: 0.16, sparks: 8 },
      parts: { corona: { off: true }, embers: { off: true } },
      intensity: 0.82, speed: 0.68,
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const { radius, width, height, count, curl, shadow, sparks } = fx.p;
    const r = radius * k, w = width * k, tau = 2 * Math.PI;
    const start = shadow * 0.8, span = 1.31 - start;
    const phase = fx.rand.range(0, 1) * tau;
    const flat = fx.look.solid > 0;
    const red = (part: string) => fx.recoloured(part) ? 'primary' as const : 'bad' as const;
    const deep = (part: string) => fx.recoloured(part) ? 'secondary' as const : 'bad' as const;
    const hot = (part: string) => fx.recoloured(part) ? 'accent' as const : 'gold' as const;
    const polar = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d];
    const envelope = fade(0.12, 0.4);

    // The occultation retracts inside the newly lit rim, leaving the middle clear.
    const eclipse = shadow + 0.13;
    const silhouette = fade(0.25, 0.13 / eclipse);
    fx.shape(disc, {
      name: 'shadow', dur: eclipse, color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
      size: u => r * 1.1 * silhouette(u), glow: 0,
      p: { radius: 0.9, hole: -0.1 },
    });
    const box = r + 4.2 * w;
    fx.shape(solarLimb, {
      name: 'corona', at: start, dur: span, size: box, color: deep('corona'), color2: hot('corona'),
      glow: 0.44, alpha: flat ? 1 : envelope,
      p: { radius: r / box, width: u => w / box * envelope(u), haze: flat ? 0 : 0.55 },
    });
    fx.ribbon({
      name: 'rim', at: start, dur: span, segments: 64, taper: () => 1,
      path: s => polar(s * tau + phase, r - 0.32 * w),
      width: u => w * 0.82 * envelope(u),
      color: red('rim'), glow: 0.48, alpha: flat ? 1 : envelope,
    });
    const sites = Math.round(count);
    for (let i = 0; i < sites; i++) {
      const a = phase + tau * (i + fx.rand.range(0, 1) * 0.32) / sites;
      const h = height * k * (i === 0 ? 1 : 0.33 + fx.rand.range(0, 1) * 0.55);
      const lean = fx.rand.range(-0.34, 0.34);
      const fan = curl * fx.rand.range(0.46, 1.05);
      const onset = start + 0.045 + 0.18 * fx.rand.range(0, 1);
      const life = (1.39 - onset) * (0.76 + 0.24 * fx.rand.range(0, 1));
      // Each arch fans out from a pair of close footpoints, then drains back into them.
      for (const inside of [false, true]) {
        fx.ribbon({
          name: 'loops', at: onset, dur: life, segments: inside ? 12 : 16,
          path(s, u) {
            const t = Math.PI * s, bow = Math.sin(t);
            const rise = ease.outCubic(Math.min(1, u * 2.7)) * (1 - u ** 3);
            const spread = fan * (inside ? 0.62 : 1) * (0.34 + bow * 0.8);
            const angle = a - spread * Math.cos(t) + bow * (lean + 0.08 * Math.sin(7 * u + t));
            return polar(angle, r + h * rise * bow * (inside ? 0.72 : 1));
          },
          width: u => w * (inside ? 0.76 : 1.35) * fade(0.17, 0.5)(u),
          taper: s => 1 - 0.35 * Math.sin(Math.PI * s), head: 1, tail: 0,
          color: inside ? [red('loops'), hot('loops'), red('loops')] : [hot('loops'), red('loops'), deep('loops'), red('loops')],
          glow: 0.72,
        });
      }
    }
    const fragments = Math.round(sparks * fx.intensity);
    for (let i = 0; i < fragments; i++) {
      const a = phase + fx.rand.range(0, tau);
      const reach = k * fx.rand.range(0.32, 0.95);
      const at = start + fx.rand.range(0.1, 0.44);
      fx.ribbon({
        name: 'embers', at, dur: fx.rand.range(0.36, 0.61), segments: 4,
        path: (s, u) => polar(a + 0.09 * (u + 0.2 * s), r + reach * (ease.out(u) + s * 0.22)),
        width: u => w * 0.78 * fade(0.12, 0.36)(u), taper: s => Math.sin(Math.PI * s),
        color: [red('embers'), hot('embers')], glow: 0.84,
      });
    }
    fx.sound('charge', { at: 0 });
    fx.sound('whoosh', { at: start + 0.06 });
    fx.feel({ at: start + 0.06, shake: 0.065 });
  },
});
