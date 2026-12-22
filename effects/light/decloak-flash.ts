import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { brokenCloak } from '../../shapes/decloak-flash.ts';

export default defineEffect({
  id: 'light.decloak-flash', title: 'Decloak flash', category: 'light',
  use: 'Centre on a hidden enemy when a detection pulse tears away their cloak and exposes the figure underneath.',
  find: {
    en: ['green flash exposes cloaked figure', 'decloak flash', 'break invisibility', 'reveal hidden enemy', 'stealth cloak shatters', 'true sight pulse'],
    zh: ['绿光一闪显出隐身人影', '破除隐身', '斗篷碎裂', '侦测隐形敌人', '显形闪光'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.24, elemental: true,
  extent: 1.63, extentMax: 2.06, kind: 'rim', objects: ['figure', 'cloak'],
  params: {
    height: { default: 1.48, min: 1.14, max: 1.83, about: 'Half height of the character frame in units.' },
    hem: { default: 0.61, min: 0.43, max: 0.72, about: 'Spread of the folded cloak at the ankles.' },
    stance: { default: 0.23, min: 0.14, max: 0.32, about: 'Distance each foot stands from the centre line.' },
    rim: { default: 0.037, min: 0.019, max: 0.064, about: 'Thickness of the lit edges on cloth and armour.' },
    reveal: { default: 0.34, min: 0.21, max: 0.48, about: 'Seconds for the flash to strip away the cloak.' },
    radius: { default: 1.38, min: 0.88, max: 1.87, about: 'Reach of the burst behind the shoulders.' },
    count: { default: 23, min: 8, max: 42, about: 'Number of luminous fragments shed by the broken cloak.' },
  },
  variants: {
    greenFlash: { about: 'A vivid green detection flash strips a broad forest cloak off a hidden scout.',
      colors: ['#22dd55', '#0a4d39', '#adff69', '#e6ffe1'], params: { reveal: 0.26, hem: 0.7, radius: 1.68, rim: 0.049 } },
    frostbreak: { about: 'A slow blue pulse fractures a narrow ice mantle into a shower of shards.',
      colors: ['#44bbff', '#354597', '#62fafa', '#e8ffff'], params: { hem: 0.47, count: 41, reveal: 0.47, stance: 0.16 }, speed: 0.85 },
    ambush: { about: 'A tight amber snap catches a crouched attacker with feet planted wide.',
      colors: ['#ff983b', '#952645', '#ffdf66', '#fff0bc'], params: { stance: 0.32, count: 10, radius: 0.95, height: 1.22, reveal: 0.22 }, speed: 1.28 },
  },
  build(fx) {
    const { height, hem, stance, rim, reveal, radius, count } = fx.p as Record<
      'height' | 'hem' | 'stance' | 'rim' | 'reveal' | 'radius' | 'count', number>;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const size = k * height;
    const calm = fx.reduced;
    const at = 0.18;
    const dur = fx.duration;
    const clasp = 0.34 * size;
    const open = (u: number) => clamp01((u * dur - at) / reveal);
    const exit = (u: number) => ease.smooth(clamp01((u - 0.63) / 0.31));
    const reach = (u: number) => 2.15 * open(u) - 0.1;
    const p = { phase, hem, stance, rim, reach, exit };
    const flash = radius * k * (calm ? 0.56 : 1);
    fx.shape(burst, {
      name: 'rays', at: at - 0.04, dur: reveal + 0.2, facing: 'upright', pos: [0, clasp * 0.66, -0.32],
      size: [u => flash * ease.outCubic(clamp01(5*u)) * (1-u*u), u => flash * 0.7 * (1-u*u)],
      rot: phase * 0.13, color: 'accent', color2: 'primary', glow: 0.45,
      p: { spikes: 13, sharp: 2.4, inner: u => 0.43 * (1-u), jitter: 0.35 },
    });
    for (let i = 5; i >= 0; i--) {
      fx.shape(brokenCloak, {
        name: 'figure', facing: 'upright', pos: [0, 0, -0.04 - i * 0.028], size, dur,
        color: 'secondary', color2: i > 0 ? 'secondary' : 'accent', color3: i > 0 ? 'secondary' : 'primary', glow: 0,
        alpha: u => open(u) <= 0 || exit(u) >= 1 ? 0 : fx.look.solid > 0 ? 1 : 1 - exit(u), p,
      });
    }
    const cloakSpec = {
      name: 'cloak', size, dur, color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, glow: 0,
      alpha: (u: number) => open(u) >= 1 ? 0 : 1,
    };
    const cloakP = { ...p, cloth: 1, drift: (u: number) => (calm ? 0.02 : 0.14) * ease.smooth(open(u)) };
    fx.shape(brokenCloak, {
      ...cloakSpec, facing: [-0.42, 0.04, 0.9],
      pos: u => [0, 0, 0.08 + 0.22 * open(u)],
      p: { ...cloakP, side: -1 },
    });
    fx.shape(brokenCloak, {
      ...cloakSpec, facing: [0.42, 0.04, 0.9],
      pos: u => [0, 0, 0.08 + 0.22 * open(u)],
      p: { ...cloakP, side: 1 },
    });
    // A hot diamond expands from the clasp, then stretches into a hairline.
    const pulse = (u: number) => flash * (1 - u*u);
    fx.shape(glow, {
      name: 'flash', at, dur: 0.32, pos: [0, clasp, 0.22], size: u => pulse(u) * 0.72,
      color: 'primary', color2: 'core', glow: 1, alpha: u => 0.88 * (1-u),
    });
    fx.shape(burst, {
      name: 'flash', at, dur: 0.24, pos: [0, clasp, 0.22],
      size: [u => pulse(u) * (0.46 + u), u => pulse(u) * 0.39 * (1-u)],
      color: 'primary', color2: 'core', glow: 0.86,
      p: { spikes: 4, sharp: 2, jitter: 0, inner: 0.42 },
    });
    fx.light({ name: 'flash', at, dur: 0.29, pos: [0, clasp], radius: flash * 1.6,
      color: 'primary', intensity: u => (calm ? 0.44 : 1.8) * (1-u)**2 });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'fragments', at: at + 0.035, emit: reveal * 0.78, count: count * fx.intensity * 0.5,
        from: { shape: 'box', w: size * 0.22, h: size * 0.99, at: [side * size * 0.28, 0] },
        sprite: 'shard', life: [0.24, 0.49], speed: [1.05 * flash, 2.65 * flash], drag: 3.7,
        dir: side === 1 ? 0 : Math.PI, spread: 1.95, gravity: 2.3,
        size: [0.029 * size, 0.059 * size], aspect: [1.1, 2.1], spin: [-6, 6], sizeOver: u => 1 - u*u,
        color: ['accent', 'primary', 'secondary'], glow: 0.5,
        depthOffset: pt => (pt.r[3] - 0.5) * 1.15 * (0.25 + pt.u) + 0.08,
      });
    }
    fx.signal('revealed', at + reveal * 0.66);
    fx.sound('hit', { at, pitch: 1.38, volume: 0.35 });
    fx.sound('whoosh', { at: at + 0.045, pitch: 1.22, volume: 0.33 });
    fx.feel({ at, shake: 0.07 });
  },
});
