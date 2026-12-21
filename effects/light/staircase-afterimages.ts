import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { echoTread } from '../../shapes/echo-tread.ts';

type Knob = 'steps' | 'run' | 'rise' | 'spacing' | 'fade' | 'climb' | 'thickness' | 'digit';

function draw(fx: Fx<Knob>, calm: boolean) {
  const p = fx.p;
  const n = Math.round(p.steps);
  const soft = fx.look.solid === 0;
  const k = Math.sqrt(fx.intensity);
  const digit = Math.round(p.digit);
  const label = fx.label.trim() || String(digit);
  const letters = Array.from(label).reduce((sum, c) => sum + (c.charCodeAt(0) > 255 ? 1.65 : 1), 0);
  const dx = p.run / (n - 1);
  const dy = p.rise / (n - 1);
  const wide = digit > 0 && letters > 2;
  const height = wide ? Math.min(1.12, p.spacing * 1.32, p.run * 2.15 / letters) : Math.min(1.02, dx * 1.35 / letters);
  const lead = calm ? 0.12 : p.climb;
  const lag = calm ? 0.05 : 0.1;
  const gap = p.spacing;
  const sweep = fx.rand.range(0.72, 1.14);

  // Each footprint of the moving flight is held in place for its own exposure.
  // Draw the oldest exposure behind the newer ones, high steps behind low ones.
  for (let copy = 2; copy >= 0; copy--) {
    const name = copy === 0 ? 'flight' : copy === 1 ? 'echo' : 'trace';
    const color = copy === 0 ? 'primary' : copy === 1 ? 'secondary' : 'accent';
    const weight = [1, 0.69, 0.48][copy]!;
    for (let i = wide ? 0 : n - 1; i >= 0; i--) {
      // A whole score leaves a single broad stamp per exposure instead of
      // squeezing many copies of a long label onto adjacent treads.
      const t = wide ? 0.5 : i / (n - 1);
      const at = (wide ? 0 : t * lead) + copy * lag;
      const dur = 1.38 - (wide ? 0 : lead) - copy * lag * 1.35;
      const x = (t - 0.5) * p.run + (copy - 1) * gap * 0.28;
      const y = (t - 0.5) * p.rise + (1 - copy) * gap;
      // 3D-first: the flight climbs right and up while receding in depth, and each older
      // exposure trails a step further back in z. The 2D view omits z, so its picture is unchanged.
      const z = -(t - 0.5) * p.run * 0.85 + (1 - copy) * gap * 0.9;
      const pos = (u: number): Vec2 => [k * x, k * (y - (calm ? 0 : gap * 0.48 * (1 - ease.outCubic(Math.min(1, u * 4)))))];
      const pos3 = (u: number): Vec3 => [k * x, k * (y - (calm ? 0 : gap * 0.48 * (1 - ease.outCubic(Math.min(1, u * 4))))), k * z];
      const release = fall(p.fade - copy * 0.075, ease.in);
      const enter = (u: number) => ease.outCubic(Math.min(1, u / (calm ? 0.27 : 0.16)));
      const size = (u: number) => k * (0.55 + 0.45 * enter(u)) * (soft ? 0.78 + 0.22 * release(u) : Math.sqrt(weight) * release(u));
      const alpha = soft ? (u: number) => weight * enter(u) * release(u) : 1;
      if (digit) {
        fx.text({ name, text: label, at, dur, pos, color, alpha, size: u => height * size(u) });
      } else {
        fx.shape(echoTread, {
          name, at, dur, pos: pos3, facing: 'upright', color, color2: copy === 0 ? 'secondary' : color,
          color3: copy === 2 ? 'primary' : 'core', glow: 0.22, alpha,
          size: [
            u => dx * 0.98 * size(u) * (soft ? 1 : weight ** -0.32),
            u => dy * p.thickness * size(u) * (soft ? 1 - 0.19 * copy : 1),
          ],
          p: { gleam: u => -1 + 2.5 * sweep * u + 0.48 * (0.5 - t), depth: 0.4, lip: 0.17 },
        });
      }
    }
  }
  fx.sound('pop', { pitch: 1.14, volume: 0.38 });
  fx.sound('pop', { at: lead, pitch: 1.54, volume: 0.26 });
}

export default defineEffect({
  id: 'light.staircase-afterimages',
  title: 'Fading staircase afterimages',
  category: 'light',
  kind: 'echo',
  objects: [],
  use: 'Play at the centre of a disappearing stairway or a rank increase to leave two fading flights of light.',
  find: {
    en: ['fading staircase afterimages', 'ghost steps', 'vanishing stairs', 'stairway echoes', 'ascending light trail'],
    zh: ['楼梯残影淡出', '阶梯拖影', '消失的台阶', '光阶残像'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once',
  duration: 1.5,
  extent: 2.25,
  extentMax: 3.05,
  elemental: true,
  needs: ['text'],
  params: {
    steps: { default: 5, min: 4, max: 5, about: 'Number of treads or repeated numbers in each flight.' },
    run: { default: 2.7, min: 2, max: 3.5, about: 'Horizontal distance between the first and last steps.' },
    rise: { default: 1.76, min: 1.2, max: 2.35, about: 'Height gained from the lowest tread to the highest.' },
    spacing: { default: 0.58, min: 0.34, max: 0.8, about: 'Distance below the previous impression for each echo.' },
    fade: { default: 0.34, min: 0.16, max: 0.58, about: 'Fraction of a step’s life before its light starts to fade.' },
    climb: { default: 0.44, min: 0.22, max: 0.62, about: 'Seconds for the light to climb to the last tread.' },
    thickness: { default: 0.72, min: 0.46, max: 0.9, about: 'Depth of each stair block relative to the rise per tread.' },
    digit: { default: 0, min: 0, max: 9, about: 'Numeral to echo instead of treads, overridden by supplied text; 0 for stairs.' },
  },
  variants: {
    number: {
      about: 'Repeat a score or the digit seven in a climbing trail of gold afterimages.',
      colors: ['#ffcf45', '#ff733c', '#e84598'], params: { digit: 7, steps: 4, rise: 1.3, spacing: 0.79 },
    },
    frost: {
      about: 'Five thin ice steps linger in a long, steep climb for a hidden path reveal.',
      colors: ['#77efff', '#3476dc', '#bbadff'], params: { steps: 5, rise: 2.28, thickness: 0.52, fade: 0.54 }, speed: 0.75,
    },
    embers: {
      about: 'Four low, broad red steps burn away quickly as a platform vanishes.',
      colors: ['#ff753d', '#c52c50', '#ffbb44'], params: { steps: 4, rise: 1.24, run: 3.1, climb: 0.25, spacing: 0.42 }, speed: 1.3,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
