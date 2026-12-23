// Shapes for a floating contained energy orb: the glowing sphere with flickering shell, crawling surface arcs,
// and tilted 3D orbital rings split into back and front halves for true depth wrapping.
import { defineShape } from '../core/define.ts';

/**
 * A glowing energy sphere with a jewel-like hot core, deep swirling plasma interior and a thin flickering outer shell.
 * Never reads T or SEED: every cyclic term loops cleanly over U (0..1).
 */
export const orbSphere = defineShape({
  name: 'orb-sphere',
  about:
    'A floating sphere of energy with a focused hot c1 core, swirling c0/c2 plasma interior and a crisp flickering outer shell.',
  params: {
    /** Sphere radius as a share of the quad half-size; leave margin below 1.0 for soft bloom. */
    radius: 0.68,
    /** Thin outer shell half-width in uv units. */
    shell: 0.032,
    /** Once-a-second brightness pulse 0..1 driven by the effect. */
    beat: 0,
    /** Constant per-play random phase 0..1. */
    phase: 0,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
    /** Soft glow halo multiplier. */
    bloom: 1,
    /** Flicker intensity of the outer shell (0 in reduced motion). */
    flicker: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01) return vec4(0.0);

  float r = length(uv);
  float R = p_radius;
  float nr = r / max(R, 1e-4);
  float ang = atan(uv.y, uv.x);
  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);

  // Seamlessly looping plasma swirl inside the sphere (closed circular path over U in 0..1).
  vec2 drift = vec2(cos(TURN * U), sin(TURN * U)) * 0.55;
  float swirl = fbm(uv * 3.8 + drift + vec2(p_phase * 5.3, p_phase * 3.1));

  // Organic thin shell flicker (integer multiples of TURN * U so the loop closes seamlessly).
  float fWave = sin(ang * 5.0 + TURN * U * 2.0 + p_phase * TURN)
              * cos(ang * 3.0 - TURN * U * 4.0 + p_phase * 4.0);
  float flick = 1.0 + 0.34 * p_flicker * fWave;

  // Sphere body coverage.
  float dBody = r - R;
  float bodyA = PIXEL > 0.0 ? step(dBody, 0.0)
              : (S > 0.5 ? 1.0 - smoothstep(-uvPx, uvPx, dBody) : fill(dBody));

  // Thin flickering outer shell hugging the sphere rim.
  float dShell = abs(r - R * 0.95);
  float wShell = max(p_shell * flick, PIXEL * 0.72);
  float shellA = PIXEL > 0.0 ? step(dShell, wShell)
               : (S > 0.5 ? 1.0 - smoothstep(wShell - uvPx, wShell + uvPx, dShell) : stroke(dShell, wShell));

  // Focused hot core: compact in the quiet trough, breathing brighter on the 1 Hz beat so the interior never blows out white.
  float coreSize = 0.22 + 0.14 * p_beat;
  float coreSoft = smoothstep(coreSize + 0.24, 0.0, nr);
  float coreFlat = PIXEL > 0.0 ? step(nr, coreSize + 0.10)
                 : 1.0 - smoothstep(coreSize + 0.04, coreSize + 0.12, nr);
  float core = mix(coreSoft, coreFlat, S);

  // Subtle highlight crescent in upper-left on flat themes so the sphere reads round and volumetric.
  float hiDist = length((uv / max(R, 1e-4)) - vec2(-0.28, 0.30));
  float hiFlat = (PIXEL > 0.0 ? step(hiDist, 0.20) : 1.0 - smoothstep(0.16, 0.22, hiDist)) * S;

  // Deep luminous plasma mid-body (c0 -> c2 toward rim) so crawling surface arcs and the bright shell pop with crisp contrast.
  float rimShade = smoothstep(0.22, 0.92, nr);
  vec3 plasma = mix(c0, c2, rimShade * (0.64 + 0.26 * (1.0 - swirl)) * (1.0 - 0.22 * p_beat));
  plasma = mix(plasma, mix(c0, c1, 0.32), swirl * 0.26 * (1.0 - S) * (1.0 - 0.45 * rimShade));
  vec3 col = mix(plasma, c1, clamp(core * (0.82 + 0.18 * p_beat) + hiFlat * 0.85, 0.0, 1.0));

  // Crisp luminous outer shell rim that flickers and brightens on each 1 Hz beat.
  float shellHot = clamp(0.32 + 0.48 * p_beat + 0.24 * p_flicker * (0.5 + 0.5 * fWave), 0.0, 1.0);
  vec3 shellCol = mix(c0, c1, shellHot * (1.0 - 0.32 * S) + 0.3 * p_beat * S);
  col = mix(col, shellCol, shellA * (0.88 + 0.12 * S));

  // Crisp ink outline around the sphere outer edge on outlined themes.
  col = inked(col, dBody);

  // Soft radiant halo outside the shell on glowing themes, fading cleanly inside the quad.
  float quadFade = 1.0 - smoothstep(0.80, 0.95, r);
  float haloA = (1.0 - S) * EDGE * p_bloom * (0.42 + 0.42 * p_beat)
              * halo(max(dBody, 0.0), 0.24 + 0.09 * p_beat) * quadFade;

  // Slightly deeper interior opacity on glowing themes so the sphere has real volume over dark and light backgrounds.
  float bodySoftA = bodyA * (0.80 + 0.15 * rimShade + 0.05 * p_beat);
  float a = max(max(mix(bodySoftA, bodyA, S), shellA), haloA);
  return vec4(col, a);
}`,
});

/**
 * Small crackling energy arcs crawling across the orb's surface. Loops seamlessly over U (0..1) by wrapping
 * discrete crawl slots modulo an integer arc rate.
 */
export const orbArcs = defineShape({
  name: 'orb-arcs',
  about:
    'Small jagged energy arcs crawling over a sphere surface; loops seamlessly over U with integer arc rates.',
  params: {
    /** Sphere radius in uv units that the crawling arcs hug. */
    radius: 0.70,
    /** Integer crawl cycles per 2 s period (1..10). */
    rate: 4,
    /** Number of concurrent crawling arcs (1..6). */
    count: 3,
    /** Stroke half-width of each arc in uv units. */
    width: 0.022,
    /** Constant per-play random phase 0..1. */
    phase: 0,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
    /** Soft glow halo multiplier. */
    bloom: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float PI = 3.14159265;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01 || p_width < 0.001) return vec4(0.0);

  float r = length(uv);
  float R = p_radius;
  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);
  float rate = max(1.0, floor(p_rate + 0.5));
  float count = clamp(floor(p_count + 0.5), 1.0, 6.0);
  float w = max(p_width, PIXEL * 0.65);

  float cov = 0.0;
  float glowA = 0.0;
  float hot = 0.0;
  float seedFloor = floor(p_phase * 79.0);

  // Up to 6 surface arcs, branchless (no break/continue) and 100% seamless modulo rate.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, count - 0.5);
    float cyc = U * rate + fi * 0.31 + p_phase;
    float slot = mod(floor(cyc), rate);
    float lu = fract(cyc);

    float h1 = hash21(vec2(slot + 1.7, fi * 4.3 + seedFloor));
    float h2 = hash21(vec2(slot + 9.1, fi * 7.9 + seedFloor));
    float oa = h1 * TURN;
    // Bias arcs onto the outer mid-face of the sphere so they frame the core cleanly instead of hiding inside it.
    float offY = (h2 - 0.5) * 1.32 * R;

    vec2 lp = rot2(-oa) * uv;
    float maxX = sqrt(max(R * R - offY * offY, 0.05 * R * R));
    float s = lp.x / max(maxX, 0.05);

    // Crawl window sweeping across the sphere chord over lu (0..1).
    float head = mix(-0.78, 1.15, lu);
    float tail = head - 0.80;
    float inSpan = smoothstep(tail - 0.08, tail + 0.06, s) * smoothstep(head + 0.08, head - 0.06, s);
    float inSpanS = step(tail, s) * step(s, head);
    float spanMask = mix(inSpan, inSpanS, S);

    // Envelope fades smoothly on soft themes; on flat/pixel themes the moving span window handles clean entry/exit.
    float env = mix(sin(lu * PI), step(0.06, lu) * step(lu, 0.94), S);

    // Spherical bow + multi-harmonic crisp lightning zig-zag.
    float bow = (1.0 - clamp(s * s, 0.0, 1.0)) * 0.17 * R * (mod(fi, 2.0) * 2.0 - 1.0);
    float zig = (sin(s * 14.0 + slot * 4.7 + lu * 6.0) * 0.52
              +  sin(s * 29.0 - slot * 8.3) * 0.34
              +  sin(s * 45.0 + fi * 3.1) * 0.22) * 0.095 * R;

    float d = abs(lp.y - (offY + bow + zig));
    // Contain strictly to the sphere's face so arcs crawl on the orb rather than lashing outward.
    float onBall = mix(smoothstep(R * 1.07, R * 0.92, r), step(r, R * 1.02), S);
    float mask = on * spanMask * env * onBall;

    float line = PIXEL > 0.0 ? step(d, w)
               : (S > 0.5 ? 1.0 - smoothstep(w - uvPx, w + uvPx, d) : stroke(d, w));
    float g = (1.0 - S) * EDGE * p_bloom * 0.68 * halo(max(d - w, 0.0), w * 2.8 + 0.035);

    cov = max(cov, line * mask);
    glowA = max(glowA, g * mask);
    hot = max(hot, (1.0 - clamp(d / max(w, 0.002), 0.0, 1.0)) * mask);
  }

  float a = max(cov, glowA);
  // Keep c0 vivid across the crackling arc and c1 sharp right down the center filament so arcs read boldly over the orb.
  vec3 col = mix(c0, c1, clamp((0.14 + 0.58 * hot * hot) * (1.0 - 0.35 * S), 0.0, 0.72));
  return vec4(col, a);
}`,
});

