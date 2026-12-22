import { defineShape } from '../core/define.ts';

export const vellum = defineShape({
  name: 'scroll-wax-vellum',
  about: 'A deckled manuscript with a ruled border and two rolled ends seen slightly from the side.',
  params: { seed: 1, fold: 1, lines: 9, natural: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y - 0.037 * uv.x;
  float ay = abs(y);
  float H = 0.756 * p_fold;
  float x = uv.x - 0.03 * sin(4.1*y) + 0.009 * sin(8.0*y);
  float fibre = vnoise(vec2(x*18.0, y*51.0 + p_seed));
  float margin = abs(x) - 0.61 + 0.013*sin(10.0*y) + 0.015*(fibre-0.5);
  float page = max(margin, ay-H);
  float z = ay-H;
  float rx = x * sign(y);
  float endcap = length(vec2((rx-0.686)*1.48, z));
  float roll = min(max(abs(rx)-0.686, abs(z)-0.111), min(endcap, length(vec2((rx+0.686)*1.48,z)))-0.111);
  float d = min(page,roll);
  vec3 paper = mix(mix(c0,c2,0.38),max(c0,mix(c0,c2,0.52)),p_natural);
  vec3 ink = mix(c1,paper,0.12)*0.41;
  float shade = smoothstep(0.0,0.18,-margin) * smoothstep(0.10,0.29,H-ay);
  vec3 edgeTone = mix(c1,c0*0.69,p_natural);
  vec3 col = mix(edgeTone,paper,0.26+0.74*shade) * (0.92+0.13*fibre);
  float frame = max(abs(x)-0.524,ay-0.556);
  float rule = max(stroke(frame,0.008),stroke(frame+0.025,0.005));
  float corner = abs(abs(x)-0.486)+abs(ay-0.518);
  col = mix(col, ink, 0.68*max(rule,fillw(corner-0.044,0.04)));
  float line = (y+0.456)*p_lines/0.89;
  float row = floor(line);
  float word = (x+0.431)*7.0 + row*0.21;
  float nib = hash21(vec2(floor(word),row+p_seed));
  float curl = sin(x*101.0+row*3.5)*0.068 + 0.043*sin(x*48.0);
  float script = abs(fract(line)-0.5-curl) - (0.095+0.113*nib);
  float stopX = 0.24+0.192*hash21(vec2(p_seed,row));
  float writing = max(max(-x-0.43,x-stopX),max(ay-0.451,(fract(word)-0.71-0.25*nib)*0.1));
  col = mix(col,ink,0.69*fillw(max(writing,script*0.89/p_lines),0.014));
  float roundness = clamp(0.5 + z*sign(y)*4.4,0.0,1.0);
  vec3 tube = mix(c0*0.4,paper,0.16+0.84*sin(2.65*roundness));
  tube = mix(tube,ink,0.74*fillw(endcap-0.084,0.08));
  tube = mix(tube,paper,0.84*stroke(endcap-0.049,0.016));
  tube = mix(tube,ink,0.48*stroke(abs(rx+0.633)-0.017,0.009));
  col = mix(col,tube,fillw(roll,0.13));
  return vec4(inked(col,d*2.7),fillw(d,0.18));
}`,
});

export const waxThreads = defineShape({
  name: 'scroll-wax-threads',
  about: 'Staggered runs with narrow cooling necks and glossy, swollen leading beads.',
  params: { seed: 1, fold: 1, sign: 1, spread: 0.41, thickness: 1, count: 5, reach: 1.18,
    flow: 1, gloss: 0.76, progress: 0, pull: 1, drift: 0, natural: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_progress;
  float y = (0.706*p_fold - p_sign*(uv.y-0.037*uv.x))/max(0.1,p_fold);
  float d = 2.0;
  float shine = 0.0;
  float flank = 0.0;
  for (int i=0; i<7; ++i) {
    float k = float(i);
    if (k < p_count) {
      float h = hash21(vec2(k+0.6,p_seed));
      float a = hash21(vec2(p_seed+2.4,k));
      float slot = 2.0*k/(p_count-1.0)-1.0;
      float first = 1.0-step(0.4,abs(k-floor(0.48*p_count)));
      float lag = (0.056+0.203*a)*(1.0-first);
      float u = clamp((t-lag)*p_flow/(0.64+0.08*h),0.0,1.0);
      float run = smoothstep(0.0,1.0,u) + 0.018*sin(15.0*u)*sin(3.14159*u);
      float len = 0.018 + p_pull*p_reach*mix(0.29+0.55*h,0.98,first)*run;
      float s = clamp(y,0.0,len);
      float bend = sin(8.7*s+5.0*a) + 0.33*sin(17.0*s+9.0*h);
      float x = uv.x - slot*p_spread - 0.033*(a-0.5) - s*p_drift - 0.019*bend;
      float r = min(0.074*p_thickness,0.76*p_spread/(p_count-1.0))*(0.76+0.29*a);
      float neck = r*(0.48+0.52*exp(-9.0*s)+0.074*sin(19.0*s+7.0*h));
      float track = length(vec2(x,(y-s)*p_fold))-neck;
      vec2 tip = vec2(x,(y-len)*p_fold*0.81);
      float bead = length(tip)-r;
      float join = max(0.0,0.66*r-abs(track-bead));
      float wax = min(track,bead)-0.38*join*join/r;
      d = min(d,wax);
      float gleam = length((tip/r+vec2(0.32,0.23))*vec2(1.32,0.82));
      float edge = abs(x/neck+0.48);
      float glint = (1.0-smoothstep(0.12,0.46,edge))*(0.32+0.19*sin(24.0*s+8.0*h));
      shine = max(shine, max(1.0-smoothstep(0.19,0.51,gleam),glint*smoothstep(0.0,0.11,len-y)));
      flank = max(flank,clamp(-wax/r,0.0,1.0));
    }
  }
  vec3 wax = mix(c1,c0,flank*0.8)*(1.0-0.86*p_natural);
  vec3 reflection = mix(c2,max(c0,c2),p_natural);
  vec3 col = mix(wax,reflection,shine*p_gloss);
  return vec4(inked(col,d*6.0),fillw(d,0.057));
}`,
});

