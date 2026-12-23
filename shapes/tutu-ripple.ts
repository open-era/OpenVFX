import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };

/** Builds a closed 360° pleated 3D ballet tutu skirt around local up (+z) with radial pleats matching folds. */
export function buildTutuSolid(waist: number, drop: number, folds: number, segments = 32): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const r0 = Math.max(0.1, waist * 0.96);
  const rMid = r0 + (0.82 - r0) * 0.52;
  const r1 = 0.82;
  const thick = 0.032;
  const nFolds = Math.max(6, Math.round(folds));
  // 4 rings around each meridian slice (solid on the left): top-waist, top-hem, bot-hem, bot-waist.
  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pleat = Math.cos(a * nFolds);
    const zWaist = -0.02;
    const zHem = -drop * 0.44 + pleat * 0.042;
    const zMid = 0.5 * (zWaist + zHem) + pleat * 0.02;
    const rHem = r1 + pleat * 0.028;
    positions.push(
      r0 * c, r0 * s, zWaist + thick,
      rMid * c, rMid * s, zMid + thick,
      rHem * c, rHem * s, zHem + thick * 0.6,
      rHem * c, rHem * s, zHem - thick * 0.6,
      rMid * c, rMid * s, zMid - thick,
      r0 * c, r0 * s, zWaist - thick,
    );
  }
  const m = 6;
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    for (let j = 0; j < m; j++) {
      const n = (j + 1) % m;
      const a0 = i * m + j;
      const a1 = k * m + j;
      const b1 = k * m + n;
      const b0 = i * m + n;
      // Top surface faces +z, bottom faces -z: (a0, b0, b1) gives outward normals for this loop order.
      indices.push(a0, b0, b1, a0, b1, a1);
    }
  }
  return { kind: 'custom', positions, indices };
}

export const tutu = defineShape({
  name: 'tutu-ripple',
  about: 'A shallow fan of gathered tulle, lace and free threads following the same rolling hem.',
  params: { phase: 0, time: 0, drop: 0.42, folds: 15, waist: 0.18, fringe: 0.1, ripple: 0.074, drift: 1, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = -uv.y;
  float t = p_time + p_phase;
  float z = x / 0.87;
  float a = abs(z);
  float side = max(0.0, (abs(x) - p_waist) / (0.87 - p_waist));
  float swell = p_ripple * (0.74 * sin(7.4*z - t) + 0.26 * sin(12.0*z - 2.0*t + p_phase));
  float top = p_drop * (0.045 + 0.50 * pow(side, 0.78)) + swell * side * side;
  float edge = p_drop * (1.0 - 0.45*z*z) + swell;
  float depth = clamp((y-top) / max(edge-top, 0.03), 0.0, 1.0);
  float turn = p_drift * (0.38*sin(t-1.8*z) + 0.12*sin(2.0*t+z));
  float stitch = 0.5*p_folds*(z+1.0) + turn;
  float flute = 6.2831853 * stitch;
  float corner = 1.0 - smoothstep(0.78,1.0,a);
  float scallop = corner * (0.021*cos(flute) + 0.007*cos(flute*2.0));
  float hem = edge - scallop;
  float below = y - hem;
  float bound = abs(x) - 0.87;
  if (p_part < 0.5) {
    float lengthAlong = clamp(below/p_fringe, 0.0, 1.3);
    float lean = lengthAlong * (0.67*z + p_drift * 0.86*cos(7.4*z-t-0.9*lengthAlong));
    float thread = 2.0*stitch - lean;
    float tip = p_fringe * (0.82 + 0.18*sin(2.1*floor(thread) + p_phase));
    float width = (abs(fract(thread)-0.5) - (0.47-0.32*lengthAlong)) * 0.87/p_folds;
    float d = max(max(bound, max(-below-0.02, below-tip)), width);
    vec3 silk = mix(c0, c1, 0.45+0.4*cos(flute));
    return vec4(mix(silk,c2,0.7*lengthAlong), fillw(d,0.045));
  }
  if (p_part < 1.5) {
    float d = max(bound, max(top-y, below));
    // Project the gathers from a narrow waist to the full span at the hem.
    float fan = clamp(y / max(edge,0.055), 0.0, 1.0);
    float spread = mix(p_waist/0.87, 1.0, pow(fan,0.8));
    float ray = z / spread;
    float fold = flute + 3.14159265*p_folds*(ray-z) + 0.47*sin(10.0*ray+p_phase);
    float sheen = 0.5 - 0.5*cos(fold + 0.53*sin(fold));
    float light = 0.46 + 0.28*sin(9.0*ray+0.8) + 0.19*sin(15.0*ray-0.7);
    vec3 cloth = mix(c1,c0,0.11+0.57*sheen+0.28*depth);
    cloth = mix(cloth,c2,0.07+0.25*light+0.34*pow(sheen,5.0)*depth);
    return vec4(inked(cloth, d*3.0), fillw(d,0.18));
  }
  if (p_part < 2.5) {
    float cord = abs(below + 0.009) - 0.018;
    float loop = abs(below + 0.046 + 0.021*cos(flute)) - 0.007;
    float d = max(bound, max(top-y, min(cord, loop)));
    vec3 trim = mix(c0,c2,0.5+0.48*cos(flute-0.9));
    return vec4(mix(trim,c1,0.4*smoothstep(0.0,0.011,below)), fillw(d,0.07));
  }
  float band = max(abs(x)-p_waist, abs(y-0.014+0.022*pow(abs(min(1.0,abs(x)/p_waist)),2.0))-0.049);
  vec3 satin = mix(c0,c1,0.52+0.4*sin(9.0*x+t)*p_drift);
  vec2 bow = vec2(x + 0.58*p_waist, y - 0.015);
  float wing = length(vec2((abs(bow.x)-0.066)*0.84, bow.y+0.24*abs(bow.x))) - 0.052;
  float knot = length(bow) - 0.033;
  satin = mix(satin,c2,0.55*stroke(y-0.008,0.008));
  satin = mix(satin,mix(c1,c2,0.62*smoothstep(0.01,0.12,abs(bow.x))),fillw(wing,0.07));
  satin = mix(satin,c0,fillw(knot,0.05));
  float outline = min(band,min(wing,knot));
  return vec4(inked(satin,outline*3.0),fillw(outline,0.12));
}`,
});
