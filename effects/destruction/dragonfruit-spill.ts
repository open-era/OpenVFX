import { defineEffect, ease, fall } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pitaya } from '../../shapes/dragonfruit-spill.ts';

type Controls = 'radius' | 'spread' | 'bounce' | 'stagger' | 'roll' | 'fins' | 'flecks';
const unit = (n: number) => Math.max(0, Math.min(1, n));
const duration = 1.95;

// A row at the foot slips first. Each higher tier drops into the vacated spaces.
// Columns give the tier, initial column, landing lane and whether the cut face shows.
const pile: readonly [number, number, number, boolean][] = [
  [2, 0, 0.5, false], [1, -0.5, -1.5, false], [1, 0.5, 1.5, true],
  [0, -1, -2.5, true], [0, 0, -0.5, false], [0, 1, 2.5, false],
];

export default defineEffect({
  id: 'destruction.dragonfruit-spill',
  title: 'Dragonfruit pile collapsing and bouncing',
  category: 'destruction',
  use: 'Play at the foot of a produce display when a knock sends the dragonfruit bouncing across the floor.',
  find: {
    en: ['dragonfruit pile collapsing and bouncing', 'dragon fruit rolling off a stack', 'tumbling pitaya', 'bouncing tropical fruit', 'fruit heap spilling apart'],
    zh: ['火龙果堆倒塌弹跳', '火龙果滚落', '水果堆散落', '水果落地反弹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, center: [0, 1.04], extent: 2.5, extentMax: 3.68,
  kind: 'debris', objects: ['wholeFruit', 'halves'],
  params: {
    radius: { default: 0.345, min: 0.26, max: 0.43, about: 'Radius of a fruit, scaling the entire stack.' },
    spread: { default: 1, min: 0.84, max: 1.28, about: 'Spacing between the fruits as they roll to rest.' },
    bounce: { default: 0.61, min: 0.31, max: 0.79, about: 'Fraction of downward speed kept on each rebound.' },
    stagger: { default: 0.105, min: 0.045, max: 0.19, about: 'Seconds between tiers losing their support.' },
    roll: { default: 1, min: 0.35, max: 1.55, about: 'Turn of the rinds as they roll outwards.' },
    fins: { default: 1, min: 0.55, max: 1.35, about: 'Length of the pointed scales along the peel.' },
    flecks: { default: 6, min: 3, max: 11, about: 'Little chips of peel kicked up per landing.' },
  },
  variants: {
    pinkPitaya: { about: 'Ripe pink fruit with green scales and ivory flesh scatter in a wide row.',
      colors: ['#f13178', '#ac154f', '#a7d935'], parts: { halves: { colors: { core: '#fff4da' } } },
      params: { fins: 1.25, spread: 1.22, roll: 1.28 } },
    golden: { about: 'Heavy yellow pitayas slump together with a short rebound.',
      colors: ['#ffb525', '#c65111', '#7aa21d', '#fff4cb'], params: { radius: 0.415, spread: 0.86, bounce: 0.34, roll: 0.52, flecks: 3 } },
    springy: { about: 'Small fruit skip quickly across the floor in a shower of peel.',
      speed: 1.18, params: { radius: 0.272, stagger: 0.059, spread: 1.24, bounce: 0.77, roll: 1.49, flecks: 10 } },
  },
  build(fx) {
    const { radius, spread, bounce, stagger, roll, fins, flecks } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const dir = fx.rand.sign();
    const r = radius * Math.sqrt(fx.intensity);
    const g = 48 * r * fx.look.gravity;
    const wind = fx.look.wind;
    const restitution = bounce * (calm ? 0.31 : 1);
    const dropAt = 0.145;
    const fruit = pile.map(([tier, column, lane, cut]) => {
      const start = dropAt + stagger * tier + fx.rand.range(0, 0.045);
      const rad = r * fx.rand.range(0.94, 1.03);
      const x0 = 2.04 * r * column * dir;
      const dx = (lane * dir * 2.04 * spread * r - x0) * (calm ? 0.55 : 1);
      const y0 = tier * r * (calm ? 1.35 : 1.84);
      const kick = tier ? 0 : r * fx.rand.range(3.2, 5.6) * (calm ? 0.2 : 1);
      const impact = g > 0 ? Math.sqrt(kick * kick + 2 * g * y0) : 0;
      const contact = g > 0 ? (kick + impact) / g : Infinity;
      const hop = g > 0 ? 2 * restitution * impact / g : 0;
      const travel = fx.rand.range(0.65, 0.81) + tier * 0.14;
      const tilt = fx.rand.range(-0.68, 0.68);
      const grain = fx.rand.range(0, 8);
      const end = duration - fx.rand.range(0.04, 0.21);
      const size = (t: number) => rad * ease.smooth(unit((end - t) / 0.36));
      const slide = (t: number) => ease.out(unit((t - start) / travel));
      const x = (t: number) => x0 + dx * slide(t) + wind * Math.max(0, t - start) ** 2 * 0.5;
      const height = (t: number) => {
        const age = Math.max(0, t - start);
        if (age < contact) return y0 + kick * age - 0.5 * g * age * age;
        let dt = age - contact;
        let span = hop;
        for (let i = 0; i < 3; i++) {
          if (dt < span) return 0.5 * g * dt * (span - dt);
          dt -= span;
          span *= restitution;
        }
        return 0;
      };
      const crush = (t: number) => {
        const dt = t - start - contact;
        return (calm ? 0.04 : 0.17) * (Math.exp(-850*dt*dt) + restitution*Math.exp(-940*(dt-hop)**2));
      };
      return { tier, cut, start, contact, size, height, x, crush, grain,
        turn: (t: number) => tilt - roll * dx / rad * slide(t) * (calm ? 0.27 : 1) };
    });

    for (const f of fruit) {
      const shade = (u: number) => f.size(u*duration) / (1 + 0.56 * f.height(u*duration) / r);
      fx.shape(disc, { name: 'shadows', dur: duration, pos: u => [f.x(u*duration), 0],
        size: [u => shade(u)*1.97, u => shade(u)*0.34], color: 'secondary', color2: 'secondary',
        alpha: 0.55, glow: 0, p: { radius: 0.56, hole: -0.1, bloom: 0 } });
    }
    for (const f of fruit) {
      fx.shape(pitaya, { name: f.cut ? 'halves' : 'wholeFruit', dur: duration,
        size: [u => 1.55 * f.size(u*duration) * (1+f.crush(u*duration)),
          u => 1.55 * f.size(u*duration) * (1-f.crush(u*duration))],
        pos: u => [f.x(u*duration), f.height(u*duration) + f.size(u*duration)*(1-f.crush(u*duration))],
        rot: u => f.turn(u*duration), color: 'primary', color2: f.cut ? 'core' : 'secondary', color3: 'accent',
        glow: 0, p: { fins, grain: f.grain, cut: f.cut ? 1 : 0 } });
    }
    for (const f of fruit.filter(item => item.start + item.contact <= duration - 0.38)) {
      const at = f.start + f.contact;
      fx.sprites({ name: 'peel', at, from: { shape: 'point', at: [f.x(at), 0.07*r] },
        sprite: 'shard', count: flecks * fx.intensity, life: [0.16, 0.34],
        dir: Math.PI / 2, spread: 2.55, speed: [r*2, r*(calm ? 3 : 7)], gravity: 24*r,
        size: [r*0.09,r*0.19], sizeOver: fall(0.18), aspect: [1.2, 2], spin: [-7, 7],
        color: ['accent', 'primary', 'secondary'], glow: 0.09 });
      if (f.tier === 2 || f.tier === 1 && !f.cut) {
        fx.sound('hit', { at, pitch: f.tier === 2 ? 0.84 : 1.24, volume: 0.33 });
        fx.feel({ at, shake: 0.035 });
      }
    }
    fx.sound('hit', { at: dropAt, pitch: 1.45, volume: 0.24 });
  },
});
