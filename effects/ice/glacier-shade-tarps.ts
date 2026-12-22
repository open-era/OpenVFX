import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { glacierAnchorPoles } from '../../shapes/ice-glacier-shade-tarps.ts';

type Params =
  | 'malletForce'
  | 'dustPuff'
  | 'crewCount'
  | 'ringReach'
  | 'poleHeight'
  | 'swingWidth'
  | 'tarpFlutter'
  | 'chipCount';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const force = fx.p.malletForce;
  const puffN = Math.round(fx.p.dustPuff);
  const poles = Math.round(fx.p.crewCount);
  const rReach = fx.p.ringReach;
  const pH = fx.p.poleHeight;
  const swW = fx.p.swingWidth;
  const flutter = fx.p.tarpFlutter;
  const chips = Math.round(fx.p.chipCount);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const poleQuad = pH * 1.32;
  const quadStretch = 1 + 0.38 * (poles - 1);
  const poleCenterY = 0.08 * pH;
  // Snowpack ground baseline (-0.58 inside poleQuad) and initial pole cap (+0.58 inside poleQuad).
  const snowY = poleCenterY - 0.58 * poleQuad;
  const capBaseY = poleCenterY + 0.58 * poleQuad;

  // Pole horizontal positions matching glacierAnchorPoles shader coordinates exactly.
  const poleX = (i: number): number => {
    const slot = poles <= 1 ? 0 : (i / (poles - 1)) * 2 - 1;
    const xShift = poles > 1 ? -0.10 : -0.06;
    return (slot * (0.42 + 0.08 * (poles - 1)) + xShift) * poleQuad;
  };

  // 1. Foreshortened snow-dust shock ring(s) racing across the glacier crust on each mallet blow.
  for (let i = 0; i < poles; i++) {
    const hitAt = 0.13 + i * 0.11;
    const cx = poleX(i);
    const ringScale = poles > 1 ? 0.80 : 1;
    const rw = rReach * ringScale * 1.32;
    const rh = rReach * ringScale * 0.42;
    fx.shape(ring, {
      name: 'snowRing',
      at: hitAt,
      dur: calm ? 0.32 : 0.36,
      pos: [cx, snowY + 0.02],
      facing: 'floor',
      size: [rw, rh],
      color: 'primary',
      color2: 'accent',
      glow: soft ? 0.46 : 0,
      alpha: flat ? 1 : keys([0, 0.35], [0.16, 0.95], [0.70, 0.45], [0.94, 0]),
      p: {
        radius: ramp(0.18, 0.60, ease.outCubic),
        width: flat
          ? keys([0, 0.18], [0.22, 0.22], [0.64, 0.17], [0.72, 0])
          : keys([0, 0.14], [0.20, 0.17], [0.70, 0.09], [0.92, 0]),
        bloom: soft ? 0.68 : 0,
      },
    });
  }

  // 2. Glacier shade-tarp steel anchor poles with angled tarp sheets sinking deeper at each blow.
  const poleParams = {
    open: keys([0, 0.32], [0.08, 1], [0.74, 1], [0.84, 0]),
    count: poles,
    progress: ramp(0, 1),
    force,
    flutter: calm ? flutter * 0.55 : flutter,
  };
  const poleSize: [(u: number) => number, (u: number) => number] = [
    (u) => poleQuad * quadStretch * (u < 0.82 ? 1 : Math.max(0, 1 - (u - 0.82) / 0.12)),
    (u) => poleQuad * (u < 0.82 ? 1 : Math.max(0, 1 - (u - 0.82) / 0.12)),
  ];
  // A shaded rear slice behind the front face gives the poles, tarps and snowbank real thickness when orbited;
  // it is hidden behind the identical front face in 2D (it only shows once the front face has fully faded in).
  fx.shape(glacierAnchorPoles, {
    name: 'glacierPoles',
    at: 0,
    dur: 0.78,
    pos: [0, poleCenterY, -0.16 * pH],
    facing: 'upright',
    size: poleSize,
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    glow: 0,
    alpha: keys([0, 0], [0.09, 0], [0.1, 0.92], [0.74, 0.92], [0.76, 0]),
    p: poleParams,
  });
  fx.shape(glacierAnchorPoles, {
    name: 'glacierPoles',
    at: 0,
    dur: 0.78,
    pos: [0, poleCenterY, 0],
    facing: 'upright',
    size: poleSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    alpha: flat ? 1 : keys([0, 0.35], [0.08, 1], [0.76, 1], [0.92, 0]),
    p: poleParams,
  });

  // 3. Bold sweeping overhead mallet swing arc(s) snapping downward onto each pole's steel head.
  const arcHead = ramp(0, 1, ease.outExpo);
  const arcTail = keys([0, 0], [0.34, 0], [0.92, 1]);
  for (let i = 0; i < poles; i++) {
    const cx = poleX(i);
    const side = i % 2 === 0 ? -1 : 1;
    const swingAt = 0.01 + i * 0.11;
    const arcR = (0.64 + 0.18 * force) * pH;
    const arcPath = (s: number, _u: number): [number, number, number] => {
      // Sweeps from raised overhead back-swing down into a crisp vertical smash onto the steel cap.
      const a0 = side < 0 ? Math.PI * 0.90 : Math.PI * 0.10;
      const a1 = Math.PI * 0.5;
      const ang = a0 + (a1 - a0) * s;
      const rx = Math.cos(ang) * arcR * 1.15;
      const ry = Math.sin(ang) * arcR * 0.82;
      // The swing comes in from behind the pole and lands on its cap, so the arc curves through depth too.
      return [cx + rx * (1 - 0.65 * s * s), capBaseY + ry - arcR * 0.78 * s * s + 0.04, -side * 0.55 * arcR * (1 - s) + 0.04];
    };

    fx.ribbon({
      name: 'malletArc',
      at: swingAt,
      dur: calm ? 0.21 : 0.24,
      path: arcPath,
      head: arcHead,
      tail: arcTail,
      width: keys([0, swW * 0.95], [0.42, swW * 1.35], [0.88, 0]),
      color: soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'],
      alpha: flat ? 1 : keys([0, 0.3], [0.2, 0.95], [0.82, 0.6], [0.94, 0]),
      glow: soft ? 0.68 : 0,
      segments: 20,
    });
  }

  // 4. Crisp metallic impact burst & strike light right on the steel pole head at mallet contact.
  for (let i = 0; i < poles; i++) {
    const hitAt = 0.13 + i * 0.11;
    const cx = poleX(i);
    const hitY = capBaseY - 0.06 * pH;
    const burstSize = (0.50 + 0.26 * force) * Math.sqrt(pH);
    fx.shape(burst, {
      name: 'strikeFlash',
      at: hitAt,
      dur: calm ? 0.18 : 0.22,
      pos: [cx, hitY],
      size: (u) => burstSize * (u < 0.80 ? 1 : Math.max(0, 1 - (u - 0.80) / 0.16)),
      color: 'accent',
      color2: 'primary',
      glow: soft ? 0.92 : 0,
      alpha: flat ? 1 : keys([0, 0.85], [0.18, 1], [0.84, 0]),
      p: {
        radius: ramp(0.18, 0.66, ease.outCubic),
        spikes: 6,
        sharp: 1.7,
        inner: keys([0, 0.24], [0.55, 0.12], [0.82, 0]),
        jitter: 0.35,
      },
    });
  }

  fx.light({
    name: 'strikeFlash',
    at: 0.13,
    dur: 0.34 + (poles - 1) * 0.11,
    pos: [0, capBaseY],
    color: own('strikeFlash') ? 'primary' : 'accent',
    intensity: keys([0, 0.2], [0.18, 1.5 * force * k], [0.75, 0.35 * k], [1, 0]),
    radius: 2.3 * pH,
  });

  // 5. Fine frost puffs jumping wide from the steel pole strike and billowing outward over the snowpack under real gravity.
  const totalPuffs = Math.round(puffN * k * (calm ? 0.5 : 1));
  if (totalPuffs > 0) {
    const perPole = Math.max(2, Math.round(totalPuffs / poles));
    for (let i = 0; i < poles; i++) {
      const hitAt = 0.13 + i * 0.11;
      const cx = poleX(i);
      fx.sprites({
        name: 'frostPuff',
        at: hitAt,
        emit: 0.08,
        sprite: 'puff',
        count: perPole,
        life: [0.24, 0.38],
        from: { shape: 'ring', r: 0.16 * pH, at: [cx, capBaseY - 0.06] },
        depthOffset: 0.2,
        dir: Math.PI / 2,
        spread: 2.65,
        speed: calm ? [0.55, 1.1] : [1.05 * force, 2.25 * force],
        drag: 2.4,
        gravity: 1.85,
        spin: calm ? [-0.8, 0.8] : [-2.5, 2.5],
        size: flat
          ? [0.072 * Math.sqrt(pH), 0.125 * Math.sqrt(pH)]
          : [0.105 * Math.sqrt(pH), 0.185 * Math.sqrt(pH)],
        sizeOver: keys([0, 0.45], [0.24, 1], [0.74, 0.65], [1, 0]),
        ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
        color: ['primary', 'accent', 'secondary'],
        glow: soft ? 0.44 : 0,
      });
    }
  }

  // 6. Metallic strike sparks & glacial ice chips flicking off the struck steel cap under real gravity.
  const totalChips = Math.round(chips * k * (calm ? 0.45 : 1));
  if (totalChips > 0) {
    const perPole = Math.max(2, Math.round(totalChips / poles));
    for (let i = 0; i < poles; i++) {
      const hitAt = 0.13 + i * 0.11;
      const cx = poleX(i);
      fx.sprites({
        name: 'iceChips',
        at: hitAt,
        emit: 0.05,
        sprite: 'spark',
        count: perPole,
        life: [0.20, 0.34],
        from: { shape: 'ring', r: 0.12 * pH, at: [cx, capBaseY - 0.02] },
        depthOffset: 0.2,
        dir: Math.PI / 2,
        spread: 2.2,
        speed: calm ? [0.85, 1.6] : [1.55 * force, 2.95 * force],
        drag: 1.7,
        gravity: 3.2,
        rot: 'velocity',
        size: pixel
          ? [0.050 * Math.sqrt(pH), 0.070 * Math.sqrt(pH)]
          : [0.054 * Math.sqrt(pH), 0.086 * Math.sqrt(pH)],
        aspect: flat ? [1.5, 2.3] : [2.2, 3.6],
        sizeOver: keys([0, 0.75], [0.24, 1], [0.76, 0.35], [1, 0]),
        ...(flat ? {} : { alphaOver: fall(0.42, ease.out) }),
        color: [hot('iceChips'), 'accent', 'primary'],
        glow: soft ? 0.88 : 0,
      });
    }
  }

  // Tactile mallet blow feel and metallic steel-on-ice impact cues.
  for (let i = 0; i < poles; i++) {
    const hitAt = 0.13 + i * 0.11;
    if (!calm) {
      fx.feel({ at: hitAt, shake: Math.min(0.24, 0.09 * force), zoom: 0.016 });
    }
    fx.sound('whoosh', { at: Math.max(0, hitAt - 0.10), pitch: 0.92 + 0.10 * i, volume: 0.48 });
    fx.sound('heavy', { at: hitAt, pitch: 1.05 + 0.08 * force + 0.05 * i, volume: 0.82 });
    fx.sound('sparkle', { at: hitAt + 0.02, pitch: 1.15 + 0.06 * i, volume: 0.45 });
  }
}

