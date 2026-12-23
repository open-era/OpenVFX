// Shapes for nature.bird-dust-trails: bold soaring bird silhouette with wide arched sweeping wings and forked tail.
import { defineShape } from '../core/define.ts';

/** Stylized soaring bird facing +x with bold arched sweeping wings, streamlined body, pointed beak and forked tail. */
export const flyingBird = defineShape({
  name: 'flying-bird',
  about: 'A stylized flying bird facing +x with sweeping arched wings, streamlined chest, pointed beak and forked swallow tail. c0 is main plumage and near wing, c1 far wing and underbelly shade, c2 leading-edge crest, wingtip highlight and beak.',
  params: { flap: 0.4, tilt: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_tilt) * uv;
  float f = clamp(p_flap, -1.0, 1.0);
  float minTip = max(0.028, PIXEL * 0.6);

  // ---- 1. Far wing (behind body, offset forward and slightly higher for unmistakable twin-wing depth).
  float f2 = clamp(f * 0.88 + 0.32, -1.0, 1.0);
  vec2 fw0 = vec2(0.14, 0.08);
  vec2 fw1 = vec2(0.18, 0.16 + 0.36 * f2);
  vec2 fw2 = vec2(-0.14, 0.24 + 0.54 * f2);

  vec2 fp1 = q - fw0;
  vec2 fb1 = fw1 - fw0;
  float fh1 = clamp(dot(fp1, fb1) / max(dot(fb1, fb1), 1e-4), 0.0, 1.0);
  float dFwIn = length(fp1 - fb1 * fh1) - mix(0.115, 0.088, fh1);

  vec2 fp2 = q - fw1;
  vec2 fb2 = fw2 - fw1;
  float fh2 = clamp(dot(fp2, fb2) / max(dot(fb2, fb2), 1e-4), 0.0, 1.0);
  float dFwOut = length(fp2 - fb2 * fh2) - mix(0.088, minTip, fh2);

  float kFw = 0.055;
  float hFw = clamp(0.5 + 0.5 * (dFwOut - dFwIn) / kFw, 0.0, 1.0);
  float dFarWing = mix(dFwOut, dFwIn, hFw) - kFw * hFw * (1.0 - hFw);

  // ---- 2. Sleek streamlined torso, distinct rounded head, crisp pointed beak and forked swallow tail.
  vec2 bp = q - vec2(-0.34, -0.05);
  vec2 bb = vec2(0.62, 0.10);
  float bh = clamp(dot(bp, bb) / dot(bb, bb), 0.0, 1.0);
  float dTorso = length(bp - bb * bh) - mix(0.072, 0.155, pow(bh, 0.68));

  float dHead = length(q - vec2(0.42, 0.11)) - 0.135;
  float kH = 0.048;
  float hH = clamp(0.5 + 0.5 * (dHead - dTorso) / kH, 0.0, 1.0);
  float dBody = mix(dHead, dTorso, hH) - kH * hH * (1.0 - hH);

  // Crisp pointed beak extending forward (+x).
  vec2 kp = q - vec2(0.52, 0.12);
  vec2 kb = vec2(0.30, -0.05);
  float kh = clamp(dot(kp, kb) / dot(kb, kb), 0.0, 1.0);
  float dBeak = length(kp - kb * kh) - mix(0.062, max(0.018, PIXEL * 0.5), kh);

  // Long graceful forked swallow tail extending back (-x).
  vec2 t1p = q - vec2(-0.30, -0.03);
  vec2 t1b = vec2(-0.52, 0.16);
  float t1h = clamp(dot(t1p, t1b) / dot(t1b, t1b), 0.0, 1.0);
  float dTail1 = length(t1p - t1b * t1h) - mix(0.072, minTip, t1h);

  vec2 t2p = q - vec2(-0.30, -0.07);
  vec2 t2b = vec2(-0.48, -0.15);
  float t2h = clamp(dot(t2p, t2b) / dot(t2b, t2b), 0.0, 1.0);
  float dTail2 = length(t2p - t2b * t2h) - mix(0.066, minTip, t2h);
  float dTail = min(dTail1, dTail2);

  float dMainBody = min(min(dBody, dBeak), dTail);

  // ---- 3. Bold near sweeping wing (foreground crescent with wide camber and dramatic up/down stroke).
  vec2 nw0 = vec2(0.04, 0.02);
  vec2 nw1 = vec2(-0.08 + 0.08 * abs(f), 0.04 + 0.42 * f + 0.07 * (1.0 - f * f));
  vec2 nw2 = vec2(-0.54 + 0.12 * f * f, 0.06 + 0.72 * f + 0.10 * (1.0 - f * f));
  vec2 nwTrail0 = vec2(-0.16, -0.03);
  vec2 nwTrail1 = nw1 + vec2(-0.18, -0.05 * f);

  vec2 np1 = q - nw0;
  vec2 nb1 = nw1 - nw0;
  float nh1 = clamp(dot(np1, nb1) / max(dot(nb1, nb1), 1e-4), 0.0, 1.0);
  float dNwIn = length(np1 - nb1 * nh1) - mix(0.145, 0.112, nh1);

  vec2 np2 = q - nw1;
  vec2 nb2 = nw2 - nw1;
  float nh2 = clamp(dot(np2, nb2) / max(dot(nb2, nb2), 1e-4), 0.0, 1.0);
  float dNwOut = length(np2 - nb2 * nh2) - mix(0.112, minTip, nh2);

  vec2 np3 = q - nwTrail0;
  vec2 nb3 = nwTrail1 - nwTrail0;
  float nh3 = clamp(dot(np3, nb3) / max(dot(nb3, nb3), 1e-4), 0.0, 1.0);
  float dNwTrail = length(np3 - nb3 * nh3) - mix(0.112, 0.058, nh3);

  float kNw = 0.065;
  float hNw = clamp(0.5 + 0.5 * (dNwOut - dNwIn) / kNw, 0.0, 1.0);
  float dNwBlade = mix(dNwOut, dNwIn, hNw) - kNw * hNw * (1.0 - hNw);
  float hNw2 = clamp(0.5 + 0.5 * (dNwTrail - dNwBlade) / kNw, 0.0, 1.0);
  float dNearWing = mix(dNwTrail, dNwBlade, hNw2) - kNw * hNw2 * (1.0 - hNw2);

  float dAll = min(min(dMainBody, dNearWing), dFarWing);

  // ---- 4. High-contrast three-role plumage shading (c0 primary, c1 bold secondary wings/tail, c2 crisp accent).
  vec3 farCol = mix(c1, c0, 0.14 + 0.16 * (1.0 - fh2));

  float bellyShade = (1.0 - smoothstep(-0.10, 0.08, q.y)) * 0.88;
  float tailMask = (1.0 - smoothstep(-0.36, -0.18, q.x));
  float dorsalShine = smoothstep(0.04, 0.17, q.y) * smoothstep(-0.10, 0.42, q.x);
  vec3 bodyCol = mix(c0, c1, clamp(bellyShade + tailMask * 0.85, 0.0, 0.94));
  bodyCol = mix(bodyCol, c2, clamp(dorsalShine * 0.56, 0.0, 0.75));
  float beakMask = fillw(dBeak, 0.14);
  bodyCol = mix(bodyCol, c2, beakMask * 0.94);
  float dEye = length(q - vec2(0.47, 0.14)) - max(0.04, PIXEL * 0.65);
  bodyCol = mix(bodyCol, c2, fillw(dEye, 0.12));

  float tipMask = smoothstep(0.36, 0.92, nh2) * step(dNwOut, dNwIn + 0.04);
  float trailMask = (1.0 - smoothstep(-0.06, 0.08, dNwTrail - dNwBlade));
  float outerFeather = smoothstep(0.18, 0.65, nh2) * (1.0 - tipMask) * 0.68;
  vec3 wingCol = mix(c0, c1, clamp(trailMask * 0.86 + outerFeather, 0.0, 0.9));
  wingCol = mix(wingCol, c2, clamp(tipMask * 0.86 + (1.0 - nh1) * 0.2, 0.0, 0.9));

  // Composite back-to-front: far wing -> body/tail/beak -> near wing.
  float aFar = fill(dFarWing);
  float aBody = fill(dMainBody);
  float aNear = fill(dNearWing);

  vec3 col = farCol;
  col = mix(col, bodyCol, aBody);
  col = mix(col, wingCol, aNear);

  float aFill = fill(dAll);
  float aGlow = EDGE * 0.34 * halo(max(dAll, 0.0), 0.14);
  float a = max(aFill, aGlow);
  vec3 rgb = mix(mix(c0, c2, 0.45), inked(col, dAll), aFill / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});
