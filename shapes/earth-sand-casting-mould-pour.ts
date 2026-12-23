// Shapes for earth.sand-casting-mould-pour: wooden foundry flask halves (cope and drag),
// sand-shed workbench sill, iron locating pins with travelling sheen, and the parting-dust seam.
import { defineShape } from '../core/define.ts';

/**
 * One wooden foundry flask half (upper cope when half > 0, lower drag when half < 0)
 * with timber frame rails, plank ribs, iron corner brackets, locating-pin ear lugs,
 * and an exposed packed-sand crest along the drag's parting face.
 * c0: main wooden body, c1: recessed plank panel & packed sand face, c2: iron brackets & pin lugs.
 */
export const flaskHalf = defineShape({
  name: 'earth-sand-casting-flask-half',
  about: 'A wooden foundry flask half (cope or drag) with timber rails, iron corner brackets, locating-pin lugs and packed sand.',
  params: { half: 1, sand: 0.6, wood: 0.5, bloom: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.22;
  float hSign = p_half >= 0.0 ? 1.0 : -1.0;

  // Sturdy wooden flask box with slightly chamfered outer edges.
  vec2 bHalf = vec2(ASPECT * 0.72, 0.68);
  vec2 bD = abs(q) - bHalf + vec2(0.08);
  float dBox = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.08;

  // Iron side locating-pin ear lugs near the parting edge of each flask half.
  float lugY = -hSign * 0.30;
  vec2 lugP = vec2(abs(q.x) - ASPECT * 0.78, q.y - lugY);
  vec2 lD = abs(lugP) - vec2(0.24, 0.21) + vec2(0.06);
  float dLug = length(max(lD, 0.0)) + min(max(lD.x, lD.y), 0.0) - 0.06;

  // Wooden lift cleats near the upper outer corners of the cope (half > 0).
  vec2 cleatP = vec2(abs(q.x) - ASPECT * 0.76, q.y - 0.34);
  vec2 clD = abs(cleatP) - vec2(0.18, 0.14) + vec2(0.05);
  float dCleat = length(max(clD, 0.0)) + min(max(clD.x, clD.y), 0.0) - 0.05;
  float useCleat = step(0.0, hSign);

  // Packed-sand mound peeking across the exposed top parting face of the drag (half < 0).
  float xNorm = clamp(abs(q.x) / max(ASPECT * 0.62, 0.01), 0.0, 1.0);
  float moundH = p_sand * (1.0 - xNorm * xNorm) * 0.34;
  float sandNoise = (vnoise(vec2(q.x * 4.5 + fract(SEED * 7.3) * 10.0, 1.7)) - 0.5) * 0.07;
  vec2 sandP = vec2(q.x, q.y - (0.62 + moundH * 0.48 + sandNoise));
  vec2 sD = abs(sandP) - vec2(ASPECT * 0.61, max(moundH * 0.68, 0.02)) + vec2(0.05);
  float dSand = length(max(sD, 0.0)) + min(max(sD.x, sD.y), 0.0) - 0.05;
  float useSand = step(0.0, -hSign) * step(0.02, p_sand);

  float dBody = min(dBox, dLug);
  dBody = useCleat > 0.5 ? min(dBody, dCleat) : dBody;
  float d = useSand > 0.5 ? min(dBody, dSand) : dBody;

  // Recessed timber frame panel and horizontal plank joint seam.
  vec2 innerD = abs(q) - (bHalf - vec2(0.28, 0.22));
  float panelMask = 1.0 - smoothstep(-0.04, 0.04, max(innerD.x, innerD.y));
  float grain = vnoise(vec2(q.x * 2.3 + fract(SEED * 11.1) * 12.0, q.y * 7.5));
  float plankSeam = 1.0 - smoothstep(0.025, 0.08, abs(q.y - hSign * 0.02));
  float topLight = smoothstep(-0.45, 0.60, q.y);
  vec3 woodCol = mix(c0, c1, clamp(0.14 + panelMask * 0.28 + p_wood * 0.26 * grain + plankSeam * 0.36 - topLight * 0.12, 0.0, 1.0));

  // Iron corner straps on both ends of the wooden box + side lugs painted in c2.
  float strapMask = smoothstep(ASPECT * 0.48, ASPECT * 0.54, abs(q.x));
  float lugMask = 1.0 - smoothstep(-0.02, 0.04, dLug);
  float ironMask = clamp(max(strapMask, lugMask), 0.0, 1.0);

  // Parting flange trim along the mating edge of each half.
  float lipMask = 1.0 - smoothstep(0.04, 0.13, abs(q.y + hSign * 0.60));
  vec3 col = mix(woodCol, c2, clamp(max(ironMask, lipMask * 0.78), 0.0, 1.0));

  // Exposed packed sand dome on the drag blends c1 and c0.
  float sandMask = useSand * (1.0 - smoothstep(-0.02, 0.05, dSand)) * smoothstep(0.48, 0.66, q.y);
  col = mix(col, mix(c1, c0, 0.5 + 0.35 * grain), sandMask);

  // Pin collar bushing ring on the iron lug.
  float bushing = 1.0 - smoothstep(0.04, 0.09, abs(length(lugP - vec2(0.04, 0.0)) - 0.09));
  col = mix(col, c1, bushing * lugMask * 0.5);

  float dUv = d / 1.22;
  float a = max(fill(dUv), EDGE * 0.30 * p_bloom * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Heavy wooden moulding bench sill under the drag flask, with chamfered board edge
 * and settled dust line along the bench top.
 * c0: bench timber (secondary), c1: dusted top surface (primary), c2: iron bench trim (accent).
 */
export const benchPlank = defineShape({
  name: 'earth-sand-casting-bench-plank',
  about: 'A sturdy horizontal sand-shed workbench plank supporting the lower drag flask.',
  params: { width: 0.90, thickness: 0.42, dust: 0.6, bloom: 0.35 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 bHalf = vec2(ASPECT * p_width, p_thickness);
  vec2 bD = abs(q) - bHalf + vec2(0.09);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.09;

  float grain = vnoise(vec2(q.x * 2.2 + fract(SEED * 5.7) * 9.0, q.y * 6.0));
  float topEdge = smoothstep(0.0, p_thickness, q.y);
  float endClamp = smoothstep(ASPECT * (p_width - 0.14), ASPECT * (p_width - 0.08), abs(q.x));

  vec3 col = mix(c0, c1, clamp(topEdge * p_dust * 0.65 + grain * 0.18, 0.0, 1.0));
  col = mix(col, c2, endClamp * 0.72);

  float a = max(fill(d), EDGE * 0.28 * p_bloom * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/**
 * Pair of upright iron locating pins flanking the flask halves, with flanged base collars
 * and a travelling specular lamp sheen along each shaft.
 * c0: iron pin body (accent), c1: metallic glint highlight (core), c2: flanged collar (secondary).
 */
export const locatingPins = defineShape({
  name: 'earth-sand-casting-locating-pins',
  about: 'A symmetric pair of iron foundry locating pins with flanged collars and a specular lamp sheen.',
  params: { span: 0.78, height: 0.78, radius: 0.14, glint: 0.85, slide: 0.4 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 p = vec2(abs(q.x) - ASPECT * p_span, q.y);

  // Tapered vertical pin shaft (slightly conical at the upper guide tip).
  float topTaper = 1.0 - 0.28 * smoothstep(0.18, p_height, p.y);
  float rShaft = max(p_radius * topTaper, 0.045);
  vec2 sD = abs(p) - vec2(rShaft, p_height) + vec2(rShaft * 0.72);
  float dShaft = length(max(sD, 0.0)) + min(max(sD.x, sD.y), 0.0) - rShaft * 0.72;

  // Flanged locating collar seated on the drag lug near the parting line.
  vec2 cP = vec2(p.x, p.y + 0.26);
  vec2 cD = abs(cP) - vec2(p_radius * 1.85, 0.13) + vec2(0.04);
  float dCollar = length(max(cD, 0.0)) + min(max(cD.x, cD.y), 0.0) - 0.04;

  float d = min(dShaft, dCollar);

  // Vertical metallic specular rib along the shaft + travelling lamp sheen.
  float spine = 1.0 - smoothstep(0.0, rShaft * 0.85, abs(p.x + rShaft * 0.16));
  float glintY = mix(-0.18, p_height * 0.78, clamp(p_slide, 0.0, 1.0));
  float sheenBand = exp(-pow(abs((p.y - glintY) / 0.24), 2.0)) * clamp(p_glint, 0.0, 2.0);
  float collarMask = 1.0 - smoothstep(-0.02, 0.04, dCollar);

  vec3 col = mix(c0, c2, collarMask * 0.72);
  col = mix(col, c1, clamp(spine * 0.44 + sheenBand * 0.68, 0.0, 1.0));

  // Crisp 4-point lamp glint star centered on the pin shoulder (kept well inside the quad border).
  vec2 gp = vec2(p.x, p.y - glintY);
  float gStrength = clamp(p_glint, 0.0, 1.6);
  float gx = length(vec2(gp.x * 0.62, gp.y * 2.1));
  float gy = length(vec2(gp.x * 2.1, gp.y * 0.62));
  float gStar = min(gx, gy) - 0.075 * gStrength;
  float glintA = step(0.05, p_glint) * max(fillw(gStar, 0.25), EDGE * 0.55 * gStrength * halo(max(gStar, 0.0), 0.13));

  float bodyA = max(fill(d), EDGE * 0.30 * halo(max(d, 0.0), 0.12));
  float a = max(bodyA, glintA);
  float inkD = d * max(1.0, 0.12 / max(rShaft, 0.03));
  vec3 finalCol = mix(inked(col, inkD), mix(c0, c1, 0.72), clamp(glintA * (1.0 - bodyA * 0.45), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Horizontal parting-dust seam glowing softly along the joint between cope and drag,
 * bowing slightly as the cope lifts and thinning cleanly away as sand settles.
 * c0: parting dust highlight (accent), c1: bright seam spine (core), c2: sand edge (primary).
 */
export const partingSeam = defineShape({
  name: 'earth-sand-casting-parting-seam',
  about: 'A fine horizontal seam of parting dust between the cope and drag that bows and thins cleanly away.',
  params: { width: 0.84, thickness: 0.22, bow: 0.12, bloom: 0.7 },
  thin: 'thickness',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float span = max(ASPECT * p_width, 0.05);
  float xNorm = clamp(abs(q.x) / span, 0.0, 1.0);
  float arch = p_bow * (1.0 - xNorm * xNorm);
  float grain = (vnoise(vec2(q.x * 5.2 + fract(SEED * 9.7) * 11.0, U * 2.2)) - 0.5) * 0.06;
  float y = q.y - arch - grain;
  float halfT = max(p_thickness * 0.5 * (1.0 - 0.58 * xNorm * xNorm), 0.0);

  vec2 dBox = abs(vec2(q.x, y)) - vec2(span, halfT);
  float d = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(q)));
  float keep = step(0.45 * px, halfT);
  float coreBand = 1.0 - smoothstep(0.0, max(halfT * 0.9, 0.03), abs(y));
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.85, 1.0 - xNorm * 0.5));
  col = mix(col, c1, coreBand * 0.68);

  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), max(p_thickness * 1.4, 0.05))) * keep;
  float inkD = d * max(1.0, 0.12 / max(p_thickness, 0.01));
  return vec4(inked(col, inkD), a);
}`,
});