/**
 * Tilted 3D orbital rings around the orb, with orbiting energy glints. Draw once with half = -1 behind orbSphere
 * and once with half = 1 in front of orbSphere so every ring wraps cleanly around the sphere in depth.
 */
export const orbRings = defineShape({
  name: 'orb-rings',
  about:
    'One to four thin tilted orbital rings with counter-orbiting energy glints; half -1 draws the back arcs and half 1 draws the front arcs.',
  params: {
    /** Orbital radius in uv units (leave margin below 1.0 for soft glow). */
    radius: 0.78,
    /** Number of tilted rings (1..4). Rounded to a whole number. */
    rings: 3,
    /** Ring half-width in uv units. */
    width: 0.020,
    /** Integer orbits completed per 2 s period (-3..3). */
    speed: 1,
    /** -1 = back half (behind sphere), +1 = front half (in front of sphere). */
    half: 1,
    /** Once-a-second brightness beat 0..1. */
    beat: 0,
    /** Constant per-play random phase 0..1. */
    phase: 0,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
    /** Soft glow halo multiplier. */
    bloom: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float PI = 3.14159265;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01 || p_width < 0.001) return vec4(0.0);

  float r = length(uv);
  float uvPx = max(length(fwidth(uv)) * 0.55, 0.0018);
  float N = clamp(floor(p_rings + 0.5), 1.0, 4.0);
  float turns = floor(p_speed + 0.5);
  float baseW = max(p_width, PIXEL * 0.62);
  float quadFade = 1.0 - smoothstep(0.84, 0.97, r);

  float cov = 0.0;
  float glowA = 0.0;
  float hot = 0.0;
  float beadCov = 0.0;
  float minD = 10.0;

  // Four distinct tilted orbital planes, branchless and seamlessly looping over U (0..1).
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, N - 0.5);

    // Organic asymmetric orbital inclinations & foreshortenings so rings read as true 3D orbits rather than a flat star.
    float tiltA = (fi / N) * PI + 0.36 + 0.14 * sin(fi * 2.3) + p_phase * 0.35;
    float squash = 0.25 + 0.07 * fi - 0.04 * mod(fi, 2.0);
    float ri = p_radius * (0.88 + 0.065 * fi);

    vec2 p = rot2(-tiltA) * uv;
    vec2 e = vec2(p.x, p.y / squash);
    float er = length(e);
    // Exact first-order Euclidean distance to the foreshortened ellipse for uniform stroke thickness all 360 deg.
    float grad = length(vec2(e.x, e.y / squash)) / max(er, 1e-4);
    float dRing = abs(er - ri) / max(grad, 1.0);

    // Split back half (e.y > 0) and front half (e.y <= 0) so the orb sits cleanly inside the tilted rings.
    float isFront = p_half > 0.0 ? 1.0 : 0.0;
    float sideSmooth = isFront > 0.5 ? (1.0 - smoothstep(-0.015, 0.015, e.y)) : smoothstep(-0.015, 0.015, e.y);
    float sideHard = isFront > 0.5 ? step(e.y, 0.0) : step(0.0, e.y);
    float side = mix(sideSmooth, sideHard, max(S, step(0.0001, PIXEL)));
    // Soft outer halo uses a wider crossfade across e.y = 0 so thick rings never show a straight seam at their tips.
    float glowSide = isFront > 0.5 ? (1.0 - smoothstep(-0.10, 0.22, e.y)) : smoothstep(-0.22, 0.10, e.y);

    // Orbiting bright glint and bead racing along this ring (alternating directions).
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float orbAng = TURN * (U * turns * dir + p_phase + fi * 0.37);
    float eAng = atan(e.y, e.x);
    float glint = pow(max(0.0, cos(eAng - orbAng)), 8.0);

    // Ring thickness swells subtly at the orbiting glint and slightly thinner on the far back side.
    float depthScale = isFront > 0.5 ? 1.08 : 0.90;
    float w = max(baseW * depthScale * (0.85 + 0.35 * glint), PIXEL * 0.62);

    float line = PIXEL > 0.0 ? step(dRing, w)
               : (S > 0.5 ? 1.0 - smoothstep(w - uvPx, w + uvPx, dRing) : stroke(dRing, w));
    float g = (1.0 - S) * EDGE * p_bloom * (0.48 + 0.38 * glint + 0.24 * p_beat)
            * halo(max(dRing - w, 0.0), w * 3.4 + 0.045) * quadFade;

    // Bright compact energy bead orbiting on the ring path (capped so thick shells keep sleek jewel beads).
    vec2 beadPos = vec2(cos(orbAng), sin(orbAng) * squash) * ri;
    float beadR = min(w * 1.9, 0.048);
    float dBead = length(p - beadPos) - beadR;
    float bSide = isFront > 0.5 ? step(sin(orbAng), 0.02) : step(-0.02, sin(orbAng));
    float bFill = (PIXEL > 0.0 ? step(dBead, 0.0)
                : (S > 0.5 ? 1.0 - smoothstep(-uvPx, uvPx, dBead) : fillw(dBead, 0.18))) * bSide;
    float bGlow = (1.0 - S) * EDGE * p_bloom * 0.8 * halo(max(dBead, 0.0), 0.085) * bSide * quadFade;

    float mask = on * side;
    cov = max(cov, line * mask);
    beadCov = max(beadCov, bFill * on);
    glowA = max(glowA, max(g * on * glowSide, bGlow * on));
    hot = max(hot, max((0.08 + 0.78 * glint + 0.16 * p_beat) * line * mask, bFill * on));
    minD = min(minD, mix(10.0, dRing - w, mask));
  }

  float solidCov = max(cov, beadCov);
  float a = max(solidCov, glowA);
  // Subtle depth tint: front rings vivid c0 with bright c1 glints, back rings deepened subtly toward c2.
  vec3 baseCol = p_half > 0.0 ? c0 : mix(c0, c2, 0.30);
  vec3 col = mix(baseCol, c1, clamp(hot * (1.0 - 0.28 * S) + beadCov * 0.85, 0.0, 1.0));
  // Subtle scaled ink edge on rings in outlined themes so they pop on light backgrounds without turning all ink.
  float inkD = minD * max(1.0, 0.048 / max(baseW, 1e-4));
  col = mix(col, inked(col, inkD), cov * S);
  return vec4(col, a);
}`,
});
