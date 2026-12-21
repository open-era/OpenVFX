import { defineShape } from '../core/define.ts';

// A frog's head in profile facing +x, drawn inside a square quad. The mouth opens toward the tongue.
export const frogJaw = defineShape({
  name: 'frog-jaw',
  about: 'A round frog head in profile with a bulging eye, nostril dots and a jaw that opens to release the tongue.',
  params: { gape: 0, shine: 1 },
  glsl: `float blob(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float lift = 0.07 * p_gape;
  float drop = 0.19 * p_gape;
  float dUpper = blob(uv, vec2(-0.12, 0.18 + lift), vec2(0.80, 0.42));
  float dSnout = blob(uv, vec2(0.38, 0.12 + 0.05 * p_gape), vec2(0.44, 0.32));
  float dLower = blob(uv, vec2(-0.10, -0.20 - drop), vec2(0.84, 0.30));
  float dBack = blob(uv, vec2(-0.38, 0.0), vec2(0.46, 0.48));
  float dBody = min(min(dUpper, dSnout), min(dLower, dBack));

  // The mouth wedge hinges behind the snout and widens toward the front.
  float lipY = -0.03 + 0.03 * sin(uv.x * 2.4);
  float halfGap = max(0.0, uv.x + 0.44) * 0.25 * p_gape;
  float dGap = max(abs(uv.y - lipY) - halfGap, -(uv.x + 0.44));
  dBody = max(dBody, -dGap);

  // Dark throat behind the lips, clipped to the head so it does not spill past the snout.
  float dFace = blob(uv, vec2(-0.02, 0.0), vec2(0.86, 0.54));
  float dCavity = max(dGap, dFace);

  vec2 eyeC = vec2(-0.13, 0.63 + 0.03 * p_gape);
  float dDome = length(uv - eyeC) - 0.275;
  float dHead = min(dBody, dDome);
  float dAll = min(dHead, dCavity);

  // Shade the body from a lit back to a shaded belly.
  float lit = clamp(0.50 + 0.40 * (-uv.x * 0.55 + uv.y * 0.85), 0.0, 1.0);
  vec3 body = mix(c1, c0, lit);
  body = mix(body, c2, 0.24 * smoothstep(0.25, 0.75, lit) * p_shine);

  // Cheek and back spots.
  float spots = min(
    min(length(uv - vec2(-0.52, 0.24)) - 0.085, length(uv - vec2(-0.60, -0.08)) - 0.065),
    min(length(uv - vec2(-0.34, 0.44)) - 0.055, length(uv - vec2(0.22, 0.36)) - 0.045));
  body = mix(body, c1 * 0.74, fillw(spots, 0.09));

  // A pale lip edge along the opening.
  float lip = fillw(abs(dGap) - 0.042, 0.28) * fillw(dFace, 0.5) * p_gape;
  body = mix(body, mix(c0, c2, 0.42), lip * 0.55);

  // The throat sits in shadow, with a hint of the tongue's light near the front.
  vec3 throat = mix(c1, c0, 0.18) * 0.56;
  throat = mix(throat, c2 * 0.72, 0.18 * p_gape * smoothstep(-0.1, 0.7, uv.x));
  float mCavity = fillw(dCavity, 0.30);
  vec3 paint = mix(body, throat, mCavity);

  // A closed mouth still has a crease along the lip line.
  float crease = fillw(abs(uv.y - lipY) - 0.024, 0.25) * fillw(dFace, 0.5) * (1.0 - p_gape);
  paint = mix(paint, mix(c1, c0, 0.06) * 0.5, crease * 0.62);

  // Bulging eye: bright dome, pale iris ring, dark horizontal pupil and a glint.
  float mDome = fillw(dDome, 0.45);
  vec3 eyeball = mix(c0, c2, 0.34);
  paint = mix(paint, eyeball, mDome);
  vec2 irisC = eyeC + vec2(0.04, 0.0);
  float dIris = length(uv - irisC) - 0.188;
  paint = mix(paint, c2, fillw(dIris, 0.30) * mDome);
  float dPupil = length((uv - irisC - vec2(0.014, 0.0)) * vec2(1.0, 1.52)) - 0.082;
  paint = mix(paint, mix(c1 * 0.34, c0, 0.06), fillw(dPupil, 0.16) * mDome);
  float dGlint = length(uv - irisC - vec2(-0.062, 0.086)) - 0.038;
  paint = mix(paint, c2, fillw(dGlint, 0.20) * mDome * p_shine);

  // Two nostril dots on top of the snout.
  float dNostril = min(
    length(uv - vec2(0.52, 0.30 + 0.05 * p_gape)) - 0.038,
    length(uv - vec2(0.65, 0.24 + 0.05 * p_gape)) - 0.032);
  paint = mix(paint, c1 * 0.48, fillw(dNostril, 0.10) * fillw(dBody, 0.5));

  return vec4(inked(paint, dAll), fillw(dAll, 0.42));
}`,
});

// The sticky pad at the end of the tongue. Local +x points along the tongue into the glyph.
export const tongueTip = defineShape({
  name: 'frog-tongue-tip',
  about: 'A heart-shaped sticky pad with two forward lobes and a hot central nib that leads the tongue stroke.',
  params: { heat: 0.5, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.10;
  float d = length(p - vec2(-0.10, 0.0)) - 0.56;
  d = min(d, length(p - vec2(0.22, 0.30)) - 0.40);
  d = min(d, length(p - vec2(0.22, -0.30)) - 0.40);
  float notch = length(p - vec2(0.68, 0.0)) - 0.43;
  d = max(d, -notch);

  vec3 body = mix(c1, c0, clamp(0.42 + 0.56 * p.y, 0.0, 1.0));
  body = mix(body, c0, 0.30 * smoothstep(0.1, 0.55, p.x));
  float pad = (length((p - vec2(0.16, 0.0)) / vec2(0.30, 0.26)) - 1.0) * 0.27;
  body = mix(body, c2, fillw(pad, 0.32) * (0.32 + 0.38 * p_heat));
  float nib = length(p - vec2(0.30, 0.0)) - 0.14;
  body = mix(body, c2, fillw(nib, 0.28) * (0.45 + 0.55 * p_heat));
  float glint = length(p - vec2(-0.10, 0.24)) - 0.10;
  body = mix(body, c2, fillw(glint, 0.30) * 0.8 * p_shine);

  return vec4(inked(body, d), fillw(d, 0.52));
}`,
});
