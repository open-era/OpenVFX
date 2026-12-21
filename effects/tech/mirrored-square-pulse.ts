import { defineEffect, keys } from '../../core/index.ts';
import { pulseTile } from '../../shapes/mirrored-square-pulse.ts';

export default defineEffect({
  id: 'tech.mirrored-square-pulse',
  title: 'Mirrored squares along a pulsing line',
  category: 'tech',
  use: 'Centre the line on a progress display while a device synchronises, then stop it when the link is ready.',
  find: {
    en: ['mirrored squares along pulsing line', 'symmetric square waveform', 'pulsating equalizer tiles', 'square pairs above and below a beam'],
    zh: ['脉冲线两侧的镜像方块', '对称方形波纹', '方块音频均衡器', '发光同步线'],
  },
  events: ['charge.gather'],
  kind: 'pathpulse', objects: [], elemental: true,
  timing: 'loop', duration: 2, release: 0.42,
  extent: 2.4, extentMax: 3.25,
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of reflected pairs spaced along the line.' },
    span: { default: 2.18, min: 1.55, max: 3, about: 'Distance from the middle of the line to either tip.' },
    size: { default: 0.19, min: 0.12, max: 0.27, about: 'Half size of a raised square, limited by the space between pairs.' },
    gap: { default: 0.14, min: 0.06, max: 0.48, about: 'Clearance between the resting squares and the axis.' },
    lift: { default: 0.56, min: 0.18, max: 0.96, about: 'How far each pair opens as the pulse passes.' },
    width: { default: 0.074, min: 0.04, max: 0.15, about: 'Thickness of the centre line before it swells.' },
    rim: { default: 0.24, min: 0.15, max: 0.42, about: 'Thickness of each square frame relative to its half size.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole outward pulses every two seconds.' },
  },
  variants: {
    slowLink: { about: 'Five broad keys open slowly for a connection in progress.', params: { count: 5, beats: 1, size: 0.27, span: 1.7, rim: 0.36 } },
    spectrum: { about: 'A long bank of narrow keys responds rapidly like a music meter.', params: { count: 13, beats: 4, span: 3, lift: 0.86, size: 0.16 }, hue: 86 },
    quiet: { about: 'A low divider with floating square outlines sits beneath a menu title.', params: { lift: 0.19, gap: 0.08, width: 0.04, rim: 0.16 }, parts: { stems: { off: true } }, scale: 0.8 },
  },
  build(fx) {
    const { count, span, size, gap, lift, width, rim, beats } = fx.p as Record<
      'count' | 'span' | 'size' | 'gap' | 'lift' | 'width' | 'rim' | 'beats', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const pitch = 2 * span / n;
    const radius = Math.min(size * k, pitch * 0.45);
    const phase = fx.rand.range(-0.08, 0.08);
    const zSign = fx.rand.next() < 0.5 ? 1 : -1;
    const zAmp = fx.rand.range(0.58, 0.86) * zSign;
    const close = { size: keys([0, 1], [0.26, 0.64], [0.56, 0]), alpha: keys([0, 1], [0.36, 1], [0.58, 0]) };
    // A positive cosine lobe travels outwards on both halves. Integer beats close the seam.
    const wave = (u: number, distance: number) => {
      const t = u * (calm ? 1 : Math.round(beats)) + phase - distance * 0.72;
      const crest = (0.5 + 0.5 * Math.cos(2 * Math.PI * t)) ** 4;
      return calm ? 0.32 + 0.13 * crest : crest;
    };
    const lineZ = (x: number, u: number): number =>
      zAmp * Math.sin((x / span) * Math.PI) * 0.82 + zAmp * 0.45 * (calm ? 0.35 : wave(u, Math.abs(x) / span));
    const line = (s: number, u: number): [number, number, number] => {
      const x = (2 * s - 1) * span;
      return [x, 0, lineZ(x, u)];
    };
    const pixel = fx.look.theme.pixel > 0;
    const thickness = (u: number) => width * k * ((pixel ? 1.32 : 1) + 0.95 * wave(u, 0));
    fx.ribbon({ name: 'line', path: line, segments: 24, width: thickness, taper: () => 1,
      color: ['secondary', 'primary', 'secondary'], glow: 0.32, close });
    fx.ribbon({ name: 'pulse', path: (s, u) => { const x = (2 * s - 1) * span; return [x, 0, lineZ(x, u) + 0.04]; }, segments: 24, width: u => thickness(u) * 0.4,
      taper: s => Math.sin(s * Math.PI), color: ['accent', 'core', 'accent'], glow: 0.85, close });

    const columns = Array.from({ length: n }, (_, i) => {
      const x = (i - (n - 1) / 2) * pitch;
      const distance = Math.abs(x) / span;
      const amplitude = lift * fx.rand.range(0.82, 1.1) * (1 - 0.3 * distance);
      const charge = (u: number) => wave(u, distance);
      const half = (u: number) => radius * (0.81 + 0.19 * charge(u));
      const offset = (u: number) => gap + half(u) + amplitude * charge(u);
      const stem = (u: number) => offset(u) - 0.83 * half(u);
      fx.ribbon({ name: 'stems', path: (s, u) => [x, (2 * s - 1) * stem(u), lineZ(x, u)], segments: 4,
        width: u => width * k * ((pixel ? 0.84 : 0.47) + 0.34 * charge(u)), taper: () => 1,
        color: ['secondary', 'accent', 'secondary'], glow: 0.25, close });
      return { x, half, offset, charge };
    });
    for (const { x, half, offset, charge } of columns) {
      fx.shape(pulseTile, { name: 'squares', pos: (u) => [x, 0, lineZ(x, u)], facing: 'upright',
        size: [u => 1.5 * half(u), u => offset(u) + 1.5 * half(u)],
        color: 'primary', color2: 'accent', color3: 'secondary',
        p: { rim, charge, offset: u => offset(u) / half(u) }, glow: 0.28, close });
    }
    fx.sound('chime', { pitch: 1.16, volume: 0.28 });
  },
});