export const moltenLip = defineShape({
  name: 'scroll-wax-lip',
  about: 'Uneven ridge of pooled wax wrapping the top curl of the parchment.',
  params: { seed: 1, fold: 1, sign: 1, spread: 0.41, thickness: 1, gloss: 0.76, progress: 0, natural: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = p_sign*(uv.y-0.037*x) - 0.716*p_fold;
  float ripple = 0.57*sin(13.0*x+p_seed)+0.31*sin(33.0*x+1.7*p_seed)+0.36*cos(22.0*x-p_seed);
  float r = (0.084+0.016*ripple)*p_thickness*(0.63+0.37*smoothstep(0.0,0.115,p_progress));
  vec2 v = vec2(max(0.0,abs(x)-p_spread), y-0.009*ripple);
  float d = length(v)-r;
  float edge = smoothstep(-0.95,0.75,v.y/r);
  vec3 wax = mix(c1,c0,edge)*(1.0-0.86*p_natural);
  float line = abs(v.y/r-0.47+0.11*ripple);
  float shine = (1.0-smoothstep(0.03,0.23,line))*smoothstep(-0.7,0.8,ripple);
  return vec4(inked(mix(wax,c2,shine*p_gloss*0.63),d*5.0),fillw(d,0.085));
}`,
});

export interface ScrollCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

function makeMeshBuilder() {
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
  const build = (): ScrollCustomSolid => ({ kind: 'custom', positions, indices });
  return { add, tri, build };
}

/** Watertight horizontal scroll roll along X with recessed endcaps and the manuscript's slight tilt. */
export function buildScrollRollSolid(radius = 0.106, halfLen = 0.705, awayOffset = 0.078, segs = 10): ScrollCustomSolid {
  const m = makeMeshBuilder();
  const rInner = radius * 0.56;
  const lipInset = 0.045;
  const tilt = 0.037;
  const ring = (x: number, r: number): number[] => {
    const zBase = tilt * x;
    const ids: number[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ids.push(m.add([x, awayOffset + r * Math.cos(a), zBase + r * Math.sin(a)]));
    }
    return ids;
  };
  const leftOuter = ring(-halfLen, radius);
  const rightOuter = ring(halfLen, radius);
  const leftRim = ring(-halfLen, rInner);
  const rightRim = ring(halfLen, rInner);
  const leftCup = ring(-halfLen + lipInset, rInner);
  const rightCup = ring(halfLen - lipInset, rInner);
  const leftCenter = m.add([-halfLen + lipInset, awayOffset, tilt * (-halfLen + lipInset)]);
  const rightCenter = m.add([halfLen - lipInset, awayOffset, tilt * (halfLen - lipInset)]);
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    const aMid = ((i + 0.5) / segs) * Math.PI * 2;
    const outN: P3 = [0, Math.cos(aMid), Math.sin(aMid)];
    const inN: P3 = [0, -Math.cos(aMid), -Math.sin(aMid)];
    const loI = leftOuter[i]!, loK = leftOuter[k]!, roI = rightOuter[i]!, roK = rightOuter[k]!;
    const lrI = leftRim[i]!, lrK = leftRim[k]!, rrI = rightRim[i]!, rrK = rightRim[k]!;
    const lcI = leftCup[i]!, lcK = leftCup[k]!, rcI = rightCup[i]!, rcK = rightCup[k]!;
    m.tri(loI, loK, roK, outN);
    m.tri(loI, roK, roI, outN);
    m.tri(roI, roK, rrK, [1, 0, 0]);
    m.tri(roI, rrK, rrI, [1, 0, 0]);
    m.tri(rrI, rrK, rcK, inN);
    m.tri(rrI, rcK, rcI, inN);
    m.tri(rightCenter, rcI, rcK, [1, 0, 0]);
    m.tri(loI, lrK, loK, [-1, 0, 0]);
    m.tri(loI, lrI, lrK, [-1, 0, 0]);
    m.tri(lrI, lcK, lrK, inN);
    m.tri(lrI, lcI, lcK, inN);
    m.tri(leftCenter, lcK, lcI, [-1, 0, 0]);
  }
  return m.build();
}

/** Closed parchment slab matching vellum's slight tilt and front-tangent thickness. */
export function buildScrollSheetSolid(halfW = 0.60, halfH = 0.756, halfThick = 0.028): ScrollCustomSolid {
  const m = makeMeshBuilder();
  const front: number[][] = [];
  const back: number[][] = [];
  for (const z of [-halfH, halfH]) {
    const fr: number[] = [];
    const bk: number[] = [];
    for (const s of [-1, 1]) {
      const x = s * halfW;
      const yt = z + 0.037 * x;
      fr.push(m.add([x, -halfThick, yt]));
      bk.push(m.add([x, halfThick, yt]));
    }
    front.push(fr);
    back.push(bk);
  }
  const f00 = front[0]![0]!, f01 = front[0]![1]!, f10 = front[1]![0]!, f11 = front[1]![1]!;
  const b00 = back[0]![0]!, b01 = back[0]![1]!, b10 = back[1]![0]!, b11 = back[1]![1]!;
  m.tri(f00, f01, f11, [0, -1, 0]);
  m.tri(f00, f11, f10, [0, -1, 0]);
  m.tri(b00, b11, b01, [0, 1, 0]);
  m.tri(b00, b10, b11, [0, 1, 0]);
  m.tri(f00, f10, b10, [-1, 0, 0]);
  m.tri(f00, b10, b00, [-1, 0, 0]);
  m.tri(f01, b11, f11, [1, 0, 0]);
  m.tri(f01, b01, b11, [1, 0, 0]);
  m.tri(f00, b01, f01, [0, 0, -1]);
  m.tri(f00, b00, b01, [0, 0, -1]);
  m.tri(f10, f11, b11, [0, 0, 1]);
  m.tri(f10, b11, b10, [0, 0, 1]);
  return m.build();
}

/** Plump undulating molten wax lip wrapping over the top front roll of the scroll. */
export function buildWaxLipSolid(spread = 0.41, thickness = 1, seed = 1, segsX = 12, segsR = 8): ScrollCustomSolid {
  const m = makeMeshBuilder();
  const rings: number[][] = [];
  const centers: P3[] = [];
  for (let i = 0; i <= segsX; i++) {
    const f = i / segsX;
    const x = -spread + 2 * spread * f;
    const endCap = i === 0 || i === segsX ? 0.42 : 1;
    const ripple = 0.57 * Math.sin(13 * x + seed) + 0.31 * Math.sin(33 * x + 1.7 * seed) + 0.36 * Math.cos(22 * x - seed);
    const rz = (0.036 + 0.006 * ripple) * thickness * endCap;
    const ry = (0.092 + 0.014 * ripple) * thickness * endCap;
    const cz = 0.037 * x - 0.005 * ripple;
    const cy = 0.028;
    centers.push([x, cy, cz]);
    const row: number[] = [];
    for (let j = 0; j < segsR; j++) {
      const a = (j / segsR) * Math.PI * 2;
      row.push(m.add([x, cy + ry * Math.cos(a), cz + rz * Math.sin(a)]));
    }
    rings.push(row);
  }
  const pFirst = centers[0]!, pLast = centers[segsX]!;
  const cLeft = m.add([pFirst[0] - 0.022 * thickness, pFirst[1], pFirst[2]]);
  const cRight = m.add([pLast[0] + 0.022 * thickness, pLast[1], pLast[2]]);
  for (let i = 0; i < segsX; i++) {
    const r0 = rings[i]!, r1 = rings[i + 1]!;
    for (let j = 0; j < segsR; j++) {
      const k = (j + 1) % segsR;
      const aMid = ((j + 0.5) / segsR) * Math.PI * 2;
      const outN: P3 = [0, Math.cos(aMid), Math.sin(aMid)];
      m.tri(r0[j]!, r0[k]!, r1[k]!, outN);
      m.tri(r0[j]!, r1[k]!, r1[j]!, outN);
    }
  }
  const ringFirst = rings[0]!, ringLast = rings[segsX]!;
  for (let j = 0; j < segsR; j++) {
    const k = (j + 1) % segsR;
    m.tri(cLeft, ringFirst[k]!, ringFirst[j]!, [-1, 0, 0]);
    m.tri(cRight, ringLast[j]!, ringLast[k]!, [1, 0, 0]);
  }
  return m.build();
}
