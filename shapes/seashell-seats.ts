import { defineShape } from '../core/define.ts';

// Keep the sand line fixed while the entire chair slides past it, feet last.
export const shellChair = defineShape({
  name: 'seashell-chair',
  about: 'Fluted scallop back, scooped cushion and splayed legs clipped at the beach surface.',
  params: { lift: 1, ribs: 7, breadth: 1, scoop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + (1.0-p_lift)*1.83);
  float x = abs(q.x);
  vec2 fan = vec2(q.x / p_breadth, (q.y+0.40)*0.78);
  float a = atan(abs(fan.x), max(0.001,fan.y));
  float r = length(fan);
  float groove = 0.5+0.5*cos(a*p_ribs*2.68);
  float rim = 0.96-0.16*a*a+0.088*sqrt(groove);
  float shell = max(r-rim, x/p_breadth - (q.y+0.45)*1.72);
  float leg = max(abs(q.y+0.534)-0.30, abs(x-0.38+0.26*(q.y+0.4))-0.081);
  float foot = length(vec2(x-0.46, (q.y+0.72)*1.75))-0.133;
  float base = min(leg,foot);
  vec3 col = mix(c1,c0,0.65*smoothstep(-0.4,0.2,q.x));
  col = mix(col,c2,0.72*fillw(abs(q.y+0.72)-0.022,0.04));
  vec3 pearl = mix(c1,c0,0.18+0.82*sqrt(groove));
  pearl = mix(pearl,c2,0.55*smoothstep(0.5,1.0,r)*groove+0.38*fillw(abs(shell+0.06)-0.022,0.05));
  col = mix(col,pearl,fillw(shell,0.25));
  float seatY = q.y+0.174-0.17*q.x*q.x;
  float cushion = length(vec2(q.x,seatY*3.4/p_scoop))-0.709;
  float lip = length(vec2(q.x,(seatY+0.096)*3.1/p_scoop))-0.71;
  float bowl = min(cushion,lip);
  vec3 pad = mix(c1,c0,0.22+0.38*smoothstep(-0.56,0.32,q.x));
  pad = mix(pad,mix(c2,c0,smoothstep(-0.13,0.16,seatY)),fillw(cushion,0.2));
  pad = mix(pad,c2,0.83*fillw(abs(cushion+0.029)-0.021,0.045));
  col = mix(col,pad,fillw(bowl,0.19));
  float curl = length(vec2(x-0.636,q.y+0.012))-0.138;
  col = mix(col,mix(c0,c2,fillw(curl+0.043,0.07)),fillw(curl,0.12));
  float d = max(-0.814-uv.y,min(min(base,shell),min(bowl,curl)));
  return vec4(inked(col,d),fillw(d,0.32));
}`,
});

export const beachMound = defineShape({
  name: 'seashell-sand-bank',
  about: 'A granular oval of rippled sand with a moving ridge of displaced grit.',
  params: { push: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float grit = hash21(floor(p*vec2(47.0,10.0))+p_drift);
  float ridge = 0.17*(vnoise(vec2(9.0*p.x+p_drift,1.1))-0.5);
  p.y -= ridge + p_push*0.21*sin(5.0*abs(p.x));
  float d = length(vec2(p.x,p.y*1.30))-0.91+0.16*(grit-0.5);
  float crest = smoothstep(-0.4,0.3,p.y+grit*0.25);
  vec3 sand = mix(c1,c0,0.25+0.65*crest);
  sand = mix(sand,c2,0.47*step(0.80,grit)+0.34*fillw(abs(p.y+0.23)-0.052,0.09));
  return vec4(inked(sand,d*1.8),fillw(d,0.25));
}`,
});

export interface ShellCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

