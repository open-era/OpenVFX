import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { BEAM_LAYOUT, beamCast, beamClimber, beamPool, rungHeights } from '../../shapes/steel-beam-climb.ts';

type Params = 'height' | 'rungs' | 'climbers' | 'build' | 'climb' | 'climbTime' | 'sway' | 'length' | 'lightAngle' | 'count';
type Solid = Exclude<MeshSpec['geometry'], string>;

const L = BEAM_LAYOUT;
const DUR = 3.6;
const STEP_LIFE: readonly [number, number] = [0.55, 1.0];
const SWEEP_NORMAL = 0.1;
const SWEEP_CALM = 0.015;

interface Prism { corners: Vec2[]; yf: number; yb: number }

// Real solid geometry of the steel framework: every member is a closed prism in the local right / away / up
// axes, extruded across the scene, so the frame turns and shows its depth in the lit floor view.
function prismGeometry(prisms: Prism[]): Extract<Solid, { kind: 'custom' }> {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const { corners: raw, yf, yb } of prisms) {
    let area = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const a = raw[i]!;
      const b = raw[(i + 1) % raw.length]!;
      area += a[0] * b[1] - b[0] * a[1];
    }
    const corners = area >= 0 ? raw : raw.slice().reverse();
    const push = (x: number, y: number, z: number): number => {
      positions.push(x, y, z);
      return positions.length / 3 - 1;
    };
    const f = corners.map(([x, z]) => push(x, yf, z));
    const b = corners.map(([x, z]) => push(x, yb, z));
    for (let i = 1; i < corners.length - 1; i += 1) {
      indices.push(f[0]!, f[i]!, f[i + 1]!);
      indices.push(b[0]!, b[i + 1]!, b[i]!);
    }
    for (let i = 0; i < corners.length; i += 1) {
      const j = (i + 1) % corners.length;
      indices.push(f[i]!, b[j]!, f[j]!, f[i]!, b[i]!, b[j]!);
    }
  }
  return { kind: 'custom', positions, indices };
}

function boxCorners(cx: number, cz: number, hx: number, hz: number): Vec2[] {
  return [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
}

function braceCorners(a: Vec2, b: Vec2): Vec2[] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * L.braceHalf;
  const nz = (dx / len) * L.braceHalf;
  return [[a[0] + nx, a[1] + nz], [a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz]];
}

function makeFrame(count: number): { uprights: Extract<Solid, { kind: 'custom' }>; rungs: Extract<Solid, { kind: 'custom' }> } {
  const uprights: Prism[] = [];
  const rungs: Prism[] = [];
  for (const sx of [-1, 1]) {
    uprights.push({ corners: boxCorners(sx * L.postX, 0.5, L.postHalf, 0.5), yf: -L.postDepth, yb: L.postDepth });
    uprights.push({ corners: boxCorners(sx * L.postX, L.baseHalfH, L.baseHalfW, L.baseHalfH), yf: -L.baseDepth, yb: L.baseDepth });
  }
  // Cross braces set behind the rungs, reaching across the frame.
  uprights.push({
    corners: braceCorners([-L.braceStartX, L.braceLow], [-L.braceEndX, L.braceHigh]),
    yf: L.braceBack - L.braceDepth, yb: L.braceBack + L.braceDepth,
  });
  uprights.push({
    corners: braceCorners([L.braceStartX, L.braceLow], [L.braceEndX, L.braceHigh]),
    yf: L.braceBack - L.braceDepth, yb: L.braceBack + L.braceDepth,
  });
  for (const y of rungHeights(count)) rungs.push({ corners: boxCorners(0, y, L.rungHalfW, L.rungHalfT), yf: -L.rungDepth, yb: L.rungDepth });
  rungs.push({ corners: boxCorners(0, L.girderY, L.girderHalfW, L.girderHalfT), yf: -L.girderDepth, yb: L.girderDepth });
  return { uprights: prismGeometry(uprights), rungs: prismGeometry(rungs) };
}

const FRAMES = [3, 4, 5, 6, 7].map(makeFrame);

