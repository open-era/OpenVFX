// Riveted cast-bronze guardian plate with creeping verdigris seam lace for earth.bronze-statue-green-wake.
import { defineShape } from '../core/define.ts';

/**
 * A chamfered cast-bronze guardian plate with raised beveled rim, welded casting seams, domed forge rivets, and
 * organic verdigris patina lace creeping outward from every joint while warm metal gleams beneath.
 */
export const bronzeSeamPlate = defineShape({
  name: 'bronze-seam-plate',
  about: 'Chamfered riveted bronze guardian plate with glowing welded seams and creeping verdigris patina lace.',
  params: { creep: 0.65, seam: 1.0, patina: 1.0, gleam: 0.25, open: 1.0 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.15);
  if (op <= 0.01) return vec4(0.0);

  // Generous 1.32x margin inside the quad so outer glow and shoulder arcs never clip the border.
  vec2 p = (uv * 1.32) / max(op, 0.08);
  vec2 q = vec2(abs(p.x), p.y);

  // Sculpted chamfered octagonal bronze breastplate silhouette (broader shoulders, tapered plinth base).
  float halfW = mix(0.46, 0.72, smoothstep(-0.74, 0.34, q.y)) - 0.14 * smoothstep(0.36, 0.76, q.y);
  vec2 b = vec2(halfW, 0.74);
  vec2 dd = abs(vec2(q.x, q.y)) - b + vec2(0.11);
  float plateD = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.11;

  // Raised beveled bronze border running inside the plate edge.
  float rimD = abs(plateD + 0.09) - 0.036;

  // Three forged casting seams: central spine weld, twin diagonal shoulder welds, and lower rib welds.
  float dSeam0 = segDist(q, vec2(0.0, -0.66), vec2(0.0, 0.14));
  float dSeam1 = segDist(q, vec2(0.0, 0.14), vec2(0.55, 0.44));
  float dSeam2 = segDist(q, vec2(0.0, -0.22), vec2(0.46, -0.34));
  float seamD = min(dSeam0, min(dSeam1, dSeam2));

  // Forged central medallion boss and six pairs of domed rivets flanking the welded seams.
  float bossD = length(q - vec2(0.0, 0.14)) - 0.105;
  float r0 = length(q - vec2(0.16, -0.50));
  float r1 = length(q - vec2(0.28, -0.14));
  float r2 = length(q - vec2(0.34, 0.44));
  float r3 = length(q - vec2(0.50, 0.20));
  float rivetD = min(min(r0, r1), min(r2, r3)) - 0.045;

  float seamW = clamp(p_seam, 0.45, 1.75);
  float patAmt = clamp(p_patina, 0.35, 1.75);
  float cr = clamp(p_creep, 0.0, 1.0);

  // Organic lacy patina contour creeping outward from every weld channel and rivet collar.
  float lace1 = sin(q.x * 23.0 + q.y * 19.0 - cr * 2.4);
  float lace2 = cos(q.x * 39.0 - q.y * 31.0 + cr * 1.8);
  float lace3 = sin((q.x + q.y) * 54.0);
  float lace = 0.5 + 0.26 * lace1 + 0.15 * lace2 + 0.09 * lace3;

  float patReach = (0.036 + 0.142 * patAmt) * (0.28 + 0.82 * cr);
  float sourceD = min(seamD, min(rivetD + 0.02, bossD + 0.025));
  float patD = sourceD - patReach * (0.48 + 0.72 * lace);
  float seamCrackD = seamD - (0.018 + 0.022 * seamW);

  // Diagonal warm metallic gleam sweeping slowly across the cast bronze surface.
  float gPos = sin(p_gleam * 6.2831853) * 0.72;
  float gleamBand = exp(-pow(abs((p.x * 0.62 + p.y * 0.78 - gPos) / 0.24), 2.0));

  if (EDGE < 0.2) {
    float stepP = min(length(dFdx(p)), length(dFdy(p)));
    float vis = step(0.45 * max(stepP, PIXEL * 1.32), 0.14 * op);
    float cov = fill(plateD) * vis;

    // Flat cel bands: aged bronze plate (c1), creeping verdigris lace (c0), waking seam & bevel accent (c2).
    vec3 col = mix(c1, mix(c1, c2, 0.42), step(rimD, 0.0));
    col = mix(col, mix(c1, c2, 0.55), step(0.62, gleamBand) * 0.65);
    // Creeping patina film with crisp lacy outer fringe.
    float inPat = step(patD, 0.0);
    float laceEdge = step(abs(patD), 0.036);
    col = mix(col, c0, inPat);
    col = mix(col, mix(c0, c2, 0.55), laceEdge * inPat);
    // Welded seam channels, boss ring, and domed rivets gleam in accent.
    float hotSeam = clamp(step(seamCrackD, 0.0) + step(abs(bossD + 0.02), 0.028 * seamW) + step(rivetD, 0.0), 0.0, 1.0);
    col = mix(col, c2, hotSeam);
    return vec4(inked(col, plateD * 1.25), cov);
  }

  float body = fillw(plateD, 0.075);
  float inPlate = (1.0 - smoothstep(-0.03, 0.03, plateD));

  // Sculpted bronze base (c1) with beveled rim highlight and warm moving metallic sheen.
  float bevel = (1.0 - smoothstep(-0.02, 0.03, rimD));
  vec3 bronze = mix(c1 * 0.78, c1, 0.55 + 0.45 * (1.0 - abs(p.x) * 0.55));
  bronze = mix(bronze, mix(c1, c2, 0.48), bevel * 0.55 + gleamBand * 0.42);

  // Crusted verdigris patina lace (c0) crawling outward along seams & rivets.
  float patMask = (1.0 - smoothstep(-0.028, 0.035, patD)) * inPlate;
  float laceFringe = exp(-pow(abs(patD / 0.042), 2.0)) * inPlate;
  vec3 col = mix(bronze, c0, patMask * 0.92);
  col = mix(col, mix(c0, c2, 0.6), laceFringe * 0.62);

  // Waking hairline weld glow, central forged boss, and rivets (c2).
  float seamCore = (1.0 - smoothstep(-0.015, 0.024, seamCrackD)) * inPlate;
  float seamHalo = exp(-pow(max(seamCrackD, 0.0) / (0.075 * seamW), 2.0)) * inPlate;
  float bossRing = exp(-pow(abs(bossD) / 0.035, 2.0)) * inPlate;
  float rivetMask = (1.0 - smoothstep(-0.015, 0.02, rivetD)) * inPlate;
  float wakeAccent = clamp(seamCore + seamHalo * 0.52 + bossRing * 0.75 + rivetMask * 0.85, 0.0, 1.0);
  col = mix(col, c2, wakeAccent);

  // Soft waking aura around the bronze silhouette, comfortably inside the 1.32x quad margin.
  float outerHalo = EDGE * 0.28 * halo(max(plateD, 0.0), 0.14) * (0.7 + 0.3 * cr);
  vec3 haloCol = mix(c0, c2, 0.35 + 0.25 * cr);
  vec3 finalCol = mix(haloCol, col, clamp(body * 1.15, 0.0, 1.0));
  float a = clamp(max(body, outerHalo), 0.0, 1.0);
  return vec4(inked(finalCol, plateD * 1.25), a);
}`,
});
