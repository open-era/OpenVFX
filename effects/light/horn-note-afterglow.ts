import { defineEffect, ease } from '../../core/index.ts';

// A short attack and a long release; the overtone outlives the instrument.
function swell(u: number, sustain: number) {
  const release = Math.max(0, (u - sustain) / (1 - sustain));
  return ease.outCubic(Math.min(1, u * 7)) * (1 - release * release * (3 - 2 * release));
}

export default defineEffect({
  id: 'light.horn-note-afterglow', title: 'Soft horn note afterglow', category: 'light',
  use: 'Place at the mouth of a horn as its last note hangs in the air and the overtones die away.',
  find: {
    en: ['soft horn note afterglow', 'fading horn call', 'brass note resonance', 'bugle echo', 'lingering musical note'],
    zh: ['柔和的号角余辉', '圆号余音', '渐弱的号声', '铜管乐音回响', '发光音符'],
  },
  events: ['victory', 'spell.cast'], timing: 'once', duration: 2.1,
  extent: 1.95, extentMax: 2.55, kind: 'glow', objects: ['horn'], elemental: true,
  params: {
    bell: { default: 0.42, min: 0.3, max: 0.56, about: 'Radius of the flared bell and the light at its lip.' },
    note: { default: 1, min: 0.7, max: 1.35, about: 'Size of the hanging quaver.' },
    reach: { default: 1.63, min: 1.23, max: 2.1, about: 'Distance the outermost overtone travels from the bell.' },
    echoes: { default: 3, min: 2, max: 4, about: 'Number of curved wave fronts.' },
    arc: { default: 0.82, min: 0.55, max: 1.1, about: 'Half angle of each wave front in radians.' },
    sustain: { default: 0.26, min: 0.12, max: 0.48, about: 'Fraction of the note held before the long decay.' },
    motes: { default: 19, min: 6, max: 38, about: 'Specks of light released into the air.' },
  },
  variants: {
    muted: { about: 'A small, close pair of echoes for a muted call.', params: { echoes: 2, reach: 1.25, note: 0.75, bell: 0.31, motes: 7 }, speed: 1.28 },
    fanfare: { about: 'A full brass swell with four wide golden overtones for a victory.', colors: ['#ffb331', '#bd5822', '#ffed85'], params: { echoes: 4, bell: 0.53, arc: 1.02, reach: 2.06, sustain: 0.4 } },
    distant: { about: 'A cold, slow echo for a horn sounding out of sight.', colors: ['#93dfff', '#7065ea', '#c1fffa'], parts: { horn: { off: true } }, params: { note: 1.26, sustain: 0.44, motes: 32 }, speed: 0.77 },
  },
  build(fx) {
    const { bell, note, reach, echoes, arc, sustain, motes } = fx.p as Record<'bell' | 'note' | 'reach' | 'echoes' | 'arc' | 'sustain' | 'motes', number>;
    const k = Math.sqrt(fx.intensity);
    const angle = fx.rand.range(0.08, 0.21);
    const c = Math.cos(angle), d = Math.sin(angle);
    const turn = (x: number, y: number): [number, number] => [k * (x * c - y * d), k * (x * d + y * c)];
    const calm = fx.reduced ? 0.15 : 1;
    const flat = fx.look.solid > 0;
    const full = () => 1;
    const decay = (u: number) => swell(u, sustain);
    const opacity = (u: number) => flat ? 1 : decay(u);
    const weight = (u: number) => k * (flat ? decay(u) : Math.sqrt(decay(u)));

    // Light fills the inside of the bell and spills into the cone of sound.
    fx.field({ name: 'bloom', sprite: 'mote', count: 12 * fx.intensity,
      from3d: { shape: 'sphere', at: [0, 0, 0], r: bell * 0.55 * k },
      dir: angle, spread: 0.88, tilt: 0.16, drag: 3.2, speed: [0.08 * k * calm, 0.61 * k * calm],
      life: [0.7, 1.28], emit: 0.24, size: flat ? [bell * k * 0.1, bell * k * 0.24] : [bell * k * 0.4, bell * k * 0.87],
      sizeOver: decay, alpha: flat ? 0.58 : 0.42, alphaOver: decay, glow: 0.85,
      color: ['core', 'primary', 'secondary'] });

    // The tube curls back below the mouthpiece, then opens out to a rolled rim.
    const horn = { name: 'horn', dur: 1.28, alpha: opacity, glow: 0.26 };
    fx.ribbon({ ...horn, segments: 52, width: u => 0.135 * weight(u),
      path: s => {
        const a = 1.57 - s * 6.28;
        return turn(-1.07 + 0.41 * Math.cos(a) + 0.21 * s, -0.13 + 0.38 * Math.sin(a));
      }, taper: s => 0.63 + s * 0.56, color: ['accent', 'secondary', 'primary', 'accent'] });
    fx.ribbon({ ...horn, segments: 12, width: u => 0.095 * weight(u), taper: s => 1 + 1.6 * (1 - s) ** 8,
      path: s => turn(-1.64 + 0.61 * s, 0.25), color: ['accent', 'primary'] });
    fx.ribbon({ ...horn, segments: 28, width: u => 2 * bell * weight(u),
      path: s => turn(-0.89 * (1 - s), 0.25 * (1 - s * s)), taper: s => 0.18 + 0.82 * s ** 3,
      color: ['accent', 'primary', 'secondary'] });
    fx.ribbon({ ...horn, segments: 36, width: u => 0.076 * weight(u), taper: full,
      path: s => turn(bell * 0.31 * Math.cos(6.283 * s), bell * Math.sin(6.283 * s)),
      color: ['accent', 'core', 'primary', 'accent'] });

    const n = Math.round(echoes);
    for (let i = 0; i < n; i++) {
      const band = i / (n - 1);
      const lean = fx.rand.range(-0.07, 0.07);
      const path = (s: number, u: number) => {
        const a = arc * (s * 2 - 1) + lean;
        const r = reach * (1 - 0.29 * band) * (1 - (0.32 - 0.19 * band) * calm * (1 - u) ** 3);
        return turn(r * Math.cos(a), r * 0.79 * Math.sin(a));
      };
      const wave = { name: 'echoes', at: 0.06 + i * 0.105, dur: 1.64 - 0.22 * band, path,
        segments: 26, taper: (s: number) => Math.sin(Math.PI * s) ** 0.72 };
      if (!flat) fx.ribbon({ ...wave, width: u => 0.21 * weight(u), alpha: u => decay(u) * 0.21, color: 'primary', glow: 1 });
      fx.ribbon({ ...wave, width: u => (0.072 + 0.036 * band) * weight(u), alpha: opacity,
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.72 });
    }

    fx.field({ name: 'motes', sprite: 'mote', at: 0.14, count: motes * fx.intensity, emit: 0.53,
      from3d: { shape: 'sphere', at: [0.36 * k, 0.08 * k, 0], r: bell * 0.96 * k },
      speed: [0.31 * calm * k, 1.17 * calm * k], drag: 1.9, gravity: -0.4 * calm,
      flow: { strength: 0.11 * calm, z: 0.18 * calm, scale: 2.3 }, life: [0.62, 1.02],
      size: [0.037 * k, 0.08 * k], sizeOver: decay, alphaOver: decay, glow: 0.9, color: ['core', 'accent', 'secondary'] });

    // One quaver stays suspended between the lip and the receding wave fronts.
    const glyph = { name: 'note', at: 0.12, dur: 1.9, alpha: opacity, glow: 0.52 };
    const point = (x: number, y: number, u: number) => {
      const scale = note * (0.45 + 0.55 * Math.sqrt(decay(u)));
      return turn(reach * 0.36 + scale * x - 0.19 * calm * (1 - u) ** 3, scale * y + calm * (u * 0.35 - 0.08));
    };
    if (!flat) {
      for (const width of [0.46, 0.68, 0.91]) {
        fx.ribbon({ ...glyph, segments: 20, path: (s, u) => point(width * (s - 0.5) - 0.05, -0.21 + 0.16 * s, u),
          width: u => note * width * weight(u), taper: s => Math.sqrt(4 * s * (1 - s)),
          color: ['secondary', 'primary', 'secondary'], alpha: u => decay(u) * 0.095 / width, glow: 1 });
      }
    }
    fx.ribbon({ ...glyph, segments: 22, path: (s, u) => point(0.34 * s - 0.22, -0.26 + 0.105 * s, u),
      width: u => note * 0.244 * weight(u), taper: s => Math.sqrt(4 * s * (1 - s)), color: ['primary', 'accent', 'core'] });
    fx.ribbon({ ...glyph, segments: 8, path: (s, u) => point(0.085, -0.175 + 0.63 * s, u),
      width: u => note * 0.075 * weight(u), taper: full, color: ['core', 'accent'] });
    fx.ribbon({ ...glyph, segments: 18, path: (s, u) => point(0.055 + 0.235 * Math.sin(s * 2.05), 0.445 - 0.32 * s, u),
      width: u => note * 0.125 * weight(u), taper: s => (1 - s) ** 0.5, color: ['accent', 'primary'] });
    fx.sound('sweep', { pitch: 0.63, volume: 0.23 });
    fx.sound('sparkle', { at: 0.21, pitch: 0.58, volume: 0.12 });
  },
});
