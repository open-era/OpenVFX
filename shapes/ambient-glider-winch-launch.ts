// Shapes for Glider Winch Launch:
// 1. winchGrassBase: airfield grass strip edge, tufted blades, steel winch skid frame and low sunbeam.
// 2. winchSteelDrum: turning bolted steel winch drum flange with wound cable barrel, worn bare-metal rim and rust blooms.
// 3. winchFlangeGlint: crisp low-sun specular arc and 4-point optical glint flashing off the worn steel flange rim.
import { defineShape } from '../core/define.ts';

/** Grass strip edge, heavy steel winch mounting skid A-frame, and subtle low morning sunbeam. */
export const winchGrassBase = defineShape({
  name: 'winch-grass-base',
  about: 'Airfield grass strip edge, sturdy steel winch base skid frame and low raking sunlight.',
  params: {
    open: 1,
    sun: 1,
    solid: 0,
  },
  glsl: `
vec4 gwlOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Scale around base centre (0, -0.42) on close so everything shrinks cleanly into the ground line.
  vec2 p = (uv - vec2(0.0, -0.42)) / max(op, 0.1) + vec2(0.0, -0.42);
  float on = step(mix(1e-4, 0.65 * px, S), 0.18 * op);

  // Subtle low morning sunbeam raking down from upper-left across the winch drum (soft themes only).
  vec2 sDir = normalize(vec2(0.78, -0.62));
  vec2 sPerp = vec2(-sDir.y, sDir.x);
  float across = dot(p - vec2(-0.18, 0.12), sPerp);
  float along = dot(p, sDir);
  float beam = (1.0 - smoothstep(0.06, 0.44, abs(across)))
    * (1.0 - smoothstep(0.45, 0.88, abs(along)))
    * 0.22 * clamp(p_sun, 0.4, 1.6) * (1.0 - S) * op;
  vec4 col = vec4(mix(c1, c2, 0.45), clamp(beam, 0.0, 0.34));

  // Sturdy steel A-frame winch mounting cradle legs & bottom skid bar sitting on the grass edge.
  float skidY = -0.54;
  float legH = max(0.045, 0.9 * PIXEL * S);
  float dSkid = max(abs(p.x) - 0.68, abs(p.y - skidY) - legH);
  // Twin angled steel A-frame struts rising from skid (-0.42, -0.54) and (+0.42, -0.54) toward drum axle (0, 0.05).
  float legT = clamp((p.y - skidY) / 0.56, 0.0, 1.0);
  float legX = mix(0.44, 0.14, legT);
  float dLegs = max(abs(abs(p.x) - legX) - max(0.042, 0.85 * PIXEL * S), max(skidY - p.y, p.y - 0.04));
  float dFrame = min(dSkid, dLegs);
  float frameA = max(fillw(dFrame, 0.2), (1.0 - S) * EDGE * 0.25 * halo(max(dFrame, 0.0), 0.05)) * on;
  float frameInk = dFrame * max(1.0, 0.18 / max(legH * op, 1e-4));
  vec3 frameC = mix(c0, c1, smoothstep(-0.56, 0.02, p.y) * 0.35);
  col = gwlOver(vec4(inked(frameC, frameInk), clamp(frameA, 0.0, 1.0)), col);

  // Organic tufted airfield grass strip mound hugging the bottom skid (-0.82 .. +0.82, y around -0.60).
  float tuft = 0.046 * sin(p.x * 13.0 + 0.5) + 0.030 * sin(p.x * 27.0 + 1.9) + 0.016 * cos(p.x * 43.0);
  float edgeTaper = 1.0 - smoothstep(0.56, 0.84, abs(p.x));
  float grassTop = -0.52 + tuft * edgeTaper - 0.05 * (1.0 - edgeTaper);
  float grassBot = -0.66 + 0.05 * (1.0 - edgeTaper);
  float dGrass = max(abs(p.x) - 0.82, max(grassBot - p.y, p.y - grassTop));
  float grassA = max(fillw(dGrass, 0.22), (1.0 - S) * EDGE * 0.28 * halo(max(dGrass, 0.0), 0.05)) * on;
  float sunEdge = smoothstep(grassTop - 0.06, grassTop, p.y) * (1.0 - smoothstep(-0.55, 0.65, p.x));
  vec3 grassC = mix(c0, c1, clamp(0.18 + 0.52 * sunEdge, 0.0, 0.85));
  float grassInk = dGrass * max(1.0, 0.18 / max(0.08 * op, 1e-4));
  col = gwlOver(vec4(inked(grassC, grassInk), clamp(grassA, 0.0, 1.0)), col);

  return col;
}`,
});