export default defineEffect({
  id: 'ice.glacier-shade-tarps',
  title: 'Glacier Shade Tarps',
  category: 'ice',
  kind: 'rings',
  objects: ['glacierPoles'],
  source: 'glacier-shade-tarps/crew-mallet-pole-driving',
  use: 'Play on a snowfield, glacier camp or frozen outpost: a mallet swings onto a steel shade-tarp pole set in the ice, launching a puff of fine frost, sending a snow-dust shock ring across the crust and driving the pole deeper.',
  find: {
    en: ['glacier', 'shade tarp', 'mallet', 'pole driving', 'ice stake', 'snow ring', 'frost puff', 'hammer strike', 'alpine crew', 'tent peg'],
    zh: ['冰川遮阳布', '锤击冰桩', '木槌打桩', '冰尘环', '寒霜扬起', '高山营地'],
  },
  events: ['hit.heavy', 'land.heavy', 'footstep'],
  timing: 'once',
  duration: 0.86,
  extent: 2.3,
  extentMax: 4.1,
  elemental: true,
  params: {
    malletForce: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Force of each mallet blow: drives the steel pole deeper into the snow, widens the flash and launches frost faster.',
    },
    dustPuff: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Number of fine frost puffs jumping off the struck steel pole head and settling on the snow; 0 for none.',
    },
    crewCount: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of glacier shade-tarp anchor poles driven in staggered crew blows along the snow line; rounded to a whole number.',
    },
    ringReach: {
      default: 1.35,
      min: 0.75,
      max: 2.05,
      about: 'Horizontal spread of the snow-dust ring racing outward across the glacier crust from each blow, in units.',
    },
    poleHeight: {
      default: 1.25,
      min: 0.8,
      max: 1.7,
      about: 'Height and scale of the steel shade-tarp anchor poles, lashed tarp corners and snow collars, in units.',
    },
    swingWidth: {
      default: 0.14,
      min: 0.06,
      max: 0.24,
      about: 'Thickness of the sweeping overhead mallet swing ribbon arc landing on each pole cap, in units.',
    },
    tarpFlutter: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Size and shock-ripple flutter of the taut white glacier shade-tarp corner lashed to each pole collar.',
    },
    chipCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of metallic strike sparks and glacial ice chips flicked off the steel pole head; 0 for none.',
    },
  },
  variants: {
    dawnCrew: {
      about: 'Three-pole alpine crew working in staggered cadence at first light with crisp glacier-blue rings and brisk frost puffs.',
      colors: ['#8ce8ff', '#3a6285', '#e8fbff'],
      params: { crewCount: 3, malletForce: 1.2, dustPuff: 32, ringReach: 1.65 },
    },
    heavySledge: {
      about: 'Single massive two-handed sledge blow driving a tall steel anchor deep with a wide snow shock ring and shower of ice chips.',
      colors: ['#5bc0f8', '#2a466b', '#d0f5ff'],
      speed: 0.85,
      shake: 1.5,
      params: { crewCount: 1, malletForce: 1.65, poleHeight: 1.55, swingWidth: 0.22, chipCount: 28, ringReach: 1.9 },
    },
    alpineGold: {
      about: 'High-altitude sunrise glare over glacier snow: twin poles catching warm amber light with billowing sunlit frost dust.',
      colors: ['#ffd070', '#697c99', '#fff4cc'],
      params: { crewCount: 2, dustPuff: 36, tarpFlutter: 1.5, chipCount: 20 },
    },
    hammerSawdust: {
      about: 'A hammer blow kicks up a short puff of golden sawdust with darker wood splinters flying above it.',
      colors: ['#d39a55', '#946037', '#f6ce88'],
      glow: 0,
      speed: 0.9,
      scale: 1.55,
      params: { poleHeight: 0.8, malletForce: 1.45, dustPuff: 38, chipCount: 20, swingWidth: 0.08 },
      parts: {
        glacierPoles: { off: true },
        snowRing: { off: true },
        strikeFlash: { off: true },
        malletArc: { offset: [0.06, -0.62] },
        frostPuff: { offset: [0.06, -0.62], size: 1.55 },
        iceChips: { offset: [0.06, -0.62], colors: ['#ad7139', '#704023', '#d6a052'], size: 0.52 },
      },
    },
    grassPeg: {
      about: 'A mallet strike drives a short wooden peg into turf, scattering grass clippings and loose soil around its base.',
      colors: ['#65a53a', '#744120', '#ffce80'],
      glow: 0,
      speed: 0.72,
      scale: 1.7,
      params: { crewCount: 1, poleHeight: 0.8, malletForce: 1.5, tarpFlutter: 0.25, swingWidth: 0.24, ringReach: 1.22, dustPuff: 18, chipCount: 26 },
      parts: {
        malletArc: { colors: ['#e29a4f', '#a36736', '#ffdf91'], offset: [0, -0.07] },
        snowRing: { colors: ['#559333', '#396524', '#a9d649'] },
        strikeFlash: { offset: [0, -0.15], colors: ['#ffe899', '#cd7841', '#ffcb65'], size: 0.76 },
        frostPuff: { offset: [0, -1.16], colors: ['#88532b', '#56351b', '#bb8544'], size: 1.2 },
        iceChips: { offset: [0, -1.2], colors: ['#7abd36', '#387427', '#b4db47'], size: 0.85 },
      },
    },
    quietTap: {
      about: 'Gentle survey stake tap: compact single pole settled lightly into soft snow with no loose frost puffs or flying chips.',
      colors: ['#a6d8f0', '#536c82', '#eef9ff'],
      params: { crewCount: 1, malletForce: 0.55, poleHeight: 0.9, dustPuff: 0, chipCount: 0, ringReach: 0.95 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
