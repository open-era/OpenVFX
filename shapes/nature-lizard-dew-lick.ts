import { defineShape } from '../core/define.ts';

/**
 * A squat lizard in profile standing on the ground, its head turned back over its shoulder so the snout points
 * down at its own dew-beaded back. Drawn in world effect units inside a square quad centred at (-0.20, 0.64).
 * `jaw` opens the lower jaw, `wet` is the x boundary of the shiny scales the tongue has swept, `blink` shuts the eye.
 */
export const lizardDewLick = defineShape({
  name: 'lizard-dew-lick',
  about: 'A side-view lizard with scaled back, planted toes and an open jaw; its scales glisten where wet.',
  params: { jaw: 0.62, wet: 0.42, blink: 0 },
  thin: '',
  glsl: `float sdEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float sdCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sminK(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(-0.20, 0.64) + uv * SIZE.x;
  float q = 1.0 / max(SIZE.x, 1e-3);

  // Tail: a compact curl along the ground with the tip lifted.
  float dTail = min(
    min(sdCap(p, vec2(-0.84, 0.40), vec2(-1.00, 0.25), 0.145, 0.100),
        sdCap(p, vec2(-1.00, 0.25), vec2(-1.13, 0.24), 0.100, 0.070)),
    min(sdCap(p, vec2(-1.13, 0.24), vec2(-1.20, 0.33), 0.070, 0.045),
        sdCap(p, vec2(-1.20, 0.33), vec2(-1.18, 0.44), 0.045, 0.026)));

  // Far legs, behind the body in shade.
  float dHindFar = min(
    min(sdCap(p, vec2(-0.40, 0.34), vec2(-0.32, 0.16), 0.085, 0.055),
        sdCap(p, vec2(-0.32, 0.16), vec2(-0.30, 0.065), 0.055, 0.040)),
    min(sdCap(p, vec2(-0.30, 0.048), vec2(-0.44, 0.025), 0.022, 0.018),
        sdCap(p, vec2(-0.30, 0.048), vec2(-0.22, 0.022), 0.022, 0.016)));
  float dFrontFar = min(
    min(sdCap(p, vec2(0.25, 0.34), vec2(0.35, 0.18), 0.080, 0.050),
        sdCap(p, vec2(0.35, 0.18), vec2(0.31, 0.065), 0.050, 0.040)),
    min(sdCap(p, vec2(0.31, 0.048), vec2(0.17, 0.022), 0.022, 0.017),
        min(sdCap(p, vec2(0.31, 0.048), vec2(0.26, 0.018), 0.022, 0.016),
            sdCap(p, vec2(0.31, 0.048), vec2(0.39, 0.022), 0.022, 0.017))));

  // Near legs with splayed toes planted on the floor.
  float dHindNear = min(
    min(sdCap(p, vec2(-0.56, 0.36), vec2(-0.68, 0.22), 0.100, 0.068),
        sdCap(p, vec2(-0.68, 0.22), vec2(-0.60, 0.065), 0.068, 0.048)),
    min(sdCap(p, vec2(-0.60, 0.045), vec2(-0.78, 0.022), 0.024, 0.018),
        min(sdCap(p, vec2(-0.60, 0.045), vec2(-0.69, 0.018), 0.024, 0.017),
            min(sdCap(p, vec2(-0.60, 0.045), vec2(-0.53, 0.016), 0.024, 0.017),
                sdCap(p, vec2(-0.60, 0.045), vec2(-0.44, 0.025), 0.024, 0.018)))));
  float dFrontNear = min(
    min(sdCap(p, vec2(0.08, 0.38), vec2(0.18, 0.22), 0.095, 0.066),
        sdCap(p, vec2(0.18, 0.22), vec2(0.12, 0.065), 0.066, 0.046)),
    min(sdCap(p, vec2(0.12, 0.045), vec2(-0.06, 0.020), 0.024, 0.018),
        min(sdCap(p, vec2(0.12, 0.045), vec2(0.04, 0.016), 0.024, 0.017),
            min(sdCap(p, vec2(0.12, 0.045), vec2(0.20, 0.018), 0.024, 0.017),
                sdCap(p, vec2(0.12, 0.045), vec2(0.30, 0.025), 0.024, 0.018)))));

  // Torso, rump and chest blend into one rounded back.
  float dTorso = sdEll(p, vec2(-0.28, 0.58), vec2(0.58, 0.42));
  float dRump = sdEll(p, vec2(-0.68, 0.50), vec2(0.27, 0.30));
  float dChest = sdEll(p, vec2(0.12, 0.56), vec2(0.24, 0.34));
  float dBody = sminK(sminK(dTorso, dRump, 0.12), dChest, 0.10);

  // Neck loops up and forward; the big head turns in profile to look down at its own back.
  float dNeck = min(sdCap(p, vec2(0.14, 0.78), vec2(0.44, 1.00), 0.195, 0.140),
                    sdCap(p, vec2(0.44, 1.00), vec2(0.60, 1.04), 0.140, 0.130));
  float dSkull = sdEll(p, vec2(0.62, 1.065), vec2(0.26, 0.19));
  float dSnout = sdCap(p, vec2(0.62, 1.00), vec2(0.24, 0.88), 0.130, 0.085);
  float dHead = sminK(dSkull, dSnout, 0.05);

  // Hinged lower jaw, the gap it opens, and the snout tip it shuts against.
  vec2 hinge = vec2(0.58, 0.965);
  float ang = p_jaw * 0.42;
  float ca = cos(ang), sa = sin(ang);
  vec2 rest = vec2(-0.38, -0.17);
  vec2 jtip = hinge + vec2(rest.x * ca - rest.y * sa, rest.x * sa + rest.y * ca);
  float dJaw = sminK(sdCap(p, hinge + vec2(-0.03, 0.0), jtip, 0.100, 0.048),
                     sdEll(p, jtip, vec2(0.065, 0.042)), 0.030);
  vec2 lip = vec2(0.20, 0.845);
  vec2 mid = mix(lip, jtip, 0.5);
  float dMouth = sdCap(p, hinge + vec2(-0.11, -0.03), mid, 0.085, 0.055);

  // ---- painting, back to front ----
  vec3 col = c1;
  float cov = 0.0;

  float cFar = fillw(min(dHindFar, dFrontFar) * q, 0.10);
  col = mix(col, mix(c1, c0, 0.18), cFar); cov = max(cov, cFar);

  float cTail = fillw(dTail * q, 0.18);
  vec3 tailCol = mix(c1, c0, smoothstep(0.18, 0.42, p.y + 0.04 * (p.x + 1.0)));
  tailCol = mix(tailCol, c2, 0.28 * smoothstep(0.55, 1.0, sin(p.x * 24.0 - p.y * 8.0)) * 0.6);
  col = mix(col, tailCol, cTail); cov = max(cov, cTail);

  float cBody = fillw(dBody * q, 0.55);
  vec3 bodyCol = mix(c1, c0, smoothstep(0.28, 0.94, p.y));
  float belly = (1.0 - smoothstep(0.22, 0.44, p.y)) * fillw((dBody + 0.02) * q, 0.5);
  bodyCol = mix(bodyCol, c2, 0.55 * belly);
  // Imbricated shield scales across the back, glistening where the tongue has swept.
  float backMask = max(fillw(dTorso * q, 0.5), fillw(dRump * q, 0.35) * 0.9) * smoothstep(0.56, 0.78, p.y);
  backMask = max(backMask, fillw(dChest * q, 0.35) * smoothstep(0.60, 0.82, p.y));
  vec2 g = vec2(p.x / 0.155 + 0.5 * floor(p.y / 0.118), p.y / 0.118);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float fleck = hash21(vec2(cell.x + 17.0, cell.y + 5.0));
  vec2 fs = f * vec2(1.0, 1.22);
  float dome = clamp(1.0 - length(fs) * 1.62, 0.0, 1.0);
  float rim = smoothstep(0.34, 0.48, length(fs));
  vec3 scaleCol = mix(c1, c0, 0.32 + 0.55 * dome + 0.10 * (fleck - 0.5));
  scaleCol = mix(scaleCol, c2, 0.22 * rim * fleck + 0.18 * dome * fleck * (1.0 - dome));
  float gloss = pow(dome, 2.0) * (0.40 + 0.60 * fleck);
  float wet = smoothstep(p_wet - 0.05, p_wet + 0.05, p.x);
  scaleCol = mix(scaleCol, c2, 0.24 * gloss * (1.0 - wet));
  scaleCol = mix(scaleCol, c2, wet * (0.24 + 0.58 * gloss));
  scaleCol = mix(scaleCol, c0, 0.22 * wet * gloss);
  bodyCol = mix(bodyCol, scaleCol, backMask * 0.92);
  col = mix(col, bodyCol, cBody); cov = max(cov, cBody);

  float cNeck = fillw(dNeck * q, 0.42);
  vec3 neckCol = mix(c1, c0, smoothstep(0.78, 1.02, p.y));
  neckCol = mix(neckCol, c2, 0.38 * (1.0 - smoothstep(0.78, 0.88, p.y)));
  col = mix(col, neckCol, cNeck); cov = max(cov, cNeck);

  float cMouth = fillw(dMouth * q, 0.16);
  col = mix(col, mix(c1, c0, 0.15) * 0.62, cMouth); cov = max(cov, cMouth);

  float cHead = fillw(dHead * q, 0.34);
  vec3 headCol = mix(c1, c0, smoothstep(0.88, 1.16, p.y));
  vec2 hg = vec2(p.x / 0.105 + 0.5 * floor(p.y / 0.082), p.y / 0.082);
  vec2 hf = fract(hg) - 0.5;
  float hdome = clamp(1.0 - length(hf * vec2(1.0, 1.25)) * 1.5, 0.0, 1.0);
  float hMask = smoothstep(1.11, 1.19, p.y) * fillw(dSkull * q, 0.3);
  headCol = mix(headCol, mix(c1, c0, 0.35 + 0.55 * hdome), hMask * 0.6);
  float dBrow = sdCap(p, vec2(0.52, 1.19), vec2(0.80, 1.155), 0.034, 0.022);
  headCol = mix(headCol, mix(c1, c0, 0.15), fillw(dBrow * q, 0.09) * 0.85);
  headCol = mix(headCol, c0, 0.25 * smoothstep(0.98, 1.05, p.y) * (1.0 - smoothstep(-0.15, 0.35, p.x - 0.35)));
  col = mix(col, headCol, cHead); cov = max(cov, cHead);

  // Eye: socket, bright ball, accent iris ring, slit pupil, glint, closing lid.
  vec2 eye = vec2(0.660, 1.085);
  float er = 0.062;
  float dSock = length(p - eye) - er * 1.28;
  float cSock = fillw(dSock * q, 0.12);
  col = mix(col, mix(c1, c0, 0.08), cSock); cov = max(cov, cSock);
  float dEye = length(p - eye) - er;
  float cEye = fillw(dEye * q, 0.10);
  vec3 eyeCol = mix(c0, c2, 0.24 + 0.14 * smoothstep(-er, er, p.y - eye.y));
  float dIris = length(p - eye) - er * 0.66;
  eyeCol = mix(eyeCol, c2, fillw(dIris * q, 0.08) * 0.92);
  float dPupil = sdEll(p, eye, vec2(0.020, 0.048));
  eyeCol = mix(eyeCol, mix(c1, c0, 0.12) * 0.50, fillw(dPupil * q, 0.06));
  float dGlint = length(p - (eye + vec2(-0.020, 0.024))) - 0.016;
  eyeCol = mix(eyeCol, c0, fillw(dGlint * q, 0.05));
  float lidEdge = eye.y + er * (1.0 - 2.0 * p_blink);
  float lid = fillw((lidEdge - p.y) * q, 0.08) * fillw(dEye * q, 0.08);
  eyeCol = mix(eyeCol, mix(c1, c0, 0.30), clamp(lid, 0.0, 1.0));
  col = mix(col, eyeCol, cEye); cov = max(cov, cEye);

  float cJaw = fillw(dJaw * q, 0.18);
  vec3 jawCol = mix(c1, c0, 0.55 + 0.45 * smoothstep(0.66, 0.90, p.y));
  jawCol = mix(jawCol, c2, 0.50 * (1.0 - smoothstep(0.70, 0.84, p.y)));
  float dLip = sdCap(p, hinge, jtip, 0.014, 0.011);
  jawCol = mix(jawCol, mix(c1, c0, 0.12) * 0.8, 0.6 * fillw(dLip * q, 0.05));
  col = mix(col, jawCol, cJaw); cov = max(cov, cJaw);

  float dNostril = sdEll(p, vec2(0.205, 0.905), vec2(0.014, 0.010));
  float cNostril = fillw(dNostril * q, 0.05);
  col = mix(col, mix(c1, c0, 0.25) * 0.60, cNostril); cov = max(cov, cNostril);
  float dEar = sdEll(p, vec2(0.805, 1.030), vec2(0.030, 0.018));
  float cEar = fillw(dEar * q, 0.07);
  col = mix(col, mix(c1, c0, 0.20) * 0.72, cEar * 0.9); cov = max(cov, cEar);

  float dLegs = min(dHindNear, dFrontNear);
  float cNear = fillw(dLegs * q, 0.16);
  vec3 legCol = mix(c1, c0, 0.55);
  legCol = mix(legCol, c2, 0.38 * (1.0 - smoothstep(0.045, 0.071, p.y)));
  col = mix(col, legCol, cNear); cov = max(cov, cNear);

  float dAll = min(min(min(dTail, min(dHindFar, dFrontFar)), min(dBody, dNeck)),
    min(min(dHead, dJaw), dLegs));
  float a = clamp(cov, 0.0, 1.0);
  return vec4(inked(col, dAll * q), a);
}`,
});