/** Rotating bolted steel winch drum flange with bare-metal worn rim, cable wraps and spreading bolt-head rust blooms. */
export const winchSteelDrum = defineShape({
  name: 'winch-steel-drum',
  about: 'A turning steel winch drum with wound cable barrel, bare-metal worn rim, six hex bolts and spreading rust blooms.',
  params: {
    angle: 0,
    wear: 1,
    rust: 1,
    sun: 1,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 gwlDOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TAU_F = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.04) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Drum centre sits at (0, 0.06) above the grass skid; scale around it on open/close.
  vec2 cPos = vec2(0.0, 0.06);
  vec2 p = (uv - cPos) / max(op, 0.1) + cPos;
  vec2 q = p - cPos;
  float on = step(mix(1e-4, 0.65 * px, S), 0.3 * op);

  // 1. Rear flange & wound steel cable barrel peeking out cleanly to the right (+0.20) for 3/4 depth!
  vec2 rearQ = q - vec2(0.20, 0.03);
  float rearR = 0.44;
  float dRear = length(rearQ) - rearR;
  // Stepped cylindrical cable barrel connecting front flange (0,0) to rear flange (0.20,0.03).
  float dBarrel = max(abs(q.y - 0.015) - 0.34, max(-0.02 - q.x, q.x - 0.22));
  float dBack = min(dRear, dBarrel);
  float backA = max(fillw(dBack, 0.22), (1.0 - S) * EDGE * 0.25 * halo(max(dBack, 0.0), 0.055)) * on;
  // Winding steel cable groove lines scrolling steadily across the barrel as the drum turns!
  float wrapPhase = fract((q.y * 12.0) - p_angle / TAU_F * 2.0);
  float wrapRidge = smoothstep(0.2, 0.5, wrapPhase) * (1.0 - smoothstep(0.5, 0.85, wrapPhase));
  vec3 backC = mix(c1, c2, clamp(0.18 + 0.48 * wrapRidge * step(-0.02, q.x) * step(q.x, 0.20), 0.0, 0.8));
  float backInk = dBack * max(1.0, 0.12 / max(0.32 * op, 1e-4));
  vec4 col = vec4(inked(backC, backInk), clamp(backA, 0.0, 1.0));

  // 2. Main circular front steel flange (radius 0.49) turning smoothly by p_angle!
  float R = 0.49;
  float r = length(q);
  float dDisc = r - R;
  float discA = max(fillw(dDisc, 0.22), (1.0 - S) * EDGE * 0.34 * halo(max(dDisc, 0.0), 0.07)) * on;
  if (discA > 0.002) {
    // Rotate coordinates by -p_angle so painted wear, ribs, bolts and rust blooms spin with the steel drum!
    vec2 rq = rot2(-p_angle) * q;
    float ang = atan(rq.y, rq.x);

    // Base painted steel drum face (c0 = primary) with subtle radial brushed shading + low-sun directional sheen.
    float sunDot = dot(normalize(q + vec2(1e-4, 0.0)), normalize(vec2(-0.68, 0.73)));
    vec3 faceC = mix(mix(c0, c1, 0.28), c0, smoothstep(-0.85, 0.75, sunDot));

    // Six stamped structural spoke ribs radiating from the centre hub (rotating with the drum!).
    float spokeAng = abs(fract(ang / TAU_F * 6.0 + 0.5) - 0.5) * TAU_F / 6.0;
    float dSpoke = spokeAng * r - max(0.026, 0.8 * PIXEL * S);
    float spokeMask = fillw(dSpoke, 0.14) * step(0.14, r) * step(r, R - 0.09);
    faceC = mix(faceC, mix(c0, c1, 0.42), spokeMask * 0.65);

    // Worn bare-metal outer rim band where paint has chipped away to bright steel (scaled by p_wear!).
    float wearW = clamp(0.068 * p_wear, 0.028, 0.135);
    float wearNoise = 0.024 * (vnoise(rq * 11.0 + vec2(3.1, 1.7)) - 0.5);
    float wearMask = smoothstep(R - wearW - 0.02 + wearNoise, R - wearW * 0.28 + wearNoise, r);
    float sunRim = smoothstep(0.1, 0.92, sunDot) * clamp(p_sun, 0.4, 1.6);
    faceC = mix(faceC, mix(c2, mix(c2, c0, 0.18), 0.2 * (1.0 - sunRim)), wearMask * 0.94);

    // Six rotating bolt heads at radius boltR = 0.31, each surrounded by a localized weathered rust bloom!
    float boltR = 0.305;
    float cellIdx = floor(ang / TAU_F * 6.0 + 0.5);
    float bAng = cellIdx * (TAU_F / 6.0);
    vec2 boltPos = vec2(cos(bAng), sin(bAng)) * boltR;
    vec2 bp = rq - boltPos;
    float bDist = length(bp);

    // Organic rust bloom spreading outward from each bolt head (scaled by p_rust, kept refined so painted drum reads!).
    float rustRad = 0.036 + 0.056 * clamp(p_rust, 0.25, 1.9);
    float nRust = vnoise(rq * 16.0 + vec2(7.3, 2.9));
    float rustEdge = bDist - rustRad * (0.68 + 0.58 * nRust);
    float rustCov = mix(1.0 - smoothstep(-0.025, 0.035, rustEdge), fillw(rustEdge, 0.16), S)
      * smoothstep(R - 0.03, R - 0.08, r);
    // Warm weathered rust bloom painted strictly with theme roles (c1 secondary deepened with c2 accent).
    vec3 rustCol = mix(c1, c2, 0.18);
    faceC = mix(faceC, rustCol, clamp(rustCov * clamp(0.48 + 0.46 * p_rust, 0.25, 0.92), 0.0, 0.88));

    // Crisp raised hex bolt head sitting right inside each rust bloom!
    float boltSize = max(0.032, 0.9 * PIXEL * S);
    float dBolt = bDist - boltSize;
    float boltCov = fillw(dBolt, 0.14);
    faceC = mix(faceC, c2, boltCov * 0.95);

    // Central raised steel drive axle & collar hub at (0, 0).
    float dHub = r - 0.145;
    float hubCov = fillw(dHub, 0.18);
    float dAxle = r - 0.068;
    float axleCov = fillw(dAxle, 0.16);
    faceC = mix(faceC, mix(c1, c2, 0.32), hubCov * 0.85);
    faceC = mix(faceC, c2, axleCov * 0.92);

    float discInk = dDisc * max(1.0, 0.12 / max(R * op, 1e-4));
    col = gwlDOver(vec4(inked(faceC, discInk), clamp(discA, 0.0, 1.0)), col);
  }
  return col;
}`,
});

/** Crisp low-sun rim glint arc and 4-point optical star flashing off the turning bare-metal flange rim. */
export const winchFlangeGlint = defineShape({
  name: 'winch-flange-glint',
  about: 'Bright low-sun rim glint arc and four-point optical star catching the steel winch flange.',
  params: {
    flash: 1,
    wear: 1,
    open: 1,
    solid: 0,
  },
  glsl: `
vec4 gwlGOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.0);
  if (op < 0.04 || fl < 0.02) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 cPos = vec2(0.0, 0.06);
  vec2 p = (uv - cPos) / max(op, 0.1) + cPos;
  vec2 q = p - cPos;
  float R = 0.475;
  float r = length(q);

  // Curved bare-metal rim highlight arc on the upper-left sun-facing edge of the flange (~135 deg).
  vec2 sunDir = normalize(vec2(-0.68, 0.73));
  float angMatch = dot(normalize(q + vec2(1e-4, 0.0)), sunDir);
  float arcMask = smoothstep(0.45, 0.94, angMatch);
  float arcW = max(mix(0.024, 0.036, S) * (0.65 + 0.55 * clamp(p_wear, 0.4, 1.6)) * (0.45 + 0.55 * fl), 0.85 * PIXEL * S);
  float dArc = abs(r - R) - arcW * 0.5;
  float on = step(mix(1e-4, 0.65 * px, S), arcW * op);
  float arcA = max(fillw(dArc, 0.18), (1.0 - S) * EDGE * 0.72 * halo(max(dArc, 0.0), 0.09))
    * arcMask * mix(0.45 + 0.55 * fl, 1.0, S) * step(mix(0.05, 0.2, S), fl * arcMask) * on;
  vec4 col = vec4(mix(c0, c1, clamp(0.35 + 0.65 * fl, 0.0, 1.0)), clamp(arcA, 0.0, 1.0));

  // Crisp 4-point optical sun-glint star perched right on the upper-left worn rim catch point!
  vec2 starPos = sunDir * R;
  vec2 sp = rot2(0.35) * (q - starPos);
  float reach = min(0.28, (0.06 + 0.19 * fl) * (0.75 + 0.25 * clamp(p_wear, 0.4, 1.6)));
  float aw = max(0.018 * (0.55 + 0.55 * fl), 0.8 * PIXEL * S);
  float dH = max(abs(sp.y) - aw * (1.0 - clamp(abs(sp.x) / max(reach, 1e-4), 0.0, 0.95)), abs(sp.x) - reach);
  float dV = max(abs(sp.x) - aw * (1.0 - clamp(abs(sp.y) / max(reach, 1e-4), 0.0, 0.95)), abs(sp.y) - reach);
  float dCore = length(sp) - aw * 1.45;
  float dStar = min(min(dH, dV), dCore);
  float starOn = step(mix(0.08, 0.28, S), fl) * on;
  float starA = max(fillw(dStar, 0.16), (1.0 - S) * EDGE * 0.75 * halo(max(dStar, 0.0), 0.09))
    * mix(fl, 1.0, S) * starOn;
  vec3 starC = mix(c0, c1, clamp(0.45 + 0.55 * (1.0 - smoothstep(0.0, reach * 0.55, length(sp))), 0.0, 1.0));
  col = gwlGOver(vec4(starC, clamp(starA, 0.0, 1.0)), col);
  return col;
}`,
});
