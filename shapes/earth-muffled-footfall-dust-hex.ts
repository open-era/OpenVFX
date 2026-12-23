// Shapes for earth.muffled-footfall-dust-hex: a cushioned quilted felt boot footprint pressed into dry stone dust
// with concentric silence-hex dampening rings, plus a delicate acoustic hush veil hovering above the landed step.
// Both stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Ground-plane dusty stone imprint: a realistic padded felt boot sole (distinct heel cup, arched instep waist,
 * broad forefoot pad, quilted felt cross-stitching) pressed into dry dust, ringed by expanding hush ripples
 * and subtle silence-hex ticks that settle quietly back into the stone.
 * c0 = secondary deep stone shadow & felt boot imprint, c1 = primary pale floor dust rim, c2 = accent silence-hex ring.
 */
export const feltHeelSeal = defineShape({
  name: 'felt-heel-seal',
  about: 'A quilted felt boot footprint pressed into dusty stone, ringed by expanding muffled silence-hex waves.',
  thin: '',
  params: {
    settle: 1,
    spread: 1,
    hex: 1,
    solid: 0,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float settleRate = clamp(1.0 / max(p_settle, 0.45), 0.55, 1.85);
  float wavePhase = fract(u);
  float pulse = sin(wavePhase * 3.14159265);
  float settleFade = pow(max(0.0, pulse), 0.62 * settleRate);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Sculpted padded boot-sole imprint (tilted slightly): compact rounded heel on left, curved arch waist, broader forefoot on right.
  vec2 hp = rot2(-0.14) * vec2(uv.x * 1.28, uv.y * 1.18);
  float heelPad = length(vec2((hp.x + 0.25) * 1.12, hp.y * 1.08)) - 0.24;
  float forePad = length(vec2((hp.x - 0.19) * 0.92, (hp.y - 0.02) * 0.96)) - 0.29;
  float archWaist = length(vec2((hp.x + 0.02) * 1.4, (hp.y + 0.06) * 1.55)) - 0.19;
  float bootD = smin(smin(heelPad, archWaist, 0.09), forePad, 0.11);
  // Subtle quilted felt diamond-stitch texture across the padded sole.
  float quilt = 0.5 + 0.5 * cos((hp.x + hp.y) * 20.0) * cos((hp.x - hp.y) * 20.0);

  // Expanding muffled dust ripple & delicate silence-hex perimeter ticks.
  float spreadK = clamp(0.72 + 0.16 * p_spread, 0.62, 0.88);
  float ripR = 0.34 + (spreadK - 0.34) * (1.0 - pow(1.0 - wavePhase, 1.8));
  float dRing = abs(r - ripR) - (p_solid > 0.5 ? 0.072 : 0.058);
  float outerR = spreadK * 0.95;
  float dOuter = abs(r - outerR) - (p_solid > 0.5 ? 0.062 : 0.048);
  float hexTick = smoothstep(0.0, 0.35, cos(ang * 8.0 + u * 6.2831853 * 0.5));
  float hexGlow = clamp(p_hex, 0.35, 1.9);

  if (p_solid > 0.5) {
    float mBoot = fill(bootD);
    float mFloor = fill(r - (outerR + 0.04));
    float mRing = fill(dRing) * step(0.14, settleFade);
    float mHex = fill(dOuter) * step(0.45, hexTick) * step(0.12, hexGlow);
    float mAll = clamp(max(mFloor, max(mRing, mHex)), 0.0, 1.0);

    vec3 col = mix(c1, c0, mBoot);
    col = mix(col, c1 * 0.85, mBoot * step(0.68, quilt) * 0.42);
    col = mix(col, c2, clamp(max(mHex, mRing * 0.85), 0.0, 1.0));
    float inkD = min(r - (outerR + 0.04), bootD) * 1.2;
    return vec4(inked(col, inkD), mAll);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float floorA = (1.0 - smoothstep(-0.06, 0.12, r - outerR)) * 0.52;
  float bootA = (1.0 - smoothstep(-0.035, 0.07, bootD)) * 0.92;
  float ringA = (1.0 - smoothstep(-0.015, 0.08, dRing)) * settleFade * 0.72;
  float hexA = (1.0 - smoothstep(-0.015, 0.065, dOuter)) * (0.3 + 0.7 * hexTick) * (0.38 + 0.34 * hexGlow) * (0.55 + 0.45 * pulse);

  vec3 col = mix(c1, c0 * (0.85 + 0.24 * quilt), clamp(bootA, 0.0, 1.0));
  col = mix(col, c2, clamp(hexA * 1.15 + ringA * 0.78, 0.0, 1.0));
  float a = clamp((max(floorA, bootA) + ringA * 0.45 + hexA * 0.5) * quadSafe, 0.0, 0.94);
  return vec4(col, a);
}`,
});

/**
 * Soft acoustic sound-dampening hush veil rising gently from the perimeter of the muffled footstep: delicate
 * twin continuous sound-suppression crescents that cradle the lifting dust cloud and sink quietly as it settles.
 * c0 = accent crisp inner hush crest, c1 = primary soft acoustic dampening veil, c2 = secondary outer shadow rim.
 */
export const muffledHushArc = defineShape({
  name: 'muffled-hush-arc',
  about: 'Delicate twin sound-dampening hush crescents cradling a muffled dust cloud and sinking as it settles.',
  thin: '',
  params: {
    settle: 1,
    hex: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float pulse = 0.5 - 0.5 * cos(u * 6.2831853);
  float settleLift = (0.12 * clamp(p_settle, 0.5, 1.6)) * pulse;
  vec2 ep = vec2(uv.x * 0.94, (uv.y + 0.24 - settleLift) * 1.18);
  float r = length(ep);
  float ang = atan(ep.y, ep.x);

  // Smooth upper acoustic dome cradling the lifted dust puff, tapering cleanly toward the floor horizon.
  float arch = smoothstep(-0.08, 0.55, sin(ang));
  float rad1 = 0.62 + 0.08 * pulse;
  float rad2 = 0.76 + 0.06 * pulse;
  float g = clamp(p_hex, 0.35, 1.85);
  float w1 = (p_solid > 0.5 ? 0.11 : 0.1) * (0.72 + 0.28 * g) * (0.55 + 0.45 * arch);
  float w2 = (p_solid > 0.5 ? 0.072 : 0.062) * (0.72 + 0.28 * g) * (0.45 + 0.55 * arch);

  float d1 = abs(r - rad1) - w1 * 0.5;
  float d2 = abs(r - rad2) - w2 * 0.5;
  float fineGlyph = 0.5 + 0.5 * cos(ang * 16.0 - u * 6.2831853);

  if (p_solid > 0.5) {
    float cut = step(0.12, g);
    float m1 = fill(d1) * step(0.28, arch) * cut;
    float m2 = fill(d2) * step(0.42, arch) * step(0.55, fineGlyph) * cut;
    float mAll = clamp(max(m1, m2), 0.0, 1.0);
    vec3 col = mix(c2, c1, m1);
    col = mix(col, c0, clamp(m2 + step(0.75, fineGlyph) * m1 * 0.65, 0.0, 1.0));
    float dMin = min(d1, d2);
    float inkD = dMin * max(1.0, 0.14 / max(w1 * 0.5, 0.01));
    return vec4(inked(col, inkD), mAll);
  }

  float quadSafe = (1.0 - smoothstep(0.74, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.98, abs(uv.y)));
  float a1 = (1.0 - smoothstep(-0.02, 0.1, d1)) * arch * (0.38 + 0.24 * g) * (0.62 + 0.38 * pulse);
  float a2 = (1.0 - smoothstep(-0.015, 0.08, d2)) * arch * (0.35 + 0.65 * fineGlyph) * (0.3 + 0.22 * g) * (0.52 + 0.48 * pulse);
  float a = clamp(max(a1, a2) * quadSafe, 0.0, 0.85);
  vec3 col = mix(c2, c1, clamp(a1 / max(a1 + a2, 0.001), 0.0, 1.0));
  col = mix(col, c0, clamp(a2 * 1.2 + fineGlyph * 0.32, 0.0, 1.0));
  return vec4(col, a);
}`,
});
