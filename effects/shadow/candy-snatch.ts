import { clamp01, defineEffect, ease, type Vec2 } from '../../core/index.ts';
import { lurkingShade, wrappedDrop } from '../../shapes/candy-snatch.ts';

const phase = (u: number, a: number, b: number) => ease.smooth(clamp01((u - a) / (b - a)));

export default defineEffect({
  id: 'shadow.candy-snatch', category: 'shadow', title: 'Shadow snatches candy and flees',
  use: 'Place at a dropped sweet when a lurking shadow grabs it and makes off to the left.',
  find: {
    en: ['shadow snatches candy and flees', 'shadow thief steals a sweet', 'dark claws drag away a wrapped bonbon', 'candy theft'],
    zh: ['影子抢走糖果逃跑', '黑影偷糖', '影爪拖走糖果', '糖果被盗'],
  },
  events: ['pickup.gem'], timing: 'once', duration: 2.1, center: [-1.54, 0.12], extent: 2.85, extentMax: 3.68,
  kind: 'shadow', objects: ['candy'],
  params: {
    radius: { default: 0.42, min: 0.31, max: 0.51, about: 'Radius of the two-flavour candy inside the foil.' },
    shade: { default: 0.93, min: 0.72, max: 1.11, about: 'Size of the grinning shadow on the floor.' },
    reach: { default: 1.04, min: 0.62, max: 1.38, about: 'How far the thief lunges out of hiding.' },
    escape: { default: 2.14, min: 1.56, max: 2.65, about: 'Distance the stolen candy travels with the claws.' },
    grab: { default: 0.43, min: 0.35, max: 0.52, about: 'Fraction of the play when the claws close.' },
    width: { default: 0.21, min: 0.14, max: 0.32, about: 'Thickness of the reaching shadow arms.' },
    sugar: { default: 15, min: 6, max: 28, about: 'Number of sugar crystals jolted free at contact.' },
  },
  variants: {
    sneak: { about: 'A small thief waits before quietly taking the sweet.', speed: 0.82, params: { shade: 0.74, width: 0.15, grab: 0.51, sugar: 6 } },
    smashAndGrab: { about: 'A broad shadow lunges early and darts a long way with the prize.', speed: 1.28, params: { grab: 0.35, reach: 1.36, escape: 2.63, width: 0.3, sugar: 27 } },
    peppermint: { about: 'A large red and white holiday sweet in a cold blue shadow.', params: { radius: 0.51, escape: 1.8 }, parts: { candy: { colors: ['#ff2745', '#fff2de', '#ff9d53'] }, thief: { colors: ['#3055be', '#171139', '#86faff'] } } },
  },
  build(fx) {
    const { radius, shade, reach, escape, grab, width, sugar } = fx.p as Record<'radius' | 'shade' | 'reach' | 'escape' | 'grab' | 'width' | 'sugar', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const h = shade * k;
    const angle = fx.rand.range(-0.2, -0.06);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const curl = fx.rand.angle();
    const blink = fx.rand.range(0.16, 0.24);
    const close = (u: number) => phase(u, grab - 0.085, grab);
    const reachOut = (u: number) => phase(u, grab - 0.26, grab - 0.03);
    const run = (u: number) => phase(u, grab + 0.035, 0.91);
    const vanish = (u: number) => 1 - phase(u, 0.79, 0.969);
    const enter = (u: number) => phase(u, 0.035, 0.2) * vanish(u);
    const scale = (u: number) => r * (calm ? phase(u, 0, 0.12) : ease.outBack(clamp01(u / 0.14))) * vanish(u);
    // Each mesh is positioned on the same signed radius along the getaway axis.
    const haul = (u: number) => -escape * k * (calm ? 0.54 : 1) * run(u);
    const gap = 1.87 * r + 0.73 * h;
    const thief = (u: number) => haul(u) - gap * vanish(u) - reach * k * (1 - reachOut(u)) * (calm ? 0.42 : 1);
    const floor = (x: number, y: number): Vec2 => [ca * x - sa * y, sa * x + ca * y];
    const body = (u: number) => h * enter(u) * (1 - (calm ? 0 : 0.12) * Math.sin(Math.PI * reachOut(u)));
    const shadow = fx.recoloured('thief') ? 'secondary' : 'dark';
    // Twin hooks sweep around the package from opposite sides, not through its centre.
    for (const side of [-1, 1]) {
      const path = (s: number, u: number): Vec2 => {
        const extend = reachOut(u);
        const grip = close(u);
        const a = s * (1.75 + grip * 1.3);
        const start = thief(u) + 0.31 * body(u);
        const end = haul(u) + scale(u) * (0.32 + 0.23 * grip);
        const x = start + (end - start) * extend * (1 - (1 - s) ** 2) + 0.24 * h * s * (1 - extend);
        const y = side * (body(u) * 0.24 * (1 - s) + scale(u) * (2.12 - grip * 0.92) * Math.sin(a) * extend);
        return floor(x, y + 0.46 * scale(u) * s * grip);
      };
      fx.ribbon({ name: 'thief', space: 'ground', path, segments: 24, head: vanish, alpha: vanish,
        width: u => width * k * enter(u) * (1.28 + 0.5 * close(u)), taper: s => (1.45 - 0.38 * s) * (1 - s ** 12),
        color: ['secondary', 'secondary', 'primary'], glow: 0 });
      fx.ribbon({ name: 'thief', space: 'ground', path, segments: 24, head: vanish, alpha: vanish,
        width: u => width * k * enter(u) * (0.94 + 0.32 * close(u)), taper: s => (1.35 - 0.44 * s) * (1 - s ** 7),
        color: [shadow, fx.recoloured('thief') ? 'primary' : 'dark', 'secondary'], glow: 0 });
    }
    fx.shape(lurkingShade, { name: 'thief', space: 'ground', pos: u => floor(thief(u), 0),
      size: [body, u => body(u) * (1.02 + 0.18 * close(u))], rot: angle,
      color: shadow, color2: 'secondary', color3: 'accent', glow: 0,
      p: { gaze: u => 0.115 - 0.22 * run(u), grin: close, curl: u => curl + (calm ? 0 : 8 * u),
        squint: u => calm ? 0 : 1 - phase(Math.abs(u - blink), 0, 0.042) + 0.65 * (reachOut(u) - close(u)) } });

    // Two hemispheres meet at a vertical seam. The foil cones point in at the seam's poles.
    for (const side of [-1, 1]) {
      const hue = side < 0 ? 'primary' : 'accent';
      fx.mesh({ name: 'candy', geometry: 'spikes', pos: [0, 0, r * 0.96], rot: angle,
        radius: u => haul(u) + side * 2.06 * scale(u), tilt: -side * Math.PI / 2, size: u => 1.44 * scale(u),
        color: hue, color2: 'secondary', color3: 'core', rim: 0.42, emissive: 0.12, fallback: 'none' });
      fx.mesh({ name: 'candy', geometry: 'dome', pos: [0, 0, r * 0.96], rot: angle,
        radius: haul, tilt: side * Math.PI / 2, size: scale, color: hue, color2: 'secondary', color3: 'core', rim: 0.32, emissive: 0.16,
        fallback: side > 0 ? 'none' : { shape: wrappedDrop, spec: { pos: u => [ca * haul(u), 0.48 * scale(u) + sa * haul(u)],
          size: u => 2.3 * scale(u), rot: angle, color: 'primary', color2: 'accent', color3: 'core', glow: 0 } } });
    }
    fx.field({ name: 'sugar', sprite: 'flare', count: Math.round(sugar * fx.intensity), at: grab * fx.duration,
      from3d: { shape: 'sphere', at: [0, r, 0], r: r * 0.74 }, speed: [1.2 * k, (calm ? 1.8 : 3.9) * k],
      dir: 1.25, spread: 2.8, tilt: 0.18, drag: 2.7, dragZ: 1.8, gravity: 4 * k, life: [0.25, 0.51],
      size: [0.058 * k, 0.13 * k], sizeOver: u => (1 - u * u), color: ['core', 'accent', 'primary'], glow: 0.45 });
    fx.signal('snatched', grab * fx.duration);
    fx.sound('sparkle', { at: grab * fx.duration, volume: 0.48 });
  },
});
