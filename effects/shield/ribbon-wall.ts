import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { wallPost } from '../../shapes/shield-ribbon-wall.ts';

// Release length the effect declares: the beads vanish early in it as the wall collapses.
const RELEASE = 0.56;
// The effect's declared reach, which the 3D ribbon bow and floor marks are scaled against.
const EXTENT = 2.65;

export default defineEffect({
  id: 'shield.ribbon-wall',
  title: 'Glowing ribbon wall between posts',
  category: 'shield',
  use: 'Place at ground level halfway between the posts to block a passage with rippling bands of light until stopped.',
  find: {
    en: ['glowing ribbon wall between posts', 'energy fence', 'light ribbons between pylons', 'luminous tape barrier', 'magic checkpoint gate'],
    zh: ['两柱之间的发光飘带墙', '能量围栏', '光带屏障', '魔法关卡栅栏'],
  },
  events: ['shield.on'],
  timing: 'sustained', duration: 3, release: 0.56,
  center: [0, 1.4], extent: 2.65, extentMax: 3.5,
  kind: 'strips', objects: ['posts'], elemental: true,
  params: {
    span: { default: 4.4, min: 3, max: 6, about: 'Distance from one post to the other in units.' },
    height: { default: 2.8, min: 2, max: 3.8, about: 'Height of each post from foot to crystal tip.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of ribbons strung across the opening.' },
    width: { default: 0.57, min: 0.34, max: 0.74, about: 'Share of the gap between sockets covered by each ribbon.' },
    ripple: { default: 0.32, min: 0.08, max: 0.48, about: 'Peak flutter measured in socket spacings.' },
    folds: { default: 1.35, min: 0.65, max: 2.25, about: 'Number of waves along a ribbon.' },
    speed: { default: 2, min: 1, max: 4, about: 'Wave cycles per three seconds, rounded to a whole cycle.' },
    postWidth: { default: 0.23, min: 0.15, max: 0.32, about: 'Half-width of the foot of each post.' },
  },
  variants: {
    cordon: { about: 'Three loose golden sashes mark a low ceremonial boundary.', colors: ['#ffae24', '#aa4320', '#fff682'], params: { count: 3, height: 2, ripple: 0.44, speed: 1, folds: 0.85 } },
    lockdown: { about: 'A tall, tightly packed red barricade seals a dangerous doorway.', colors: ['#ff4359', '#9e1144', '#ffbe62'], params: { count: 6, height: 3.7, width: 0.74, ripple: 0.1, postWidth: 0.3 } },
    silk: { about: 'Wide violet streamers twist slowly across a broad opening.', colors: ['#bf71ff', '#4a35ca', '#69fff9'], params: { span: 5.8, folds: 2, width: 0.7, count: 3, speed: 1 } },
  },
  build(fx) {
    const { span, height, count, width, ripple, folds, speed, postWidth } = fx.p as Record<
      'span' | 'height' | 'count' | 'width' | 'ripple' | 'folds' | 'speed' | 'postWidth', number>;
    const half = span / 2;
    const h = height / 2;
    const rows = Math.round(count);
    const pitch = 1.34 * h / (rows - 1);
    const phase = fx.rand.next() * TAU;
    const bright = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    // Let the wave and its beads ease together once per loop, even when they cross several times.
    const cycles = calm ? 0 : Math.round(speed);
    const clock = (u: number) => cycles === 1 ? u : cycles * u + 0.025 * Math.sin(TAU * u);
    const flutter = ripple * (calm ? 0.4 : 1);
    const soft = fx.look.solid === 0;
    // The 3D ribbon bow (core, for flexible ribbon names in strips) is off in flat styles and reduced motion:
    // keep the travelling beads at the same depth as the bowed bands.
    const bowOn = !calm && fx.look.theme.pixel === 0 && fx.look.solid === 0 && fx.look.outline === 0
      && fx.look.mark === undefined && fx.look.blend !== 'multiply' && fx.look.blend !== 'screen';
    const bow = bowOn ? Math.min(span * 0.085, EXTENT * 0.12) : 0;
    const poolFade = { size: keys([0, 1], [0.3, 1], [0.62, 0]) };
    const poolShape = soft ? glow : ring;
    const poolP: Record<string, number> = soft ? { radius: 1, power: 2 } : { radius: 0.72, width: 0.04, bloom: 0.5 };

    // 1. Floor contact: the light the wall throws on the floor, and a glowing ring at each post foot.
    fx.shape(poolShape, {
      name: 'ribbons', space: 'ground', pos: [0, 0.04],
      size: [half * 1.02, (u: number) => pitch * 1.45 * (0.9 + 0.1 * Math.sin(TAU * clock(u) + phase))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.46,
      p: poolP, close: poolFade,
    });
    for (const side of [-1, 1]) {
      const x = side * half;
      fx.shape(poolShape, {
        name: 'posts', space: 'ground', pos: [x, 0],
        size: [postWidth * 1.75, postWidth * 1.55],
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.6,
        p: poolP, close: poolFade,
      });
      const ringClose = { size: keys([0, 1], [0.5, 1], [0.82, 0]) };
      if (soft) {
        fx.mesh({
          name: 'posts', geometry: 'ring3', pos: [x, 0, 0.025], size: postWidth * 1.7,
          count: 1, variation: 0, gravity: 0, spin: 0,
          color: 'accent', color2: 'primary', color3: 'core', emissive: 0.55, rim: 0.7,
          close: ringClose,
          fallback: {
            shape: ring,
            spec: {
              space: 'ground', pos: [x, 0], size: [postWidth * 1.5 / 0.7, postWidth * 1.5 * 0.55 / 0.7],
              color: 'accent', color2: 'primary', color3: 'core', glow: 0.7,
              p: { radius: 0.7, width: 0.1 }, close: ringClose,
            },
          },
        });
      } else {
        fx.shape(ring, {
          name: 'posts', space: 'ground', pos: [x, 0], size: [postWidth * 1.5 / 0.7, postWidth * 1.5 * 0.55 / 0.7],
          color: 'accent', color2: 'primary', color3: 'core', glow: 0.7,
          p: { radius: 0.7, width: 0.12 }, close: ringClose,
        });
      }
    }

    // 2. The posts: painted faceted shafts with sockets and a crystal finial, standing on their floor rings.
    for (const side of [-1, 1]) {
      const x = side * half;
      const pulse = (u: number) => 0.78 + (calm ? 0.03 : 0.2) * Math.sin(TAU * clock(u) + phase + side);
      fx.shape(wallPost, {
        name: 'posts', pos: [x, h], size: [postWidth * 1.12, h], color: 'secondary', color2: 'primary', color3: 'core',
        p: { rows, flash: pulse, rise: 1 },
        close: { p: { rise: keys([0, 1], [0.53, 1], [0.8, 0]) }, size: keys([0, 1], [0.8, 1], [0.83, 0]) },
      });
      fx.shape(soft ? glow : disc, {
        name: 'beacons', pos: [x, h * 1.818], size: u => postWidth * (soft ? 2.1 : 0.53) * pulse(u) * bright,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.85,
        p: soft ? { radius: 0.8, power: 2 } : { hole: -0.2 },
        close: { size: keys([0, 1], [0.25, 1.12], [0.54, 0]) },
      });
    }

    // 3. The ribbons: bands strung from socket to socket, rippling across the opening in depth as they move.
    type Bead = { y: number; angle: number; wave: number; sag: number; start: number };
    const beads: Bead[] = [];
    for (let i = 0; i < rows; ++i) {
      const y = h * 0.28 + pitch * i;
      const angle = phase + i * 0.98 + fx.rand.next() * 0.3;
      const droop = 0.11 + fx.rand.next() * 0.08;
      const thick = width * (0.43 + 0.07 * bright);
      const clearance = Math.min(1, Math.max(0.04, y / pitch - thick) / (flutter + droop));
      const wave = flutter * clearance;
      const sag = droop * clearance;
      const fadeAt = 0.34 + 0.24 * i / (rows - 1);
      const start = fx.rand.next();
      beads.push({ y, angle, wave, sag, start });
      const main = i % 2 ? 'primary' : 'accent';
      fx.ribbon({
        name: 'ribbons',
        segments: 36,
        path: (s, u) => {
          const a = TAU * (folds * s - clock(u)) + angle;
          const pin = 4 * s * (1 - s);
          return [span * (s - 0.5), y + pitch * pin * (wave * Math.sin(a) - sag)];
        },
        width: 2 * thick * pitch * 1.12,
        taper: s => 0.9 + 0.1 * Math.sin(Math.PI * s),
        color: ['secondary', main, main, main, 'core', main, main, main, 'secondary'],
        glow: 0.4,
        close: { alpha: keys([0, 1], [Math.max(0.02, fadeAt - 0.3), 1], [fadeAt, 0]) },
      });
    }

    // 4. Drifting motes shed by the ribbons into the space around the wall, rising on buoyant gravity and
    //    carried by the game's wind, so the game's gravity and wind options act on the effect.
    fx.field({
      name: 'glints', sprite: 'mote', rate: (rows * 4 + 6) * fx.intensity,
      life: [0.6, 1.5], // Two generations per loop, with the same mean lifetime.
      from3d: { shape: 'box', at: [0, h * 0.8, 0], w: span * 0.82, h: height * 0.68, d: 0.62 },
      speed: [0.02, 0.12], gravity: -0.25 * (calm ? 0.35 : 1), drag: 0.7,
      size: [0.04 * bright, 0.075 * bright],
      sizeOver: keys([0, 0.18], [0.2, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 0.95], [0.68, 0.85], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.85,
      flow: { strength: calm ? 0.012 : 0.06, scale: 0.8, scroll: 0.5, z: 0.03 },
      close: { size: keys([0, 1], [0.34, 0]) },
    });

    // 5. Bright beads riding each ribbon, on the same pinned wave and the same depth bow as the band.
    fx.sim<null>({
      name: 'glints',
      init: () => null,
      step: () => {},
      draw(_state, pen, t, io) {
        const u = ((t % fx.duration) + fx.duration) % fx.duration / fx.duration;
        const c = clock(u);
        const end = io.stopped ? Math.min(1, io.sinceStop / RELEASE) : 0;
        const closeK = end <= 0.08 ? 1 : end >= 0.28 ? 0 : 1 - (end - 0.08) / 0.2;
        if (closeK <= 0.002) return;
        const radius = Math.min(0.16, pitch * 0.23) * bright;
        for (const b of beads) {
          const s = (b.start + c + 1) % 1;
          const a = TAU * (folds * s - c) + b.angle;
          const pin = 4 * s * (1 - s);
          const x = span * (s - 0.5);
          const y = b.y + pitch * pin * (b.wave * Math.sin(a) - b.sag);
          const z = bow * pin;
          const glint = Math.min(1, Math.sin(Math.PI * s) * 4) * closeK;
          if (glint > 0.002) {
            if (soft) {
              pen.mark({ x, y, z, size: radius * 2.42 * glint, aspect: 4.3 / 2.9, sprite: 'glow', color: 'accent', glow: 0.85 });
              pen.mark({ x, y, z, size: radius * 1.02 * glint, aspect: 4.3 / 2.9, sprite: 'glow', color: 'core', glow: 0.95 });
            } else {
              pen.mark({ x, y, z, size: radius * 1.1 * glint, aspect: 2 / 1.1, sprite: 'disc', color: 'accent', glow: 0.85 });
              pen.mark({ x, y, z, size: radius * 0.5 * glint, aspect: 1, sprite: 'disc', color: 'core', glow: 0.9 });
            }
          }
        }
      },
    });

    fx.sound('shield', { volume: 0.55 });
    fx.sound('pop', { when: 'stop', volume: 0.32 });
  },
});
