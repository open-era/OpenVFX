// Shapes for ambient.pillbug-mist-glow: a damp mossy forest floor, segmented pillbugs whose plate seams
// glow from within, and low ground-hugging night fog banks that drift across and partly hide them.
import { defineShape } from '../core/define.ts';

/**
 * Ground patch (`space: 'ground'`): an irregular damp bed of moss and dark soil, mottled with mossy humps,
 * dark wet hollows and a few dewy glints of accent. A soft rim highlight blends it into the night.
 * Padded inside the quad so the silhouette never touches its border.
 */
export const dampFloor = defineShape({
  name: 'pillbug-mist-floor',
  about:
    'An irregular damp mossy forest-floor patch: c0 lit moss, c1 dark wet soil hollows, c2 dewy glints and soft rim. ' +
    'Pass flat: 1 on flat themes for crisp cel patches and an ink outline.',
  params: {
    /** 1 draws crisp flat cel patches with an ink outline; 0 draws soft mottled moss. */
    flat: 0,
    /** Content scale inside the fixed quad (1 full size, 0 sealed away); flat themes thin this on fade. */
    grow: 1,
  },
  thin: 'grow',
  glsl: `
float pfLobe(float a, float ph) {
  return 0.050 * sin(a * 3.0 + ph * 6.2831853)
       + 0.028 * sin(a * 5.0 - ph * 4.1 + 1.2)
       + 0.020 * sin(a * 8.0 + ph * 9.3 + 0.7);
}
vec4 shape(vec2 uv) {
  float ph = PLAY;
  vec2 q = uv / max(p_grow, 0.02);
  float ang = atan(q.y, q.x);
  float rad = length(q);
  float d = (rad - (0.765 + pfLobe(ang, ph))) * 0.96;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.90);
  float inside = fillw(d, 0.42);
  vec2 np = vec2(q.x * 1.9, q.y * 1.15);
  float n1 = vnoise(np * vec2(3.1, 3.4) + vec2(ph * 7.0, 2.3));
  float n2 = vnoise(np * vec2(6.6, 7.2) + vec2(-1.7, ph * 5.0));
  float n3 = vnoise(np * vec2(12.5, 13.5) + vec2(3.1, ph * 3.4));
  vec3 col;
  if (p_flat > 0.5) {
    float patchA = step(0.48, n1);
    float patchB = step(0.58, n2) * step(0.40, n1);
    float glint = step(0.86, n3) * step(0.55, n1 + 0.20 * n2);
    col = mix(c0, c1, 0.16 + 0.84 * patchA);
    col = mix(col, c0, patchB * 0.68);
    col = mix(col, c2, glint);
  } else {
    float shade = 0.46 * n1 + 0.34 * n2 + 0.20 * n3;
    col = mix(c0, c1, 0.10 + 0.86 * shade);
    float hump = smoothstep(0.44, 0.68, n1) * (0.55 + 0.45 * n2);
    col = mix(col, c1, hump * 0.55);
    float deep = smoothstep(0.55, 0.80, n2) * (1.0 - n1);
    col = mix(col, c0, deep * 0.55);
    float glint = smoothstep(0.66, 0.78, n3) * smoothstep(0.40, 0.58, n1);
    col = mix(col, c2, glint * 0.62);
    float rim = smoothstep(-0.20, -0.02, d) * inside;
    col = mix(col, c2, rim * 0.26);
  }
  return vec4(inked(col, d * 1.5), inside);
}`,
});

/**
 * A single pillbug seen from above, head toward +x: a domed oval shell of overlapping arched plates whose seams
 * glow (c2), dark legs and antennae (c1) that scuttle with `walk`, and a soft halo of light on the ground around it.
 * The shell is c0 with c1 grooves. Soft themes draw a feathered glow halo; flat themes draw an opaque glowing aura
 * with an ink outline so it reads as cel/pixel art with no see-through paint.
 */
