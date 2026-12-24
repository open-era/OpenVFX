import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { floorMist, lockedDoor } from '../../shapes/under-door-mist.ts';

export default defineEffect({
  id: 'smoke.under-door-mist',
  title: 'Mist under a locked door',
  category: 'smoke',
  use: 'Place at the middle of the threshold when a player tries a locked door and cold fog creeps out underneath.',
  find: {
    en: ['mist seeping under locked door', 'fog leaking beneath a closed door', 'low creeping floor mist', 'vapour through a door gap', 'haunted threshold'],
    zh: ['雾气从锁着的门下渗出', '门缝漏雾', '贴地薄雾', '门底渗出冷气'],
  },
  events: ['ui.error'],
  timing: 'once', duration: 4.8, extent: 2.25, extentMax: 3.12, center: [0, 0.6],
  kind: 'fog', objects: ['door'],
  params: {
    width: { default: 1.8, min: 1.3, max: 2.3, about: 'Full width of the doorway and the line feeding the mist.' },
    latch: { default: 1, min: 0.72, max: 1.25, about: 'Size of the padlock on the door.' },
    spread: { default: 1.55, min: 0.9, max: 2.15, about: 'How far the low banks spread sideways.' },
    reach: { default: 1.08, min: 0.55, max: 1.62, about: 'Distance the leading mist travels out onto the floor.' },
    thickness: { default: 0.46, min: 0.29, max: 0.64, about: 'Depth of the rolled edges of each bank.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of separate folds to slip through the gap.' },
    curl: { default: 1, min: 0.48, max: 1.35, about: 'Strength of the eddies tearing the mist into wisps.' },
    speed: { default: 1, min: 0.7, max: 1.5, about: 'Rate at which mist rolls away from the sill.' },
  },
  variants: {
    coldStorage: { about: 'A dense ice-blue spill rolls quickly across the floor of a cold room.', colors: ['#99deee', '#324e73', '#d8fbff'], params: { count: 11, thickness: 0.61, reach: 1.52, speed: 1.35 } },
    poisonLeak: { about: 'A broad run of green gas curls around both doorposts.', colors: ['#b0da55', '#355944', '#f1ff9d'], params: { spread: 2.1, reach: 0.77, curl: 1.32, width: 2.1 } },
    hairline: { about: 'A few narrow, slow tendrils give away a poorly sealed door.', speed: 0.8, params: { count: 4, thickness: 0.3, spread: 1.05, speed: 0.72, curl: 0.6 } },
    ventSteam: { about: 'A doorless vent blasts a narrow jet of pale steam outward across the floor.', colors: ['#e8f2f5', '#7e97a8', '#ffffff'], params: { width: 1.3, spread: 0.9, reach: 1.62, thickness: 0.64, count: 4, curl: 0.48, speed: 1.5 }, parts: { door: { off: true } } },
    floorExhale: { about: 'A broad, slow sheet of plain pale floor fog breathes out with no door in sight.', colors: ['#dbe2df', '#8a9692', '#f2f8f6'], speed: 0.9, params: { width: 2.2, spread: 1.9, reach: 1.32, thickness: 0.44, count: 8, curl: 0.48, speed: 0.8 }, parts: { door: { off: true } } },
    creepingShadow: { about: 'A dark, slow shadow creeps out under the closed door and spreads across the floor.', speed: 0.74, params: { spread: 2.02, reach: 1.5, thickness: 0.52, count: 10, curl: 0.5 }, parts: { seep: { colors: { primary: '#242836', secondary: '#12141d', accent: '#434c64', core: '#7783a2' } }, banks: { colors: { primary: '#272b3a', secondary: '#151822', accent: '#49526c', core: '#7e8aa8' } }, wisps: { colors: { primary: '#2c3142', secondary: '#171a24', accent: '#515b76', core: '#8793b0' } } } },
  },
  build(fx) {
    const { width, latch, spread, reach, thickness, count, curl, speed } = fx.p as Record<
      'width' | 'latch' | 'spread' | 'reach' | 'thickness' | 'count' | 'curl' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.32 : 1;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const sill = width * 0.5 * k;
    const height = (0.78 + width * 0.2) * k;
    const doorLife = keys([0, 0.1], [0.065, 1], [0.75, 1], [0.95, 0]);
    fx.shape(lockedDoor, {
      name: 'door', size: [sill, height], pos: [0, height * 0.96],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: flat ? u => doorLife(u) > 0 ? 1 : 0 : u => doorLife(u) * 0.76,
      p: { latch, reveal: flat ? doorLife : 1 },
    });
    // Keep the narrow source on the threshold while wider folds advance on the ground.
    const feed = fade(0.18, 0.37);
    const tongue = (u: number) => reach * k * ease.out(Math.min(1, u * 2.5)) * feed(u);
    fx.shape(floorMist, {
      name: 'seep', at: 0.13, dur: 3.96, space: 'ground', pos: u => [0, -0.38 * tongue(u)],
      size: [u => 1.37 * sill * ease.out(feed(u)), u => k * thickness * 0.51 * feed(u) + 0.65 * tongue(u)],
      color: 'primary', color2: 'accent', color3: 'core', alpha: flat ? 1 : 0.94, glow: 0,
      p: { phase, curl, flow: u => 2.1 * speed * calm * u },
    });
    const banks = Math.max(3, Math.round(count * k));
    for (let i = 0; i < banks; i++) {
      const side = i % 2 ? 1 : -1;
      const lane = side * (0.16 + 0.78 * fx.rand.next());
      const offset = 0.08 + i * 1.64 / banks + fx.rand.next() * 0.12;
      const distance = reach * k * (0.58 + 0.42 * fx.rand.next());
      const breadth = spread * k * (0.53 + 0.24 * fx.rand.next());
      const depth = thickness * k * (0.7 + 0.46 * fx.rand.next());
      const turn = fx.rand.angle();
      const travel = (u: number) => ease.out(1 - (1 - u) ** speed) * (0.62 + 0.38 * calm);
      const swell = keys([0, 0], [0.21, 0.68], [0.49, 1], [0.72, 0.84], [0.97, 0]);
      fx.shape(floorMist, {
        name: i % 3 === 1 ? 'wisps' : 'banks', at: offset, dur: 2.86, space: 'ground',
        pos: u => {
          const t = travel(u);
          const x = lane * (0.51 * sill * (1 - t) + spread * k * 0.74 * t);
          return [x + k * 0.09 * calm * Math.sin(turn + 4 * t) * t, -distance * t];
        },
        size: [u => breadth * (0.35 + 0.65 * travel(u)) * ease.out(swell(u)), u => depth * swell(u)],
        color: i % 3 === 1 ? 'accent' : 'secondary', color2: 'primary', color3: 'core',
        alpha: flat ? 1 : u => 0.86 * swell(u), glow: 0,
        p: { phase: turn + i, curl, flow: u => calm * speed * u * 1.85 },
      });
    }
    fx.sound('whoosh', { at: 0.2, volume: 0.12, pitch: 0.62 });
  },
});
