// Sculpted clay hand snapping its fingers, with animated thumb/middle finger and dry clay surface cracks.
import { defineShape } from '../core/define.ts';

export const clayHandSnap = defineShape({
  name: 'clay-hand-snap',
  about: 'A sculpted clay hand snapping its fingers: broad clay palm, wrist cuff, curled ring and pinky fingers, raised index finger, and animated thumb and middle finger driven by snap (0 pinched to 1 snapped). Shaded with c0 clay body, c1 deep shade and cracks, c2 warm rim highlight.',
  params: { snap: 0, recoil: 0, crack: 0.4, dust: 0.5 },
  thin: '',
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float r1, float r2) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r1, r2, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-5), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  // Fit the whole sculpted hand inside the quad with clean margin so wrist and index never clip the quad edge.
  float fit = 1.24;
  vec2 u = uv * fit;
  // Subtle recoil tilt around the wrist base when the snap lands.
  vec2 piv = vec2(-0.10, -0.66);
  vec2 q = piv + rot2(p_recoil * 0.14) * (u - piv);

  float s = clamp(p_snap, 0.0, 1.0);
  float arc = sin(s * 3.14159265);

  // Chiseled clay wrist cuff and broad sculpted palm.
  float dWrist = sdCap(q, vec2(-0.14, -0.86), vec2(-0.10, -0.44), 0.22, 0.20);
  float dPalmL = sdCap(q, vec2(-0.14, -0.42), vec2(-0.08, -0.02), 0.25, 0.27);
  float dPalmR = sdCap(q, vec2(-0.06, -0.22), vec2(0.24, -0.08), 0.24, 0.19);
  float dPalm = smin(dWrist, smin(dPalmL, dPalmR, 0.09), 0.08);

  // Curled ring and pinky fingers tucked cleanly on the right side of the palm.
  float dRing = smin(
    sdCap(q, vec2(0.20, 0.08), vec2(0.47, 0.06), 0.092, 0.080),
    sdCap(q, vec2(0.47, 0.06), vec2(0.36, -0.12), 0.080, 0.072),
    0.04
  );
  float dPinky = smin(
    sdCap(q, vec2(0.24, -0.10), vec2(0.48, -0.16), 0.082, 0.070),
    sdCap(q, vec2(0.48, -0.16), vec2(0.34, -0.32), 0.070, 0.062),
    0.04
  );
  float dBack = smin(dRing, dPinky, 0.035);

  // Tall raised index finger pointing upward, recoiling slightly after the snap.
  float idxKick = s * 0.06;
  float dIndex = smin(
    sdCap(q, vec2(-0.20, 0.12), vec2(-0.24 - idxKick, 0.50), 0.095, 0.082),
    sdCap(q, vec2(-0.24 - idxKick, 0.50), vec2(-0.17 - idxKick * 1.2, 0.84), 0.082, 0.068),
    0.04
  );

  // Middle finger: starts arched up touching the thumb tip (s=0), whips down onto the palm heel (s=1).
  vec2 mMid = mix(vec2(0.16, 0.42), vec2(0.10, -0.04), s) + vec2(0.10 * arc, 0.0);
  vec2 mTip = mix(vec2(-0.02, 0.56), vec2(-0.10, -0.24), s) + vec2(0.10 * arc, -0.04 * arc);
  float dMiddle = smin(
    sdCap(q, vec2(0.04, 0.12), mMid, 0.092, 0.080),
    sdCap(q, mMid, mTip, 0.080, 0.068),
    0.04
  );

  // Thumb: rises from left palm edge, pinches middle finger at s=0, snaps wide outward-left at s=1.
  vec2 tMid = mix(vec2(-0.46, 0.06), vec2(-0.52, 0.12), s);
  vec2 tTip = mix(vec2(-0.10, 0.44), vec2(-0.46, 0.48), s) + vec2(-0.04 * arc, 0.06 * arc);
  float dThumb = smin(
    sdCap(q, vec2(-0.34, -0.28), tMid, 0.125, 0.102),
    sdCap(q, tMid, tTip, 0.102, 0.082),
    0.045
  );

  float dFront = smin(smin(dPalm, dIndex, 0.055), smin(dThumb, dMiddle, 0.04), 0.045);
  float dAll = smin(dFront, dBack, 0.035);

  // Sculpted clay shading using only c0 (clay body), c1 (deep recesses & cracks), c2 (lit rim & chalky dust).
  float flatMode = step(EDGE, 0.2);

  // Curled right fingers and lower-right side sit in deeper c1 shade.
  float backMask = (1.0 - smoothstep(-0.02, 0.035, dBack - dFront));
  float shade = clamp(dot(q - vec2(-0.22, 0.25), vec2(0.68, -0.72)) * 0.72 + 0.34, 0.0, 1.0);
  shade = max(shade, backMask * 0.82);

  // Sculpted separation creases between thumb, snapped middle finger, curled fingers and wrist cuff.
  float thumbCrease = (1.0 - smoothstep(0.0, 0.045, abs(dThumb - 0.015))) * (1.0 - smoothstep(-0.02, 0.05, dPalm));
  float midCrease = (1.0 - smoothstep(0.0, 0.045, abs(dMiddle - 0.015))) * (1.0 - smoothstep(-0.02, 0.05, dPalm)) * s;
  float knuckleCrease = (1.0 - smoothstep(0.0, 0.038, abs(dRing - dPinky))) * (1.0 - smoothstep(-0.04, 0.02, dBack));
  float cuffRing = (1.0 - smoothstep(0.0, 0.036, abs(q.y + 0.56 - q.x * 0.15))) * (1.0 - smoothstep(-0.02, 0.04, dWrist));

  // Dry clay fracture lines across the palm that widen when the fingers snap.
  float n1 = vnoise(q * 6.2 + vec2(fract(PLAY * 13.7) * 5.0, 2.1));
  float n2 = vnoise(q * 10.5 + vec2(3.4, fract(PLAY * 9.3) * 5.0));
  float crackLine = smoothstep(0.052 + 0.028 * p_crack, 0.012, abs(n1 - 0.5));
  float crackSub = (1.0 - smoothstep(0.01, 0.042, abs(n2 - 0.5))) * 0.55;
  float cracks = max(crackLine, crackSub) * (1.0 - smoothstep(-0.08, -0.02, dAll)) * p_crack;

  float darkMix = clamp(
    shade * 0.62 + thumbCrease * 0.58 + midCrease * 0.55 + knuckleCrease * 0.5 + cuffRing * 0.48 + cracks * 0.78,
    0.0,
    0.92
  );
  darkMix = mix(darkMix, step(0.45, darkMix) * 0.82, flatMode);

  // Warm sunlit clay rim along left-top edges and chalky dust highlight at the snapping pinch zone.
  float rim = smoothstep(-0.16, -0.01, dAll) * clamp(dot(q - vec2(0.08, -0.1), vec2(-0.72, 0.70)) * 0.92 + 0.42, 0.0, 1.0);
  float tipDust = (1.0 - smoothstep(0.06, 0.46, length(q - vec2(-0.06, 0.48)))) * (0.42 + 0.58 * p_dust);
  float lightMix = clamp(rim * 0.7 + tipDust * 0.74, 0.0, 0.88);
  lightMix = mix(lightMix, step(0.42, lightMix) * 0.85, flatMode);

  vec3 col = mix(c0, c1, darkMix);
  col = mix(col, c2, lightMix);

  // Convert distance back to uv units and keep ink outline crisp around the fingers in toon.
  float dUv = dAll / fit;
  col = inked(col, dUv * 3.1);

  float a = fill(dUv);
  return vec4(col, a);
}`,
});