export const pillbug = defineShape({
  name: 'pillbug-mist-bug',
  about:
    'One segmented pillbug from above with scuttling legs, swaying antennae, glowing plate seams and a ground halo: ' +
    'c0 shell plates, c1 grooves and legs, c2 glowing seams, rim and halo. Pass flat: 1 on flat themes.',
  params: {
    /** Leg and antenna scuttle phase in radians. */
    walk: 0,
    /** Bioluminescence brightness multiplier (0.05..3). */
    bright: 1,
    /** Per-bug variation in 0..1 (plate phase and swing offsets). */
    seed: 0.5,
    /** 1 draws opaque cel/pixel art with ink outlines; 0 draws soft glowing art. */
    flat: 0,
    /** Content scale inside the fixed quad (1 full size, 0 vanished); flat themes thin this on fade. */
    grow: 1,
  },
  thin: 'grow',
  glsl: `
float pbCapsule(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float pbShell(vec2 p, vec2 r, float n) {
  vec2 q = abs(p) / r;
  return (pow(pow(q.x, n) + pow(q.y, n), 1.0 / n) - 1.0) * min(r.x, r.y);
}
float pbLeg(vec2 p, float x, float side, float swing) {
  vec2 a = vec2(x, side * 0.30);
  vec2 b = vec2(x - 0.035 + 0.11 * swing, side * (0.535 + 0.03 * abs(swing)));
  return pbCapsule(p, a, b) - 0.029;
}
vec4 pbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  float G = clamp(p_bright, 0.05, 3.0);
  float W = p_walk;
  float sd = p_seed;
  vec2 bp = uv / max(p_grow, 0.02);

  // Domed superellipse shell, head toward +x.
  float dB = pbShell(bp, vec2(0.62, 0.42), 2.35);

  // Transverse arched plates: seams bow backward near the flanks.
  float sx = bp.x + 0.34 * bp.y * bp.y - 0.02 + (sd - 0.5) * 0.08;
  float nSeg = 7.0;
  float cell = (sx + 0.62) * (nSeg / 1.24);
  float f = fract(cell);
  float dSeam = abs(f - 0.5) * (1.24 / nSeg);
  float dome = clamp(1.0 - 1.55 * abs(f - 0.5), 0.0, 1.0);
  float capZone = clamp(smoothstep(0.44, 0.56, sx) + (1.0 - smoothstep(-0.52, -0.40, sx)), 0.0, 1.0);
  float seamWeight = 1.0 - capZone * 0.50;

  // Shell colour: c0 plates on top, c1 grooves and shaded flanks.
  float topLight = clamp(0.55 - bp.y * 0.85, 0.0, 1.0);
  vec3 shell = mix(c1, c0, clamp(0.30 + 0.52 * dome + 0.34 * topLight, 0.0, 1.0));
  float seamNarrow = 1.0 - smoothstep(0.0, max(0.045, 0.65 * PIXEL), dSeam);
  float seamWide = 1.0 - smoothstep(0.0, max(0.085, 0.90 * PIXEL), dSeam);
  shell = mix(shell, c1, seamWide * 0.62);
  float seamGlow = clamp(seamNarrow * (0.55 + 0.55 * clamp(G, 0.0, 1.8)) * seamWeight
    + seamWide * 0.12 * clamp(G, 0.0, 1.6) * seamWeight, 0.0, 1.0);
  shell = mix(shell, c2, seamGlow);
  float rimIn = 1.0 - smoothstep(0.0, max(0.075, 0.85 * PIXEL), -dB);
  shell = mix(shell, c2, rimIn * 0.42 * clamp(G, 0.2, 1.8));

  // Legs: four per side, alternating scuttle.
  float s0 = sin(W + sd * 5.0);
  float s1 = sin(W + sd * 5.0 + 1.7);
  float s2 = sin(W + sd * 5.0 + 3.2);
  float s3 = sin(W + sd * 5.0 + 4.8);
  float dLeg = 1e3;
  dLeg = min(dLeg, pbLeg(bp, -0.34, 1.0, s0));
  dLeg = min(dLeg, pbLeg(bp, -0.13, 1.0, s1));
  dLeg = min(dLeg, pbLeg(bp, 0.10, 1.0, s2));
  dLeg = min(dLeg, pbLeg(bp, 0.32, 1.0, s3));
  dLeg = min(dLeg, pbLeg(bp, -0.34, -1.0, -s0));
  dLeg = min(dLeg, pbLeg(bp, -0.13, -1.0, -s1));
  dLeg = min(dLeg, pbLeg(bp, 0.10, -1.0, -s2));
  dLeg = min(dLeg, pbLeg(bp, 0.32, -1.0, -s3));

  // Antennae sweeping out from the head, swaying gently.
  float antSway = 0.030 * sin(W * 0.5 + sd * 4.0);
  float dAnt = min(
    pbCapsule(bp, vec2(0.50, 0.11), vec2(0.78, 0.255 + antSway)) - 0.025,
    pbCapsule(bp, vec2(0.50, -0.11), vec2(0.78, -0.255 - antSway)) - 0.025);
  float dApp = min(dLeg, dAnt);

  float border = (1.0 - smoothstep(0.78, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));

  if (p_flat > 0.5) {
    // Opaque stylized glow aura hugging the bug, then dark legs, then the inked shell with bright seams.
    float dAura = pbShell(bp, vec2(0.73, 0.52), 2.0) - 0.01;
    vec4 outv = vec4(inked(c2, dAura), fillw(dAura, 0.7));
    outv = pbOver(vec4(inked(c1, dApp), fillw(dApp, 0.10)), outv);
    outv = pbOver(vec4(inked(shell, dB), fillw(dB, 0.42)), outv);
    return outv;
  }

  // Soft themes: feathered glow halo on the ground, dark scuttling legs under the glowing shell.
  float hd = length(bp * vec2(0.82, 1.05));
  float halo = pow(clamp(1.0 - hd * 0.98, 0.0, 1.0), 2.15) * (0.34 + 0.36 * clamp(G, 0.0, 2.2)) * border;
  vec4 outv = vec4(c2, halo);
  outv = pbOver(vec4(c1, fillw(dApp, 0.09)), outv);
  outv = pbOver(vec4(inked(shell, dB), fillw(dB, 0.36)), outv);
  return outv;
}`,
});

