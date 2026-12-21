import { defineShape } from '../core/define.ts';

// A thick wooden disc turning on its arbor, seen a little off-axis so the slab edge shows on the left.
// The growth rings and pith sit off the hub so the spin reads, the rim has saw marks that travel with
// the wood, and the lower right rim is shaved flat where the chisel bites in.
export const woodDisc = defineShape({
  name: 'wood-disc',
  about: 'A spinning wooden disc faceplate with offset growth rings, a knot, a crack, a metal arbor hub and a fresh shaved flat at the rim.',
  params: { spin: 4.2, phase: 0, squash: 0.9, cut: 0.075, hole: 0.1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(0.6, p_squash);
  vec2 q = vec2(uv.x, uv.y / sq);
  float rr = 0.88;
  float thick = 0.105;
  vec2 back = vec2(-thick, 0.02);
  float ang = T * p_spin + p_phase;
  float r = length(q);
  float aw = atan(q.y, q.x);

  // The chisel shaves a flat chord off the rim at the lower right (world angle -0.22).
  float cutWin = 1.0 - smoothstep(0.0, 0.34, abs(aw + 0.22));
  cutWin *= cutWin;
  float rFace = rr - p_cut * cutWin;

  // The face turns with the disc: sample its grain in the co-turning frame.
  vec2 rq = rot2(-ang) * q;
  vec2 pith = vec2(0.28, 0.13);
  vec2 pk = rq - pith;
  float pd = length(pk);
  float pa = atan(pk.y, pk.x);
  // Broad growth rings wobble around the offset pith; fine fibre lines follow the rings, never rays.
  float wob = 0.14 * vnoise(rq * 4.5 + p_seed * 3.0) + 0.12 * sin(pa * 3.0 + p_seed * 6.0);
  float band = 0.5 + 0.5 * sin(pd * 13.0 + wob * 4.0);
  float late = smoothstep(0.42, 0.86, band);
  float fibre = 0.5 + 0.5 * sin(pd * 38.0 + wob * 9.0 + sin(pa * 4.0 + p_seed * 4.0) * 1.5);
  vec3 wood = mix(c0, c1, 0.2 + 0.5 * band + 0.05 * fibre);
  wood = mix(wood, c1 * 0.82, 0.36 * late);
  wood = mix(wood, c0, 0.08 * (1.0 - late) * fibre);

  // A dark knot on the upper left of the face.
  vec2 kq = rq - vec2(-0.40, 0.32);
  float kd = length(kq);
  float knot = 1.0 - smoothstep(0.02, 0.13, kd);
  float swirl = 0.5 + 0.5 * sin(kd * 80.0 + pa * 2.0 + p_seed * 3.0);
  wood = mix(wood, c1 * 0.58, 0.86 * knot * (0.5 + 0.5 * swirl));

  // A radial drying crack from near the hub out toward the rim.
  float along = rq.x * 0.53 + rq.y * 0.85;
  float across = abs(rq.y * 0.53 - rq.x * 0.85);
  float crack = (1.0 - smoothstep(0.0, 0.02 + 0.015 * along, across)) * smoothstep(0.18, 0.28, along) * (1.0 - smoothstep(0.76, 0.86, along));
  wood = mix(wood, c1 * 0.42, 0.9 * crack);

  // Face light: upper left is brighter, the lower right edge falls into shade.
  float lit = 0.80 + 0.24 * clamp(dot(normalize(q + 1e-5), normalize(vec2(-0.55, 0.72))), -1.0, 1.0);
  wood *= lit;

  // Bevelled rim: a darker edge band with a bright catch on the upper left.
  float rim = smoothstep(rr - 0.085, rr - 0.014, r);
  wood = mix(wood, c1 * 0.72, 0.62 * rim);
  float rimLit = smoothstep(-0.05, 0.85, dot(normalize(q + 1e-5), normalize(vec2(-0.62, 0.78))));
  wood = mix(wood, c2, 0.6 * rim * rimLit);
  float saw = 0.5 + 0.5 * sin(atan(rq.y * 0.53 - rq.x * 0.85, along) * 70.0);
  wood = mix(wood, c1 * 0.48, 0.26 * rim * smoothstep(0.35, 0.8, saw));

  // The fresh cut beside the chisel: pale torn grain with fine shear lines.
  float strip = smoothstep(0.05, 0.36, cutWin) * smoothstep(rFace - 0.13, rFace - 0.02, r) * step(r, rFace + 0.002);
  vec3 fresh = mix(c2, c0, 0.42 + 0.32 * sin(aw * 210.0 + r * 60.0 + p_seed));
  wood = mix(wood, fresh, 0.86 * strip);

  // The slab thickness showing behind the face on the left, its rim grain turning with the disc.
  float rb = length(q - back);
  float ab = atan(q.y - back.y, q.x - back.x);
  float phi = ab - ang;
  float stripe = 0.5 + 0.5 * sin(phi * 28.0 + 1.2 * sin(phi * 5.0 + p_seed * 4.0));
  vec3 edgeCol = mix(c1 * 0.52, c0 * 0.78, 0.28 + 0.58 * stripe);
  edgeCol *= 0.78 + 0.3 * smoothstep(-0.6, 0.5, q.y);
  edgeCol = mix(edgeCol, c2, 0.35 * smoothstep(0.05, 0.35, q.y) * smoothstep(-0.86, -0.80, q.x) * (1.0 - smoothstep(-0.68, -0.60, q.x)));

  // Metal arbor hub: washer with three travelling ticks and a dark bore.
  float hr = p_hole;
  float hub = 1.0 - smoothstep(hr, hr + 0.012, r);
  float washer = (1.0 - smoothstep(hr + 0.028, hr + 0.075, r)) * smoothstep(hr - 0.004, hr + 0.012, r);
  vec3 metal = mix(c2, c1, 0.16 + 0.34 * sin(r * 70.0 + ang * 2.0 + 1.0));
  float tick = smoothstep(0.62, 0.92, 0.5 + 0.5 * sin((aw - ang) * 3.0));
  metal = mix(metal, c2, 0.42 * tick * (1.0 - smoothstep(hr + 0.020, hr + 0.070, r)));
  wood = mix(wood, metal, 0.95 * washer);
  vec3 holeCol = mix(c1 * 0.26, c0 * 0.12, 0.4 * smoothstep(0.0, max(0.02, hr), r));
  wood = mix(wood, holeCol, 0.96 * hub);
  wood = mix(wood, c1 * 0.5, 0.45 * (1.0 - smoothstep(hr + 0.070, hr + 0.094, r)) * smoothstep(hr + 0.058, hr + 0.072, r));

  // Coverage: the face over the slab thickness.
  float dFace = r - rFace;
  float dBack = rb - rr;
  float d = min(dFace, dBack);
  vec3 col = dFace <= dBack ? wood : edgeCol;
  return vec4(inked(col, d), fill(d));
}`,
});

// A skew chisel laid against the rim: steel blade with a ground bevel and cutting edge, a ferrule and a
// turned wooden handle. Its cutting tip sits at uv (-0.92, 0).
export const chisel = defineShape({
  name: 'lathe-chisel',
  about: 'A skew chisel: steel blade with a ground bevel and bright cutting edge, a ferrule and a turned wooden handle.',
  params: { edge: 0.5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float tip = -0.92;
  float shoulder = 0.40;
  float bw = 0.082 + (p.x - tip) * 0.132;
  float dB = max(abs(p.y) - bw, max(tip - p.x, p.x - shoulder));
  float dF = max(abs(p.y) - 0.255, max(shoulder - 0.06 - p.x, p.x - 0.50));
  vec2 h0 = vec2(0.63, 0.0);
  float dH = length(p - h0) - 0.285;
  float d = min(dB, min(dF, dH));

  vec3 col;
  if (dB <= dF && dB <= dH) {
    col = mix(c0, c2, 0.22 + 0.55 * smoothstep(-0.05, 0.24, p.y));
    col = mix(col, c1, 0.48 * (1.0 - smoothstep(-0.24, 0.02, p.y)));
    float bevel = 1.0 - smoothstep(-0.52 + abs(p.y) * 0.85, -0.44 + abs(p.y) * 0.85, p.x);
    col = mix(col, mix(c2, c0, 0.35), 0.74 * bevel);
    float edgeLine = (1.0 - smoothstep(-0.86, -0.68, p.x)) * (1.0 - smoothstep(0.0, 0.022, bw - abs(p.y)));
    col = mix(col, c2, 0.78 * edgeLine);
    float grind = 1.0 - smoothstep(0.004, 0.014, abs(p.x - (-0.50 + abs(p.y) * 0.85)));
    col = mix(col, c1 * 0.78, 0.42 * grind);
  } else if (dF <= dH) {
    col = mix(c2, c1, 0.28 + 0.22 * smoothstep(-0.2, 0.2, p.y));
    col = mix(col, c0, 0.45 * smoothstep(0.45, 0.62, 0.5 + 0.5 * sin(p.x * 110.0)));
  } else {
    float g = 0.5 + 0.5 * sin(p.y * 42.0 + 1.8 * sin(p.x * 4.0 + p_seed * 5.0) + sin((p.x - 0.63) * 9.0) * 1.2);
    col = mix(c1, c2, 0.24 + 0.56 * g);
    col *= 0.78 + 0.32 * smoothstep(-0.25, 0.22, p.y);
    col = mix(col, c1 * 0.7, 0.55 * smoothstep(0.80, 0.87, p.x));
    col = mix(col, c1 * 0.62, 0.34 * (1.0 - smoothstep(0.05, 0.5, g)));
  }
  col = mix(col, c1 * 0.52, 0.55 * (1.0 - smoothstep(0.0, 0.016, abs(p.x - 0.37))));
  return vec4(inked(col, d), fill(d));
}`,
});
