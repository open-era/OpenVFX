// Shapes for an opposed-piston light pulse: a machined piston body with a heated face,
// a glowing pulse capsule that shuttles across the gap, and an oval shock ring at a face.
import { defineShape } from '../core/define.ts';

/**
 * A side-on machined piston with its face pointing along local +x. The rear mount, barrel, mid collar
 * and head are shaded across their height from c0 to c1, trim and the glowing face plate are c2,
 * and the face is hot as `heat` approaches 1. Turn `mirror` to 1 for the right-hand piston.
 */
export const piston = defineShape({
  name: 'piston',
  about: 'A side-on machined piston whose head faces local +x, with an accent face plate heated by p_heat.',
  params: {
    /** 0 puts the head on +x, 1 mirrors it so the head faces -x. */
    mirror: 0,
    /** 0..1 brightness of the heated face plate and its bloom into the gap. */
    heat: 0.3,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sx = p_mirror > 0.5 ? -1.0 : 1.0;
  vec2 q = vec2(uv.x * ASPECT * sx, uv.y);
  float A = ASPECT;
  float faceX = A - 0.14;
  float x0 = -A + 0.10;
  float bodyLen = max(faceX - x0, 0.25);
  float headLen = clamp(0.34 * bodyLen, 0.36, 1.15);
  float headStart = faceX - headLen;

  float sdCap = sdRoundBox(q - vec2(x0 + 0.09, 0.0), vec2(0.09, 0.66), 0.05);
  float sdBarrel = sdRoundBox(q - vec2((x0 + headStart) * 0.5, 0.0),
    vec2(max((headStart - x0) * 0.5, 0.01), 0.48), 0.04);
  float collarX = headStart - 0.21;
  float sdCollar = sdRoundBox(q - vec2(collarX, 0.0), vec2(0.11, 0.68), 0.04);
  float grooveX = headStart - 0.44;
  float sdGroove = sdRoundBox(q - vec2(grooveX, 0.0), vec2(0.028, 0.50), 0.01);
  float sdHead = sdRoundBox(q - vec2((headStart + faceX) * 0.5, 0.0),
    vec2(headLen * 0.5, 0.84), 0.10);
  float sdFrame = sdRoundBox(q - vec2(faceX - 0.125, 0.0), vec2(0.125, 0.78), 0.10);
  float sdBody = min(min(sdCap, sdBarrel), min(sdCollar, sdHead));
  float sdPlate = sdRoundBox(q - vec2(faceX - 0.11, 0.0), vec2(0.075, 0.64), 0.06);

  float lit = clamp(0.5 + 0.5 * q.y, 0.0, 1.0);
  float litE = pow(lit, 1.35);
  vec3 metal = mix(c0, c1, 0.06 + 0.5 * litE);
  float sheen = exp(-pow(abs((q.y - 0.24) / 0.13), 2.0));
  metal = mix(metal, c1, sheen * 0.4);

  vec3 trimCol = mix(c2, c1, 0.18 * litE);
  trimCol = mix(trimCol, c0, 0.26 * (1.0 - litE));
  float capMask = 1.0 - smoothstep(-0.015, 0.015, sdCap);
  float collarMask = 1.0 - smoothstep(-0.015, 0.015, sdCollar);
  float frameMask = 1.0 - smoothstep(-0.015, 0.015, sdFrame);
  float trimMask = max(max(capMask, collarMask), frameMask);
  float headMask = 1.0 - smoothstep(-0.015, 0.015, sdHead);
  float grooveMask = 1.0 - smoothstep(-0.012, 0.012, sdGroove);

  vec3 headCol = mix(c0, c1, 0.38 + 0.62 * litE);
  vec3 rgb = metal;
  rgb = mix(rgb, mix(metal, c0, 0.7), grooveMask * (1.0 - trimMask));
  rgb = mix(rgb, trimCol, trimMask);
  rgb = mix(rgb, headCol, headMask * (1.0 - frameMask));

  float heat = clamp(p_heat, 0.0, 1.0);
  float plateMask = 1.0 - smoothstep(-0.02, 0.02, sdPlate);
  vec3 plateCol = mix(c2, c1, 0.25 + 0.55 * heat);
  plateCol = mix(plateCol, c0, 0.28 * (1.0 - heat));
  rgb = mix(rgb, plateCol, plateMask);
  float faceRim = (1.0 - smoothstep(0.02, 0.10, abs(q.x - (faceX - 0.035)))) *
    (1.0 - smoothstep(0.58, 0.70, abs(q.y)));
  rgb = mix(rgb, c1, faceRim * (0.3 + 0.5 * heat));

  float cover = fillw(sdBody, 0.5);
  float spillX = q.x - faceX;
  float spill = step(0.0, spillX) * halo(spillX, 0.13) *
    (1.0 - smoothstep(0.45, 0.90, abs(q.y))) * EDGE * (0.25 + 0.75 * heat) * 0.85;
  rgb = inked(rgb, sdBody * 0.8);
  rgb = mix(c2, rgb, clamp(cover / max(max(cover, spill), 1e-4), 0.0, 1.0));
  return vec4(rgb, max(cover, spill));
}`,
});

/**
 * A bright light pulse: a horizontal capsule with a hot c0 core, c1 body, c2 accent rim and soft bloom.
 * `len` and `thick` are its half-length and half-thickness in quad-height units; keep the quad sized
 * about 1.9 thick margin around the capsule so the bloom never cuts into the quad sides.
 */
export const lightPulse = defineShape({
  name: 'pulse-capsule',
  about: 'A horizontal capsule of light with a hot core, coloured body and soft outer bloom.',
  params: {
    /** Half-length of the capsule in quad-height units. */
    len: 1.5,
    /** Half-thickness of the capsule in quad-height units. */
    thick: 0.3333,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float tH = max(p_thick, 0.04);
  float Lh = max(p_len, tH);
  float ex = max(abs(q.x) - (Lh - tH), 0.0);
  float d = length(vec2(ex, q.y)) - tH;
  float k = d / tH;

  float edgeFade = (1.0 - smoothstep(0.90, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.90, 1.0, abs(uv.y)));
  float haloA = EDGE * 0.55 * halo(max(d, 0.0), tH * 1.8) * edgeFade;

  vec3 col = mix(c1, c2, 1.0 - smoothstep(-0.58, 0.02, k));
  col = mix(col, c0, 1.0 - smoothstep(-0.86, -0.36, k));
  float streak = exp(-(q.y * q.y) / max(0.05 * tH * tH, 1e-4));
  col = mix(col, c0, streak * (1.0 - smoothstep(-0.25, 0.10, k)) * 0.6);

  float body = fillw(d, 0.55);
  vec3 bodyRgb = inked(col, d * 0.85);
  float a = max(body, haloA);
  vec3 rgb = mix(c1, bodyRgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * An oval shock ring for a piston face taking an impact: a hot c0 leading edge shading inward to
 * c2 accent with a c1 band between, plus soft bloom. Place it as a [width, height] quad to stretch it.
 */
export const shockRing = defineShape({
  name: 'piston-shock',
  about: 'A ring band with a hot outer edge, a coloured inner edge and soft bloom, for face impacts.',
  params: {
    /** Ring radius as a fraction of the quad. */
    radius: 0.62,
    /** Ring band thickness as a fraction of the quad. */
    thick: 0.22,
    /** Soft bloom strength on glowing themes. */
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float radius = clamp(p_radius, 0.08, 0.90);
  float th = max(p_thick, 0.03);
  float d = abs(r - radius) - th * 0.5;
  float body = fillw(d, max(th, 0.08));
  float hr = max(0.03, min(th * 1.8, 0.94 - (radius + th * 0.5)));
  float edgeFade = (1.0 - smoothstep(0.88, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float haloA = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), hr) * edgeFade;
  float across = clamp((r - radius) / th + 0.5, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 1.0, across));
  col = mix(col, c1, 0.35 * sin(across * 3.14159));
  float inkD = d * max(1.0, 0.10 / max(th, 1e-4));
  vec3 bodyRgb = inked(col, inkD);
  float a = max(body, haloA);
  vec3 rgb = mix(c2, bodyRgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