function solidBuilder() {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (p: P3): number => {
    const idx = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    return idx;
  };
  const tri = (ia: number, ib: number, ic: number, ref: P3): void => {
    const ax = positions[ia * 3] ?? 0, ay = positions[ia * 3 + 1] ?? 0, az = positions[ia * 3 + 2] ?? 0;
    const ux = (positions[ib * 3] ?? 0) - ax, uy = (positions[ib * 3 + 1] ?? 0) - ay, uz = (positions[ib * 3 + 2] ?? 0) - az;
    const vx = (positions[ic * 3] ?? 0) - ax, vy = (positions[ic * 3 + 1] ?? 0) - ay, vz = (positions[ic * 3 + 2] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };
  const quad = (a: number, b: number, c: number, d: number, ref: P3): void => {
    tri(a, b, c, ref);
    tri(a, c, d, ref);
  };
  const addEllipsoid = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, segU = 8, segV = 4): void => {
    const south = add([cx, cy, cz - rz]);
    const north = add([cx, cy, cz + rz]);
    const rings: number[][] = [];
    for (let v = 1; v < segV; v++) {
      const phi = -Math.PI / 2 + (v / segV) * Math.PI;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const row: number[] = [];
      for (let u = 0; u < segU; u++) {
        const theta = (u / segU) * Math.PI * 2;
        row.push(add([cx + rx * cp * Math.cos(theta), cy + ry * cp * Math.sin(theta), cz + rz * sp]));
      }
      rings.push(row);
    }
    const r0 = rings[0]!, rLast = rings[rings.length - 1]!;
    for (let u = 0; u < segU; u++) {
      const k = (u + 1) % segU;
      const tm = ((u + 0.5) / segU) * Math.PI * 2;
      tri(south, r0[k]!, r0[u]!, [Math.cos(tm) * 0.4, Math.sin(tm) * 0.4, -0.9]);
      tri(north, rLast[u]!, rLast[k]!, [Math.cos(tm) * 0.4, Math.sin(tm) * 0.4, 0.9]);
      for (let v = 0; v < rings.length - 1; v++) {
        const pm = -Math.PI / 2 + ((v + 1.5) / segV) * Math.PI;
        const ref: P3 = [Math.cos(pm) * Math.cos(tm), Math.cos(pm) * Math.sin(tm), Math.sin(pm)];
        const a = rings[v]!, b = rings[v + 1]!;
        quad(a[u]!, a[k]!, b[k]!, b[u]!, ref);
      }
    }
  };
  const addLeg = (xTop: number, yTop: number, zTop: number, xBot: number, yBot: number, zBot: number, r = 0.055): void => {
    const t: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
      t.push(add([xTop + dx, yTop + dy, zTop]));
      b.push(add([xBot + dx, yBot + dy, zBot]));
    }
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      const am = ((i + 0.5) / 4) * Math.PI * 2 + Math.PI / 4;
      quad(b[i]!, b[k]!, t[k]!, t[i]!, [Math.cos(am), Math.sin(am), 0]);
    }
    quad(b[0]!, b[3]!, b[2]!, b[1]!, [0, 0, -1]);
    quad(t[0]!, t[1]!, t[2]!, t[3]!, [0, 0, 1]);
  };
  return { add, tri, quad, addEllipsoid, addLeg, build: (): ShellCustomSolid => ({ kind: 'custom', positions, indices }) };
}

