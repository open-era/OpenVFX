import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { draftingNib, gorePetal, goreTemplate } from '../../shapes/trail-globe-gore-gluing.ts';

const HALF_PI = Math.PI * 0.5;
const TAU = Math.PI * 2;
const DUST_PIECES = 8;

type Params =
  | 'traceSpeed'
  | 'pencilWeight'
  | 'goreTaper'
  | 'goreLength'
  | 'goreWidth'
  | 'stencilLift'
  | 'dustCount'
  | 'gridLines';

function compose(fx: Fx<Params>, calm: boolean): void {
  const { traceSpeed, pencilWeight, goreTaper, goreLength, goreWidth, stencilLift, dustCount, gridLines } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Shared timing anchored to duration = 1.6 s so every part finishes cleanly before the end even at min traceSpeed.
  const endAt = fx.duration - 0.14;
  const tTrace0 = 0.14;
  const traceDur = 0.56 / traceSpeed;
  const tClose = tTrace0 + traceDur;
  const tLift0 = tClose + 0.015;
  const tLiftEnd = Math.min(endAt - 0.1, tLift0 + (calm ? 0.32 : 0.36));

  // Exact parametric gore perimeter: s = 0 at north pole, 0.25 right equator, 0.5 south pole, 0.75 left equator, 1 north pole.
  const gorePoint = (s: number, pad = 0): Vec2 => {
    const wrapped = ((s % 1) + 1) % 1;
    const right = wrapped <= 0.5;
    const t = right ? wrapped * 2 : (wrapped - 0.5) * 2;
    const ny = right ? 1 - 2 * t : -1 + 2 * t;
    const cs = Math.max(0, Math.cos(ny * HALF_PI));
    const side = right ? 1 : -1;
    const x = side * (goreWidth + pad) * (cs > 1e-5 ? cs ** goreTaper : 0);
    const y = ny * (goreLength + pad * 0.65);
    return [x, y];
  };

  // Smooth 360-degree outward angle for the drafting pencil barrel so it stays outside the brass template with no jump.
  const nibAngle = (s: number): number => {
    const theta = s * TAU;
    return Math.atan2(Math.cos(theta), Math.sin(theta)) - 0.24;
  };

  // Quad framing for both gore shapes (rx, ry in normalized uv coordinates so the SDF matches gorePoint exactly).
  const padX = Math.max(0.22, pencilWeight * 1.4);
  const padY = Math.max(0.24, pencilWeight * 1.4);
  const quadW = goreWidth + padX;
  const quadH = goreLength + padY;
  const rx = goreWidth / quadW;
  const ry = goreLength / quadH;
  const rimUv = Math.max(0.032, (pencilWeight * 0.62) / quadH);

  // Spatial layout on the upright drafting board (right, height, depth toward the viewer).
  // The printed paper lies at z = 0, the solid brass stencil floats just in front of it, and the pencil rides its face.
  // The board stands above the floor plane y = 0: raised clear of the tallest gore top (goreLength max 2.1).
  const baseY = 2.25;
  const PLATE_D = 0.105;
  const PLATE_Z = 0.058;
  const zPlateFront = PLATE_Z + PLATE_D * 0.5;
  const zFace = zPlateFront + 0.006;
  const zPetal = 0.002;
  const zLineFront = zFace + 0.008;
  const zLinePaper = zPetal + 0.010;
  const zDust = zLineFront + 0.004;
  const liftDur = Math.max(0.01, tLiftEnd - tLift0);
  const liftDrag = 5;
  // Exponential ease-out shared by the solid plate and its drawn face so both stay locked in space.
  const liftFrac = (lu: number): number => {
    const k = clamp01(lu);
    return (1 - Math.exp(-liftDrag * k * liftDur)) / Math.max(1e-4, 1 - Math.exp(-liftDrag * liftDur));
  };
  const zAt = (t: number): number => {
    if (t <= tLift0) return zLineFront;
    const k = ease.inOut(clamp01((t - tLift0) / Math.max(0.01, liftDur * 0.9)));
    return lerp(zLineFront, zLinePaper, k);
  };

  // 1. Revealed tapered paper gore petal (sits beneath the template; uncovered cleanly as the brass stencil lifts away).
  const petalStart = Math.max(tTrace0 + 0.12, tClose - 0.04);
  const petalDur = Math.max(0.32, endAt - petalStart);
  const petalScale = flat
    ? keys([0, 0.94], [0.1, 1], [0.76, 1], [0.88, 0.48], [0.885, 0], [1, 0])
    : keys([0, 0.95], [0.14, 1], [0.82, 1], [1, 0.92]);
  const petalAlpha = flat ? fade(0.04, 0) : fade(0.1, 0.32);
  fx.shape(gorePetal, {
    name: 'petalReveal',
    at: petalStart,
    dur: petalDur,
    pos: [0, baseY, zPetal],
    facing: 'upright',
    size: [(u) => quadW * petalScale(u), (u) => quadH * petalScale(u)],
    color: 'primary',
    color2: 'accent',
    color3: hot('petalReveal'),
    alpha: petalAlpha,
    glow: soft ? 0.52 : 0,
    p: {
      rx,
      ry,
      taper: goreTaper,
      border: rimUv * 1.05,
      grids: gridLines,
      gleam: ramp(1.3, -1.35, ease.outCubic),
      fillAmt: soft ? 0.76 : 1,
    },
  });
  fx.light({
    name: 'petalReveal',
    at: tClose,
    dur: Math.max(0.28, endAt - tClose),
    color: 'accent',
    intensity: keys([0, 0], [0.18, 1.05 * fx.intensity], [0.65, 0.55 * fx.intensity], [1, 0]),
    radius: Math.max(goreLength, goreWidth) * 1.8,
  });

  // 2. Brass globe-gore stencil plate: a solid extruded brass gore stood in front of the sheet, settles onto it,
  // holds steady while traced, then lifts off in space (and shrinks and fades) to reveal the petal behind.
  const uSettle = clamp01(0.14 / tLiftEnd);
  const uLift0 = clamp01(tLift0 / tLiftEnd);
  const liftDistX = 0.42 * stencilLift;
  const liftDistY = stencilLift;
  const templateLiftProgress = (u: number): number => {
    if (calm || u <= uLift0) return 0;
    return liftFrac((u - uLift0) / Math.max(0.01, 1 - uLift0));
  };
  const templateLiftX = (u: number): number => liftDistX * templateLiftProgress(u);
  const templateLiftY = (u: number): number => liftDistY * templateLiftProgress(u);
  const templateScale = (u: number): number => {
    if (u < uSettle) return calm ? 1 : lerp(1.06, 1, ease.outCubic(u / Math.max(0.01, uSettle)));
    if (u <= uLift0) return 1;
    const lu = clamp01((u - uLift0) / Math.max(0.01, 1 - uLift0));
    if (flat) {
      if (lu < 0.32) return 1;
      const k = 1 - ((lu - 0.32) / 0.46) * 0.54;
      return k < 0.48 ? 0 : k;
    }
    return lerp(1, 0.62, ease.in(lu));
  };
  const templateAlpha = (u: number): number => {
    if (flat) return u < 0.92 ? 1 : 0;
    if (u < uSettle * 0.5) return clamp01(u / Math.max(0.01, uSettle * 0.5));
    if (u <= uLift0) return 1;
    const lu = clamp01((u - uLift0) / Math.max(0.01, 1 - uLift0));
    return clamp01(1 - ease.in(lu));
  };
  const templateSheen = (u: number): number => {
    if (u < uSettle) return lerp(-1.2, 1.1, u / Math.max(0.01, uSettle));
    if (u <= uLift0) return lerp(-1.4, -1.2, (u - uSettle) / Math.max(0.01, uLift0 - uSettle));
    const lu = clamp01((u - uLift0) / Math.max(0.01, 1 - uLift0));
    return lerp(-1.1, 1.35, lu);
  };

  // Solid stencil halves: a real extruded brass gore with an eyelet bore that matches the face cutout exactly.
  const eyeR = Math.min(goreWidth * 0.24, goreLength * 0.12) * 0.98;
  const halfOutline = (): Vec2[] => {
    const pts: Vec2[] = [];
    const edgeSteps = 22;
    for (let i = 0; i <= edgeSteps; i += 1) {
      const s = 0.25 * (1 - Math.cos((Math.PI * i) / edgeSteps));
      pts.push(gorePoint(s));
    }
    const arcSteps = 8;
    for (let j = 0; j <= arcSteps; j += 1) {
      if (j === 0) pts.push([0, -eyeR]);
      else if (j === arcSteps) pts.push([0, eyeR]);
      else {
        const a = -HALF_PI + (Math.PI * j) / arcSteps;
        pts.push([Math.cos(a) * eyeR, Math.sin(a) * eyeR]);
      }
    }
    return pts;
  };
  const goreHalf = halfOutline();
  const goreHalfMirror: Vec2[] = goreHalf.map(([x, y]): Vec2 => [-x, y]);
  const travelDur = Math.max(1e-4, (1 - Math.exp(-liftDrag * liftDur)) / liftDrag);
  const plateSpeed = liftDistX / travelDur;
  const plateLift = liftDistY / travelDur;

  const platePhase = (outline: readonly Vec2[], liftPhase: boolean): void => {
    fx.mesh({
      name: 'template',
      at: liftPhase ? tLift0 : 0,
      dur: liftPhase ? liftDur : tLift0,
      geometry: { kind: 'extrude', outline, depth: PLATE_D },
      pos: [0, -PLATE_Z, baseY],
      size: liftPhase
        ? (u: number): number => templateScale(uLift0 + u * (1 - uLift0))
        : (u: number): number => templateScale(u * uLift0),
      count: 1,
      variation: 0,
      rot: 0,
      speed: liftPhase && !calm ? plateSpeed : 0,
      lift: liftPhase && !calm ? plateLift : 0,
      drag: liftPhase ? liftDrag : 0,
      gravity: 0,
      color: 'primary',
      color2: 'secondary',
      color3: hot('template'),
      rim: 0.55,
      emissive: flat ? 0.06 : 0.22,
      alpha: liftPhase
        ? (u: number): number => templateAlpha(uLift0 + u * (1 - uLift0))
        : (u: number): number => (u >= 0.999 ? 0 : templateAlpha(u * uLift0)),
      fallback: 'none',
    });
  };
  platePhase(goreHalf, false);
  platePhase(goreHalfMirror, false);
  platePhase(goreHalf, true);
  platePhase(goreHalfMirror, true);

  fx.shape(goreTemplate, {
    name: 'template',
    at: 0,
    dur: tLiftEnd,
    pos: (u) => [templateLiftX(u), baseY + templateLiftY(u), zFace],
    facing: 'upright',
    size: [(u) => quadW * templateScale(u), (u) => quadH * templateScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: hot('template'),
    alpha: templateAlpha,
    glow: soft ? 0.38 : 0,
    p: {
      rx,
      ry,
      taper: goreTaper,
      rim: rimUv * 1.18,
      grids: gridLines,
      sheen: templateSheen,
      lift: (u) => (u <= uLift0 ? 0 : clamp01((u - uLift0) / Math.max(0.01, 1 - uLift0))),
    },
  });

  // 3. Traced graphite perimeter line running smoothly along the template's curved edge and remaining to frame the petal.
  const lineDur = Math.max(0.4, endAt - tTrace0);
  const uLineClose = clamp01(traceDur / lineDur);
  const traceHead = (u: number): number => ease.inOut(clamp01(u / Math.max(0.01, uLineClose)));
  const lineW = pencilWeight * (pixel ? 1.02 : 1.15);
  const lineWidthCurve = flat
    ? keys([0, lineW], [0.76, lineW], [0.87, lineW * 0.45], [0.875, 0], [1, 0])
    : keys([0, lineW], [0.76, lineW], [0.95, 0], [1, 0]);
  const edgePad = pencilWeight * 0.68;

  fx.ribbon({
    name: 'traceLine',
    at: tTrace0,
    dur: lineDur,
    path: (s, u) => {
      const p = gorePoint(s, edgePad);
      return [p[0], baseY + p[1], zAt(tTrace0 + u * lineDur)];
    },
    head: traceHead,
    tail: 0,
    width: lineWidthCurve,
    taper: (s) => 0.78 + 0.22 * Math.sin(s * Math.PI),
    color: soft ? ['secondary', 'primary', 'primary'] : 'primary',
    alpha: flat ? 1 : fall(0.74),
    glow: soft ? 0.62 : 0,
    segments: 48,
  });

  // Bright leading graphite contact streak riding directly behind the moving nib during the pass.
  const leadDur = traceDur + 0.08;
  const uLeadClose = clamp01(traceDur / leadDur);
  const leadHead = (u: number): number => ease.inOut(clamp01(u / Math.max(0.01, uLeadClose)));
  const leadTail = (u: number): number => Math.max(0, leadHead(u) - (calm ? 0.14 : 0.22));
  fx.ribbon({
    name: 'traceLine',
    at: tTrace0,
    dur: leadDur,
    path: (s, u) => {
      const p = gorePoint(s, edgePad);
      return [p[0], baseY + p[1], zAt(tTrace0 + u * leadDur)];
    },
    head: leadHead,
    tail: leadTail,
    width: keys([0, lineW * 0.92], [0.8, lineW * 0.92], [0.96, 0], [1, 0]),
    color: own('traceLine') ? ['primary', 'primary'] : ['primary', 'core'],
    alpha: flat ? 1 : fall(0.7),
    glow: soft ? 0.95 : 0,
    segments: 36,
  });

  // 4. Drafting pencil nib locked to the exact curved perimeter, gliding smoothly around the brass edge.
  const nibDur = traceDur + 0.08;
  const nibSizeBase = Math.max(0.42, Math.min(0.82, 0.44 + pencilWeight * 1.65));
  const nibScale = (u: number): number => {
    const enter = clamp01(u / 0.1);
    const exit = u < 0.84 ? 1 : clamp01((1 - u) / 0.16);
    const s = nibSizeBase * Math.min(enter, exit);
    return flat && s < nibSizeBase * 0.42 ? 0 : s;
  };
  fx.shape(draftingNib, {
    name: 'pencilTip',
    at: tTrace0,
    dur: nibDur,
    pos: (u) => {
      const p = gorePoint(leadHead(u), edgePad);
      return [p[0], baseY + p[1], zAt(tTrace0 + u * nibDur) + 0.012];
    },
    facing: 'upright',
    rot: (u) => nibAngle(leadHead(u)),
    size: nibScale,
    color: hot('pencilTip'),
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0.2], [0.1, 1], [0.85, 1], [1, 0]),
    glow: soft ? 0.72 : 0,
    p: {
      tipGlow: 0.16 + pencilWeight * 0.55,
      weight: 0.18 + pencilWeight * 0.34,
    },
  });

  // 5. Fine graphite crumbs and paper dust shed along the traced edge with real gravity so forces & floor reach them.
  const totalDust = Math.round(dustCount * fx.intensity * (calm ? 0.45 : 1));
  if (totalDust > 0) {
    const share = (i: number): number =>
      Math.round((totalDust * (i + 1)) / DUST_PIECES) - Math.round((totalDust * i) / DUST_PIECES);
    const dustSizeCurve = flat
      ? keys([0, 0.72], [0.2, 1], [0.7, 0.56], [0.705, 0])
      : keys([0, 0.55], [0.18, 1], [0.75, 0.62], [1, 0]);

    for (let i = 0; i < DUST_PIECES; i += 1) {
      const n = share(i);
      if (n > 0) {
        const s0 = i / DUST_PIECES;
        const s1 = (i + 1) / DUST_PIECES;
        const pieceAt = tTrace0 + s0 * traceDur;
        const pieceEmit = Math.max(0.02, (s1 - s0) * traceDur);
        const maxLife = Math.max(0.14, endAt - pieceAt - pieceEmit);
        const p0r = gorePoint(s0, edgePad);
        const p1r = gorePoint(s1, edgePad);
        const p0: Vec2 = [p0r[0], baseY + p0r[1]];
        const p1: Vec2 = [p1r[0], baseY + p1r[1]];
        const outDir = nibAngle((s0 + s1) * 0.5);

        fx.sprites({
          name: 'graphiteDust',
          sprite: i % 2 === 0 ? 'mote' : 'shard',
          count: n,
          at: pieceAt,
          emit: pieceEmit,
          life: [Math.min(0.28, maxLife * 0.68), Math.min(0.46, maxLife)],
          from: { shape: 'line', from: p0, to: p1 },
          dir: outDir,
          spread: calm ? 0.55 : 1.35,
          speed: calm ? [0.2, 0.5] : [0.45, 1.3],
          gravity: calm ? 1.8 : 4.2,
          drag: 1.5,
          depthOffset: (p) => zDust + (p.r[3] - 0.5) * 0.26 * p.u,
          size: pixel ? [0.065, 0.095] : [0.07, 0.12],
          sizeOver: dustSizeCurve,
          rot: pixel ? 0 : [0, TAU],
          spin: pixel ? 0 : [-4, 4],
          color: i % 3 === 0 ? ['accent', 'secondary'] : [hot('graphiteDust'), 'secondary'],
          alphaOver: flat ? fade(0, 0) : fall(0.35),
          glow: soft ? 0.68 : 0,
        });
      }
    }
  }

  // 6. Crisp closure seal glint & star burst right at the north pole where the pencil line closes the loop.
  const closeDur = Math.min(0.36, Math.max(0.22, endAt - tClose));
  const polePos: Vec2 = [0, baseY + goreLength + edgePad * 0.65];
  const zGlint = zAt(tClose) + 0.02;
  const glintSize = 0.38 + pencilWeight * 1.4;
  fx.shape(burst, {
    name: 'closureGlint',
    at: tClose - 0.015,
    dur: closeDur,
    pos: [polePos[0], polePos[1], zGlint],
    size: flat
      ? keys([0, glintSize * 0.25], [0.22, glintSize], [0.7, glintSize * 0.5], [0.72, 0])
      : ramp(glintSize * 0.2, glintSize * 1.05, ease.outCubic),
    rot: calm ? 0 : ramp(0, 0.45, ease.out),
    color: 'accent',
    color2: hot('closureGlint'),
    alpha: flat ? 1 : fade(0.06, 0.52),
    glow: soft ? 0.95 : 0,
    p: { radius: 0.9, spikes: 6, sharp: 2.1, inner: 0.22, jitter: 0.15 },
  });
  fx.shape(flat ? solidRing : ring, {
    name: 'closureGlint',
    at: tClose,
    dur: closeDur * 0.85,
    pos: [polePos[0], polePos[1], zGlint],
    size: glintSize * 1.25,
    color: 'accent',
    color2: hot('closureGlint'),
    alpha: flat ? 1 : fall(0.25),
    glow: soft ? 0.8 : 0,
    p: {
      radius: ramp(0.18, 0.88, ease.outCubic),
      width: flat ? ramp(0.22, 0) : ramp(0.2, 0.03),
    },
  });

  // Timed workshop sounds and gentle tactile feel.
  fx.sound('pop', { at: 0.04, pitch: 0.74, volume: 0.45 });
  fx.sound('sweep', { at: tTrace0, pitch: 1.05 * Math.min(1.5, traceSpeed), volume: 0.55 });
  fx.sound('sparkle', { at: tClose, pitch: 1.28, volume: 0.62 });
  fx.sound('rise', { at: tLift0, pitch: 1.04, volume: 0.5 });

  if (!calm) {
    fx.feel({ at: 0.1, shake: 0.04 });
    fx.feel({ at: tClose, shake: 0.05, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'trail.globe-gore-gluing',
  title: 'Globe Gore Gluing',
  category: 'trail',
  kind: 'trace',
  objects: ['petalReveal', 'template', 'pencilTip'],
  use: 'A brass globe-gore stencil settles onto a sheet, a drafting pencil traces its curved petal edge in one smooth pass, and the template lifts to reveal the tapered gore.',
  find: {
    en: ['globe gore', 'stencil trace', 'brass template', 'pencil outline', 'cartography', 'tapered petal', 'drafting trail', 'map gore'],
    zh: ['地球仪分片', '黄铜模板描边', '铅笔轨迹', '制图模板', '花瓣轮廓'],
  },
  events: ['ui.select', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: 1.6,
  extent: 2.25,
  center: [0, 2.25],
  extentMax: 3.7,
  elemental: true,
  params: {
    traceSpeed: {
      default: 1,
      min: 0.6,
      max: 1.8,
      about: 'How fast the pencil runs around the brass template; higher values close the loop sooner for a longer petal reveal.',
    },
    pencilWeight: {
      default: 0.095,
      min: 0.045,
      max: 0.2,
      about: 'Thickness of the traced pencil track in units; heavier weight draws a bolder outline and larger nib contact.',
    },
    goreTaper: {
      default: 1.35,
      min: 0.65,
      max: 1.95,
      about: 'How sharply the globe gore narrows toward its poles; lower values make a fuller oval, higher values a pointed petal.',
    },
    goreLength: {
      default: 1.35,
      min: 0.95,
      max: 2.1,
      about: 'Half-length of the globe gore from equator to pole in units.',
    },
    goreWidth: {
      default: 0.66,
      min: 0.4,
      max: 1.05,
      about: 'Half-width of the globe gore at its equator in units.',
    },
    stencilLift: {
      default: 0.75,
      min: 0.25,
      max: 1.4,
      about: 'How high the brass template lifts upward after the traced line closes, in units.',
    },
    dustCount: {
      default: 18,
      min: 0,
      max: 44,
      about: 'Fine graphite and paper crumbs shed along the traced curved edge; 0 for none.',
    },
    gridLines: {
      default: 5,
      min: 2,
      max: 9,
      about: 'Number of printed latitude parallels revealed across the tapered paper gore.',
    },
  },
  variants: {
    blueprint: {
      about: 'A crisp cyan cartographic blueprint pass with fine pencil weight, sharper taper and dense latitude parallels.',
      colors: ['#4be3ff', '#1c63ff', '#e8fbff'],
      params: { pencilWeight: 0.06, goreTaper: 1.75, gridLines: 8, dustCount: 10 },
    },
    charcoal: {
      about: 'A slow, heavy drafting pass with a bold charcoal track, generous falling crumbs and a broad tapered gore.',
      colors: ['#d4a359', '#6e5642', '#fff0c2'],
      speed: 0.78,
      params: { pencilWeight: 0.17, dustCount: 38, goreTaper: 1.0, goreWidth: 0.78 },
    },
    miniLune: {
      about: 'A compact, brisk pocket-globe gore trace with a tight lift and no loose dust, suited to small UI or prop cues.',
      scale: 0.75,
      speed: 1.45,
      params: { goreLength: 0.95, goreWidth: 0.44, stencilLift: 0.45, traceSpeed: 1.45 },
      parts: { graphiteDust: { off: true } },
    },
    royalGilt: {
      about: 'A ceremonial gilded celestial gore with wide proportions, tall stencil lift and luminous gold-and-violet palette.',
      colors: ['#ffd24c', '#9d38ff', '#fff7cc'],
      params: { goreLength: 1.75, goreWidth: 0.9, goreTaper: 1.15, stencilLift: 1.15, gridLines: 7 },
    },
    graphiteSketch: {
      about: 'A pencil draws a fine curved loop, shedding flecks of graphite dust along the line.',
      colors: ['#64666c', '#474950', '#d9b582'],
      glow: 0,
      params: { pencilWeight: 0.078, traceSpeed: 0.65, goreTaper: 0.75, goreWidth: 0.86, dustCount: 42 },
      parts: {
        template: { off: true },
        petalReveal: { off: true },
        closureGlint: { off: true },
        pencilTip: { colors: ['#87837c', '#504f51', '#edb45c'], size: 0.95 },
        traceLine: { colors: ['#85868b', '#64656a', '#57585e'] },
        graphiteDust: { colors: ['#a0a1a5', '#626369', '#818288'], size: 1.4 },
      },
    },
    ghostTrace: {
      about: 'A spectral violet-and-mint outline trace without the brass stencil plate, revealing the luminous gore petal directly.',
      colors: ['#9b7bff', '#38e8b5', '#eef6ff'],
      opacity: 0.92,
      parts: { template: { off: true } },
      params: { pencilWeight: 0.13, goreTaper: 1.85, dustCount: 24 },
    },
    stoneStencil: {
      about: 'A dark iron gore stencil settles and lifts away to expose a carved grey stone slab, shedding only stone grit along its curved edge.',
      colors: ['#5d574e', '#4a463f', '#b3aa98'],
      glow: 0,
      params: { goreTaper: 1.05, goreWidth: 0.84, goreLength: 1.45, stencilLift: 1.05, gridLines: 2, dustCount: 40, traceSpeed: 1.2 },
      parts: {
        template: { colors: ['#9aa7b4', '#333b43', '#dfe9f2'] },
        pencilTip: { off: true },
        traceLine: { off: true },
        graphiteDust: { colors: ['#d4cdbd', '#857d6c', '#efe8d8'], size: 1.4 },
        closureGlint: { colors: ['#e9e0cb', '#a89f8d', '#ffffff'] },
      },
    },
  },
  source: 'globe-gore-gluing/paper-gore-template-tracing',
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
