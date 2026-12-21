import { defineShape } from '../core/define.ts';

/** Reciprocal of the flat hosts' ground plane foreshortening (cos 30°). */
export const WAX_LIFT = 1 / Math.sqrt(0.75);
/** Lowest uv.y of the wax pillar drawing, used to put its foot on the floor. */
const UV_FOOT = 0.895;
/** Mid-height of the wax pillar drawing in uv.y. */
const UV_MID = -0.02;
/** Frame height the play is centred on, matching the pillar centre in the flat view. */
export const WAX_CENTER_Y = 1.11;
/** World height of a uv.y point on the pillar or a rib, in local units before `size`. */
export const waxZ = (uvY: number, height: number): number => (uvY + UV_FOOT) * height * WAX_LIFT;
/** World height of the pillar's vertical centre. */
export const waxCenter = (height: number): number => (UV_MID + UV_FOOT) * height * WAX_LIFT;
/** World top of the pillar at the middle of its dome. */
export const waxTop = (height: number): number => waxZ(0.855, height);

type Pt = readonly [number, number];

/** Solid lathe body of the candle, centred on the pillar's mid-height so `size` shrinks it in place. */
export function waxPillarSolid(radius: number, height: number) {
  const profile: Pt[] = [];
  const mid = waxCenter(height);
  for (const ru of [0, 0.22, 0.44, 0.62, 0.76, 0.84]) {
    const bow = Math.sqrt(Math.max(0, 1 - (ru / 0.84) ** 2));
    profile.push([ru * radius, waxZ(-0.76 - 0.135 * bow, height) - mid]);
  }
  for (const uy of [-0.4, 0, 0.38, 0.65, 0.75]) profile.push([0.84 * radius, waxZ(uy, height) - mid]);
  return { kind: 'lathe' as const, profile, segments: 18 };
}

/** Solid torus forming the melted, rolled lip of wax around the pool, centred with the pillar. */
export function waxRimSolid(radius: number, height: number) {
  const major = 0.79 * radius;
  const minor = 0.085 * radius;
  const zc = waxZ(0.75, height) - waxCenter(height);
  const nu = 16;
  const nv = 6;
  const positions: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i <= nu; i += 1) {
    const u = (i / nu) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    for (let j = 0; j <= nv; j += 1) {
      const v = (j / nv) * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      positions.push((major + minor * cv) * cu, (major + minor * cv) * su, zc + minor * sv);
      normals.push(cv * cu, cv * su, sv);
    }
  }
  const indices: number[] = [];
  const row = nv + 1;
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + j + 1;
      const d = i * row + j + 1;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}

/** One hanging wax rib, a rounded teardrop lathe mounted at its top point (local z 0 to -length). */
export function waxRibSolid(thick: number, length: number) {
  const r = thick;
  const profile: Pt[] = [
    [0, -length],
    [0.72 * r, -0.86 * length],
    [r, -0.48 * length],
    [0.9 * r, -0.09 * length],
    [0.52 * r, 0],
  ];
  return { kind: 'lathe' as const, profile, segments: 8 };
}

/** Radius of the flame drawing at a uv.y point, in its local x units. */
function flameRadius(uvY: number): number {
  const h = (uvY + 0.64) / 1.5;
  const dy = uvY - 0.075;
  if (Math.abs(dy) >= 0.74) return 0;
  return Math.sqrt(0.74 * 0.74 - dy * dy) / (0.97 + 1.9 * h * h);
}

/** Solid lathe flame tongue in pillar-centred coordinates; radius in effect units. */
export function waxFlameSolid(height: number, flameSize: number) {
  const posY = height * 0.7 + 0.92 * flameSize;
  const samples = [-0.68, -0.635, -0.54, -0.4, -0.22, -0.02, 0.18, 0.38, 0.55, 0.68, 0.77, 0.815];
  const profile: Pt[] = samples.map((uy) => [
    flameRadius(uy) * 0.54 * flameSize,
    (posY + uy * flameSize + WAX_CENTER_Y) * WAX_LIFT - waxCenter(height),
  ]);
  return { kind: 'lathe' as const, profile, segments: 12 };
}

/** Thin dark wick rising from the pool, in pillar-centred coordinates. */
export function waxWickSolid(height: number, flameSize: number) {
  const posY = height * 0.7 + 0.92 * flameSize;
  const r = 0.045 * flameSize;
  const zAt = (uy: number): number => (posY + uy * flameSize + WAX_CENTER_Y) * WAX_LIFT - waxCenter(height);
  return { kind: 'lathe' as const, profile: [[r, zAt(-0.95)], [r, zAt(-0.37)]] as Pt[], segments: 8 };
}

