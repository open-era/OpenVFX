import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { rainBoot, rainCushion } from '../../shapes/cloud-squeeze.ts';

function smooth(t: number, start: number, end: number): number {
  const u = clamp01((t - start) / (end - start));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'footstep.cloud-squeeze',
  title: 'Rain squeezed from a cloud',
  category: 'footstep',
  use: 'Play at the top of a cloud platform when a footstep flattens it and shakes loose a short shower below.',
  find: {
    en: ['footstep squeezes raindrops from cloud', 'step on a rain cloud', 'squash a cloud platform', 'boot stomps rain out of a cloud', 'cloud springs back after a step'],
    zh: ['一脚踩出云朵里的雨滴', '踩扁雨云', '云朵平台回弹', '脚下的云朵下雨'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.12,
  extent: 1.88, extentMax: 2.48, center: [0, -0.51],
  kind: 'spray', objects: ['boot', 'cloud'],
  params: {
    radius: { default: 1.28, min: 0.92, max: 1.58, about: 'Half-width of the cloud before the step.' },
    loft: { default: 0.8, min: 0.6, max: 1.03, about: 'Depth of the uncompressed cloud beneath the foot.' },
    squeeze: { default: 0.56, min: 0.32, max: 0.72, about: 'Fraction of the cloud height lost under the sole.' },
    bootSize: { default: 0.48, min: 0.34, max: 0.61, about: 'Half-width of the stepping boot.' },
    hold: { default: 0.13, min: 0.05, max: 0.22, about: 'Seconds the boot stays planted before lifting.' },
    count: { default: 12, min: 5, max: 22, about: 'Number of large drops pressed out of the cloud.' },
    dropSize: { default: 0.113, min: 0.06, max: 0.145, about: 'Width scale of the rain beads.' },
    gravity: { default: 10, min: 6, max: 13, about: 'Acceleration of the rain in units per second squared.' },
  },
  variants: {
    tiptoe: { about: 'A little boot barely dents a small cloud and releases a few fine drops.', scale: 0.78, params: { radius: 0.95, loft: 0.66, bootSize: 0.35, count: 5, squeeze: 0.35, dropSize: 0.06, hold: 0.06 } },
    downpour: { about: 'A heavy boot wrings a dark storm cloud into a dense blue shower.', colors: ['#62bfff', '#39448b', '#ffb442', '#e1fbff'], params: { count: 22, squeeze: 0.72, radius: 1.56, bootSize: 0.61, hold: 0.21, gravity: 13 } },
    dew: { about: 'Large slow beads of morning dew hang under a mint cloud beneath the player’s own foot.', colors: ['#58dcca', '#227896', '#a5ed95'], parts: { boot: { off: true } }, params: { count: 7, dropSize: 0.115, gravity: 6, loft: 0.98 }, speed: 0.85 },
  },
  build(fx) {
    const { radius, loft, squeeze, bootSize, hold, count, dropSize, gravity } = fx.p as Record<'radius' | 'loft' | 'squeeze' | 'bootSize' | 'hold' | 'count' | 'dropSize' | 'gravity', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const lean = fx.rand.range(-0.085, 0.085);
    const lift = 0.22 + hold;
    const press = (t: number) => smooth(t, 0.11, 0.22) * (1 - smooth(t, lift, lift + 0.22));
    const rebound = (t: number) => calm ? 0 : 0.12 * smooth(t, lift + 0.11, lift + 0.22) * (1 - smooth(t, lift + 0.22, lift + 0.36));
    const depth = (t: number) => loft * (1 - squeeze * (calm ? 0.65 : 1) * press(t) + rebound(t));
    const span = (t: number) => radius * k * (1 + 0.43 * squeeze * press(t) - rebound(t) * 0.5);
    const retreat = (u: number) => 1 - smooth(u, 0.7, 1);
    const width = span(0.22) * 0.67;
    const bead = dropSize * k / Math.sqrt(fx.look.chunk);
    const pull = gravity * k * (calm ? 0.5 : 1);

    // The bank keeps its lower edge in place while the sole presses the crown down.
    // A small birth sphere supplies jitter under each lobe. Fan its centres out
    // over an ellipse; the flat line emitter already spans the bank at z = 0.
    const shower = {
      from3d: { shape: 'sphere' as const, at: [0, -loft * k, 0] as [number, number, number], r: width * 0.085 },
      dragZ: 1.2, flowZ: width * (calm ? 0.12 : 0.36),
    };
    const fan = (phase: number) => (p: { i: number; x: number; z: number }) => {
      if (!p.z) return;
      const angle = phase + p.i * 2.39996;
      const reach = width * Math.sqrt(0.12 + 0.8 * ((p.i * 0.4142 + phase) % 1));
      p.x += reach * Math.cos(angle);
      p.z += reach * 0.57 * Math.sin(angle);
    };
    fx.sprites({
      name: 'drizzle', at: 0.21, emit: 0.15 + hold, count: count * 0.75 * fx.intensity,
      from: { shape: 'line', from: [-width, -loft * k], to: [width, -loft * k] },
      flight: shower, each: fan(1.52 + lean),
      sprite: 'drop', life: [0.32, 0.47], gravity: pull * 1.15, speed: 0, rot: -Math.PI / 2,
      size: [bead * 0.41, bead * 0.67], aspect: [1.7, 2.4], color: ['secondary', 'primary', 'accent'],
      sizeOver: keys([0, 0.25], [0.21, 1], [0.63, 0.91], [1, 0]), glow: 0,
    });
    fx.sprites({
      name: 'raindrops', at: 0.16, emit: 0.08 + hold, count: count * fx.intensity,
      from: { shape: 'line', from: [-width, -loft * k], to: [width, -loft * k] },
      flight: shower, each: fan(0.68 + lean),
      sprite: 'drop', life: [0.43, 0.55], gravity: pull, speed: 0, rot: -Math.PI / 2,
      size: [bead * 0.81, bead * 1.19], aspect: [1.25, 1.72], color: ['accent', 'primary', 'primary', 'secondary'],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.67, 1], [1, 0]), glow: 0,
    });
    const bank = 0.96;
    // Loose wisps wrap the cushion's rim, flatten with the step and drift
    // with the scene. The original painted crown stays above the wisps.
    fx.sprites({
      name: 'cloud', count: 18 * fx.intensity, life: bank, sprite: 'mote', speed: 0,
      flight: { from3d: { shape: 'sphere', at: [0, -loft * k, 0], r: 0.045 * loft * k } },
      size: [0.34 * loft * k, 0.47 * loft * k], color: ['primary', 'secondary'], glow: 0,
      sizeOver: u => retreat(u) * depth(u * bank) / loft, alphaOver: u => 1 - smooth(u, 0.72, 0.96),
      each(p) {
        if (!p.z) { p.size = 0; return; }
        const angle = p.i * 2.39996 + lean;
        const rim = span(p.u * bank) * retreat(p.u);
        const height = depth(p.u * bank) * k;
        p.x += 0.72 * rim * Math.cos(angle);
        p.y += 0.29 * height;
        p.z += 0.43 * rim * (height / (loft * k)) * Math.sin(angle);
      },
    });
    fx.shape(rainCushion, {
      name: 'cloud', dur: bank, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      size: [u => 1.14 * span(u * bank) * retreat(u), u => depth(u * bank) * k * 0.79 * retreat(u)],
      alpha: u => fx.look.solid > 0 ? 1 : 1 - smooth(u, 0.81, 1),
      pos: u => [0, k * (depth(u * bank) * 0.48 - loft)], p: { lean, press: u => press(u * bank) },
    });
    const step = lift + 0.2;
    const shoe = (u: number) => bootSize * k * (1 - smooth(u * step, lift + 0.04, step - 0.025));
    fx.shape(rainBoot, {
      name: 'boot', dur: step, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => {
        const t = u * step;
        const gap = (calm ? 0.06 : 0.3) * (1 - smooth(t, 0, 0.11) + smooth(t, lift, step));
        const top = depth(t) * (0.975 - 0.205 * press(t)) - loft - 0.037;
        return [lean * radius * k, k * (top + gap) + 0.82 * shoe(u)];
      },
      size: [shoe, shoe], rot: u => calm ? 0 : 0.15 * (1 - smooth(u * step, 0, 0.11)) - 0.24 * smooth(u * step, lift, step),
    });
    fx.sound('hit', { at: 0.16, pitch: 1.35, volume: 0.32 });
    fx.feel({ at: 0.2, shake: 0.07 * squeeze });
  },
});
