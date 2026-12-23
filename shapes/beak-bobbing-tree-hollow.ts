import { defineShape } from '../core/define.ts';

// The trunk is a real 3D column drawn by fx.mesh; this shape is its flat fallback for hosts without meshes:
// a bark cylinder seen from the front, filling uv x -0.60..0.60, y -0.95..0.95.
export const barkTrunk = defineShape({
  name: 'hollow-bark-trunk',
  about: 'A vertical bark cylinder with rounded caps and deep furrowed bark, the fallback for the 3D trunk column.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = p_seed;
  float body = max(abs(uv.x) - 0.60, abs(uv.y) - 0.82);
  float capT = (length(vec2(uv.x / 0.60, (uv.y - 0.82) / 0.13)) - 1.0) * 0.13;
  float capB = (length(vec2(uv.x / 0.60, (uv.y + 0.82) / 0.13)) - 1.0) * 0.13;
  float d = min(body, min(capT, capB));
  float cx = clamp(uv.x / 0.60, -1.0, 1.0);
  float groove = sin(uv.x * 46.0 + 2.2 * sin(uv.y * 3.5 + sd * 6.0) + sd * 23.0);
  float fine = vnoise(vec2(uv.x * 9.0 + sd * 7.0, uv.y * 4.0 + sd * 2.0));
  float ridge = 0.6 * smoothstep(-0.3, 0.6, groove) + 0.4 * fine;
  float lit = clamp(0.52 - 0.42 * cx - 0.22 * cx * cx, 0.0, 1.0);
  vec3 col = mix(c1 * 0.72, c0, 0.25 + 0.62 * ridge * (0.55 + 0.45 * lit));
  col = mix(col, c2, 0.42 * smoothstep(0.62, 0.95, -cx) * ridge);
  col *= 0.78 + 0.22 * (1.0 - smoothstep(0.72, 1.0, abs(cx)));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.38));
}`,
});

// The hollow opening and its raised bark collar. The hole is 0.60 uv wide (the effect divides the layer size by
// this): piece 0 paints the dark cavity and the full collar, piece 1 repaints just the lower lip so it can sit in
// front of the bobbing bird and tuck it into the hole.
export const treeHollow = defineShape({
  name: 'hollow-tree-hollow',
  about: 'A dark oval hollow in furrowed bark with a raised collar, and a lower lip piece to overlap the bird.',
  params: { piece: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = p_seed;
  vec2 q = uv - vec2(0.0, 0.02);
  float ang = atan(q.y, q.x);
  float wob = 0.050 * sin(ang * 3.0 + sd * 6.2832 + 0.6) + 0.030 * sin(ang * 5.0 - sd * 4.1 + 1.7)
            + 0.016 * sin(ang * 9.0 + sd * 9.3);
  float hq = length(vec2(q.x / 0.60, q.y / 0.62)) + wob * 0.85;
  float oq = length(vec2(q.x / 0.86, q.y / 0.90)) + wob * 0.85 + 0.014 * sin(ang * 13.0 + sd * 7.0);
  float holeD = (hq - 1.0) * 0.58;
  float rimD = (oq - 1.0) * 0.88;
  float ringD = max(rimD, -holeD);
  float f = clamp((hq - 1.0) / max(oq - 1.0, 0.05), 0.0, 1.0);

  // Dark cavity: nearly black at the deepest centre, a little light on the inner wall toward the bottom.
  float hEd = clamp(hq, 0.0, 1.0);
  vec3 hole = mix(c1 * 0.05, c1 * 0.44, hEd * hEd);
  hole *= 0.55 + 0.45 * (1.0 - smoothstep(-0.55, 0.75, q.y));
  hole = mix(hole, c1 * 0.30, 0.25 * (0.5 + 0.5 * sin(ang * 2.0 + sd * 5.0)) * hEd);

  // Raised bark collar: radial furrows, a lit upper-left lip and a few dark cracks.
  float groove = sin(ang * 19.0 + 1.6 * sin(q.x * 5.0 + sd * 4.0) + q.y * 4.5 + sd * 21.0);
  float fine = vnoise(vec2(ang * 6.0 + sd * 11.0, f * 5.0 + sd * 3.0));
  float ridge = 0.55 * smoothstep(-0.25, 0.55, groove) + 0.45 * fine;
  float light = clamp(0.55 - 0.55 * uv.x + 0.45 * uv.y, 0.0, 1.0);
  vec3 bark = mix(c1 * 0.70, c0, 0.28 + 0.58 * ridge * (0.75 + 0.25 * light));
  float lip = 1.0 - smoothstep(0.0, 0.42, f);
  bark = mix(bark, c2, 0.58 * lip * smoothstep(0.18, 0.85, light));
  bark *= 0.70 + 0.30 * (1.0 - smoothstep(0.72, 1.0, f));
  float crack = smoothstep(0.90, 0.995, sin(ang * 8.0 + 1.3 + sd * 4.0));
  bark = mix(bark, c1 * 0.42, 0.55 * crack * smoothstep(0.30, 0.72, f));
  bark = inked(bark, ringD);

  float aRing = fillw(ringD, 0.32);
  float aHole = fillw(holeD, 0.36);
  float a = aRing + aHole * (1.0 - aRing);
  vec3 col = mix(hole, bark, aRing);
  if (p_piece > 0.5) {
    float lipD = uv.y + 0.05 * sin(uv.x * 6.0 + sd * 3.0) + 0.03;
    float cut = 1.0 - fillw(lipD, 0.12);
    a = aRing * cut;
    col = bark;
  }
  return vec4(col, a);
}`,
});

