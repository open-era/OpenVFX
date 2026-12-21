import { defineShape } from '../core/define.ts';

// The infinite mirror box: a casing frame and the tunnel of reflections it holds.
// The tunnel is drawn analytically in log-radius space, so any number of reflections recede to the vanishing
// point in one pass: each cell between two reflected frames is a band of the log coordinate, its frame ring is
// the outer part of the cell, and odd cells flip their local x so corner lamps and lit sides alternate each
// bounce like real facing mirrors. Every periodic term reads U at whole-number frequencies and never T or SEED,
// so the loop closes cleanly.
export const mirrorTunnel = defineShape({
  name: 'mirror-tunnel',
  about:
    'Nested mirror frames receding to a vanishing point between facing mirrors: c0 primary frames, ' +
    'c1 secondary deep walls, c2 accent lip, corner lamps and pulse.',
  params: { ratio: 0.77, band: 0.42, reflections: 13, reflectivity: 0.84, vx: 0, sway: 0.6, pulse: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = clamp(p_ratio, 0.45, 0.92);
  float lr = log(r);
  float ph = 6.2831853 * U;
  vec2 vp = vec2(p_vx + p_sway * 0.06 * sin(ph), p_sway * 0.045 * sin(2.0 * ph + 1.1));
  vec2 c = uv - vp;
  vec2 ac = abs(c);
  float rho = max(max(ac.x, ac.y), 1e-4);
  float cutEnd = max(p_reflections, 1.5);
  float t = clamp(log(rho) / lr, 0.0, cutEnd + 3.0);
  float j = floor(t);
  float f = t - j;
  float sc = pow(r, j);
  vec2 loc = c / sc;
  if (mod(j, 2.0) > 0.5) loc.x = -loc.x;

  // Distance across the frame band in uv units. rho = r^t, so drho per df is rho * |ln r|.
  float w = clamp(p_band, 0.12, 0.82);
  float dS = rho * abs(lr);
  float bandUv = max(w * dS, 1e-4);
  float dFrame = max(-f, f - w) * dS;
  float sFrame = clamp(bandUv * 1.1, 0.008, 1.0);

  // Each bounce loses some light, and reflections melt into the lamp past the chosen count.
  float alive = 1.0 - smoothstep(cutEnd * 0.62, cutEnd, t);
  float att = pow(clamp(p_reflectivity, 0.18, 0.99), t) * alive;
  float pw = 0.5 + 0.5 * sin(6.2831853 * U - t * 1.05);
  float brt = clamp(att * (1.0 + p_pulse * 0.8 * (pw - 0.5)), 0.0, 1.6);

  // Frame ring: accent-lit outer lip, primary body, secondary inner bevel; deeper frames drift to secondary.
  float fbar = clamp(f / w, 0.0, 1.0);
  float lip = 1.0 - smoothstep(0.0, 0.34, fbar);
  float inner = smoothstep(0.68, 1.0, fbar);
  float side = smoothstep(-0.55, 0.75, loc.x * 0.62 + loc.y * 0.48);
  vec3 frameCol = mix(c0, c2, 0.26 + 0.6 * lip * mix(0.5, 1.0, side));
  frameCol = mix(frameCol, c1, 0.44 * inner);
  frameCol = mix(frameCol, c1, clamp(t * 0.075, 0.0, 0.88));
  frameCol *= brt;

  // Reflective wall between reflections.
  float g = clamp((f - w) / max(1.0 - w, 1e-3), 0.0, 1.0);
  vec3 wall = mix(c1 * 0.40, c0 * 0.50, g);
  wall = mix(wall, c2 * 0.62, 0.34 * smoothstep(0.55, 1.0, g));
  float sheen = 1.0 - smoothstep(0.0, 0.55, abs(loc.x * 0.7 - loc.y * 0.5 - 0.12));
  wall = mix(wall, c0 * 0.72, 0.16 * sheen);
  wall *= clamp(0.5 + 0.6 * brt + p_pulse * 0.22 * (pw - 0.5), 0.0, 1.5);

  // Flat themes outline every ring with a sliver of ink that scales with the ring.
  float fc = fillw(dFrame, sFrame);
  float inkScale = max(1.0, 0.22 / bandUv);
  vec3 fInk = inked(frameCol, dFrame * inkScale);
  vec3 col = mix(wall, fInk, fc);

  // Corner lamp, mirrored to the other top corner on odd bounces.
  float ledUv = 0.062 * sc;
  float ledD = (length(loc - vec2(0.952, 0.952)) - 0.062) * sc;
  float ledC = fillw(ledD, max(ledUv * 1.4, 0.006)) * clamp(0.55 + 0.9 * att, 0.0, 1.5);
  vec3 ledCol = mix(c2, c0, 0.25) * (0.85 + 0.5 * att);
  col = mix(col, ledCol, clamp(ledC, 0.0, 1.0));
  if (EDGE > 0.2) {
    float ledHalo = halo(max(ledD, 0.0), max(ledUv * 6.0, 0.02)) * att * (0.35 + 0.3 * side);
    col += c2 * ledHalo * 0.85;
    // Soft catchlight along the frame's lit outer lip.
    float lipGlow = lip * fc * alive * 0.35 * side;
    col += c2 * lipGlow;
  }

  // The deep centre dissolves into the lamp colour the glow layer sits on.
  float coreMix = smoothstep(cutEnd * 0.5, cutEnd * 0.95, t);
  vec3 coreCol = mix(c2, c0, 0.35) * 1.05;
  col = mix(col, coreCol, coreMix);

  // The tunnel fades out inside a rounded opening well within its own quad: the casing covers that border, so no
  // hard quad edge shows, and the flat themes cut it crisply with a thin ink rim.
  vec2 mq = abs(uv) - (vec2(0.89, 0.865) - vec2(0.07));
  float sdMask = length(max(mq, vec2(0.0))) + min(max(mq.x, mq.y), 0.0) - 0.07;
  float mask = EDGE > 0.2 ? 1.0 - smoothstep(0.0, 0.03, sdMask) : step(sdMask, 0.0);
  col = inked(col, sdMask * 2.0);
  return vec4(col, mask);
}`,
});

export const mirrorBoxFrame = defineShape({
  name: 'mirror-box-frame',
  about:
    'Beveled rounded mirror-box casing with corner studs, a bright accent inner lip and a slow sheen: ' +
    'c0 primary body, c1 secondary shade, c2 accent lip and sheen.',
  params: { rim: 0.24, round: 0.15, sheen: 0.7 },
  glsl: `float sdBoxR(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - (h - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 H = SIZE * 0.95;
  float rim = max(p_rim * SIZE.y, 0.05);
  float r0 = clamp(p_round * SIZE.y, 0.02, min(H.x, H.y) * 0.5);
  vec2 hIn = max(H - vec2(rim), vec2(0.05));
  float rIn = max(0.015, r0 - rim * 0.55);
  float dOut = sdBoxR(P, H, r0);
  float dIn = sdBoxR(P, hIn, rIn);
  float dCase = max(dOut, -dIn);
  float cov = fillw(dCase, clamp(rim / (2.0 * H.y), 0.02, 1.0));
  if (cov <= 0.0) return vec4(0.0);

  float ph = 6.2831853 * U;
  float across = clamp(-dOut / rim, 0.0, 1.0);
  float diag = dot(P / H, vec2(0.6, 0.8));
  vec3 col = mix(c0, c1, smoothstep(-0.9, 0.9, diag));
  // Beveled outer edge and raised face.
  float outerLip = 1.0 - smoothstep(0.0, 0.09, -dOut);
  col = mix(col, c1 * 0.62, 0.5 * outerLip);
  float raised = smoothstep(0.1, 0.2, -dOut) * (1.0 - smoothstep(0.42, 0.56, across));
  col = mix(col, c0 * 0.88, 0.32 * raised);
  // Recessed groove around the frame.
  float groove = 1.0 - smoothstep(0.0, 0.022, abs(across - 0.56) * rim);
  col = mix(col, c1 * 0.55, 0.6 * groove);
  // Slow diagonal sheen.
  float sweep = 0.5 + 0.5 * sin(ph + diag * 2.6);
  float sheen = smoothstep(0.72, 1.0, sweep) * p_sheen;
  col = mix(col, c2, 0.42 * sheen);
  // Bright inner lip around the mirror opening.
  float lip = 1.0 - smoothstep(0.0, 0.055, dIn);
  col = mix(col, c2, lip * 0.92);
  // Corner studs.
  vec2 cornerP = sign(P) * (H - vec2(rim * 0.5));
  float studR = min(rim * 0.24, 0.075);
  float studD = length(P - cornerP) - studR;
  float studC = fillw(studD, clamp(studR / H.y * 1.2, 0.02, 1.0));
  vec3 studCol = mix(c2, c0, clamp(0.45 + 0.55 * (studD / max(studR, 1e-3)), 0.0, 1.0));
  col = mix(col, studCol, studC);
  if (EDGE > 0.2) {
    col += c2 * halo(max(studD, 0.0), max(studR * 3.0, 0.02)) * 0.28;
  }
  float inkScale = max(1.0, 0.10 / max(rim / H.y, 0.02));
  col = inked(col, dCase * inkScale);
  return vec4(col, cov);
}`,
});
