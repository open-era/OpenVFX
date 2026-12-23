// Shapes for projectile.thrown-blade: a crisp spinning blade silhouette (knife, throwing star, or axe) and a round
// rotational motion-blur smear that trails behind the spin.
import { defineShape } from '../core/define.ts';

/**
 * A sharp thrown weapon inside [-0.78, 0.78] so nothing clips the quad border.
 * profile: 0 = throwing knife, 1 = four-point throwing star, 2 = throwing axe.
 * c0 = primary blade bevel, c1 = secondary shaded facet / handle, c2 = accent cutting edge & trim.
 */
export const thrownBlade = defineShape({
  name: 'thrown-blade',
  about: 'A sharp thrown knife, four-point throwing star, or throwing axe with metallic bevels and an accent cutting edge.',
  params: { profile: 0, glint: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 edgeDist = 1.0 - abs(uv);
  float quadMask = step(0.02, min(edgeDist.x, edgeDist.y));

  // ---- Profile 0: Throwing knife along +x (broad tapered blade from -0.10 to +0.78, guard at -0.14, grip to -0.68).
  float bladeT = clamp((uv.x + 0.12) / 0.9, 0.0, 1.0);
  float bladeHalfH = 0.23 * pow(clamp(1.0 - bladeT, 0.0, 1.0), 0.68) * smoothstep(-0.18, -0.02, uv.x);
  float dKnifeBlade = max(max(abs(uv.y) - bladeHalfH, uv.x - 0.78), -0.12 - uv.x);
  float dGuard = sdBox2(uv - vec2(-0.14, 0.0), vec2(0.055, 0.28));
  float dGrip = sdBox2(uv - vec2(-0.43, 0.0), vec2(0.24, 0.095));
  float dPommel = length(uv - vec2(-0.68, 0.0)) - 0.105;
  float dKnife = min(min(dKnifeBlade, dGuard), min(dGrip, dPommel));
  float knifeEdge = smoothstep(-0.08, -0.008, dKnifeBlade) * step(-0.1, uv.x);
  vec3 knifeCol = uv.x < -0.1 ? mix(c1, c2, step(dGuard, min(dGrip, dPommel) + 0.01)) : mix(c1, c0, step(0.0, uv.y));
  knifeCol = mix(knifeCol, c2, knifeEdge * 0.85);

  // ---- Profile 1: Four-point throwing star (shuriken) with swept blades and center hole.
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float sector = mod(ang + 6.2831853, 1.5707963);
  vec2 q = vec2(cos(sector), sin(sector)) * r;
  float starArm = max(sdSeg(q, vec2(0.18, 0.0), vec2(0.74, 0.05)) - mix(0.2, 0.025, clamp((r - 0.18) / 0.56, 0.0, 1.0)), r - 0.78);
  float starBody = min(starArm, r - 0.35);
  float dStar = max(starBody, 0.13 - r);
  float starBevel = step(0.45, sector / 1.5707963);
  float starRim = smoothstep(-0.07, -0.005, starBody) * step(0.26, r);
  float holeRim = (1.0 - smoothstep(0.0, 0.07, abs(r - 0.16)));
  vec3 starCol = mix(c0, c1, starBevel);
  starCol = mix(starCol, c2, clamp(starRim * 0.85 + holeRim * 0.7, 0.0, 1.0));

  // ---- Profile 2: Throwing axe (vertical haft + flared crescent head on +x + rear spike on -x).
  float dHaft = sdBox2(uv - vec2(-0.05, -0.04), vec2(0.085, 0.66));
  float headR = length(uv - vec2(-0.06, 0.22));
  float headAng = atan(uv.y - 0.22, uv.x + 0.06);
  float dHead = max(max(headR - 0.75, -0.02 - uv.x), abs(headAng) - 0.78);
  float dNeck = sdBox2(uv - vec2(0.14, 0.22), vec2(0.21, 0.17));
  float dSpike = max(sdSeg(uv, vec2(-0.08, 0.24), vec2(-0.36, 0.28)) - 0.06, -0.38 - uv.x);
  float dAxeHead = min(min(dHead, dNeck), dSpike);
  float dAxe = min(dHaft, dAxeHead);
  float axeEdge = smoothstep(0.54, 0.69, headR) * step(0.24, uv.x);
  vec3 axeCol = mix(c1, c0, step(dAxeHead, dHaft + 0.01));
  axeCol = mix(axeCol, c2, clamp(axeEdge * 0.92 + step(dSpike, dHaft) * 0.5, 0.0, 1.0));

  float isStar = step(0.5, p_profile) * (1.0 - step(1.5, p_profile));
  float isAxe = step(1.5, p_profile);
  float isKnife = 1.0 - isStar - isAxe;
  float d = dKnife * isKnife + dStar * isStar + dAxe * isAxe;
  vec3 col = knifeCol * isKnife + starCol * isStar + axeCol * isAxe;
  col = mix(col, c2, clamp(p_glint * 0.55, 0.0, 0.65));

  float cov = fillw(d, 0.32) * quadMask;
  return vec4(inked(col, d), cov);
}`,
});

/**
 * Round rotational smear trailing behind a spinning blade. Draws inside r <= 0.84 so it never clips the quad.
 * In soft themes (crisp = 0) it draws a silky translucent spin ring with directional swirl streaks; in flat/pixel
 * themes (crisp = 1) it draws crisp solid anime motion crescents that thin cleanly to zero with no alpha ghosts.
 */
export const spinSmear = defineShape({
  name: 'spin-smear',
  about: 'A round rotational motion-blur smear trailing behind a spinning blade.',
  params: {
    inner: 0.34,
    outer: 0.83,
    arc: 4.2,
    crisp: 0,
    vis: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 edgeDist = 1.0 - abs(uv);
  float quadMask = smoothstep(0.0, 0.06, min(edgeDist.x, edgeDist.y));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  // Trail sweeps smoothly behind +x (angle 0 -> -p_arc) with a softer opposite echo behind -x.
  float angA = mod(-atan(uv.y, uv.x) + 6.2831853, 6.2831853);
  float angB = mod(angA + 3.14159265, 6.2831853);
  float arcLen = max(p_arc, 0.4);
  // Soft lead-in right at ang = 0 removes any harsh radial seam in neon motion blur.
  float leadA = smoothstep(0.0, 0.24, angA);
  float leadB = smoothstep(0.0, 0.24, angB);
  float trailA = clamp(1.0 - angA / arcLen, 0.0, 1.0);
  float trailB = clamp(1.0 - angB / (arcLen * 0.78), 0.0, 1.0);
  float mode = step(0.5, p_crisp);

  // Soft/neon rotational blur: smooth concentric spin ring brightest along the outer swept rim.
  float bandMid = 0.5 * (p_inner + p_outer);
  float bandHalf = max(0.05, 0.5 * (p_outer - p_inner));
  float radNorm = clamp((r - p_inner) / max(p_outer - p_inner, 0.01), 0.0, 1.0);
  float dRing = abs(r - bandMid) - bandHalf;
  float softRing = fillw(dRing, 0.55) * (0.28 + 0.72 * radNorm);
  float spinGroove = 0.78 + 0.22 * cos(radNorm * 12.566);
  float sweepSoft = max(pow(trailA, 1.35) * leadA, 0.65 * pow(trailB, 1.55) * leadB);
  float rimStreak = stroke(r - p_outer + 0.04, 0.036) * max(trailA * leadA, 0.58 * trailB * leadB);
  float softA = clamp(max(softRing * sweepSoft * spinGroove * 0.68, rimStreak * 0.88), 0.0, 1.0) * p_vis * quadMask;
  vec3 softCol = mix(c1, c0, smoothstep(0.22, 0.78, radNorm));
  softCol = mix(softCol, c2, clamp(rimStreak * 0.85 + pow(trailA, 2.8) * leadA * 0.45, 0.0, 1.0));

  // Crisp flat/pixel mode: solid twin curved motion-blur crescents sized to read cleanly even in pixel themes.
  float wA = (p_outer - p_inner) * 0.52 * pow(trailA, 0.72) * p_vis;
  float wB = (p_outer - p_inner) * 0.38 * pow(trailB, 0.78) * p_vis;
  float rTrackA = p_outer - 0.05 - wA * 0.5;
  float rTrackB = p_outer - 0.13 - wB * 0.5;
  float dArcA = abs(r - rTrackA) - wA * 0.5;
  float dArcB = abs(r - rTrackB) - wB * 0.5;
  float covA = fillw(dArcA, 0.28) * step(0.95 * px, wA) * step(0.06, trailA);
  float covB = fillw(dArcB, 0.28) * step(0.95 * px, wB) * step(0.12, trailB);
  float crispA = max(covA, covB) * step(0.02, quadMask);
  vec3 crispCol = mix(c1, c0, covA);
  crispCol = mix(crispCol, c2, step(0.66, trailA) * covA);
  float dCrisp = min(dArcA, dArcB);
  float inkD = dCrisp * max(1.0, 0.14 / max(max(wA, wB), 0.001));
  vec3 crispInked = inked(crispCol, inkD);

  return vec4(mix(softCol, crispInked, mode), mix(softA, crispA, mode));
}`,
});