/** Watertight 3D fluted scallop seashell chair standing on z = 0 in local [right, away, height] axes. */
export function buildShellChairSolid(breadth = 1, scoop = 1, ribs = 7): ShellCustomSolid {
  const m = solidBuilder();
  const baseZ = 0.814;
  // Fluted curved scallop backrest arching backward (+away) behind the seat cushion, tucked neatly inside shellChair in 2D.
  const nA = 12;
  const frontBot: number[] = [], backBot: number[] = [];
  const frontMid: number[] = [], backMid: number[] = [];
  const frontTop: number[] = [], backTop: number[] = [];
  for (let i = 0; i <= nA; i++) {
    const f = i / nA;
    const a = -0.96 + 1.92 * f;
    const groove = 0.5 + 0.5 * Math.cos(a * ribs * 2.68);
    const rimR = 0.86 - 0.15 * a * a + 0.065 * Math.sqrt(groove);
    const xDir = Math.sin(a) * breadth;
    const zDir = Math.cos(a);
    const fluteY = -0.08 * groove;
    const curlBack = 0.18 + 0.24 * Math.pow(f * 2 - 1, 2) * 0.45 + 0.2 * zDir;
    const addPt = (rr: number, yOff: number, zOff: number): number =>
      m.add([xDir * rr * 0.82, yOff, Math.max(0.45, baseZ + (-0.34 + zDir * rr * 0.96) + zOff)]);
    frontBot.push(addPt(0.32, 0.14 + fluteY * 0.3, 0));
    backBot.push(addPt(0.32, 0.28 + fluteY * 0.3, 0));
    frontMid.push(addPt(rimR * 0.68, curlBack + fluteY * 0.7, 0));
    backMid.push(addPt(rimR * 0.68, curlBack + 0.14 + fluteY * 0.7, 0));
    frontTop.push(addPt(rimR * 0.9, curlBack + 0.08 + fluteY, 0));
    backTop.push(addPt(rimR * 0.9, curlBack + 0.2 + fluteY, 0));
  }
  for (let i = 0; i < nA; i++) {
    m.quad(frontBot[i]!, frontBot[i + 1]!, frontMid[i + 1]!, frontMid[i]!, [0, -1, 0]);
    m.quad(frontMid[i]!, frontMid[i + 1]!, frontTop[i + 1]!, frontTop[i]!, [0, -1, 0]);
    m.quad(backBot[i]!, backMid[i]!, backMid[i + 1]!, backBot[i + 1]!, [0, 1, 0]);
    m.quad(backMid[i]!, backTop[i]!, backTop[i + 1]!, backMid[i + 1]!, [0, 1, 0]);
    m.quad(frontTop[i]!, frontTop[i + 1]!, backTop[i + 1]!, backTop[i]!, [0, 0, 1]);
    m.quad(frontBot[i]!, backBot[i]!, backBot[i + 1]!, frontBot[i + 1]!, [0, 0, -1]);
  }
  m.quad(frontBot[0]!, frontMid[0]!, backMid[0]!, backBot[0]!, [-1, 0, 0]);
  m.quad(frontMid[0]!, frontTop[0]!, backTop[0]!, backMid[0]!, [-1, 0, 0]);
  m.quad(frontBot[nA]!, backBot[nA]!, backMid[nA]!, frontMid[nA]!, [1, 0, 0]);
  m.quad(frontMid[nA]!, backMid[nA]!, backTop[nA]!, frontTop[nA]!, [1, 0, 0]);

  // Plump rounded seat cushion projecting forward toward the viewer (-away).
  m.addEllipsoid(0, 0.02, baseZ - 0.16, 0.56, 0.42, 0.15 * scoop, 10, 4);
  // Two curled armrest scrolls flanking the cushion.
  m.addEllipsoid(-0.5, 0.06, baseZ - 0.02, 0.1, 0.22, 0.1, 6, 4);
  m.addEllipsoid(0.5, 0.06, baseZ - 0.02, 0.1, 0.22, 0.1, 6, 4);
  // Four splayed legs resting solidly on z = 0.
  for (const s of [-1, 1]) {
    m.addLeg(s * 0.28, -0.16, baseZ - 0.26, s * 0.34, -0.24, 0, 0.048);
    m.addLeg(s * 0.28, 0.22, baseZ - 0.26, s * 0.34, 0.3, 0, 0.048);
  }
  return m.build();
}

/** Low organic domed 3D sand bank resting flat on z = 0 around the base of each emerging chair. */
export function buildSandMoundSolid(halfW = 0.96, halfD = 0.38, bankH = 0.11, segU = 14): ShellCustomSolid {
  const m = solidBuilder();
  const baseCenter = m.add([0, 0, 0]);
  const topCenter = m.add([0, 0, bankH]);
  const bot: number[] = [];
  const mid: number[] = [];
  for (let i = 0; i < segU; i++) {
    const a = (i / segU) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const ruff = 1 + 0.11 * Math.sin(a * 5);
    bot.push(m.add([ca * halfW * ruff, sa * halfD * ruff, 0]));
    mid.push(m.add([ca * halfW * 0.56 * ruff, sa * halfD * 0.56 * ruff, bankH * 0.68]));
  }
  for (let i = 0; i < segU; i++) {
    const k = (i + 1) % segU;
    const am = ((i + 0.5) / segU) * Math.PI * 2;
    const n: P3 = [Math.cos(am) * 0.7, Math.sin(am) * 0.7, 0.7];
    m.tri(baseCenter, bot[k]!, bot[i]!, [0, 0, -1]);
    m.quad(bot[i]!, bot[k]!, mid[k]!, mid[i]!, n);
    m.tri(topCenter, mid[i]!, mid[k]!, [0, 0, 1]);
  }
  return m.build();
}
