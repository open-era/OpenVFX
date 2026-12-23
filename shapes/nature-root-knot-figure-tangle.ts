// Custom shape for nature.root-knot-figure-tangle: an ancient root-woven guardian visage with a gnarled braided brow,
// distinct recessed eye sockets, and two almond eye hollows that part open with a steady warm inner gaze.
import { defineShape } from '../core/define.ts';

/** Root-woven forest guardian head mask with braided bark ridges and two distinct opening glowing eye hollows. */
export const rootGuardianMask = defineShape({
  name: 'root-guardian-mask',
  about: 'A braided root-knot guardian head with gnarled crown roots and two recessed eye hollows that part open with inner glow.',
  params: { open: 0.6, glow: 1.0, bloom: 0.6 },
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 q = vec2(abs(uv.x), uv.y);

  // Ancient tall wooden guardian head: broad arched root brow, braided cheeks, long tapered root-beard chin.
  float dBrow = sdCap(q, vec2(0.0, 0.06), vec2(0.0, 0.32), mix(0.40, 0.34, smoothstep(0.06, 0.32, q.y)));
  float dCheek = sdCap(q, vec2(0.26, 0.14), vec2(0.18, -0.26), mix(0.18, 0.12, (1.0 - smoothstep(-0.26, 0.14, q.y))));
  float dJaw = sdCap(q, vec2(0.0, -0.58), vec2(0.0, -0.04), mix(0.075, 0.28, smoothstep(-0.58, -0.04, q.y)));

  // Gnarled crown root crests rising gently from the top of the head (kept comfortably inside r <= 0.72).
  float dCenterCrest = sdCap(q, vec2(0.0, 0.34), vec2(0.0, 0.64), mix(0.11, 0.032, smoothstep(0.34, 0.64, q.y)));
  float dSideCrest = sdCap(q, vec2(0.22, 0.30), vec2(0.36, 0.60), mix(0.095, 0.028, smoothstep(0.30, 0.60, q.y)));
  float dTempleKnot = sdCap(q, vec2(0.34, 0.12), vec2(0.46, 0.34), mix(0.08, 0.026, smoothstep(0.12, 0.34, q.y)));

  float dHead = smin(dBrow, dCheek, 0.085);
  dHead = smin(dHead, dJaw, 0.09);
  dHead = smin(dHead, dCenterCrest, 0.065);
  dHead = smin(dHead, dSideCrest, 0.07);
  float d = smin(dHead, dTempleKnot, 0.065);

  // Braided vertical wood-root cords weaving around the cheekbones, nose bridge, and root beard.
  float weave = 0.5 + 0.5 * sin(q.x * 26.0 + sin(q.y * 10.0) * 1.45);
  float strand = smoothstep(0.34, 0.74, weave);
  float rimLight = smoothstep(-0.095, -0.01, d) * smoothstep(-0.56, 0.56, q.y);

  // Two clearly separated, gently slanted almond eye hollows at (+-0.215, 0.08) with dark bark brow bridge between them.
  vec2 ep = q - vec2(0.215, 0.08);
  vec2 er = vec2(0.985 * ep.x + 0.174 * ep.y, -0.174 * ep.x + 0.985 * ep.y);
  float openAmt = clamp(p_open, 0.0, 1.2);
  float eyeW = 0.115;
  float eyeH = 0.012 + 0.076 * openAmt;
  float xNorm = clamp(abs(er.x) / eyeW, 0.0, 1.0);
  float archH = eyeH * max(0.06, 1.0 - xNorm * xNorm);
  float dEyeNorm = length(vec2(er.x / eyeW, er.y / max(archH, 0.006))) - 1.0;
  float eyeIn = 1.0 - smoothstep(-0.14, 0.14, dEyeNorm);
  float eyeCore = (1.0 - smoothstep(0.0, 0.52, length(vec2(er.x / (eyeW * 0.72), er.y / max(eyeH * 0.72, 0.01))))) * eyeIn;
  // True unscaled Euclidean distance to the eye hollow for localized glow halos (never stretches to quad edges).
  float dEyeEuclid = length(vec2(max(abs(er.x) - eyeW * 0.55, 0.0), er.y)) - eyeH * 0.45;

  // Crisp recessed brow socket collar right around each eye so the two eyes stay unmistakably distinct.
  float bridgeClear = smoothstep(0.045, 0.11, q.x);
  float seepDist = length(vec2(er.x * 0.95, er.y * 1.35));
  float eyeSeep = (1.0 - smoothstep(0.065, 0.165, seepDist)) * openAmt * clamp(p_glow, 0.0, 1.5) * bridgeClear;

  // Lower carved root-mouth hollow notch faintly echoing the ancient wooden visage.
  float dMouth = sdCap(q, vec2(0.0, -0.28), vec2(0.09, -0.25), 0.022);
  float mouthGlow = (1.0 - smoothstep(-0.012, 0.014, dMouth)) * openAmt * 0.65;

  // Paint roles: c0 braided wood/root mask (secondary), c2 bark fibre highlights & eye heart (primary/core), c1 eye hollows & seep (accent).
  vec3 barkCol = mix(c0, c2, clamp(strand * 0.34 + rimLight * 0.36, 0.0, 0.62) * (0.4 + 0.6 * smoothstep(0.06, 0.14, seepDist)));
  vec3 col = mix(barkCol, c1, clamp(eyeSeep * 0.62 + mouthGlow + eyeIn, 0.0, 0.96));
  col = mix(col, c2, clamp(eyeCore * (0.48 + 0.44 * clamp(p_glow, 0.0, 1.4)), 0.0, 0.92));

  float body = fillw(d, 0.18);
  float eyeHalo = EDGE * 0.52 * p_bloom * openAmt * clamp(p_glow, 0.0, 1.5) * halo(max(dEyeEuclid, 0.0), 0.14) * bridgeClear;
  float rimHalo = EDGE * 0.24 * p_bloom * halo(max(d, 0.0), 0.08);
  float alpha = mix(max(body, max(eyeHalo, rimHalo)), body, flatMode);
  return vec4(inked(col, d), alpha);
}`,
});
