// A round navigation compass dial with a machined bezel, graduation ticks, an eight-point compass rose and a
// two-tone needle on a hub. When struck it takes bright branching cracks and its ten wedges slide apart with
// widening gaps, so one shape carries the intact prop, the cracking and the first instant of the break.
import { defineShape } from '../core/define.ts';

export const compassBlast = defineShape({
  name: 'compass-blast',
  about: 'A round navigation compass dial with a bezel, ticks, rose and needle that cracks and splits into sliding wedges.',
  params: {
    /** How far the bright fracture lines have reached from the centre, 0..1. */
    crack: 0,
    /** How brightly the dial is lit, 0 (at rest) to 1 (struck by lightning). */
    lit: 0,
    /** Clockwise turn of the needle from north, in radians. */
    spin: 0,
    /** Split of the dial into ten sliding wedges, 0 (whole) to 1 (blasted apart). */
    break: 0,
  },
  thin: '',
  glsl: `// Radius of an alternating long and short point star at a polar angle ang, with n points.
float cbRose(float ang, float n, float rLong, float rShort) {
  float sec = 6.2831853 / n;
  float t = ang / sec;
  float idx = floor(t + 0.5);
  float f = t - idx;
  float odd = mod(idx, 2.0);
  float rA = mix(rLong, rShort, odd);
  float rB = mix(rShort, rLong, odd);
  float th = abs(f) * sec;
  float den = rB * sin(sec - th) + rA * sin(th);
  return (rA * rB * sin(sec)) / max(den, 1e-5);
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float outerR = 0.56;
  float bezelW = 0.062;
  float innerR = outerR - bezelW;

  // Ten wedges: each one slides outward along its own direction when the dial breaks.
  float nW = 10.0;
  float sec = 6.2831853 / nW;
  float a0 = atan(uv.y, uv.x);
  float kf = floor(a0 / sec + SEED * nW);
  float centreA = (kf + 0.5 - SEED * nW) * sec;
  float localA = a0 - centreA;
  float h = hash21(vec2(mod(kf + 50.0, 37.0), 2.0 + SEED * 61.0));
  // Angular trim on each side of the wedge; zero while the dial is whole so no seam shows.
  float gapOn = clamp(p_break * 14.0, 0.0, 1.0);
  float trim = gapOn * (0.018 + 0.042 * h);
  float edgeAt = sec * 0.5 - trim;
  float hardCut = 1.0 - step(edgeAt, abs(localA));
  float softCut = 1.0 - smoothstep(edgeAt - 0.01, edgeAt + 0.01, abs(localA));
  float wedge = mix(1.0, mix(hardCut, softCut, soft), gapOn);

  vec2 dir = vec2(cos(centreA), sin(centreA));
  float slide = p_break * (0.07 + 0.22 * h);
  vec2 uv2 = uv - dir * slide;
  float r = length(uv2);
  if (r > outerR + 0.13) return vec4(0.0);

  float lit = clamp(p_lit, 0.0, 1.25);

  // Face plate: deep secondary warming toward primary as the strike lights it.
  vec3 face = mix(c1 * 0.52, mix(c1, c0, 0.30), 0.3 + 0.55 * lit);
  face *= 0.8 + 0.2 * (1.0 - smoothstep(0.0, innerR, r));

  // Two faint engraved rings on the face.
  float ringD = min(abs(r - innerR * 0.78), abs(r - innerR * 0.34)) - max(0.0045, PIXEL * 0.45);
  face = mix(face, c2, fillw(ringD, 0.07) * 0.5);

  // Polar angle clockwise from north, 0..TAU.
  float ang = mod(atan(uv2.x, uv2.y) + 6.2831853, 6.2831853);

  // Eight-point compass rose, each point split light and shade, held in the accent colour.
  float sb = cbRose(ang, 8.0, innerR * 0.7, innerR * 0.27);
  float halfStar = step(0.0, fract(ang / (6.2831853 / 8.0) + 0.5) - 0.5);
  vec3 star = mix(mix(c1, c2, 0.55), mix(c2, c0, 0.1 + 0.2 * lit), 0.5 + 0.25 * lit);
  star = mix(star * 0.66, star, halfStar);
  face = mix(face, star, fillw(r - sb, 0.2));

  // Graduation ticks: sixteen short ones and four longer cardinal ones.
  float nT = 16.0;
  float secT = 6.2831853 / nT;
  float aT = abs(mod(ang + secT * 0.5, secT) - secT * 0.5);
  float halfT = max(0.0065, PIXEL * 0.55);
  float dTick = max(aT * r - halfT, max(r - innerR * 0.95, innerR * 0.81 - r));
  face = mix(face, mix(c2, c0, 0.35), fillw(dTick, 0.09) * 0.95);
  float sec4 = 6.2831853 / 4.0;
  float aC = abs(mod(ang + sec4 * 0.5, sec4) - sec4 * 0.5);
  float dCard = max(aC * r - halfT * 1.6, max(r - innerR * 0.95, innerR * 0.71 - r));
  face = mix(face, mix(c2, c0, 0.2), fillw(dCard, 0.11));

  // North marker: a small triangle pointing in under the bezel.
  vec2 np = uv2 - vec2(0.0, innerR * 0.87);
  float nt = clamp((np.y + innerR * 0.075) / max(innerR * 0.15, 1e-4), 0.0, 1.0);
  float dNorth = max(abs(np.x) - innerR * 0.054 * nt, abs(np.y) - innerR * 0.075);
  face = mix(face, mix(c2, c0, 0.25), fillw(dNorth, 0.09));

  // Needle: a slim two-tone diamond that turns on the hub; the bright north half stands out against the face.
  vec2 q = rot2(p_spin) * uv2;
  float tip = innerR * 0.72;
  float wid = innerR * 0.14;
  float needleHalf = wid * (1.0 - clamp(abs(q.y) / tip, 0.0, 1.0));
  float dNeedle = max(abs(q.x) - needleHalf, abs(q.y) - tip);
  vec3 nCol = q.y >= 0.0 ? mix(c2, c0, 0.14 + 0.16 * lit) : mix(c1 * 0.7, c0, 0.12 + 0.1 * lit);
  face = mix(face, inked(nCol, dNeedle), fillw(dNeedle, 0.2));
  float dHub = r - innerR * 0.13;
  face = mix(face, inked(mix(c0, c2, 0.3), dHub), fillw(dHub, 0.2));
  float dPin = r - innerR * 0.05;
  face = mix(face, c0, fillw(dPin, 0.1));

  // Machined bezel in the accent colour with a diagonal sheen that ignites when struck.
  float dBez = abs(r - (innerR + bezelW * 0.5)) - bezelW * 0.5;
  float sheen = smoothstep(-0.65, 0.7, uv2.y - uv2.x * 0.6);
  vec3 bez = mix(c2, c0, 0.12 + 0.42 * sheen);
  bez = mix(bez, mix(c2, c0, 0.55), 0.4 * clamp(lit, 0.0, 1.0));
  face = mix(face, bez, fillw(dBez, 0.24));

  // Bright branching cracks racing out from the centre across the face.
  float ca = ang / 6.2831853 * 5.0 + SEED * 5.0;
  float ci = floor(ca);
  float cf = fract(ca) - 0.5;
  float jag = (vnoise(vec2(r * 11.0 + ci * 11.0, ci * 2.7 + SEED * 17.0)) - 0.5) * 0.09;
  float cDist = abs(cf + jag) * (6.2831853 / 5.0) * r;
  float cReach = p_crack * (0.68 + 0.32 * hash21(vec2(mod(ci + 20.0, 5.0), 4.0 + SEED * 9.0)));
  float crackM = fillw(cDist - max(0.0095, PIXEL * 0.7), 0.12)
    * step(0.001, p_crack) * smoothstep(cReach, cReach - 0.045, r) * step(r, innerR);
  face = mix(face, mix(c0, c2, 0.35), crackM);

  float dOuter = r - outerR;
  float body = fill(dOuter) * wedge;
  float haloA = EDGE * (0.1 + 0.5 * clamp(lit, 0.0, 1.0)) * halo(max(dOuter, 0.0), 0.09) * wedge;
  float a = max(body, haloA);
  vec3 outCol = body > 0.01 ? inked(face, dOuter) : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});