/** Soft contact shadow under the candle foot on the floor. */
export const waxContact = defineShape({
  name: 'wax-ridge-contact',
  about: 'A crisp contact shadow under the candle foot.',
  params: { edge: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = 1.0 - smoothstep(p_edge, 0.9, r);
    return vec4(c0 * 0.65, a);
  }`,
});

export const waxPillar = defineShape({
  name: 'wax-ridge-pillar',
  about: 'A cylindrical candle with a sunken elliptical pool and a rolled foot.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.84;
    float y = uv.y;
    float bow = sqrt(max(0.0, 1.0 - x*x));
    float side = abs(uv.x) - 0.84;
    float d = max(side, max(y - 0.7 - 0.155*bow, -0.76 - 0.135*bow - y));
    float lightSide = smoothstep(-1.05, -0.48, x) * (1.0-smoothstep(-0.42, 0.93, x));
    float rim = smoothstep(0.82, 1.0, abs(x));
    vec3 col = mix(c1, c0, 0.14 + 0.68*lightSide + 0.17*rim);
    col = mix(col, c2, (0.08 + 0.18*p_heat)*smoothstep(-0.6, 0.55, y));
    col = mix(col, c1, 0.4*(1.0-smoothstep(0.0, 0.085, y+0.76+0.135*bow)));
    float top = length(vec2(x, (y - 0.7)/0.155));
    vec3 well = mix(c2, c0, 0.45 + 0.32*x);
    float pool = length(vec2(x, (y - 0.695)/0.13));
    well = mix(well, mix(c1, c2, 0.24 + 0.45*p_heat), 1.0-smoothstep(0.58, 0.68, pool));
    well = mix(well, c2, 0.8*stroke((pool-0.61)*0.13, 0.018)*smoothstep(0.0, 0.3, -x));
    col = mix(col, well, fillw((top-1.0)*0.15, 0.22));
    return vec4(inked(col, d), fillw(d, 0.32));
  }`,
});

export const waxRunnels = defineShape({
  name: 'wax-ridge-runnels',
  about: 'A continuous front lip feeding uneven wax ribs with rounded, glossy tips.',
  params: { count: 6, reach: 1, thickness: 1, melt: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float bow = sqrt(max(0.0, 1.0 - uv.x*uv.x/0.74));
    float front = 0.71 - 0.145*bow;
    float depth = front - uv.y;
    float d = max(abs(uv.x)-0.86, depth - 0.11 - 0.023*sin(12.0*uv.x+p_phase));
    float gloss = 0.0;
    float across = 0.0;
    float spacing = 1.65/p_count;
    for (int i = 0; i < 8; i++) {
      float n = float(i);
      if (n < p_count) {
        float a = n*2.47 + p_phase;
        float lane = (n+0.5)*spacing - 0.825 + 0.085*spacing*sin(a*1.4);
        float rate = smoothstep(0.02 + 0.23*(0.5+0.5*cos(a)), 0.83+0.16*sin(a), p_melt);
        float run = 0.12 + p_reach*(0.64+0.37*sin(a)+0.1*cos(4.7*n))* (0.15+0.85*rate);
        float laneBow = sqrt(max(0.0, 1.0 - lane*lane/0.74));
        float laneDepth = 0.71 - 0.145*laneBow - uv.y;
        float bend = 0.021*sin(7.0*laneDepth+a)*smoothstep(0.0, 0.45, laneDepth);
        float r = spacing*p_thickness*(0.31 + 0.046*cos(a));
        float dx = uv.x-lane-bend;
        float dy = laneDepth-min(run, 1.39-1.3*r);
        float neck = r*(0.78 + 0.4*exp(-dy*dy/(2.4*r*r)) + 0.55*(1.0-smoothstep(0.0, 0.27, depth)));
        float rib = length(vec2(dx, max(dy, 0.0)))-neck;
        float join = max(0.0, 1.0-abs(d-rib)/0.082);
        if (rib < d) across = dx/r;
        d = min(d, rib) - 0.0205*join*join;
        float bead = length(vec2(dx+0.32*r, dy-0.23*r)) - 0.24*r;
        gloss = max(gloss, fillw(bead, 0.055));
      }
    }
    d = max(d, -depth-0.014);
    float facet = 1.0-smoothstep(-0.52, 0.82, across);
    vec3 col = mix(c0, c2, 0.18 + 0.57*facet);
    col = mix(col, c1, 0.8*smoothstep(-0.042, 0.0, d));
    float ridge = (1.0-smoothstep(0.0, 0.22, abs(across+0.39))) * smoothstep(0.09, 0.21, depth);
    col = mix(col, c2, max(gloss, max(0.68*ridge, 1.0-smoothstep(0.0, 0.062, abs(depth-0.03)))));
    if (PIXEL > 0.0) {
      float edge = min(0.032, PIXEL*0.7);
      vec3 wax = mix(c0, c2, 0.24 + 0.54*step(across, -0.15));
      wax = mix(wax, c2, gloss);
      return vec4(mix(wax, c1*0.72, step(-0.3*edge, d)), fillw(d-0.7*edge, 0.095));
    }
    float shoulder = 0.019*smoothstep(0.03, 0.09, depth);
    col = mix(col, c1*0.52, smoothstep(-0.012, 0.012, d));
    return vec4(inked(col, (d-shoulder)*3.6), fillw(d-shoulder, 0.095));
  }`,
});

export const waxWick = defineShape({
  name: 'wax-ridge-wick',
  about: 'A curved wick under a small two-tone tongue of fire.',
  params: { bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float h = (uv.y+0.64)/1.5;
    float x = uv.x - p_bend*h*h + 0.095*sin(5.0*h);
    float flame = length(vec2(x*(0.97+1.9*h*h), uv.y-0.075)) - 0.74;
    float wick = max(abs(uv.x + 0.045)-0.055, abs(uv.y+0.66)-0.29);
    float d = min(wick, flame);
    float heart = length(vec2((x+0.055)*(1.5+1.6*h), uv.y+0.24))-0.42;
    vec3 col = mix(c0, c1, smoothstep(0.12, 0.91, h));
    col = mix(col, c2, fillw(heart, 0.5));
    col = mix(col, c1*0.36, fillw(wick, 0.11));
    return vec4(inked(col, d), fillw(d, 0.32));
  }`,
});
