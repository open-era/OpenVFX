import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { aluminiumPanel, foldedCloth, polishGlint } from '../../shapes/light-fuselage-polish-glint.ts';

type Param =
  | 'strokeLength'
  | 'sheenGain'
  | 'clothDrag'
  | 'panelHeight'
  | 'clothSize'
  | 'glintScale'
  | 'passSpread'
  | 'polishFlecks';

const DURATION = 1.8;
const s = (sec: number): number => sec / DURATION;

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm`, the three buffing sheen passes illuminate smoothly without rapid cloth jerk or zoom punch,
 * while keeping every visual part and sound.
 */
function buildFuselagePolish(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const own = (part: string): boolean => fx.recoloured(part, true);

  const strokeLen = fx.p.strokeLength * k;
  const sheenGain = fx.p.sheenGain;
  const clothDrag = fx.p.clothDrag;
  const panelH = fx.p.panelHeight * k;
  const clothSz = fx.p.clothSize * k;
  const glintSz = fx.p.glintScale * k;
  const spread = fx.p.passSpread;

  // Per-play variation: subtle hangar panel tilt and initial buffing stroke direction.
  const panelTilt = fx.rand.range(-0.15, 0.15);
  const dirSign = fx.rand.sign();
  const cosT = Math.cos(panelTilt);
  const sinT = Math.sin(panelTilt);

  // Panel dimensions (internal half-extents 0.70 x 0.44 inside padded quad).
  const panelQuadW = Math.max(strokeLen * 0.82, 1.45 * k);
  const panelQuadH = panelH * 1.12;
  const archMax = 0.075 * panelQuadH;
  const halfStroke = Math.min(strokeLen * 0.43, panelQuadW * 0.56);
  const trackGap = Math.min(0.22 * panelH * spread, panelQuadH * 0.22);

  // Convert panel-local (lx, ly) with fuselage barrel arch into world coordinates.
  const onPanel = (lx: number, ly: number): Vec2 => {
    const xNorm = clamp01(Math.abs(lx) / Math.max(panelQuadW * 0.70, 0.2));
    const archY = archMax * (1 - xNorm * xNorm);
    const py = ly + archY;
    return [lx * cosT - py * sinT, lx * sinT + py * cosT];
  };

  // Three staggered parallel buffing strokes (upper -> middle -> lower), alternating smoothly left/right.
  const p1At = 0.10;
  const p2At = 0.40;
  const p3At = 0.70;
  const passMove = 0.30;
  // Higher clothDrag holds each bright trail longer before it fades beside the next stroke.
  const trailHold = lerp(0.52, 0.86, clamp01((clothDrag - 0.45) / 1.35));
  const passGlow = (t: number, start: number): number => {
    const u = clamp01((t - start) / passMove);
    const fadeOut = 1 - ease.in(clamp01((t - (start + passMove * 0.85)) / (trailHold * 0.95)));
    return ease.outCubic(u) * fadeOut;
  };

  // 1. Curved riveted aluminium aircraft fuselage panel.
  const panelDur = 1.60;
  const panelReveal = flat
    ? keys([0, 0.38], [0.08, 1], [0.84, 1], [0.90, 0.44], [0.91, 0], [1, 0])
    : keys([0, 0.24], [0.08, 1], [0.84, 1], [0.97, 0], [1, 0]);
  fx.shape(aluminiumPanel, {
    name: 'fuselagePanel',
    at: 0,
    dur: panelDur,
    size: [panelQuadW, panelQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.55], [0.08, 1], [0.82, 1], [0.97, 0], [1, 0]),
    glow: soft ? 0.25 * Math.min(1.4, 0.7 + 0.3 * sheenGain) : 0,
    p: {
      reveal: panelReveal,
      sheen: sheenGain,
      pass1: (u) => passGlow(u * panelDur, p1At),
      pass2: (u) => passGlow(u * panelDur, p2At),
      pass3: (u) => passGlow(u * panelDur, p3At),
      tilt: panelTilt,
    },
  });

  // 2. Three staggered thin bright sheen trails left beside each other as each pass glides over the skin.
  const trailColor: Role[] = own('sheenPasses')
    ? ['primary', 'accent', 'secondary']
    : soft
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary'];

  const addSheenPass = (ly: number, atTime: number, strokeDir: number): void => {
    const dur = Math.min(1.44 - atTime, 0.48 + 0.34 * clothDrag);
    const wPeak = (0.135 + 0.055 * sheenGain) * (0.82 + 0.18 * clothDrag) * (pixel ? 1.15 : 1);
    const reachDur = Math.min(0.62, passMove / Math.max(dur, 0.2));

    fx.ribbon({
      name: 'sheenPasses',
      at: atTime,
      dur,
      path: (sPos) => {
        const lx = lerp(-halfStroke, halfStroke, sPos) * strokeDir;
        return onPanel(lx, ly);
      },
      head: (u) => ease.inOut(clamp01(u / reachDur)),
      tail: (u) => ease.in(clamp01((u - reachDur * 0.45) / Math.max(0.18, 0.90 - reachDur * 0.45))),
      width: flat
        ? keys([0, wPeak * 0.6], [0.22, wPeak], [0.76, wPeak * 0.72], [0.87, 0], [1, 0])
        : keys([0, wPeak * 0.6], [0.22, wPeak], [0.74, wPeak * 0.68], [0.96, 0], [1, 0]),
      taper: (sPos) => 0.45 + 0.55 * Math.sin(sPos * Math.PI),
      color: trailColor,
      alpha: flat ? 1 : keys([0, 0.7], [0.2, Math.min(1, 0.78 + 0.16 * sheenGain)], [0.72, 0.65], [0.96, 0], [1, 0]),
      glow: soft ? 0.85 * Math.min(1.35, 0.65 + 0.35 * sheenGain) : 0,
      segments: 24,
    });
  };

  addSheenPass(trackGap, p1At, dirSign);
  addSheenPass(0, p2At, -dirSign);
  addSheenPass(-trackGap, p3At, dirSign);

  // 3. Folded cotton buffing cloth gliding smoothly across all 3 passes (Pass 1 -> step down -> Pass 2 -> step down -> Pass 3 -> lift).
  const clothDur = 1.18;
  const clothQuad = 0.74 * clothSz;
  const clothC0: Role = own('buffCloth') ? 'primary' : soft ? 'core' : 'accent';
  const clothPosAt = (t: number): Vec2 => {
    if (t < p2At) {
      const u = ease.inOut(clamp01((t - p1At) / passMove));
      const lx = lerp(-halfStroke, halfStroke, u) * dirSign;
      const enterLift = (1 - ease.outCubic(clamp01(t / 0.10))) * 0.24;
      const [wx, wy] = onPanel(lx, trackGap);
      return [wx, wy + enterLift];
    }
    if (t < p3At) {
      const u = ease.inOut(clamp01((t - p2At) / passMove));
      const stepY = lerp(trackGap, 0, ease.outCubic(clamp01((t - p2At) / 0.08)));
      const lx = lerp(halfStroke, -halfStroke, u) * dirSign;
      return onPanel(lx, stepY);
    }
    const u = ease.inOut(clamp01((t - p3At) / passMove));
    const stepY = lerp(0, -trackGap, ease.outCubic(clamp01((t - p3At) / 0.08)));
    const lx = lerp(-halfStroke, halfStroke, u) * dirSign;
    const exitLift = ease.inCubic(clamp01((t - (p3At + passMove)) / 0.18)) * 0.34;
    const [wx, wy] = onPanel(lx, stepY);
    return [wx, wy + exitLift];
  };

  fx.shape(foldedCloth, {
    name: 'buffCloth',
    at: 0.04,
    dur: clothDur,
    pos: (u) => clothPosAt(0.04 + u * clothDur),
    size: clothQuad,
    rot: (u) => {
      const t = 0.04 + u * clothDur;
      const rock = calm ? 0 : Math.sin(t * 10.0) * 0.05;
      return panelTilt + rock;
    },
    color: clothC0,
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.45], [0.08, 1], [0.82, 1], [0.96, 0], [1, 0]),
    glow: soft ? 0.34 : 0,
    p: {
      reveal: flat
        ? keys([0, 0.38], [0.09, 1], [0.82, 1], [0.89, 0.42], [0.90, 0], [1, 0])
        : keys([0, 0.28], [0.09, 1], [0.82, 1], [0.96, 0], [1, 0]),
      drag: calm ? 0.3 : clothDrag,
      dir: (u) => {
        const t = 0.04 + u * clothDur;
        return t >= p2At && t < p3At ? -dirSign : dirSign;
      },
    },
  });

  // 4. Three crisp four-point specular star glints flaring along the newly buffed metal tracks.
  const glintC0: Role = own('rivetGlints') ? 'primary' : 'core';
  const addGlint = (lxFrac: number, ly: number, atTime: number, dur: number, szMul: number): void => {
    const [gx, gy] = onPanel(halfStroke * lxFrac * dirSign, ly);
    const sz = 0.54 * glintSz * szMul * Math.min(1.3, 0.72 + 0.28 * sheenGain);
    fx.shape(polishGlint, {
      name: 'rivetGlints',
      at: atTime,
      dur,
      pos: [gx, gy],
      size: sz,
      color: glintC0,
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0.4], [0.22, 1], [0.70, 0.85], [0.96, 0], [1, 0]),
      glow: soft ? 0.92 : 0,
      p: {
        radius: flat
          ? keys([0, 0.22], [0.24, 0.64], [0.70, 0.56], [0.84, 0.26], [0.85, 0], [1, 0])
          : keys([0, 0.14], [0.24, 0.64], [0.72, 0.58], [0.96, 0], [1, 0]),
        width: 0.11,
        rot: calm ? panelTilt : ramp(panelTilt - 0.18, panelTilt + 0.18, ease.outCubic),
      },
    });
  };

  addGlint(0.42, trackGap, 0.32, 0.48, 0.92);
  addGlint(-0.36, 0, 0.62, 0.50, 1.0);
  addGlint(0.46, -trackGap, 0.92, 0.52, 1.15);

  // 5. Fine polishing compound flecks flicked off the buffing cloth edge, falling under real gravity.
  const fleckCount = fx.p.polishFlecks * fx.intensity;
  if (fleckCount >= 1) {
    const fleckColor: Role[] = own('polishFlecks')
      ? ['primary', 'accent', 'secondary']
      : soft
        ? ['core', 'accent', 'primary']
        : ['accent', 'primary', 'secondary'];
    const fleckSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.70, 0.58], [0.701, 0])
      : keys([0, 0.45], [0.16, 1], [0.70, 0.75], [1, 0]);

    const emitFlecks = (ly: number, atTime: number, xFrac: number, shareFrac: number): void => {
      const [ex, ey] = onPanel(halfStroke * xFrac * dirSign, ly);
      fx.sprites({
        name: 'polishFlecks',
        sprite: 'spark',
        at: atTime,
        emit: 0.10,
        count: Math.max(1, Math.round(fleckCount * shareFrac)),
        life: [0.26, 0.48],
        from: { shape: 'disc', r: 0.10, at: [ex, ey] },
        dir: Math.PI * 0.5,
        spread: calm ? 1.6 : 2.8,
        speed: calm ? [0.6, 1.3] : [1.1, 2.5],
        drag: 2.0,
        gravity: 6.0,
        size: pixel ? [0.055, 0.085] : [0.055, 0.095],
        aspect: pixel ? 1 : [1.5, 2.6],
        sizeOver: fleckSizeOver,
        color: fleckColor,
        alphaOver: flat ? fade(0, 0) : fall(0.45),
        glow: soft ? 0.78 : 0,
      });
    };

    emitFlecks(trackGap, 0.24, 0.25, 0.34);
    emitFlecks(0, 0.54, -0.20, 0.33);
    emitFlecks(-trackGap, 0.84, 0.30, 0.33);
  }

  // 6. Illuminated cotton lint & hangar dust motes lifting gently into the overhead lamp light (buoyant gravity).
  const lintCount = Math.max(6, Math.round((7 + 3 * (strokeLen / 2.55)) * fx.intensity));
  const lintSizeOver = flat
    ? keys([0, 0.48], [0.22, 1], [0.70, 0.58], [0.701, 0])
    : keys([0, 0.38], [0.24, 1], [0.72, 0.80], [1, 0]);
  fx.sprites({
    name: 'hangarLint',
    sprite: 'mote',
    at: 0.16,
    emit: 0.82,
    count: lintCount,
    life: [0.40, 0.62],
    from: { shape: 'line', from: onPanel(-halfStroke * 0.85, trackGap * 0.6), to: onPanel(halfStroke * 0.85, trackGap * 0.6) },
    dir: Math.PI * 0.5,
    spread: calm ? 0.75 : 1.35,
    speed: calm ? [0.3, 0.7] : [0.45, 1.1],
    drag: 2.0,
    gravity: -1.45,
    size: pixel ? [0.065, 0.095] : [0.065, 0.115],
    sizeOver: lintSizeOver,
    color: own('hangarLint') ? ['primary', 'secondary'] : ['primary', 'accent', 'secondary'],
    alphaOver: flat ? fade(0, 0) : fade(0.14, 0.42),
    glow: soft ? 0.55 : 0,
  });

  // Overhead hangar reflection light tied to fuselagePanel.
  fx.light({
    name: 'fuselagePanel',
    at: 0.04,
    dur: 1.54,
    color: 'primary',
    intensity: keys([0, 0.25], [s(0.32), 0.85], [s(0.96), 1.25 * Math.min(1.4, 0.7 + 0.3 * sheenGain)], [s(1.36), 0.7], [1, 0]),
    radius: 3.6,
  });

  if (!calm) {
    fx.feel({ at: 1.02, zoom: 0.018 });
  }

  // Hangar cloth-buffing & metallic glint cues.
  fx.sound('sweep', { at: 0.12, pitch: 1.05, volume: 0.42 });
  fx.sound('sweep', { at: 0.42, pitch: 1.15, volume: 0.40 });
  fx.sound('sweep', { at: 0.72, pitch: 1.25, volume: 0.38 });
  fx.sound('sparkle', { at: 0.96, pitch: 1.35, volume: 0.52 });
}

export default defineEffect({
  id: 'light.fuselage-polish-glint',
  title: 'Fuselage Polish Glint',
  category: 'light',
  kind: 'sweep',
  objects: ['fuselagePanel', 'buffCloth'],
  use: 'A folded cotton cloth buffs long even passes across a curved aluminium aircraft panel, leaving thin bright sheen trails and crisp metal glints; place it for craft polish, repair or gleaming upgrades.',
  find: {
    en: [
      'fuselage polish glint', 'aluminium panel', 'buffing cloth', 'aircraft sheen', 'metal polish',
      'hangar glint', 'rivet shine', 'chrome buff', 'polished metal', 'sheen pass',
    ],
    zh: ['机身抛光闪光', '铝板抛光', '飞机蒙皮光泽', '金属擦亮', '机库反光', '铆钉闪光'],
  },
  events: ['ui.ready', 'checkpoint', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.50,
  extentMax: 3.55,
  center: [0, 0],
  source: 'fuselage-polish-glint/fuselage-buffing-pass-sheen',
  params: {
    strokeLength: { default: 2.75, min: 1.65, max: 3.55, about: 'Length of each even buffing stroke across the curved fuselage panel, in units.' },
    sheenGain: { default: 1.0, min: 0.40, max: 1.80, about: 'Brightness and boldness of the polished sheen trails and specular glints.' },
    clothDrag: { default: 1.0, min: 0.45, max: 1.80, about: 'Weight and persistence of each pass: higher drag holds a wider, slower-fading wake.' },
    panelHeight: { default: 1.78, min: 1.15, max: 2.35, about: 'Vertical height of the curved riveted aluminium panel, in units.' },
    clothSize: { default: 1.0, min: 0.60, max: 1.55, about: 'Size of the folded cotton buffing cloth pad gliding over the skin.' },
    glintScale: { default: 1.0, min: 0.50, max: 1.75, about: 'Size of the four-point specular glints flaring along the newly buffed metal.' },
    passSpread: { default: 1.0, min: 0.55, max: 1.45, about: 'Vertical spacing between the three parallel buffing passes across the panel.' },
    polishFlecks: { default: 14, min: 0, max: 30, about: 'Number of fine compound flecks flicked off the buffing cloth; 0 for none.' },
  },
  variants: {
    chromeAirliner: {
      about: 'Mirror-bright bare silver aluminium with dazzling white-blue sheen trails and bold star glints.',
      colors: ['#cfe6ff', '#4b688a', '#7ce8ff', '#ffffff'],
      params: { sheenGain: 1.65, glintScale: 1.5, strokeLength: 3.2, polishFlecks: 22 },
    },
    hangarDusk: {
      about: 'Warm sunset amber hangar light glazing across a broad panel with slow, lingering buffing trails.',
      colors: ['#e8a85c', '#5e3d28', '#ffe380', '#fff7db'],
      speed: 0.82,
      params: { clothDrag: 1.65, panelHeight: 2.15, sheenGain: 1.35, passSpread: 1.25 },
    },
    quickTouchUp: {
      about: 'A compact brisk spot polish with short even passes and no loose compound flecks.',
      scale: 0.78,
      speed: 1.3,
      params: { strokeLength: 1.85, clothSize: 0.78, polishFlecks: 0 },
      parts: { polishFlecks: { off: true } },
    },
    woodPolish: {
      about: 'A soft cloth spreads a warm honey shine over wood in three overlapping strokes.',
      colors: ['#cb7333', '#884321', '#ffbb62', '#fff1c9'],
      speed: 0.74,
      glow: 0.68,
      params: {
        strokeLength: 3.1, clothDrag: 1.8, clothSize: 0.84, sheenGain: 1.65,
        panelHeight: 1.35, passSpread: 0.56, glintScale: 0.65, polishFlecks: 0,
      },
      parts: {
        fuselagePanel: { colors: ['#995126', '#68351d', '#ae6734'] },
        sheenPasses: { size: 1.35 },
        hangarLint: { off: true },
      },
    },
    cobaltPrototype: {
      about: 'Deep anodized blue-steel experimental fuselage buffed with crisp teal specular passes.',
      colors: ['#4287f5', '#173061', '#5cf2d6', '#e8fbff'],
      params: { sheenGain: 1.45, clothDrag: 0.65, glintScale: 1.35, strokeLength: 3.0 },
    },
    forgedIronLeaf: {
      about: 'Tiny cold white pinprick glints catch across a dark hammered iron plate with only a faint sheen.',
      colors: ['#575b5e', '#1b1d20', '#9aa3a9', '#fff3de'],
      gravity: 0,
      params: {
        strokeLength: 1.95, sheenGain: 0.4, clothDrag: 0.5, panelHeight: 1.35,
        clothSize: 0.6, glintScale: 0.5, passSpread: 1.4, polishFlecks: 30,
      },
      parts: {
        fuselagePanel: { colors: ['#3a3e42', '#15171a', '#5c646b'], brightness: 0.85 },
        buffCloth: { off: true },
        hangarLint: { off: true },
        sheenPasses: { size: 0.45, opacity: 0.6 },
        rivetGlints: { size: 0.62, brightness: 1.25 },
        polishFlecks: { size: 0.46, density: 2.0, brightness: 1.2, colors: ['#fff7e6', '#cfe2ee', '#8c98a1'] },
      },
    },
    embossedRelief: {
      about: 'Bright buffing streaks catch on the raised rivets and seams of a dark, patinated bronze relief plate.',
      colors: ['#7a5724', '#140d07', '#ffe08a', '#fffbe8'],
      speed: 0.92,
      glow: 0.62,
      params: {
        strokeLength: 3.3, sheenGain: 1.7, clothDrag: 0.72, panelHeight: 1.95,
        clothSize: 0.78, glintScale: 1.25, passSpread: 1.15, polishFlecks: 20,
      },
      parts: {
        fuselagePanel: { colors: ['#6a4718', '#100b05', '#edc46e'], brightness: 0.95 },
        sheenPasses: { size: 0.6, opacity: 1, brightness: 1.45, colors: ['#fff3c4', '#fffbe8', '#f7c96a'] },
        buffCloth: { colors: ['#6a5738', '#2e2416', '#cdb488'], size: 0.85 },
        rivetGlints: { colors: ['#fffbe8', '#ffe08a', '#ffca55'], size: 1.15, brightness: 1.35 },
        polishFlecks: { size: 0.6, density: 1.6, colors: ['#fff3c4', '#fffbe8', '#c49a4a'] },
        hangarLint: { colors: ['#ffe9a8', '#c49a4a'], density: 0.55 },
      },
    },
  },
  build(fx) {
    buildFuselagePolish(fx, false);
  },
  reduced(fx) {
    buildFuselagePolish(fx, true);
  },
});