/** A glossy dewdrop bead: pale bright body, shaded underside, accent refraction rim. c0 core, c1 secondary, c2 accent. */
export const dewBead = defineShape({
  name: 'lizard-dew-bead',
  about: 'A round dewdrop bead with a bright core, a pinpoint highlight and a shaded accent rim.',
  params: { gleam: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float up = smoothstep(-0.72, 0.60, uv.y + 0.24 * uv.x);
  vec3 glass = mix(c1, c0, 0.34 + 0.66 * up);
  float core = length(uv - vec2(0.02, 0.08)) - 0.44;
  glass = mix(glass, c0, 0.50 * fillw(core, 0.35));
  float pin = length(uv - vec2(-0.28, 0.30)) - 0.20 * p_gleam;
  glass = mix(glass, c0, fillw(pin, 0.22));
  float rim = length(uv - vec2(0.10, -0.44)) - 0.50;
  glass = mix(glass, c2, 0.48 * fillw(-rim, 0.32) * (1.0 - up));
  glass = mix(glass, c1, 0.30 * fillw(-(d + 0.09), 0.3));
  return vec4(inked(glass, d), fill(d));
}`,
});

/** A rounded fleshy tongue pad with a pale centre crease and a wet highlight. c0 accent, c1 core, c2 secondary. */
export const tongueTip = defineShape({
  name: 'lizard-tongue-tip',
  about: 'A rounded tongue pad with a dark centre crease, a wet highlight and a shaded underside.',
  params: { sheen: 0.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv * vec2(0.92, 1.10)) - 0.85;
  float up = smoothstep(-0.7, 0.7, uv.y + 0.12 * uv.x);
  vec3 col = mix(c2, c0, 0.22 + 0.78 * up);
  float crease = abs(uv.y - 0.05 * sin(uv.x * 3.5)) - 0.085;
  col = mix(col, c2, 0.72 * fillw(crease, 0.18) * (1.0 - smoothstep(0.2, 0.85, uv.x)));
  float hl = length(uv - vec2(-0.18, 0.30)) - 0.26 * p_sheen;
  col = mix(col, c1, 0.90 * fillw(hl, 0.28));
  float lip = length(uv - vec2(0.02, -0.34)) - 0.42;
  col = mix(col, c1, 0.32 * fillw(lip, 0.3) * (1.0 - up));
  return vec4(inked(col, d), fill(d));
}`,
});
