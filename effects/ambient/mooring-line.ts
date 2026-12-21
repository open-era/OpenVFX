import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { hawser, piling, skiff, wavelets } from '../../shapes/mooring-line.ts';

// Integrate the slope of the hanging parabola. Shorten its horizontal run
// until the arc has the same length as the taut rope, even as the bow lifts.
function reach(length: number, rise: number, sag: number) {
  let run = Math.sqrt(length * length - rise * rise);
  for (let j = 0; j < 4; j++) {
    let arc = 0, slope = 0;
    for (let i = 0; i < 10; i++) {
      const segment = Math.hypot(run, rise + 4 * sag * ((i + 0.5) / 5 - 1));
      arc += segment;
      slope += run / segment;
    }
    run = Math.max(0.36, run - (arc - length * 10) / slope);
  }
  return run;
}

function build(fx: Fx) {
  const { length, slack, gauge, twists, heave, draw, beam } = fx.p as Record<
    'length' | 'slack' | 'gauge' | 'twists' | 'heave' | 'draw' | 'beam', number>;
  const phase = fx.rand.range(-0.36, 0.36);
  const strand = fx.rand.next();
  const calm = fx.reduced;
  const tau = 2 * Math.PI;
  const tide = (u: number) => tau * u + phase;
  const sag = (u: number) => {
    const t = u < draw ? u / draw : (1 - u) / (1 - draw);
    const loose = (1 + Math.cos(Math.PI * t)) * 0.5;
    return 0.008 + slack * (calm ? 0.35 + 0.28 * loose : loose);
  };
  const bow = (u: number) => 0.015 + heave * (calm ? 0.2 : 1) * Math.sin(tide(u) - 1.1);
  const tip = (u: number) => -0.78 + reach(length, bow(u) - 0.23, sag(u));
  const common = {
    dur: fx.duration, size: 2.5 * Math.sqrt(fx.intensity), glow: 0,
    close: { size: keys([0, 1], [0.22, 0.94], [0.68, 0.19], [0.88, 0]) },
  };
  fx.shape(wavelets, { ...common, name: 'ripples', color: 'primary', color2: 'accent',
    p: { phase: tide, tip, bow, beam, drift: calm ? 0.2 : 1 } });
  fx.shape(piling, { ...common, name: 'post', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { gauge } });
  fx.shape(skiff, { ...common, name: 'boat', color: 'secondary', color2: 'accent', color3: 'primary',
    p: { tip, bow, beam } });
  fx.shape(hawser, { ...common, name: 'line', color: 'primary', color2: 'secondary', color3: 'core',
    p: { tip, bow, sag, gauge, twists: Math.round(twists), strand } });
  fx.sound('whoosh', { at: fx.duration * (draw - 0.1), pitch: 0.66, volume: 0.18 });
  fx.signal('taut', fx.duration * draw);
}

export default defineEffect({
  id: 'ambient.mooring-line', category: 'ambient', title: 'Mooring line tightening and slackening',
  use: 'Place between a dock post and a moored boat as the swell draws the rope taut and lets it sag again.',
  find: {
    en: ['mooring line tightening and slackening', 'boat tugging on a dock rope', 'hawser going taut then slack', 'sagging mooring rope', 'boat rocking at its berth'],
    zh: ['系泊缆绳时紧时松', '小船随浪起伏', '码头缆绳拉紧又松弛', '系船绳下垂'],
  },
  kind: 'cord', objects: ['post', 'boat'], events: ['weather.storm'],
  timing: 'loop', duration: 3, release: 0.48, extent: 2.5, extentMax: 2.5,
  params: {
    length: { default: 1.16, min: 1.02, max: 1.21, about: 'Length between the two eyes in framing radii.' },
    slack: { default: 0.39, min: 0.18, max: 0.45, about: 'Depth of the hanging belly as the boat drifts back.' },
    gauge: { default: 0.037, min: 0.024, max: 0.052, about: 'Radius of the rope and its turns around the piling.' },
    twists: { default: 15, min: 8, max: 22, about: 'Number of visible strand turns between the two ends.' },
    heave: { default: 0.075, min: 0.025, max: 0.13, about: 'Vertical travel of the bow above and below its resting height.' },
    draw: { default: 0.44, min: 0.27, max: 0.69, about: 'Share of the swell spent pulling the rope straight.' },
    beam: { default: 0.53, min: 0.4, max: 0.55, about: 'Width of the boat silhouette from bow to stern.' },
  },
  variants: {
    heavyHawser: { about: 'A thick, loosely twisted hemp line takes the strain of a long swell.',
      colors: ['#edb457', '#693a27', '#fff0b1'], speed: 0.72, params: { gauge: 0.052, twists: 9, slack: 0.44, draw: 0.62 } },
    squall: { about: 'A short, sharp pull whips the bow up and lets it run back down the wave.',
      speed: 1.45, colors: ['#ff7656', '#414898', '#ffc55b'], params: { heave: 0.13, draw: 0.28, length: 1.08, slack: 0.44 } },
    sheltered: { about: 'A light painter barely dips beside a small boat in sheltered water.',
      colors: ['#52c5ba', '#215783', '#d9fcf5'], params: { gauge: 0.025, heave: 0.028, slack: 0.2, beam: 0.41, twists: 19 } },
    dockSlap: { about: 'A thick wet line snaps hard and white foam slaps up against the dock piling.',
      colors: ['#f2fcff', '#2f6f93', '#bfefff'], speed: 1.55, intensity: 1.18,
      params: { length: 1.03, slack: 0.45, gauge: 0.05, twists: 8, heave: 0.128, draw: 0.28, beam: 0.52 },
      parts: {
        ripples: { colors: ['#ffffff', '#d6f7ff'], size: 1.04, offset: [-0.3, 0.45], rotation: -0.2, brightness: 1.4 },
        line: { colors: ['#f6fdff', '#7cc4e6', '#ffffff'], brightness: 1.2 },
        post: { colors: ['#425261', '#d8eef8', '#ffffff'] },
        boat: { brightness: 0.92 },
      } },
  },
  build, reduced: build,
});
