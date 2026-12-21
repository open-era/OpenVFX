import { defineShape } from '../core/index.ts';

/** Closed solid geometry for one half of a bent pipe run: a band following the bend, with bulged socket collars. */
export interface PipeSolid {
  kind: 'extrude';
  outline: readonly (readonly [number, number])[];
  depth: number;
  bevel: number;
}

/** Bounds of a pipe run's parameters, in the same units as the pipe-heat shape's uv. */
export interface PipeRun {
  span: number;
  bore: number;
  bend: number;
  joint: number;
  offset: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/**
 * Two solid halves of one bent pipe run, cut from the same silhouette the pipe-heat shape draws: the smooth
 * step bend from uv.x -0.48..0.48, the round bore, and the two socket collars where the shape widens the pipe
 * by 38%. The upper and lower halves split along the pipe's centre line so the mesh material can shade the
 * top warm and the underside dark, as the drawn pipe is. Local coordinates are the shape's uv (the mesh's
 * size scales them to effect units); depth runs away from the viewer, so the solid has real thickness and
 * side walls in three.js while the flat hosts draw its outline.
 */
/** Height of the pipe run above the floor in the shape's uv units (the solid stands clear of the ground). */
export const PIPE_LIFT = 0.36;

export function pipeHalves({ span, bore, bend, joint, offset }: PipeRun): { upper: PipeSolid; lower: PipeSolid } {
  const W = bore;
  const x0 = -0.85 * offset;
  const tAt = (x: number): number => clamp01((x - x0) / 0.48 + 0.5);
  const step = (t: number): number => 2 * t * t * (3 - 2 * t) - 1;
  const slope = (x: number): number => {
    const t = tAt(x);
    return 25 * bend * t * (1 - t);
  };
  const curveY = (x: number): number => PIPE_LIFT + offset + bend * step(tAt(x));
  const smooth = (a: number, b: number, v: number): number => {
    const k = clamp01((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const bandAt = (x: number): number => {
    const d = Math.abs(Math.abs(x - x0) - joint);
    return 1 - smooth(0.62 * W, 0.85 * W + 0.0001, d);
  };
  const halfH = (x: number): number => {
    const s = slope(x);
    return W * (1 + 0.38 * bandAt(x)) * Math.sqrt(1 + s * s);
  };
  const raw: number[] = [-span, span];
  for (let k = 0; k < 6; k++) raw.push(x0 - 0.48 + (0.96 * k) / 5);
  for (const side of [-1, 1]) {
    const c = x0 + side * joint;
    for (const d of [-0.85, -0.62, 0.62, 0.85]) raw.push(c + d * W);
  }
  const sorted = raw.map((x) => Math.max(-span, Math.min(span, x))).sort((a, b) => a - b);
  const xs: number[] = [];
  for (const x of sorted) if (!xs.length || x - xs[xs.length - 1]! > 0.004) xs.push(x);
  const top = xs.map((x) => [x, curveY(x) + halfH(x)] as const);
  const mid = xs.map((x) => [x, curveY(x)] as const);
  const low = xs.map((x) => [x, curveY(x) - halfH(x)] as const);
  const depth = 2 * W * 1.15;
  return {
    upper: { kind: 'extrude', outline: [...top, ...mid.slice().reverse()], depth, bevel: 0 },
    lower: { kind: 'extrude', outline: [...mid, ...low.slice().reverse()], depth, bevel: 0 },
  };
}

// A smooth step joins the straight runs. Correct its vertical distance by
// the local slope so the bore stays the same width through the bend.
export const pipeHeat = defineShape({
  name: 'pipe-heat',
  about: 'A bent pipe run with two socket collars, a heat mantle and a travelling reflection.',
  params: { span: 0.78, bore: 0.048, bend: 0.14, joint: 0.42, mode: 0, spread: 0.1, phase: 0, heat: 1, shut: 1, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
    uv.y -= p_offset;
    uv.x += p_offset * 0.85;
    float t = clamp(uv.x / 0.48 + 0.5, 0.0, 1.0);
    float slope = 25.0*p_bend*t*(1.0-t);
    float dy = (uv.y - p_bend*(2.0*t*t*(3.0-2.0*t)-1.0))/sqrt(1.0+slope*slope);
    float a = abs(uv.x);
    float x = abs(uv.x - p_offset*0.85) - p_span * p_shut;
    float w = p_bore * min(1.0, p_shut * 2.0);
    float joint = abs(a - p_joint);
    float band = 1.0 - smoothstep(w*0.62, w*0.85+0.0001, joint);
    float d = abs(dy) - w * (1.0 + 0.38 * band);
    float cut = max(d, x);
    float v = dy / max(w,0.0001);
    float thermal = 0.5 + 0.5*cos(6.2831853*(uv.x/p_span*0.74 - p_phase + PLAY));
    thermal *= thermal;
    float energy = p_heat * (0.44 + 0.56*thermal);
    if (p_mode < 0.5) {
      float plume = length(vec2(max(0.0,d),max(0.0,x)));
      float radius = p_spread * (0.65+0.35*thermal) * p_shut;
      if (EDGE < 0.2) {
        float rim = max(radius*0.28, PIXEL*p_shut);
        return vec4(c0 * (0.48 + energy*0.35), fillw(plume-rim, w));
      }
      return vec4(mix(c0,c1,thermal), halo(plume, max(radius,0.0001)) * energy);
    }
    if (p_mode < 1.5) {
      float roundness = max(0.0,1.0-abs(v-0.24)*0.8);
      float bevel = smoothstep(0.35,0.65,joint/max(w,0.0001));
      float shoulder = band * (0.4 + 0.6*bevel);
      vec3 metal = mix(c0,c1,smoothstep(0.0,0.45,v));
      metal *= (0.42 + 0.32*roundness + 0.23*shoulder);
      metal = mix(metal,c2*0.72,band*step(0.52,v)*0.7);
      return vec4(inked(metal,cut*3.0),fillw(cut,w));
    }
    float socket = 1.0-smoothstep(0.0,0.22,abs(joint/max(w,0.0001)-0.83));
    float edge = abs(dy + w*0.48);
    float line = max(edge - max(0.52*PIXEL*p_shut,w*(0.19+0.21*energy)),x);
    if (p_mode < 2.5) {
      float seam = max(abs(joint-w*0.83)-0.12*w, abs(dy)-1.17*w);
      float strip = max(line, w*0.66-joint);
      float dist = max(x,min(strip,seam));
      return vec4(mix(c0,c1,socket*0.6),fillw(dist,w*0.4));
    }
    float glint = max(abs(dy - w*0.37) - w*(0.1+0.22*thermal),x);
    glint = max(glint, w*0.9-joint);
    float mask = fillw(glint,w*0.4);
    if (EDGE < 0.2) mask *= step(0.21,thermal);
    else mask *= 0.12+0.88*thermal;
    return vec4(mix(c0,c1,thermal*0.6), mask);
  }`,
});
