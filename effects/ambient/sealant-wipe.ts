import { defineEffect } from '../../core/index.ts';
import { sealant, wipingCloth } from '../../shapes/sealant-wipe.ts';

function smooth(a: number, b: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x*x*(3 - 2*x);
}

export default defineEffect({
  id: 'ambient.sealant-wipe',
  title: 'Tiny sealant bead wiped away',
  category: 'ambient',
  use: 'Play on a fresh dab of caulk as a cloth wipes excess sealant away along the joint.',
  find: {
    en: ['tiny sealant bead wiped away', 'wipe off excess caulk', 'clean silicone smear', 'rub away wet putty', 'adhesive dab cleanup'],
    zh: ['擦掉小滴密封胶', '擦去多余玻璃胶', '抹去胶痕', '清理填缝胶'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1, extent: 0.82, extentMax: 1.08,
  kind: 'creep', objects: ['cloth'],
  params: {
    length: { default: 0.31, min: 0.21, max: 0.4, about: 'Half length of the undisturbed bead.' },
    radius: { default: 0.16, min: 0.1, max: 0.22, about: 'Thickness of the fresh sealant.' },
    reach: { default: 0.61, min: 0.43, max: 0.84, about: 'Distance from the joint to the end of the stroke.' },
    hold: { default: 0.25, min: 0.15, max: 0.4, about: 'Seconds the dab rests before the cloth makes contact.' },
    clothSize: { default: 1, min: 0.76, max: 1.22, about: 'Size of the folded wiping cloth.' },
    streaks: { default: 4, min: 2, max: 7, about: 'Number of thin wet tracks left behind the fold.' },
    drag: { default: 0.54, min: 0.3, max: 0.78, about: 'Length of the tacky threads trailing the stroke.' },
  },
  variants: {
    pinDrop: { about: 'A quick dab takes a tiny dot off a narrow join.', scale: 0.76, speed: 1.28,
      params: { length: 0.21, radius: 0.11, reach: 0.44, clothSize: 0.8, streaks: 2 } },
    sticky: { about: 'A slow wipe pulls a thick rope of adhesive into long strands.', speed: 0.78,
      params: { radius: 0.21, reach: 0.8, drag: 0.77, streaks: 7, hold: 0.32 } },
    bareSwipe: { about: 'Only the disappearing bead and its tracks show beneath a game’s own tool.',
      parts: { cloth: { off: true } }, params: { length: 0.38, radius: 0.13, hold: 0.18 } },
    glowPrint: { about: 'Warm amber glowing smears and thin ridge tracks are wiped away by a cloth.', speed: 0.92,
      colors: { primary: '#ff8a1e', secondary: '#e0520c', accent: '#ffa233', core: '#fff2b8' }, glow: 4, edge: 0.9,
      brightness: 1.15,
      parts: { cloth: { colors: '#6b5a4b', glow: 0.25 }, bead: { glow: 1.2 }, streaks: { glow: 1.25, stretch: [1, 1.7] } },
      params: { length: 0.35, radius: 0.1, reach: 0.62, hold: 0.3, clothSize: 0.86, streaks: 7, drag: 0.78 } },
  },
  build(fx) {
    const { length, radius, reach, hold, clothSize, streaks, drag } = fx.p as Record<
      'length' | 'radius' | 'reach' | 'hold' | 'clothSize' | 'streaks' | 'drag', number>;
    const k = Math.sqrt(fx.intensity);
    const bend = Math.sin(fx.rand.angle()) * 0.23;
    const r = radius * k;
    const l = length * k;
    const travel = reach * k * (fx.reduced ? 0.64 : 1);
    const progress = (u: number) => smooth(hold, 0.88, u);
    const edge = (u: number) => -l * 0.82 + (travel + l * 0.82) * progress(u);
    const arc = (u: number) => bend * k * progress(u) * 0.49;
    const gather = (u: number) => smooth(0, 0.62, progress(u));
    const pickedUp = (u: number) => 1 - smooth(0.45, 0.92, progress(u));
    const half = (u: number) => (l + (0.72*r - l)*gather(u)) * pickedUp(u);
    const pad = (u: number) => k * clothSize * smooth(hold-0.15, hold+0.08, u) * (1-smooth(0.66,0.87,u));

    // Each thread sticks briefly to the surface before following the cloth off the joint.
    const count = Math.max(1, Math.round(streaks * fx.intensity));
    for (let i = 0; i < count; i++) {
      const side = (i + 0.5) / count - 0.5;
      const phase = fx.rand.angle();
      const delay = 0.04 * (1 + Math.cos(phase));
      const span = k * drag * (1.14 + 0.19*Math.sin(phase));
      const strand = (u: number) => smooth(hold+0.11, hold+0.29, u) * (1-smooth(0.62+delay,0.79+delay,u));
      fx.shape(sealant, {
        name: 'streaks', space: 'ground',
        pos: u => [edge(u) - 0.5 * span * strand(u), arc(u) + side*r*1.65],
        size: [u => 1.45*0.59*span*strand(u), u => 1.45*r*(0.17 + 0.051*Math.cos(phase))*strand(u)],
        rot: bend * 0.48 + side * 0.085,
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', p: { bend },
      });
    }
    fx.shape(sealant, {
      name: 'bead', space: 'ground',
      pos: u => [edge(u) + 0.82 * half(u), arc(u)],
      size: [u => 1.45 * half(u), u => 1.45 * r * (1 + 0.52*gather(u)) * pickedUp(u)],
      color: 'primary', color2: 'secondary', color3: 'core', p: { press: gather, bend },
    });
    fx.shape(wipingCloth, {
      name: 'cloth', space: 'ground',
      pos: u => [edge(u) - 0.181*pad(u) - 0.13*k*(1-smooth(hold-0.15,hold,u)), arc(u)],
      size: [u => 0.29 * pad(u), u => 0.38 * pad(u)],
      rot: u => bend*0.45 + 0.13*progress(u),
      color: 'accent', color2: 'secondary', color3: 'core', p: { flex: u => Math.sin(progress(u)*Math.PI) },
    });
    fx.sound('sweep', { at: hold, volume: 0.25, pitch: 1.42 });
  },
});
