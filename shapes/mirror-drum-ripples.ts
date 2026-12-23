// Shapes for water.mirror-drum-ripples: a round floor mirror with a drum reflected in its glass that bends
// and tears as concentric drum ripples race out, plus the screen warp that bends the scene reflection with them.
import { defineShape } from '../core/define.ts';

// The mirror plate is drawn in quad units: the quad is -1..1 and the round plate fills most of it, so a
// reflected drum of radius 0.40 and its crossed drumsticks sit comfortably inside the glass disc of radius 0.70.
export const mirrorDrum = defineShape({
  name: 'mirror-drum',
  about: 'A round floor mirror, a drum struck by crossed sticks reflected in its glass bending under concentric ripples, and the bright ripple crests.',
  params: {
    pass: 0, rings: 5, bend: 0.62, front: 0.6, strength: 1, width: 0.42, clarity: 0.85, phase: 0, turn: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float rm = 0.84;
  float gm = 0.70;
  float drm = 0.40;
  float sp = rm * 1.04 / max(p_rings, 1.0);
  float rf = p_front * (rm + 0.04);
  float ph = (rf - r) * TAU / max(sp, 0.01) + p_phase;
  float wave = cos(ph);
  float behind = 1.0 - smoothstep(rf - sp * 0.18, rf + sp * 0.55, r);
  float env = p_strength * behind * smoothstep(0.0, 0.09, r);

  if (p_pass < 0.5) {
    // ---- Round mirror plate: a metallic bevelled frame, bright glass, and a dark lip at the near edge.
    float bend = p_bend * 0.085 * wave * env;
    vec2 q = uv - dir * bend;
    float sh = q.y * 0.78 + q.x * 0.62;
    float dPlate = r - rm;
    float dUnder = length(uv - vec2(0.0, -0.046)) - (rm + 0.014);
    float dOut = min(dPlate, dUnder);
    float rimLit = clamp(0.5 + 0.5 * dot(dir, vec2(-0.45, 0.85)), 0.0, 1.0);
    vec3 frame = mix(c2 * 0.55, c2, 0.25 + 0.65 * rimLit);
    frame = mix(frame, c0, 0.16 + 0.42 * smoothstep(0.60, 0.95, rimLit));
    float ang = atan(uv.y, uv.x);
    float tick = abs(fract(ang / TAU * 16.0 + 0.5) - 0.5);
    float groove = (1.0 - smoothstep(0.04, 0.09, tick))
      * smoothstep(gm + 0.03, gm + 0.055, r) * (1.0 - smoothstep(rm - 0.10, rm - 0.06, r));
    frame = mix(frame, c2 * 0.48, groove * 0.8);
    // Glass: bright pale plate warming toward the frame, with two warped sheen bands and a rim band.
    float gg = clamp(r / gm, 0.0, 1.0);
    vec3 glass = mix(c1, c0, smoothstep(0.15, 0.98, gg) * 0.30);
    glass = mix(glass, c2, (1.0 - smoothstep(0.0, 0.22, abs(sh + 0.12))) * 0.52);
    glass = mix(glass, c0, (1.0 - smoothstep(0.0, 0.07, abs(sh + 0.31))) * 0.40);
    glass = mix(glass, c1, (1.0 - smoothstep(0.0, 0.055, abs(sh - 0.32))) * 0.72);
    glass = mix(glass, c0, smoothstep(gm - 0.085, gm - 0.005, r) * 0.42);
    float lip = 1.0 - smoothstep(0.0, 0.03, abs(r - gm));
    vec3 plateCol = mix(mix(glass, frame, smoothstep(gm - 0.014, gm + 0.014, r)), c2, lip * 0.34);
    vec3 underCol = c0 * 0.55;
    float onPlate = smoothstep(rm + 0.004, rm - 0.006, r);
    vec3 col = mix(underCol, plateCol, onPlate);
    return vec4(inked(col, dOut), fillw(dOut, 0.45));
  }

  if (p_pass < 1.5) {
    // ---- Reflected drum in the glass: head, rim, studs and the crossed sticks striking it, bent and torn by ripples.
    float amp = p_bend * 0.16 * wave * env;
    vec2 p = uv - dir * amp;
    p *= 1.0 + 0.07 * p_bend * wave * env;
    float ca = cos(p_turn);
    float sa = sin(p_turn);
    p = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
    float rp = length(p);
    float rr = clamp(rp / drm, 0.0, 1.0);
    float dHead = rp - drm;
    float dShell = length(p - vec2(0.0, -0.05)) - (drm + 0.022);
    float dDrum = min(dHead, dShell);
    vec3 head = mix(mix(c0, c1, 0.34), c0, smoothstep(0.16, 0.66, rr));
    float hi = smoothstep(0.32, 0.86, dot(p / max(rp, 0.0001), vec2(-0.55, 0.83)));
    hi *= (1.0 - smoothstep(0.32, 0.90, rr)) * smoothstep(0.10, 0.34, rr);
    head = mix(head, c1, hi * 0.55);
    // deep rim hoop, bright hoop line and inner head ring
    head = mix(head, c2, smoothstep(0.80, 0.90, rr) * (1.0 - smoothstep(0.945, 1.0, rr)) * 0.88);
    float rimLine = 1.0 - smoothstep(0.0, 0.05, abs(rr - 0.86));
    head = mix(head, c1, rimLine * 0.55);
    float ringLine = 1.0 - smoothstep(0.0, 0.028, abs(rr - 0.48));
    head = mix(head, c1, ringLine * 0.30);
    // ten tension studs round the rim
    float la = floor(atan(p.y, p.x) / TAU * 10.0 + 0.5) * TAU / 10.0;
    float lugD = length(p - vec2(cos(la), sin(la)) * (drm * 0.735)) - 0.026;
    head = mix(head, c1, fillw(lugD, 0.1) * 0.92);
    vec3 shellCol = mix(c2, c0, 0.30) * 0.85;
    float shellRim = 1.0 - smoothstep(0.0, 0.045, abs(length(p - vec2(0.0, -0.05)) - (drm + 0.016)));
    shellCol = mix(shellCol, c1, shellRim * 0.35);
    float onHead = 1.0 - smoothstep(-0.012, 0.014, dHead);
    vec3 col = mix(shellCol, head, onHead);
    col = mix(c2, col, 0.62 + 0.38 * p_clarity);
    // The crests slice the reflection into broken arcs, more so the less clear the mirror reflects.
    float tearAmt = 1.0 - p_clarity;
    float thr = mix(0.88, 0.30, tearAmt);
    float crest = max(wave, 0.0) * env;
    float dGap = (crest - thr) * 0.10;
    float dRefl = max(dDrum, dGap);
    dRefl = max(dRefl, r - (gm - 0.03));
    vec3 drumCol = inked(col, dRefl);
    float aDrum = fillw(dRefl, 0.42);
    // Two crossed drumsticks striking the head, their bright round tips meeting near the centre.
    vec2 tipA = vec2(0.048, 0.035);
    vec2 tipB = vec2(-0.048, 0.035);
    vec2 endA = vec2(0.46, 0.34);
    vec2 endB = vec2(-0.46, 0.34);
    vec2 pa = p - tipA;
    vec2 ba = endA - tipA;
    float ha = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
    float dStickA = length(pa - ba * ha) - (0.028 + 0.022 * ha);
    vec2 pb = p - tipB;
    vec2 bb = endB - tipB;
    float hb = clamp(dot(pb, bb) / max(dot(bb, bb), 0.0001), 0.0, 1.0);
    float dStickB = length(pb - bb * hb) - (0.028 + 0.022 * hb);
    float dStick = min(dStickA, dStickB);
    float tipD = min(length(p - tipA), length(p - tipB)) - 0.064;
    float dS = min(dStick, tipD);
    dS = max(max(dS, dGap), r - (gm - 0.03));
    float aStick = fillw(dS, 0.08);
    float tipGlow = 1.0 - smoothstep(0.02, 0.17, min(length(p - tipA), length(p - tipB)));
    vec3 stickCol = mix(c2, c1, tipGlow);
    vec3 col2 = mix(drumCol, stickCol, aStick);
    return vec4(col2, max(aDrum, aStick));
  }

  // ---- Bright ripple crests and the darker trough ring between them, riding the mirror surface.
  float cyc = ph / TAU - floor(ph / TAU + 0.5);
  float dCrest = abs(cyc) * sp;
  float dTrough = abs(abs(cyc) - 0.5) * sp;
  float edge = r - rm * 0.965;
  float hole = 0.045 - r;
  float envCut = (0.14 - env) * 0.30;
  float halfC = sp * 0.15 * p_width * (0.35 + 0.65 * env);
  float halfT = sp * 0.075 * p_width * (0.30 + 0.70 * env);
  float dC = max(max(dCrest - halfC, edge), max(hole, envCut));
  float dT = max(max(dTrough - halfT, edge), max(hole, envCut));
  float covC = fillw(dC, max(halfC * 1.2, 0.014));
  float covT = fillw(dT, max(halfT * 1.2, 0.014));
  float a = max(covC, covT);
  vec3 crestCol = mix(c2, c0, 1.0 - clamp(dCrest / max(halfC, 0.0001), 0.0, 1.0));
  vec3 troughCol = mix(c2, c1, 0.35);
  vec3 col = mix(troughCol, crestCol, step(dCrest, dTrough));
  return vec4(col, a);
}`,
});

/** Scene warp: the ripples on the mirror bend the picture reflected in it, radiating out from the strike. */
export const mirrorRippleWarp = defineShape({
  name: 'mirror-ripple-warp',
  about: 'Concentric ripples from a drum hit bend the scene reflected in the mirror.',
  params: { reach: 1.6, bend: 0.22, rings: 5, front: 0.6, strength: 1, phase: 0 },
  warp: true, taps: 6,
  glsl: `vec2 warp(vec2 uv) {
  float TAU = 6.2831853;
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float r = length(q);
  float sp = p_reach * 1.04 / max(p_rings, 1.0);
  float rf = p_front * p_reach;
  float ph = (rf - r) * TAU / max(sp, 0.01) + p_phase;
  float wave = cos(ph);
  float env = p_strength * (1.0 - smoothstep(rf - sp * 0.18, rf + sp * 0.55, r)) * smoothstep(0.0, 0.10, r);
  return (q / max(r, 0.0001)) * wave * env * p_bend * UNIT * 0.5;
}`,
});