function climb(fx: Fx<Params>, calm: boolean): void {
  const { height, rungs, climbers, build, climb: climbShare, climbTime, sway, length, lightAngle, count } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const rungCount = Math.max(L.rungMin, Math.min(L.rungMax, Math.round(rungs)));
  const frame = FRAMES[rungCount - L.rungMin]!;
  const two = Math.round(climbers) > 1;
  const sWorld = 1.32 * build * k;
  const rungSpacing = (H * (L.rungTop - L.rungBottom)) / Math.max(1, rungCount - 1);
  const stepQ = Math.max(0.2, Math.min(0.38, rungSpacing / sWorld));
  const stepWorld = stepQ * sWorld;
  const hipLow = L.rungBottom * H + 0.44 * sWorld;
  const hipMax = Math.max(hipLow + 0.3 * sWorld, 0.985 * H - 0.7 * sWorld);
  const hipEnd = hipLow + (hipMax - hipLow) * climbShare;
  const strideEnd = Math.max(0.6, (hipEnd - hipLow) / stepWorld);
  const poseSway = sway * (calm ? 0.35 : 1);
  const open = keys([0, 0], [0.03, 0.68], [0.085, 1], [0.895, 1], [0.945, 0.5], [0.985, 0], [1, 0]);
  const progress = (u: number): number => calm
    ? 0.12 + 0.55 * ease.inOut(clamp01((u - 0.09) / 0.76))
    : ease.inOut(clamp01((u - 0.085) / Math.max(0.05, climbTime)));
  const strideAt = (u: number): number => strideEnd * progress(u);
  const hipAt = (u: number): number => hipLow + strideAt(u) * stepWorld;
  const sweepAmp = calm ? SWEEP_CALM : SWEEP_NORMAL;
  const laneAmb = two ? 0.23 * k : 0;
  const zFront = 0.05 * H + 0.09;
  // Each play catches the light at a slightly different angle, so repeated casts never stamp the same shadow.
  const ang = lightAngle + fx.rand.range(-0.06, 0.06);
  // Cast shadow bounds on the floor: the frame and the climbing figures, projected along the light.
  const swing = sweepAmp * 0.5;
  const cosMax = Math.cos(Math.max(0.05, ang - swing));
  const sinMax = Math.sin(Math.max(0.05, ang + swing));
  const latReach = Math.max(0.44 * H, (two ? laneAmb : 0) + 0.32 * sWorld) + 0.06;
  const xMin = -latReach;
  const xMax = latReach + H * length * cosMax;
  const yMax = H * length * sinMax;
  const originX = (xMin + xMax) / 2;
  const originY = yMax / 2;
  const sx = (xMax - xMin) / 2 * 1.04 + 0.06;
  const sy = yMax / 2 * 1.04 + 0.08;

  // Pool of low light on the floor beneath the frame, reaching out along the shadow.
  const axE = H * 1.0;
  const ayE = H * 0.52;
  const poolSx = Math.hypot(axE * Math.cos(ang), ayE * Math.sin(ang));
  const poolSy = Math.hypot(axE * Math.sin(ang), ayE * Math.cos(ang));
  fx.shape(beamPool, {
    name: 'sunlight', space: 'ground', pos: [Math.cos(ang) * H * 0.5, Math.sin(ang) * H * 0.5],
    size: [u => poolSx * open(u), u => poolSy * open(u)],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0, alpha: 0.64,
    p: { ax: (u: number) => axE * open(u), ay: (u: number) => ayE * open(u), angle: ang, soft: 0.32 },
  });
  // Raking cast shadow on the floor: the same steel frame and climbing figures, projected along the light.
  fx.shape(beamCast, {
    name: 'shadow', space: 'ground', pos: [originX, originY], size: [sx, sy],
    alpha: keys([0, 1], [0.895, 1], [0.985, 0], [1, 0]),
    color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      height: H, rungs: rungCount, length, angle: ang,
      sweep: (u: number) => sweepAmp * (0.5 - progress(u)),
      stride: (u: number) => strideAt(u), step: stepQ, sway: poseSway, scale: sWorld,
      hip: (u: number) => hipAt(u), lane: laneAmb,
      stride2: (u: number) => (two ? strideAt(u) + 0.5 : -1),
      originX, originY, reveal: (u: number) => open(u),
    },
  });
  // Solid steel framework standing on the floor: darkened uprights and braces, bright rungs and top girder.
  fx.mesh({
    name: 'beams', geometry: frame.uprights, size: (u: number) => H * open(u), variation: 0,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'beams', geometry: frame.rungs, size: (u: number) => H * open(u), variation: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.08, fallback: 'none',
  });
  // The climbing figure, an upright silhouette card standing in front of the rungs.
  for (let i = 0; i < (two ? 2 : 1); i += 1) {
    const lane = i === 0 ? -laneAmb : laneAmb;
    fx.shape(beamClimber, {
      name: 'climber', pos: u => [lane, hipAt(u), zFront], facing: 'upright',
      size: (u: number) => sWorld * 1.18 * open(u),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        stride: (u: number) => strideAt(u) + (i === 0 ? 0 : 0.5), step: stepQ, sway: poseSway, reach: 1,
      },
    });
  }
  // Rust flakes and dust knocked loose by the reach of hands and boots, drifting down in space.
  const maxLife = STEP_LIFE[1];
  const emit = Math.max(0.4, Math.min(climbTime * DUR * 0.88, DUR - 0.16 - maxLife));
  fx.field({
    name: 'flakes', sprite: 'shard', at: 0.12,
    count: Math.max(1, Math.round(count * fx.intensity * (calm ? 0.35 : 1))), emit,
    life: [STEP_LIFE[0], STEP_LIFE[1]],
    from3d: { shape: 'box', at: [0, H * 0.5, 0.04 * H], w: 0.52 * H, h: 0.68 * H, d: 0.1 * H },
    from: { shape: 'box', at: [0, H * 0.5], w: 0.52 * H, h: 0.68 * H },
    dir: -Math.PI / 2, spread: 1.1, tilt: 0.55,
    speed: [0.04, 0.2], gravity: 1.5, gravityZ: 0.3, drag: 0.9, dragZ: 1.2,
    size: [0.022 * k, 0.055 * k], aspect: [1.3, 2.4], rot: [0, 6.28318], spin: [-4, 4],
    sizeOver: keys([0, 0.6], [0.12, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0.5], [0.1, 1], [0.75, 0.8], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.35,
  });
  fx.sound('hit', { at: 0.09, pitch: 0.78, volume: 0.16 });
  const steps = Math.max(1, Math.min(5, Math.floor(strideEnd)));
  for (let i = 1; i <= steps; i += 1) {
    const u = 0.085 + climbTime * (i / strideEnd) * 0.96;
    fx.sound('step', { at: Math.min(DUR * 0.9, u * DUR), pitch: 0.9 + 0.04 * i, volume: 0.12 });
  }
}

