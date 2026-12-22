import { defineEffect, keys } from '../../core/index.ts';
import { eaveTiles } from '../../shapes/weather-eaves-downpour.ts';

export default defineEffect({
  id: 'weather.eaves-downpour',
  title: 'Downpour streaming off eaves',
  category: 'weather',
  use: 'Place at the middle of a roof lip in heavy rain, hiding the tiles when the building supplies its own.',
  find: {
    en: ['downpour streaming off eaves', 'rain cascading from a tiled roof', 'roof runoff', 'rainwater pouring over the gutter', 'rain curtain under eaves'],
    zh: ['屋檐暴雨', '瓦檐流水', '雨水从屋顶倾泻', '檐下雨帘', '屋檐滴水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: 2, release: 0.54,
  extent: 2.9, extentMax: 3.65, center: [0, -0.84],
  kind: 'drops', objects: ['tiles'], elemental: true,
  params: {
    span: { default: 4.6, min: 3.2, max: 5.6, about: 'Width of the tiled eave in units.' },
    streams: { default: 6, min: 3, max: 9, about: 'Number of channels draining over the edge.' },
    drop: { default: 3.4, min: 2.25, max: 4.15, about: 'Distance the runoff falls before breaking up.' },
    flow: { default: 1, min: 0.52, max: 1.48, about: 'Thickness of water leaving each channel.' },
    rain: { default: 106, min: 36, max: 185, about: 'Raindrops per second behind the roof.' },
    pitch: { default: 0.56, min: 0.34, max: 0.8, about: 'Visible height of the sloping roof tiles.' },
    spray: { default: 1, min: 0.36, max: 1.65, about: 'Speed of beads rebounding from the wet edge.' },
  },
  variants: {
    violet: { about: 'A violet downpour pours in thick lilac streams from a wide roof.',
      colors: ['#9251ff', '#402377', '#cb91ff', '#f5e6ff'], params: { streams: 8, span: 5.15, rain: 168, flow: 1.17 } },
    lastDrips: { about: 'A few thin trickles keep running after the rain lets up.',
      params: { streams: 3, span: 3.65, rain: 36, flow: 0.55, drop: 2.5, spray: 0.45 }, speed: 0.75 },
    cloudburst: { about: 'Full gutters spill broad ropes of water through a dense squall.',
      params: { streams: 5, flow: 1.46, rain: 182, spray: 1.6, drop: 4 }, speed: 1.18 },
    lamplit: { about: 'Warm amber lamplight catches a few sparse, slow drops dripping from the eaves as glowing golden streams.',
      colors: ['#ff9d2e', '#ffd27a', '#c96a1f', '#fff4d0'], glow: 2.8, speed: 0.82,
      params: { streams: 4, span: 4.1, drop: 3, flow: 0.78, rain: 52, spray: 0.8 },
      parts: { rain: { blend: 'add' }, spouts: { blend: 'add' }, runoff: { blend: 'add' }, beads: { blend: 'add' } } },
  },
  build(fx) {
    const { span, streams, drop, flow, rain, pitch, spray } = fx.p as Record<
      'span' | 'streams' | 'drop' | 'flow' | 'rain' | 'pitch' | 'spray', number>;
    const calm = fx.reduced;
    const life = calm ? 1 : 0.5;
    // Keep the same number in flight before the player applies reduced-motion thinning.
    const flux = fx.intensity * 0.5 / life;
    const n = Math.round(streams);
    const half = span / 1.92;
    const sky = pitch * 1.55 + 0.56;
    const solid = fx.look.solid;
    const weight = Math.sqrt(fx.intensity) / Math.sqrt(fx.look.chunk);
    const close = { size: keys([0, 1], [0.32, 0], [1, 0]) };
    const falling = keys([0, 0.12], [0.13, 1], [0.74, 0.95], [1, 0]);

    // Stagger overlapping pockets across the whole roof, with the same footprint in projection.
    for (let j = 0; j < 8; j++) {
      const x = (j - 3.5) * span * 0.135;
      const z = fx.rand.range(-0.85, -0.28);
      const radius = span * 0.091;
      fx.sprites({ name: 'rain', sprite: 'spark', rate: rain * flux / 8, life,
        from: { shape: 'disc', at: [x, sky], r: radius },
        flight: { from3d: { shape: 'sphere', at: [x, sky, z], r: radius }, tilt: 0.08 },
        dir: -Math.PI / 2 + 0.058, spread: 0.07, speed: 2 * sky * Math.abs(fx.look.gravity) / life,
        gravity: 2 * (drop - sky) / (life * life),
        size: [0.033 * weight, 0.059 * weight], aspect: [4, 8], rot: 'velocity',
        sizeOver: falling, alpha: 0.8 + 0.16 * solid, color: ['secondary', 'accent', 'primary'], glow: 0.14, close });
    }

    fx.shape(eaveTiles, { name: 'tiles', size: [half, pitch], pos: [0, 0.65 * pitch],
      color: 'secondary', color2: 'primary', color3: 'accent', p: { channels: n + 1 },
      close: { size: keys([0, 1], [0.12, 1], [0.77, 0], [1, 0]) } });

    // Each low point between two barrel tiles feeds a separate jet, wider at its mouth.
    for (let i = 1; i <= n; i++) {
      const x = span * (i / (n + 1) - 0.5);
      const y = 0.17 * pitch * (x / half) ** 4;
      const width = flow * fx.rand.range(0.067, 0.115) * weight * (1 - 0.17 * solid);
      const reach = drop * fx.rand.range(0.78, 1.04);
      const axis = -Math.PI / 2 + fx.rand.range(-0.09, 0.09);
      const mouth = width * 0.43;
      const lipLife = life / 2;
      fx.sprites({ name: 'spouts', sprite: 'mote', rate: 54 * flux, life: lipLife,
        from: { shape: 'disc', at: [x, y], r: mouth },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.035], r: mouth }, tilt: 0.18 },
        dir: axis, speed: 0.24, spread: 0.16, gravity: 0.46 * reach / (lipLife * lipLife),
        size: [width * 0.52, width * 0.86], aspect: [1.4, 3.3], rot: 'velocity',
        sizeOver: keys([0, 0.7], [0.18, 1], [0.75, 0.67], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.16, close });
      fx.sprites({ name: 'runoff', sprite: 'mote', rate: 36 * flux, life,
        from: { shape: 'disc', at: [x, y], r: mouth },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.05], r: mouth }, tilt: 0.42 },
        dir: axis, spread: 0.6, speed: [0.12, 0.65],
        gravity: 2 * (reach - 0.34 * life) / (life * life),
        size: [width * 0.39, width * 0.93], sizeOver: falling, aspect: [1.7, 6.9], rot: 'velocity',
        color: ['primary', 'accent', 'primary', 'secondary'], glow: 0.21, close });
      fx.sprites({ name: 'beads', sprite: 'mote', rate: 15 * fx.intensity, life: 0.5,
        from: { shape: 'disc', at: [x, y], r: width },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.08], r: width }, tilt: 0.46 },
        dir: Math.PI / 2, spread: 2.9, speed: [0.7 * spray, 1.8 * spray], gravity: calm ? 4 : 11,
        size: [0.028 * weight, 0.061 * weight], sizeOver: falling, velocityStretch: 0.27,
        color: ['core', 'accent', 'primary'], glow: 0.24, close });
    }
    fx.sound('rain', { loop: true, volume: 0.34 + 0.003 * rain });
  },
});