// Dark vertical bark furrows and lit ridges drawn over the 3D trunk column (and its fallback), inside the trunk's
// silhouette. Only the grooves and ridges are opaque so the mesh's own shading shows between them.
export const barkGrain = defineShape({
  name: 'hollow-bark-grain',
  about: 'Wavy vertical bark furrows and sunlit ridges masked to the trunk column, layered over the 3D trunk mesh.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = p_seed;
  float body = max(abs(uv.x) - 0.60, abs(uv.y) - 0.82);
  float capT = (length(vec2(uv.x / 0.60, (uv.y - 0.82) / 0.13)) - 1.0) * 0.13;
  float capB = (length(vec2(uv.x / 0.60, (uv.y + 0.82) / 0.13)) - 1.0) * 0.13;
  float sil = fillw(min(body, min(capT, capB)), 0.35);
  float phase = uv.x * 22.0 + 3.2 * sin(uv.y * 2.5 + sd * 6.0) + 1.5 * sin(uv.y * 6.2 + 0.7 + sd * 3.0) + sd * 15.0;
  float g = sin(phase) * (0.85 + 0.15 * sin(uv.y * 4.3 + 1.1 + sd * 2.0));
  float groove = 1.0 - fillw(g + 0.74, 0.16);
  float ridge = 1.0 - fillw(0.74 - g, 0.14);
  float a = max(groove * 0.88, ridge * 0.72) * sil;
  vec3 col = mix(c0 * 0.60, c2, ridge * 0.85);
  return vec4(col, a);
}`,
});

// The bird peeking out of the hollow: piece 0 is the round head with its feather crest, cheek patch and bright eye;
// piece 1 is the pointed beak, pivoting around its base so the nod swings it up and down. The head is drawn over the
// beak's base so they read as one bird, and the lower lip of the hollow is drawn over them both.
export const birdPeek = defineShape({
  name: 'hollow-bird-peek',
  about: 'A round crested bird head with a bright eye, and a separate pointed beak that pivots to nod.',
  params: { piece: 0, nod: 0, reach: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = p_seed;
  if (p_piece < 0.5) {
    vec2 q = uv - vec2(-0.48, 0.02);
    float ang = atan(q.y, q.x);
    float rq = length(q) + 0.012 * sin(ang * 5.0 + sd * 6.2832);
    float headD = rq - 0.38;
    vec2 tu = rot2(0.35) * (uv - vec2(-0.64, 0.38));
    float tuftD = (length(vec2(tu.x / 0.15, tu.y / 0.22)) - 1.0) * 0.15;
    float dHead = min(headD, tuftD);

    // Plumage: lit from the upper left, scalloped feathers over the crown, a pale cheek by the beak.
    float shade = 0.52 + 0.48 * smoothstep(-0.5, 0.55, -q.x * 0.75 + q.y * 0.9);
    vec3 plum = mix(c0 * 0.62, c0, shade);
    plum = mix(plum, c1, 0.34 * smoothstep(0.20, 0.48, length(q)) * (1.0 - shade));
    float crown = smoothstep(-0.05, 0.22, q.y);
    float scales = 0.5 + 0.5 * sin(ang * 9.0 + length(q) * 17.0 + sd * 5.0);
    plum = mix(plum, c2, 0.30 * crown * scales * smoothstep(0.34, 0.66, length(q)));
    vec2 ck = q - vec2(0.25, -0.13);
    plum = mix(plum, c2, 0.46 * (1.0 - smoothstep(0.05, 0.15, length(ck))));

    // Eye: dark pupil with a bright iris ring and a glint.
    vec2 eq = uv - vec2(-0.34, 0.11);
    float er = length(eq);
    float eyeD = er - 0.10;
    vec3 eye = mix(c1 * 0.28, c1 * 0.55, smoothstep(0.02, 0.10, er));
    eye = mix(eye, c2, smoothstep(0.076, 0.10, er));
    vec2 gq = eq - vec2(-0.033, 0.033);
    eye = mix(eye, c2, 1.0 - smoothstep(0.015, 0.036, length(gq)));
    eye = inked(eye, eyeD);

    vec3 col = mix(plum, eye, fillw(eyeD, 0.16));
    col = inked(col, dHead);
    return vec4(col, fillw(dHead, 0.38));
  }
  // Beak: base at the head front, tapering to a slightly hooked point. Positive nod turns the tip down.
  vec2 b = uv - vec2(-0.18, 0.04);
  float ca = cos(p_nod), sa = sin(p_nod);
  vec2 r = vec2(b.x * ca + b.y * sa, -b.x * sa + b.y * ca);
  float L = 0.86 * p_reach;
  float t = clamp(r.x / max(L, 0.001), 0.0, 1.0);
  float yc = -0.06 * t * t + 0.02 * t;
  float hh = 0.175 * pow(max(1.0 - t, 0.0), 0.78);
  float d = max(max(abs(r.y - yc) - hh, -r.x), r.x - L);
  float v = clamp((r.y - yc) / max(hh, 0.001), -1.0, 1.0);
  vec3 bc = mix(c0 * 0.86, c0, smoothstep(-0.6, 0.5, v));
  bc = mix(bc, c1, 0.58 * (1.0 - smoothstep(-0.95, -0.15, v)));
  bc = mix(bc, c2, 0.62 * smoothstep(0.35, 0.95, v));
  vec2 nq = r - vec2(0.16 * L, 0.05);
  bc = mix(bc, c1 * 0.45, 1.0 - smoothstep(0.018, 0.040, length(nq)));
  float mouth = 1.0 - smoothstep(0.0, 0.020, abs(r.y - yc + 0.015));
  bc = mix(bc, c1 * 0.55, 0.65 * mouth * step(0.06, r.x) * step(r.x, L * 0.9));
  bc = inked(bc, d);
  return vec4(bc, fillw(d, 0.38));
}`,
});
