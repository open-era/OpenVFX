import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { rolledStock } from '../../shapes/rolled-stock.ts';

type Controls = 'bars' | 'length' | 'thickness' | 'drop' | 'cadence' | 'dust' | 'spread' | 'rust';

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

export default defineEffect({
  id: 'impact.rust-bar-pile',
  title: 'Metal bars piling up in rust dust',
  category: 'impact',
  use: 'Place at the foot of a scrap pile as hollow steel bars land one by one and knock loose clouds of rust.',
  find: {
    en: ['metal bars piling rust dust', 'stacking rusty steel beams', 'hollow iron bars clattering', 'scrap metal pile', 'rust flakes knocked loose'],
    zh: ['金属条堆叠扬起锈尘', '生锈方钢落下', '废铁堆', '铁锈碎屑飞溅'],
  },
  events: ['hit.heavy'],
  kind: 'debris',
  objects: [],
  timing: 'once', duration: 1.85,
  extent: 2.1, extentMax: 2.85, center: [0, 0.82],
  params: {
    bars: { default: 4, min: 3, max: 5, about: 'Number of square steel sections in the stack.' },
    length: { default: 2.65, min: 2, max: 3.1, about: 'Length of the longest bar.' },
    thickness: { default: 0.31, min: 0.22, max: 0.38, about: 'Height of a section including its top face.' },
    drop: { default: 1.22, min: 0.55, max: 1.55, about: 'Clearance above each landing point at entry.' },
    cadence: { default: 0.21, min: 0.15, max: 0.24, about: 'Seconds between successive impacts.' },
    rust: { default: 0.65, min: 0.28, max: 1, about: 'Coverage of flaking oxide on the steel faces.' },
    dust: { default: 10, min: 5, max: 17, about: 'Number of powder puffs thrown from each end.' },
    spread: { default: 1, min: 0.55, max: 1.35, about: 'Throw of the rust powder and chips.' },
  },
  variants: {
    scrapyard: {
      about: 'Crooked weathered stock sheds dense red oxide when unloaded at a salvage yard.',
      colors: ['#b2b4b5', '#3c363c', '#cc531d'], params: { bars: 5, rust: 1, dust: 16, length: 2.35 },
    },
    mill: {
      about: 'Long fresh steel sections settle into a low stack with only a little mill scale.',
      colors: ['#cbecf5', '#354d68', '#9f7250'], params: { bars: 3, length: 3.1, rust: 0.28, spread: 0.6, dust: 5 },
    },
    copper: {
      about: 'Short thick copper bars knock green patina loose in rapid succession.',
      colors: ['#ffb579', '#772e26', '#49be94'], params: { thickness: 0.38, length: 2.1, cadence: 0.15, drop: 0.8 },
    },
    scrapFountain: {
      about: 'Rust scraps and dust fountain up off the ground and settle back down with no bars dropping in.',
      colors: ['#b9b5ad', '#9a8f83', '#d95a1c', '#f7e3c0'], speed: 0.8, gravity: 0.6, scale: 1.18,
      parts: { bars: { off: true }, flakes: { size: 4.2, density: 3.4, glow: 0 }, rustDust: { size: 0.8, density: 0.4 } },
      params: { bars: 4, length: 2.5, thickness: 0.26, cadence: 0.24, rust: 1, dust: 8, spread: 1.3 },
    },
  },
  build: stack(false),
  reduced: stack(true),
});

function stack(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { bars, length, thickness, drop, cadence, dust, spread, rust } = fx.p as Record<Controls, number>;
    const count = Math.round(bars);
    const oxide = fx.look.solid > 0 && !fx.recoloured() ? 'secondary' : 'accent';
    const steel = oxide === 'secondary' ? 'accent' : 'secondary';
    const flight = 0.26;
    const exit = (t: number) => 1 - smooth((t - 1.43) / 0.33);
    for (let i = 0; i < count; i++) {
      const at = i * cadence;
      const hit = at + flight;
      const dur = 1.76 - at;
      const side = i % 2 ? -1 : 1;
      const offset = side * (0.12 + 0.06 * Math.sin(i * 2.4));
      const half = length * (1 - 0.035 * i - 0.03 * Math.abs(Math.sin(i * 2))) / 1.88;
      const y = (0.5 + 0.73 * i) * thickness;
      const tilt = side * (0.13 + 0.05 * Math.cos(i * 2.1));
      const fall = (s: number) => 1 - clamp(s / flight) ** 2;
      const bounce = (s: number) => Math.sin(Math.PI * clamp((s - flight) / 0.13));
      // The cut ends and mill scale share one rigid transform through the knock and rebound.
      fx.shape(rolledStock, {
        name: 'bars', at, dur, color: 'primary', color2: steel, color3: oxide, glow: 0,
        size: u => half * smooth(u * dur / 0.052) * exit(at + u * dur),
        pos: u => {
          const s = u * dur;
          const travel = calm ? 0.12 : 1;
          return [(offset - side * travel * (0.2 * fall(s) + 0.07 * bounce(s))) * exit(at + s),
            (y + travel * (drop * fall(s) + 0.085 * bounce(s))) * exit(at + s)];
        },
        rot: u => calm ? 0 : tilt * (fall(u * dur) - 0.2 * bounce(u * dur)),
        p: { gauge: thickness / half, wear: rust, shine: u => 0.6 * (1 - clamp(Math.abs(u * dur - flight) / 0.1)) },
      });
      for (const sign of [-1, 1]) {
        const x = offset + sign * half * 0.85;
        const contact = y - thickness * 0.33;
        const speed = spread * (calm ? 0.4 : 1);
        fx.sprites({
          name: 'rustDust', sprite: 'puff', at: hit, count: dust * fx.intensity, emit: 0.06,
          from: { shape: 'point', at: [x, contact] }, dir: sign > 0 ? 0.44 : Math.PI - 0.44,
          spread: 1.05, speed: [0.9 * speed, 4.4 * speed], drag: 4.3, gravity: -0.95,
          life: [0.29, 0.49], size: fx.look.solid > 0 ? [0.044, 0.112] : [0.09, 0.22],
          sizeOver: u => (0.55 + 1.6 * smooth(u * 2.4)) * (1 - u * u),
          color: [oxide, oxide, steel], alpha: 0.8, alphaOver: u => 1 - u * u, glow: 0,
        });
        fx.sprites({
          name: 'flakes', sprite: 'shard', at: hit, count: (3 + rust * 5) * fx.intensity,
          from: { shape: 'point', at: [x, contact] }, dir: sign > 0 ? 0.89 : Math.PI - 0.89,
          spread: 0.6, speed: [1.7 * speed, 3.9 * speed], gravity: 10, drag: 2.3,
          life: [0.22, 0.43], size: [0.028, 0.064], aspect: [1, 1.9], spin: [-12, 12],
          sizeOver: u => 1 - u * u, color: ['core', oxide, steel], glow: 0.14,
        });
      }
      fx.sound('hit', { at: hit, volume: 0.53, pitch: 0.78 + i * 0.08 });
      fx.feel({ at: hit, shake: 0.07 });
    }
  };
}
