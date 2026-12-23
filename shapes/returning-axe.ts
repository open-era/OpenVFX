// Bearded battle axe silhouette for projectile.returning-axe: broad flared head on a haft, rear poll spike,
// gleam sweep across the blade and a soft spectral halo in soft themes.
import { defineShape } from '../core/define.ts';

/**
 * A bearded single-bit axe turning about its balance point, blade edge on +x and haft along y.
 * c0 paints the blade body, c1 the haft, socket shade and inner bevel, and c2 the convex cutting edge, trim and
 * gleaming sweep. Kept inside [-0.86, 0.86] so quad borders stay clear.
 */
export const returningAxe = defineShape({
  name: 'returning-axe',
  about: 'A bearded battle axe with flared cutting edge, haft, rear poll spike and a sweeping blade gleam.',
  params: { glint: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 edgeDist = 1.0 - abs(uv);
  float quadMask = step(0.02, min(edgeDist.x, edgeDist.y));

  // Haft, pommel knob and rear poll spike.
  float dHaft = sdRound(uv - vec2(-0.12, -0.16), vec2(0.095, 0.57), 0.05);
  float dPommel = length(uv - vec2(-0.12, -0.70)) - 0.115;
  float dSpike = sdTaper(uv, vec2(-0.10, 0.20), vec2(-0.36, 0.30), 0.085, 0.02);

  // Bearded head: a tapered wedge flaring toward a convex cutting arc on +x, socketed on the haft.
  float hy = 0.18;
  float hh = 0.10 + 0.76 * max(uv.x, 0.0);
  float dWedge = max(abs(uv.y - hy) - hh, -0.20 - uv.x);
  float dCut = length(uv - vec2(-0.46, hy)) - 1.11;
  float dHead = max(dWedge, dCut);

  float dGrip = min(dHaft, dPommel);
  float dHaftAll = min(dGrip, dSpike);
  float d = min(dHaftAll, dHead);
  float headW = step(dHead, dHaftAll);

  // Head: c0 body, c1 inner bevel and socket cheek, c2 cutting edge band, rivets and trim.
  float edgeBand = smoothstep(-0.17, -0.075, dCut) * headW;
  float bevel = smoothstep(-0.36, -0.18, dCut) * (1.0 - edgeBand) * headW;
  vec3 headCol = mix(c0, c1, bevel * 0.55);
  headCol = mix(headCol, c2, edgeBand * 0.95);
  float cheek = (1.0 - smoothstep(-0.02, 0.06, uv.x)) * headW;
  headCol = mix(headCol, c1, cheek * 0.72);
  float rivet = min(length(uv - vec2(-0.075, 0.115)), length(uv - vec2(-0.075, 0.245))) - 0.028;
  headCol = mix(headCol, c2, fillw(rivet, 0.12) * headW);

  // Haft: c1 body with grain wrap bands and c2 pommel cap and spike tip.
  float wrap = smoothstep(0.35, 0.8, abs(sin((uv.y + 0.34) * 30.0))) * step(uv.y, -0.16);
  vec3 haftCol = mix(c1, c0, smoothstep(0.0, 0.08, uv.x + 0.12) * 0.35);
  haftCol = mix(haftCol, c2, wrap * 0.6);
  haftCol = mix(haftCol, c2, fillw(dPommel, 0.2) * 0.85);
  float spikeW = fillw(dSpike, 0.18) * step(dSpike, dGrip);
  haftCol = mix(haftCol, c2, spikeW * 0.65);

  vec3 col = mix(haftCol, headCol, headW);

  // Gleam band that sweeps across the blade as glint runs 0 to 1.
  float sweep = -0.9 + 1.7 * p_glint;
  float gleamBand = (1.0 - smoothstep(0.0, 0.12, abs(dot(uv, vec2(0.82, 0.57)) - sweep)));
  col = mix(col, c2, clamp(gleamBand * p_glint * 0.85 + p_glint * 0.18, 0.0, 0.85));

  float cov = fillw(d, 0.34) * quadMask;
  vec3 bodyCol = inked(col, d);

  // Soft spectral halo in soft themes only; flat themes show the crisp axe silhouette alone.
  float soft = smoothstep(0.18, 0.4, EDGE);
  float rUv = length(uv);
  float rim = soft * 0.35 * halo(max(d, 0.0), 0.075) * (1.0 - smoothstep(0.8, 0.96, rUv));
  vec3 aura = mix(c0, c2, 0.45);
  return vec4(mix(aura, bodyCol, cov), max(cov, rim));
}`,
});

/**
 * The axe's silhouette (right, up), traced from the same contour the painted shader draws, as a solid beveled
 * extrusion 0.24 thick: the flight plane is the cut face, so the head, beard, poll spike, haft and pommel have real
 * thickness and catch the key light as the camera turns.
 */
export const axeOutline = [
  [-0.1485, -0.8114], [-0.1833, -0.796], [-0.2102, -0.7713], [-0.2272, -0.7416], [-0.2348, -0.7071],
  [-0.2317, -0.6725], [-0.215, -0.6329], [-0.215, 0.1774], [-0.3735, 0.2853], [-0.378, 0.3084],
  [-0.36, 0.32], [-0.216, 0.2999], [-0.214, 0.3701], [-0.1953, 0.3998], [-0.171, 0.4096],
  [-0.072, 0.4099], [-0.0495, 0.403], [-0.0317, 0.3849], [-0.0253, 0.3652], [-0.0242, 0.2812],
  [0, 0.28], [0.531, 0.68], [0.5801, 0.5678], [0.6169, 0.4492], [0.6404, 0.3256],
  [0.6498, 0.2021], [0.6454, 0.0786], [0.627, -0.0449], [0.5955, -0.1635], [0.5492, -0.2821],
  [0.5265, -0.3201], [0, 0.08], [-0.0244, 0.0786], [-0.025, -0.6329], [-0.0072, -0.6774],
  [-0.0063, -0.7169], [-0.0228, -0.7614], [-0.0567, -0.796], [-0.099, -0.8131],
] as const;

/** Solid axe body: the traced outline extruded into a thick beveled slab, kept immutable so its mesh is cached. */
export const axeSolid = { kind: 'extrude', outline: axeOutline, depth: 0.24, bevel: 0.02 } as const;
