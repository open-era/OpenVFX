import { defineEffect } from '../../core/index.ts';

const smooth = (t: number) => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};

export default defineEffect({
  id: 'shadow.curved-beam-flattening',
  title: 'Curved beam shadow flattening',
  category: 'shadow',
  use: 'Place at the midpoint of a landing arch to show its bowed shadow settling into a straight footprint.',
  find: {
    en: ['curved beam shadow flattening', 'bowed girder casting a straightening shadow', 'arch shadow settles flat', 'bent bar projection'],
    zh: ['弧形梁的影子逐渐变平', '弯梁投影拉直', '拱形阴影压平'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.6,
  extent: 2.45, extentMax: 3.15,
  kind: 'shadow', objects: ['beam', 'bevel', 'bands'],
  params: {
    span: { default: 4.2, min: 3.1, max: 5.4, about: 'Distance between the ends of the girder.' },
    bow: { default: 1.35, min: 0.75, max: 1.85, about: 'Height of the crown above the ends.' },
    depth: { default: 0.34, min: 0.24, max: 0.46, about: 'Thickness of the curved bar.' },
    gap: { default: 0.97, min: 0.74, max: 1.4, about: 'Drop from each end to its cast shadow.' },
    spread: { default: 1.22, min: 0.85, max: 1.55, about: 'Width of the initial shadow relative to the beam.' },
    settle: { default: 0.63, min: 0.42, max: 0.74, about: 'Fraction of the play when the shadow becomes straight.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of raised metal bands along the beam.' },
  },
  variants: {
    bridge: { about: 'A long, low bridge casts a broad shadow that takes its time to settle.', params: { span: 5.3, bow: 0.82, spread: 1.5, settle: 0.74, count: 8 } },
    horseshoe: { about: 'A compact high arch with three heavy brass cuffs snaps into alignment.', colors: ['#ca7332', '#63354a', '#ffce68'], params: { span: 3.2, bow: 1.78, depth: 0.44, count: 3, settle: 0.44 } },
    wire: { about: 'A fine silver bow hangs well above its narrow footprint.', colors: ['#9cdbea', '#405486', '#e1f5ff'], params: { gap: 1.36, depth: 0.24, spread: 0.86, count: 4 }, speed: 0.8 },
    tapeCrease: { about: 'A thin tan tape strip with a low crease snaps its narrow shadow flat close to the ground.', colors: ['#c99a63', '#3b241e', '#ffe2b0'], params: { span: 4.8, bow: 0.85, depth: 0.24, gap: 0.78, spread: 0.85, settle: 0.46, count: 3 }, speed: 1.1 },
  },
  build(fx) {
    const { span, bow, depth, gap, spread, settle, count } = fx.p as Record<'span' | 'bow' | 'depth' | 'gap' | 'spread' | 'settle' | 'count', number>;
    const calm = fx.reduced;
    const skew = (fx.rand.next() - 0.5) * 0.26;
    const shift = 0.05 + fx.rand.next() * 0.12;
    const weight = depth * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const profile = (s: number) => 4 * s * (1 - s) * (1 + skew * (2 * s - 1));
    const life = 0.96 * fx.duration;
    const press = (u: number) => smooth((u * 0.96 - 0.1) / (settle - 0.1));
    const body = (u: number) => smooth((u - 0.03) / 0.09) * (1 - smooth((u - 0.76) / 0.19));
    const cast = (u: number) => smooth((u - 0.04) / 0.1) * (1 - smooth((u - 0.8) / 0.16));
    const width = (u: number) => weight * spread * cast(u) * (1 - 0.38 * press(u));
    const x = (s: number) => span * (s - 0.5);
    const arc = (s: number) => bow * profile(s);
    const shadow = (s: number, u: number): [number, number] => [x(s) + shift, -gap + arc(s) * (calm ? 0.35 : 0.87) * (1 - press(u))];
    const beam = (s: number): [number, number] => [x(s), arc(s)];
    const tip = (s: number) => 0.28 + 0.72 * smooth(Math.min(s, 1 - s) / 0.045);
    const close = (u: number) => 0.5 * smooth((u - 0.81) / 0.15);
    const band = { dur: life, segments: 48, head: (u: number) => 1 - close(u), tail: close, taper: tip, glow: 0 };
    const shade = fx.recoloured('shadow') ? 'secondary' : 'dark';

    const n = Math.round(count);
    const imprint = (s: number) => {
      const index = Math.round((s - 0.036) * (n - 1) / 0.928);
      const center = 0.036 + 0.928 * index / (n - 1);
      const distance = Math.abs(s - center) * span / weight;
      return tip(s) * (1 + 0.16 * (1 - smooth((distance - 0.1) / (index === 0 || index === n - 1 ? 0.45 : 0.32))));
    };
    const projection = { ...band, path: shadow, segments: 80, taper: imprint, space: 'ground' as const };
    // The two feet hold their ground; only the altitude of the projected crown changes.
    fx.ribbon({ ...projection, name: 'penumbra', color: flat ? 'secondary' : ['secondary', 'primary', 'secondary'],
      width: u => width(u) * (flat ? 1.21 : 1.65), alpha: flat ? 1 : 0.48 });
    fx.ribbon({ ...projection, name: 'shadow', color: shade, width, alpha: flat ? 1 : 0.87 });
    fx.ribbon({ ...band, name: 'beam', path: beam, color: 'secondary', width: u => weight * body(u) });
    fx.ribbon({ ...band, name: 'beam', color: 'primary', width: u => weight * 0.63 * body(u),
      path: (s, u) => [x(s), arc(s) + weight * 0.14 * body(u) * tip(s)] });
    fx.ribbon({ ...band, name: 'bevel', color: ['accent', 'accent', 'core', 'accent', 'accent'], width: u => weight * 0.32 * body(u),
      path: (s, u) => [x(s), arc(s) + weight * 0.32 * body(u) * tip(s)] });

    // Clamp each cuff across the local normal, so it stays square to the changing slope.
    for (let i = 0; i < n; i++) {
      const t = 0.036 + 0.928 * i / (n - 1);
      const angle = Math.atan2(arc(t + 0.001) - arc(t - 0.001), span * 0.002);
      const dx = -Math.sin(angle) * weight, dy = Math.cos(angle) * weight;
      const cuffSize = (u: number) => body(u) * smooth((Math.min(t, 1 - t) - close(u)) / 0.035);
      const cuff = (s: number, u: number): [number, number] => {
        const d = (s - 0.5) * 1.21 * cuffSize(u);
        return [x(t) + dx * d, arc(t) + dy * d];
      };
      fx.ribbon({ ...band, name: 'bands', segments: 4, path: cuff, taper: () => 1, color: ['secondary', 'accent', 'accent', 'core'],
        width: u => weight * (i === 0 || i === n - 1 ? 0.62 : 0.37) * cuffSize(u) });
    }
    fx.sound('hit', { at: settle * fx.duration, volume: 0.32, pitch: 0.78 });
  },
});
