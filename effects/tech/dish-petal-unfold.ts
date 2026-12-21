import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { dishFeed, dishPedestal, dishPetals } from '../../shapes/tech-dish-petal-unfold.ts';

type Param = 'petals' | 'dishSize' | 'tilt' | 'hingeSpeed' | 'glints' | 'pulseReach' | 'snow';

function unfold(fx: Fx<Param>, calm: boolean): void {
  const { petals, dishSize, tilt, hingeSpeed, glints, pulseReach, snow } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // View squash of the dish plane from the tilt parameter.
  const S = Math.max(0.36, Math.min(0.86, 1.02 - 0.72 * tilt));
  const focusTop = Math.min(0.90, 0.24 + 0.78 * S);

  // Fold timeline in normalized play time: open, hold, fold back, shrink away.
  const openDur = Math.max(0.18, Math.min(0.42, 0.37 / hingeSpeed));
  const closeDur = openDur * 0.66;
  const uStart = 0.05;
  const uOpen = Math.min(0.50, uStart + openDur);
  const uClose0 = 0.86 - closeDur;
  const envAt = (u: number): number => (u <= 0.88 ? 1 : Math.max(0, 1 - (u - 0.88) / 0.11));
  const openAt = (u: number): number => {
    if (u <= uStart) return 0;
    if (calm) {
      if (u < 0.55) return ease.inOut((u - uStart) / (0.55 - uStart));
      return 1;
    }
    if (u < uOpen) return ease.outCubic((u - uStart) / (uOpen - uStart));
    if (u <= uClose0) return 1;
    if (u < 0.86) return 1 - ease.inOut((u - uClose0) / (0.86 - uClose0));
    return 0;
  };
  const mastAt = (u: number): number => ease.inOut(openAt(u));

  const phase = fx.rand.range(0, TAU);
  const layerRot = fx.rand.range(-0.10, 0.10);
  const lockS = (calm ? 0.54 : uOpen) * D;

  // 1. Pedestal and swivel collar under the dish.
  fx.shape(dishPedestal, {
    name: 'mount',
    dur: D,
    size: (u) => dishSize * envAt(u),
    rot: layerRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.22 : 0,
  });

  // 2. Hinged reflector petals opening from a folded bud into the tilted dish.
  fx.shape(dishPetals, {
    name: 'dish',
    dur: D,
    size: (u) => dishSize * envAt(u),
    rot: layerRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    p: { open: openAt, panels: petals, squash: S, phase, frost: snow, fold: 1.20 },
  });

  // 3. Telescoping feed mast and receiver horn rising to the focus above the rim.
  fx.shape(dishFeed, {
    name: 'mount',
    dur: D,
    size: (u) => dishSize * envAt(u),
    rot: layerRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: { open: mastAt, top: focusTop },
  });

  // 4. Lock ping: starburst and transmission rings from the feed, plus a short light.
  const feedY = focusTop * dishSize;
  const ringBase = pulseReach * dishSize * 0.34;
  fx.shape(ring, {
    name: 'signal',
    at: lockS,
    dur: calm ? 0.34 : 0.40,
    pos: [0, feedY],
    size: (u) => ringBase * (calm ? 0.8 : 1) * (0.9 + 0.2 * u),
    color: hot('signal'),
    color2: 'primary',
    alpha: flat ? 1 : fall(0.42, ease.out),
    glow: soft ? 0.85 : 0,
    p: {
      radius: ramp(0.12, 0.90, ease.outCubic),
      width: keys([0, 0.20], [0.25, 0.16], [0.80, 0.055], [1, 0]),
      bloom: soft ? 0.75 : 0,
    },
  });
  if (!calm) {
    fx.shape(ring, {
      name: 'signal',
      at: lockS + 0.11,
      dur: 0.34,
      pos: [0, feedY],
      size: ringBase * 0.86,
      color: 'accent',
      color2: 'primary',
      alpha: flat ? 1 : fall(0.42, ease.out),
      glow: soft ? 0.7 : 0,
      p: {
        radius: ramp(0.12, 0.88, ease.outCubic),
        width: keys([0, 0.18], [0.25, 0.14], [0.80, 0.045], [1, 0]),
        bloom: soft ? 0.6 : 0,
      },
    });
  }
  fx.shape(ring, {
    name: 'signal',
    at: lockS,
    dur: 0.24,
    pos: [0, feedY],
    size: ringBase * 0.55,
    color: hot('signal'),
    color2: 'accent',
    alpha: flat ? 1 : fall(0.3, ease.out),
    glow: soft ? 0.9 : 0,
    p: {
      radius: ramp(0.10, 0.18, ease.out),
      width: keys([0, 0.55], [0.2, 0.42], [0.65, 0.14], [1, 0]),
      bloom: soft ? 0.9 : 0,
    },
  });
  fx.light({
    name: 'signal',
    at: lockS,
    dur: 0.45,
    pos: [0, feedY],
    color: own('signal') ? 'primary' : 'core',
    intensity: keys([0, 0.2], [0.15, 1.2 * k * pulseReach], [0.7, 0.7 * k], [1, 0]),
    radius: 1.5 * dishSize * pulseReach,
  });

  // 5. Sparkles popping off the hinges while the panels open.
  const glintN = Math.round(glints * k * (calm ? 0.4 : 1));
  if (glintN > 0) {
    fx.sprites({
      name: 'glints',
      at: uStart * D,
      emit: Math.max(0.10, (uOpen - uStart) * D * 0.85),
      sprite: 'spark',
      count: glintN,
      life: [0.18, 0.34],
      from: { shape: 'ring', r: 0.50 * dishSize, at: [0, 0.10 * dishSize] },
      spread: 0.9,
      speed: calm ? [0.5, 1.1] : [0.8 * dishSize, 1.6 * dishSize],
      drag: 2.2,
      gravity: 1.6,
      rot: 'velocity',
      size: pixel ? [0.055, 0.08] : [0.055 * Math.sqrt(dishSize), 0.09 * Math.sqrt(dishSize)],
      aspect: flat ? [1.6, 2.4] : [2.4, 4.0],
      sizeOver: keys([0, 0.75], [0.25, 1], [0.78, 0.35], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
      color: [hot('glints'), 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
  }

  // 6. Snow and frost: clumps slide down the tilted dish and spill over its rim.
  const snowAmt = Math.max(0, Math.min(1, snow));
  if (snowAmt > 0.001) {
    const clumpN = Math.round(26 * snowAmt * k * (calm ? 0.5 : 1));
    const flakeN = Math.round(18 * snowAmt * k * (calm ? 0.5 : 1));
    const snowAt = Math.max(0.05 * D, (uStart + 0.5 * (uOpen - uStart)) * D);
    const snowEmit = Math.max(0.16, Math.min(0.82 * D - 0.85, uClose0 * D) - snowAt);
    if (clumpN > 0) {
      fx.sprites({
        name: 'snow',
        at: snowAt,
        emit: snowEmit,
        sprite: 'puff',
        count: clumpN,
        life: [0.42, 0.72],
        from: { shape: 'box', w: 1.05 * dishSize, h: 0.30 * dishSize, at: [0, 0.24 * dishSize] },
        dir: -Math.PI / 2,
        spread: 0.55,
        speed: [1.1 * dishSize, 2.2 * dishSize],
        drag: 1.1,
        gravity: 4.2,
        size: [0.065 * Math.sqrt(dishSize), 0.12 * Math.sqrt(dishSize)],
        sizeOver: keys([0, 0.70], [0.2, 1], [0.75, 0.80], [1, 0.25]),
        ...(flat ? {} : { alphaOver: fall(0.35, ease.out) }),
        color: ['core', 'accent', 'secondary'],
        glow: soft ? 0.35 : 0,
      });
    }
    if (flakeN > 0) {
      fx.sprites({
        name: 'snow',
        at: snowAt + 0.04,
        emit: snowEmit,
        sprite: 'mote',
        count: flakeN,
        life: [0.50, 0.85],
        from: { shape: 'box', w: 1.20 * dishSize, h: 0.40 * dishSize, at: [0, 0.18 * dishSize] },
        dir: -Math.PI / 2,
        spread: 0.8,
        speed: [0.6 * dishSize, 1.7 * dishSize],
        drag: 1.5,
        gravity: 2.6,
        size: [0.045, 0.075],
        sizeOver: keys([0, 0.80], [0.25, 1], [0.80, 0.70], [1, 0]),
        ...(flat ? {} : { alphaOver: fall(0.40, ease.out) }),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.5 : 0,
      });
    }
  }

  // Audio and camera feel.
  fx.sound('sweep', { at: uStart * D, pitch: 0.95 + 0.15 * hingeSpeed, volume: 0.5 });
  fx.sound('sparkle', { at: lockS, pitch: 1.1, volume: 0.55 });
  fx.sound('pop', { at: (calm ? 0.78 : uClose0) * D, pitch: 0.95, volume: 0.38 });
  if (!calm) {
    fx.feel({ at: lockS, shake: 0.05, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'tech.dish-petal-unfold',
  title: 'Satellite dish petal unfold',
  category: 'tech',
  use: 'Place the origin on a satellite or radar dish when its hinged reflector panels deploy outward like petals and lock open with a ping.',
  find: {
    en: ['satellite dish unfolds like petals', 'hinged dish panels open', 'satellite dish deploy', 'radar dish unfold', 'petal reflector opens'],
    zh: ['卫星天线花瓣展开', '碟形天线打开', '反射板展开', '卫星锅展开'],
  },
  events: ['spawn', 'ui.ready', 'level.start'],
  timing: 'once',
  duration: 2.4,
  extent: 1.6,
  extentMax: 2.75,
  kind: 'peel',
  objects: ['dish', 'mount'],
  params: {
    petals: { default: 6, min: 4, max: 8, about: 'Number of hinged reflector panels opening into the dish.' },
    dishSize: { default: 1.45, min: 1.0, max: 1.85, about: 'Overall size of the dish and mount in units.' },
    tilt: { default: 0.58, min: 0.25, max: 0.95, about: 'Tilt of the dish face from overhead (small) to steeply seen from the side (large).' },
    hingeSpeed: { default: 1, min: 0.5, max: 1.8, about: 'How quickly the hinged panels swing open and fold back.' },
    glints: { default: 12, min: 0, max: 32, about: 'Sparkles popping off the hinges as the panels open; 0 for none.' },
    pulseReach: { default: 1.0, min: 0.5, max: 1.6, about: 'Reach of the transmission rings and starburst at the feed.' },
    snow: { default: 0, min: 0, max: 1, about: 'Amount of frost on the panels and snow sliding off the rim; 0 for none.' },
  },
  variants: {
    snowSlide: {
      about: 'A steeply tilted icy dish sheds clumps of snow that slide down its panels and spill over the rim.',
      colors: ['#8fd3ff', '#2a5f9e', '#e9f8ff'],
      speed: 0.9,
      params: { snow: 1, tilt: 0.95, petals: 8, dishSize: 1.5 },
    },
    warmRelay: {
      about: 'A big sun-warmed gold dish opens wide with extra sparkles and a strong signal ping.',
      colors: ['#ffb347', '#7a2d1e', '#fff1b8'],
      speed: 1.15,
      params: { dishSize: 1.75, petals: 8, glints: 26, pulseReach: 1.35, tilt: 0.35 },
    },
    scoutMini: {
      about: 'A small four-panel scout dish snaps open fast with only a modest signal ping.',
      colors: ['#7cffb2', '#1c5a44', '#eafff2'],
      speed: 1.3,
      params: { petals: 4, dishSize: 1.05, glints: 6, pulseReach: 0.75, hingeSpeed: 1.7 },
    },
    deepSpace: {
      about: 'A huge violet deep-space array unfolds slowly with no sparks and a broad signal pulse.',
      colors: ['#c08cff', '#2a1257', '#ffd6ff'],
      glow: 1.2,
      parts: { glints: { off: true } },
      params: { dishSize: 1.85, petals: 8, tilt: 0.75, glints: 0, pulseReach: 1.6, hingeSpeed: 0.65 },
    },
  },
  build(fx) {
    unfold(fx, false);
  },
  reduced(fx) {
    unfold(fx, true);
  },
});
