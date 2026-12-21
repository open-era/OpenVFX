import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { flashDrapery } from '../../shapes/curtain-flash.ts';

/** Unit facing normal in effect axes: right, up, toward the viewer. */
function facing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

export default defineEffect({
  id: 'light.curtain-flash',
  title: 'Curtain silhouette flash',
  category: 'light',
  use: 'Centre on a stage curtain when a sudden light behind the folds gives away a hidden figure.',
  find: {
    en: ['bright outline flashing behind curtain', 'backlit drapes', 'hidden figure silhouette', 'stage curtain flash', 'shadow behind cloth'],
    zh: ['幕布后闪现的明亮轮廓', '窗帘后的人影', '舞台帷幕逆光', '幕后闪光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.35, extent: 2.05, extentMax: 2.55,
  kind: 'rim', objects: ['curtain'], elemental: true,
  params: {
    span: { default: 2, min: 1.45, max: 2.5, about: 'Half width of the curtain in units.' },
    height: { default: 1.9, min: 1.5, max: 2.4, about: 'Drop from the middle to the lower hem in units.' },
    pleats: { default: 11, min: 6, max: 16, about: 'Number of vertical folds across the fabric.' },
    opening: { default: 0.61, min: 0.46, max: 0.76, about: 'How far the side curtains draw back at the ties.' },
    figure: { default: 0.94, min: 0.72, max: 1.1, about: 'Size of the hidden head and shoulders relative to the curtain.' },
    rim: { default: 0.047, min: 0.024, max: 0.085, about: 'Thickness of the luminous outline through the cloth.' },
    interval: { default: 0.45, min: 0.36, max: 0.63, about: 'Seconds between the first flash and its echo.' },
    spill: { default: 0.24, min: 0.12, max: 0.38, about: 'Distance light spreads from the silhouette into the folds.' },
  },
  variants: {
    footlights: { about: 'Amber footlights silhouette a large figure against a wide crimson stage.',
      colors: ['#ff8947', '#902049', '#ffcc57', '#fff4cd'], params: { span: 2.47, height: 1.6, opening: 0.75, figure: 1.09, pleats: 15 } },
    stranger: { about: 'A narrow icy outline peers through a tall curtain of dark blue silk.',
      colors: ['#48a2ba', '#232756', '#43ffe9', '#e3fcff'], params: { span: 1.55, height: 2.36, rim: 0.03, spill: 0.14, opening: 0.47, interval: 0.61 } },
    shadowPlay: { about: 'A small, broad-edged shadow flickers in the light on a few deep folds.',
      params: { pleats: 6, figure: 0.73, rim: 0.08, interval: 0.37, spill: 0.36 }, speed: 1.12 },
    greenCloak: { about: 'A green flash throws a broad cloaked silhouette against heavy dark stage drapes.',
      colors: ['#22dd55', '#082a18', '#54ff72', '#dcffdc'], stretch: [1.14, 1], params: { span: 1.74, height: 2.04, pleats: 6, opening: 0.46, figure: 1.1, rim: 0.075, interval: 0.38, spill: 0.19 }, speed: 1.02 },
    tightContour: { about: 'A smaller figure snaps into sharp focus with a thin white outline and almost no spill.',
      colors: ['#7abff0', '#060c16', '#e8fbff', '#ffffff'], params: { figure: 0.72, rim: 0.024, spill: 0.12, interval: 0.36 }, speed: 1.1 },
  },
  build(fx) {
    const { span, height, pleats, opening, figure, rim, interval, spill } = fx.p as Record<
      'span' | 'height' | 'pleats' | 'opening' | 'figure' | 'rim' | 'interval' | 'spill', number>;
    const phase = fx.rand.angle();
    const offset = 0.085 * Math.sin(phase);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const envelope = (u: number) => Math.min(1, u * 12, Math.max(0, (0.94 - u) / 0.26));
    const size = (u: number) => k * (fx.look.solid > 0 ? envelope(u) : 1);
    const alpha = (u: number) => fx.look.solid > 0 ? 1 : envelope(u);
    const pulse = (t: number) => Math.exp(-Math.pow(t / (t < 0 ? 0.066 : 0.19), 2));
    const power = (u: number) => {
      const t = u * fx.duration - 0.21;
      return calm ? 0.62 * Math.sin(Math.PI * u) : Math.max(pulse(t), 0.86 * pulse(t - interval));
    };
    const p = { pleats, opening, figure, rim, spill, phase, offset, power };
    const box = [(u: number) => span * size(u), (u: number) => height * size(u)] as const;
    // The drapery hangs upright in space as a stage curtain: the pleated cloth stands nearest,
    // the hidden figure's rim sits just behind it and the backlight glow deepest, each on its
    // own upright plane turned a little differently so the layers parallax as the camera
    // orbits, with a gentle depth billow when the flashes strike. Flat hosts ignore z and
    // facing, so the 2D view keeps the exact original place, size, colour and timing.
    const billow = (u: number) => (calm ? 0.35 : 1) * 0.055 * Math.sin(2.1 * Math.PI * u);
    fx.shape(flashDrapery, { name: 'curtain', dur: fx.duration, size: box, alpha,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: (u: number) => [0, 0, 0.05 + billow(u)], facing: facing(-0.12, 0.025), p: { ...p, layer: 0 } });
    fx.shape(flashDrapery, { name: 'backlight', dur: fx.duration, size: box, alpha,
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.62,
      pos: (u: number) => [0, 0, -0.20 + 0.25 * billow(u)], facing: facing(0.11, 0.06), p: { ...p, layer: 1 } });
    fx.shape(flashDrapery, { name: 'outline', dur: fx.duration, size: box, alpha,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.34,
      pos: (u: number) => [0, 0, -0.04 + 0.8 * billow(u)], facing: facing(-0.06, 0.015), p: { ...p, layer: 2 } });
    fx.sound('hit', { at: 0.18, pitch: 0.7, volume: 0.4 });
    fx.sound('hit', { at: 0.18 + interval, pitch: 0.85, volume: 0.22 });
  },
});
