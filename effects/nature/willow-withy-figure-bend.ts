import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { willowCoppiceStool, willowShoots } from '../../shapes/nature-willow-withy-figure-bend.ts';

type Params =
  | 'shootCount'
  | 'riseSpeed'
  | 'leafBurst'
  | 'shootHeight'
  | 'bendCurve'
  | 'stoolWidth'
  | 'sapBeads'
  | 'ribbonWidth';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const shoots = Math.round(fx.p.shootCount);
  const rSpeed = fx.p.riseSpeed;
  const leaves = Math.round(fx.p.leafBurst);
  const h = fx.p.shootHeight;
  const bend = fx.p.bendCurve;
  const stoolW = fx.p.stoolWidth;
  const sapN = Math.round(fx.p.sapBeads);
  const ribW = fx.p.ribbonWidth;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const shootQuad = h * 1.24;
  const stoolQuad = 0.92 * stoolW;
  // Align cut coppice stool top (+0.16 inside stoolQuad) cleanly with the base of the shoots (-0.68 inside shootQuad).
  const shootCenterY = 0.14 * h;
  const baseLineY = shootCenterY - 0.68 * shootQuad;
  const stoolY = baseLineY - 0.13 * stoolQuad;
  const groundY = stoolY - 0.34 * stoolQuad;

  // 1. Ground-hugging root-wake ripple pulsing cleanly outward around the mossy coppice stool base.
  fx.shape(ring, {
    name: 'rootWake',
    facing: 'floor',
    at: 0.02,
    dur: calm ? 0.34 : 0.37,
    pos: [0, groundY + 0.04 * stoolQuad, 0],
    size: [stoolW * 1.32, stoolW * 0.44],
    color: 'accent',
    color2: 'secondary',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0.25], [0.22, 0.9], [0.72, 0.45], [1, 0]),
    p: {
      radius: ramp(0.24, 0.62, ease.outCubic),
      width: flat
        ? keys([0, 0.14], [0.24, 0.17], [0.72, 0.13], [0.86, 0])
        : keys([0, 0.12], [0.24, 0.15], [0.74, 0.10], [0.94, 0]),
      bloom: soft ? 0.7 : 0,
    },
  });

  // 2. Crossed upright willow shoot fans rising in 3D space around the stool ring.
  for (const [facing, gMult] of [['upright', 1], [[1, 0, 0], 0]] as const) {
    fx.shape(willowShoots, {
      name: 'withyShoots',
      facing: facing as 'upright' | [number, number, number],
      at: 0.02,
      dur: calm ? 0.78 : 0.82,
      pos: [0, shootCenterY],
      size: shootQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.34 * gMult : 0,
      alpha: flat ? 1 : keys([0, 0.25], [0.08, 1], [0.80, 1], [0.98, 0]),
      p: {
        progress: calm ? ramp(0.05, 0.98, ease.inOut) : ramp(0.02, 1, ease.inOut),
        count: shoots,
        bend: calm ? bend * 0.65 : bend,
        riseSpeed: rSpeed,
        spread: stoolW,
        open: keys([0, 0.3], [0.08, 1], [0.82, 1], [0.96, 0]),
      },
    });
  }

  // 3. Crossed upright coppice stool stump planes forming a solid gnarled trunk in 3D.
  for (const [facing, gMult] of [['upright', 1], [[1, 0, 0], 0]] as const) {
    fx.shape(willowCoppiceStool, {
      name: 'coppiceStool',
      facing: facing as 'upright' | [number, number, number],
      at: 0,
      dur: calm ? 0.82 : 0.86,
      pos: [0, stoolY],
      size: stoolQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.26 * gMult : 0,
      alpha: flat ? 1 : keys([0, 0.3], [0.08, 1], [0.80, 0.95], [0.98, 0]),
      p: {
        open: keys([0, 0.25], [0.10, 1], [0.78, 1], [0.95, 0]),
        glow: keys([0, 0.2], [0.35, 1], [0.76, 0.55], [0.95, 0]),
      },
    });
  }

  fx.light({
    name: 'coppiceStool',
    at: 0.04,
    dur: 0.72,
    pos: [0, baseLineY + 0.36 * h],
    color: own('coppiceStool') ? 'primary' : 'accent',
    intensity: keys([0, 0.15], [0.36, 1.35 * k], [0.76, 0.45 * k], [1, 0]),
    radius: h * 2.2,
  });

  // 4. Twin rising 3D bast-cord and sap-light double helices winding around the climbing willow shoots.
  const ribDur = Math.max(0.42, (calm ? 0.56 : 0.62) / Math.sqrt(rSpeed));
  const head = ramp(0, 1, ease.outCubic);
  const tail = keys([0, 0], [0.28, 0], [0.94, 1]);
  const spiralPath = (phaseOff: number, dirSign: number) => (s: number, u: number): [number, number, number] => {
    const turns = 1.35 * Math.PI * 2;
    const a = phaseOff + dirSign * s * turns + (calm ? 0 : u * 1.45 * dirSign);
    const r = (0.36 * stoolW + 0.58 * bend * s) * (1 - 0.22 * s * s);
    const y = baseLineY + s * h * 1.24;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  fx.ribbon({
    name: 'sapRibbons',
    at: 0.05,
    dur: ribDur,
    path: spiralPath(0, 1),
    head,
    tail,
    width: keys([0, ribW * 0.9], [0.35, ribW * 1.15], [0.86, 0]),
    color: soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'],
    alpha: flat ? 1 : fall(0.70, ease.out),
    glow: soft ? 0.58 : 0,
    segments: 28,
  });

  fx.ribbon({
    name: 'sapRibbons',
    at: 0.09,
    dur: ribDur * 0.92,
    path: spiralPath(Math.PI, -1),
    head,
    tail,
    width: keys([0, ribW * 0.8], [0.38, ribW * 1.05], [0.86, 0]),
    color: soft ? ['accent', 'primary', hot('sapRibbons')] : ['secondary', 'accent'],
    alpha: flat ? 1 : fall(0.70, ease.out),
    glow: soft ? 0.50 : 0,
    segments: 28,
  });

  // 5. Unfurling narrow willow leaves bursting off the arching shoot crown once they reach bloom height (real gravity!).
  const leafN = Math.round(leaves * k * (calm ? 0.5 : 1));
  if (leafN > 0) {
    const crownSpan = Math.max(0.55, 0.42 * stoolW + 0.78 * bend);
    const leafAt = Math.max(0.18, Math.min(0.32, 0.24 / Math.pow(rSpeed, 0.35)));
    fx.sprites({
      name: 'leafBurst',
      at: leafAt,
      emit: 0.16,
      sprite: 'petal',
      count: leafN,
      life: [0.22, 0.30],
      from: {
        shape: 'line',
        from: [-crownSpan, baseLineY + h * 1.05],
        to: [crownSpan, baseLineY + h * 1.05],
      },
      flight: {
        from3d: { shape: 'sphere', at: [0, baseLineY + h * 1.05, 0], r: crownSpan * 0.65 },
        tilt: 0.35, dragZ: 1.5, flowZ: 0.14,
      },
      dir: Math.PI / 2,
      spread: 2.5,
      speed: calm ? [0.42, 0.85] : [0.75, 1.55],
      drag: 2.2,
      gravity: 2.55,
      wobble: calm ? undefined : { amp: 0.22, freq: 7.5 },
      spin: calm ? [-2, 2] : [-5.5, 5.5],
      size: flat
        ? [0.056 * Math.sqrt(h), 0.082 * Math.sqrt(h)]
        : [0.072 * Math.sqrt(h), 0.115 * Math.sqrt(h)],
      aspect: flat ? [1.7, 2.3] : [2.1, 3.0],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.76, 0.65], [1, 0]),
      alphaOver: flat ? 1 : fall(0.55, ease.out),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.46 : 0,
    });
  }

  // 6. Glossy sap dew beads springing off the cut coppice rim and arcing under real gravity.
  const beadN = Math.round(sapN * k * (calm ? 0.45 : 1));
  if (beadN > 0) {
    fx.sprites({
      name: 'sapBeads',
      at: 0.08,
      emit: 0.26,
      sprite: 'drop',
      count: beadN,
      life: [0.20, 0.32],
      from: { shape: 'ring', r: 0.38 * stoolW, at: [0, baseLineY + 0.10] },
      flight: {
        from3d: { shape: 'sphere', at: [0, baseLineY + 0.10, 0], r: 0.38 * stoolW },
        tilt: 0.25, dragZ: 1.1, flowZ: 0.1,
      },
      dir: Math.PI / 2,
      spread: 1.35,
      speed: calm ? [0.85, 1.55] : [1.35 * rSpeed, 2.55 * rSpeed],
      drag: 1.8,
      gravity: 2.35,
      rot: 'velocity',
      size: [0.056 * Math.sqrt(h), 0.095 * Math.sqrt(h)],
      aspect: flat ? [1.2, 1.6] : [1.7, 2.8],
      sizeOver: keys([0, 0.75], [0.24, 1], [0.80, 0.32], [1, 0]),
      alphaOver: flat ? 1 : fall(0.45, ease.out),
      color: [hot('sapBeads'), 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
  }

  // Organic wood-creak, rising sap chime and gentle leaf-rustle audio cues.
  if (!calm) {
    fx.feel({ at: 0.06, shake: 0.06 });
    fx.feel({ at: 0.28, shake: 0.07, zoom: 0.018 });
  }
  fx.sound('rise', { at: 0.03, pitch: 0.88 + 0.14 * rSpeed, volume: 0.78 });
  fx.sound('sweep', { at: 0.24, pitch: 1.12, volume: 0.65 });
  fx.sound('sparkle', { at: 0.32, pitch: 1.08, volume: 0.58 });
}

export default defineEffect({
  id: 'nature.willow-withy-figure-bend',
  title: 'Willow Withy Figure Bend',
  category: 'nature',
  kind: 'growth',
  objects: ['coppiceStool'],
  source: 'willow-withy-figure-bend/osier-stool-shoot-rise',
  use: 'Play on mossy ground, a druid summon point or a waking thicket: fresh willow withy shoots rise from a cut coppice stool, arch into supple curves and unfurl narrow leaves.',
  find: {
    en: ['willow', 'withy', 'osier', 'coppice', 'shoots', 'vine growth', 'druid summon', 'sprout', 'branch bend', 'leaves'],
    zh: ['柳条生长', '柳枝弯曲', '树桩发芽', '枝条萌发', '德鲁伊召唤', '嫩芽舒展'],
  },
  events: ['spawn', 'levelup', 'debuff.clear'],
  timing: 'once',
  duration: 0.92,
  extent: 2.1,
  extentMax: 3.1,
  elemental: true,
  params: {
    shootCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of fresh willow withy shoots pushing up in a loose ring from the coppice stool; rounded to a whole number.',
    },
    riseSpeed: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How briskly the shoots climb from the cut stump and reach full height before unfurling.',
    },
    leafBurst: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Number of narrow willow leaves unfurling and fluttering off the shoot tips; 0 for none.',
    },
    shootHeight: {
      default: 1.35,
      min: 0.8,
      max: 1.9,
      about: 'Maximum vertical reach of the rising willow wands and leaf crown, in units.',
    },
    bendCurve: {
      default: 0.55,
      min: 0.1,
      max: 1.1,
      about: 'How strongly the supple willow wands arch and flex outward into curved limbs.',
    },
    stoolWidth: {
      default: 1,
      min: 0.6,
      max: 1.5,
      about: 'Diameter of the cut willow coppice stump and root-wake ring at the base.',
    },
    sapBeads: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of glossy sap dew beads springing from the cut stump and shoot joints; 0 for none.',
    },
    ribbonWidth: {
      default: 0.11,
      min: 0.05,
      max: 0.22,
      about: 'Thickness of the twin rising bast-cord and sap-light spirals winding around the shoots, in units.',
    },
  },
  variants: {
    springOsier: {
      about: 'Lush spring riverbank osier: seven tall emerald shoots, vivid chartreuse sap beads and a rich fluttering leaf burst.',
      colors: ['#45c95c', '#6e5239', '#b8ff4d'],
      params: { shootCount: 7, shootHeight: 1.65, leafBurst: 38, sapBeads: 24, bendCurve: 0.72 },
    },
    autumnSallow: {
      about: 'Golden-amber autumn willow: wide deeply bowed limbs, warm honey leaves, bold ribbons and an unhurried rise.',
      colors: ['#e0962d', '#734b32', '#ffe066'],
      speed: 0.8,
      params: { bendCurve: 0.98, stoolWidth: 1.3, ribbonWidth: 0.18, leafBurst: 30 },
    },
    frostPollard: {
      about: 'Winter frost-rimmed coppice: pale silver-cyan shoots rising briskly straight up with sparkling rime sap and few leaves.',
      colors: ['#7ce0ff', '#5d738a', '#d4f7ff'],
      speed: 1.25,
      params: { riseSpeed: 1.55, bendCurve: 0.2, leafBurst: 6, sapBeads: 26, shootCount: 6 },
    },
    vineBrush: {
      about: 'Green tendrils arch through a spray of fluttering lime leaves.',
      colors: ['#439844', '#206141', '#c0e865'],
      speed: 0.78,
      glow: 0.15,
      params: {
        shootCount: 3, stoolWidth: 0.6, shootHeight: 1.4, bendCurve: 0.4,
        riseSpeed: 1.12, leafBurst: 19, sapBeads: 0, ribbonWidth: 0.075,
      },
      parts: {
        rootWake: { off: true },
        coppiceStool: { off: true },
        withyShoots: { rotation: -0.7 },
        sapRibbons: { rotation: -0.7, colors: ['#328749', '#9bd93d'] },
        leafBurst: { size: 2.05, speed: 0.78, offset: [0.34, 0], colors: ['#89d446', '#60b840', '#d3ef74'] },
      },
    },
    bareWithies: {
      about: 'Minimal weaver bundle: compact cut stool with three clean bare green wands climbing tightly and no loose leaves or sap.',
      colors: ['#63b848', '#5e4a35', '#b5d665'],
      params: { shootCount: 3, stoolWidth: 0.72, bendCurve: 0.35, leafBurst: 0, sapBeads: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