/**
 * A low ground-hugging bank of night fog: calm layers of stratus billows thickest near the ground, rolling slowly
 * sideways in a seamless loop, parting into clear gaps so what lies behind shows through. c0 is the body, c1 the
 * cooler crest and folds, c2 the glowing belly lit from the ground. Soft themes draw feathered velvety mist with
 * capped opacity; flat themes draw opaque cel/pixel cloud ribbons with an ink outline and no ghosting.
 */
export const nightFog = defineShape({
  name: 'pillbug-mist-fog',
  about:
    'A low drifting night fog bank with billowing crest, feathered ends and clear gaps, looping seamlessly: ' +
    'c0 body, c1 crest and folds, c2 glow-lit belly. Pass flat: 1 on flat themes for opaque cloud ribbons.',
  params: {
    /** Whole drift cycles per loop (rounded to an integer so the loop closes). */
    scroll: 1,
    /** Horizontal fold scale (higher is finer billows). */
    scale: 1,
    /** Fog thickness (0.2..2). */
    density: 1,
    /** How far the bank breaks into clear gaps (0..1). */
    open: 0.34,
    /** Pattern phase offset (0..1), unique per layer. */
    phase: 0.2,
    /** Vertical noise offset so stacked layers differ (0..1). */
    seed: 0.2,
    /** Dissolve factor animated 1 to 0 on stop(). */
    thin: 1,
    /** 1 draws opaque flat-theme cloud banks; 0 draws soft velvety mist. */
    flat: 0,
  },
  thin: 'thin',
  glsl: `
float nfHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 29.0));
  return hash21(w + 11.3);
}
float nfNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = nfHash(i, per);
  float b = nfHash(i + vec2(1.0, 0.0), per);
  float c = nfHash(i + vec2(0.0, 1.0), per);
  float d = nfHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec4 shape(vec2 uv) {
  float sc = floor(p_scroll + 0.5);
  float ang = 6.2831853 * (U + p_phase);
  float sway = 0.10 * sin(ang);
  float sx = uv.x * p_scale;
  float ny = uv.y * 0.5 + 0.5;
  // Three drifting periodic octaves; each shifts a whole number of its own noise periods per loop.
  float n1 = nfNoise(vec2(sx * 3.0 - sc * 4.0 * U + PLAY * 4.0 + p_phase * 4.0,
    ny * 1.9 + p_seed * 3.7 + sway), 4.0);
  float n2 = nfNoise(vec2(sx * 6.0 - sc * 8.0 * U + p_phase * 8.0 + 1.7,
    ny * 3.6 + p_seed * 5.1 - sway * 0.6), 8.0);
  float n3 = nfNoise(vec2(sx * 12.0 - sc * 16.0 * U + p_phase * 16.0 + 4.1,
    ny * 6.2 + p_seed * 8.3), 16.0);
  float n = n1 * 0.60 + n2 * 0.30 + n3 * 0.10;

  // Feathered ends, soft belly and a hard guard so the quad border is always empty.
  float xMask = (1.0 - smoothstep(0.44, 1.0, abs(uv.x) + (0.5 - n1) * 0.20));
  xMask *= 1.0 - smoothstep(0.84, 0.96, abs(uv.x));
  float botMask = smoothstep(0.0, 0.12, ny + (n2 - 0.5) * 0.06);
  float yGuard = (1.0 - smoothstep(0.84, 0.96, abs(uv.y))) * smoothstep(0.0, 0.04, ny);
  float env = botMask * xMask * yGuard;
  // Billowing crest height, and clear gaps carved where the cloud noise is low.
  float ceilH = 0.26 + 0.72 * (n1 * 0.62 + n2 * 0.30 + n3 * 0.08) + 0.22 * (n - 0.5);
  float vert = 1.0 - smoothstep(ceilH - 0.30, ceilH + 0.02, ny);
  float hole = smoothstep(p_open - 0.16, p_open + 0.16, n);
  float dens = clamp(p_density, 0.2, 2.0);
  float dmult = min(2.0, 0.5 + 0.6 * dens);
  float fieldRaw = vert * hole * (0.55 + 0.80 * n) * env;

  if (p_flat > 0.5) {
    // Opaque cel/pixel cloud bank: crisp billowing silhouette with open gaps and an ink outline.
    float field = fieldRaw * dmult;
    float thresh = 0.34 + (1.0 - p_thin) * 0.55;
    float d = (thresh - field) * 1.5;
    d = max(d, max(abs(uv.x), abs(uv.y)) - 0.93);
    float cover = fillw(d, 0.34) * step(0.12, p_thin);
    float crest = smoothstep(0.36, 0.68, ny + (n2 - 0.5) * 0.16);
    float belly = smoothstep(0.015, 0.05, ny) * (1.0 - smoothstep(0.06, 0.11, ny + (n2 - 0.5) * 0.04));
    float fold = 1.0 - smoothstep(0.0, 0.07, abs(ny - 0.40 + (n1 - 0.5) * 0.22));
    vec3 col = c0;
    col = mix(col, c1, crest * 0.82);
    col = mix(col, c1, fold * 0.55);
    col = mix(col, c2, step(0.5, belly));
    return vec4(inked(col, d * 1.5), cover);
  }

  // Soft themes: feathered velvety mist with capped opacity so the bugs glow through it.
  float mist = smoothstep(0.08, 0.52, fieldRaw * dmult);
  float cover = clamp(mist * (0.30 + 0.34 * dens), 0.0, 0.52) * clamp(p_thin, 0.0, 1.0);
  float depth = smoothstep(0.03, 0.48, ny + (n1 - 0.5) * 0.18);
  vec3 col = mix(c0, c2, (1.0 - depth) * 0.72);
  col = mix(col, c1, smoothstep(0.45, 0.85, n) * 0.42);
  return vec4(col, cover);
}`,
});