export default defineEffect({
  id: 'shadow.steel-beam-climb',
  title: 'Climber shadow ascending steel beams',
  category: 'shadow',
  use: 'Place at the foot of a steel beam framework to show a dark climber scaling the girders as its long shadow creeps across the floor.',
  find: {
    en: ['climber shadow ascending steel beams', 'shadow climbing steel framework', 'silhouette scaling a girder tower', 'dark figure climbing beams'],
    zh: ['攀爬钢梁的人影', '钢架上的攀登剪影', '钢梁黑影攀升', '攀登钢结构的影子'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DUR,
  extent: 2.56,
  extentMax: 3.3,
  center: [1.0, 1.28],
  kind: 'shadow',
  objects: ['beams'],
  params: {
    height: { default: 2.75, min: 2.2, max: 3.2, about: 'Height of the steel framework in units.' },
    rungs: { default: 5, min: 3, max: 7, about: 'Number of cross rungs between the uprights.' },
    climbers: { default: 1, min: 1, max: 2, about: 'How many climbers ascend the frame together.' },
    build: { default: 1, min: 0.82, max: 1.2, about: 'Size of the climbing figure relative to the frame.' },
    climb: { default: 0.82, min: 0.45, max: 0.96, about: 'Share of the frame the climber ascends.' },
    climbTime: { default: 0.74, min: 0.45, max: 0.78, about: 'Share of the play spent climbing.' },
    sway: { default: 0.06, min: 0.02, max: 0.14, about: 'Sideways sway of the climber on each reach.' },
    length: { default: 1.0, min: 0.5, max: 1.3, about: 'Length of the cast shadow per unit of height.' },
    lightAngle: { default: 0.78, min: 0.3, max: 1.2, about: 'Diagonal rake of the cast shadow in radians.' },
    count: { default: 44, min: 12, max: 90, about: 'How many rust flakes drift down off the beams.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm amber steel throws a long slow shadow as the climber takes its time.',
      colors: ['#ffcc7a', '#8a4b2a', '#ffe9b5', '#fff8e2'],
      speed: 0.86,
      params: { height: 3.05, climb: 0.9, climbTime: 0.78, length: 1.28, lightAngle: 0.92, sway: 0.05 },
    },
    nightShift: {
      about: 'Cold blue floodlight and a quick, tight climb with a short shadow.',
      colors: ['#8fd8ff', '#20325e', '#d6f4ff', '#f2fdff'],
      speed: 1.28,
      params: { height: 2.55, climbTime: 0.48, length: 0.7, lightAngle: 0.5, count: 62, sway: 0.09 },
    },
    pair: {
      about: 'Two climbers scale the frame together on a rust-teal scaffold with more rungs and heavier sway.',
      colors: ['#7fd3b0', '#274a52', '#ffd089', '#f2fff6'],
      params: { climbers: 2, rungs: 6, height: 3.0, sway: 0.13, climb: 0.86, count: 58, lightAngle: 0.74 },
    },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
