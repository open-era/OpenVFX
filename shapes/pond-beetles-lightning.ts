import { defineShape } from '../core/define.ts';

/**
 * A night pond seen from above: dark water with slow wavelets, the broken reflection of a bolt running
 * down toward the viewer, sparkle glints while the flash lasts and expanding rings from the strike.
 * `flash`, `ripple` and `glint` are curves; `motion` 0 makes the wavelets still; `still` 0 lets the rings
 * travel across the period, 1 holds them in fixed calm rings.
 */
export const pondStormWater = defineShape({
  name: 'pond-storm-water',
  about: 'Dark pond water with wavelets, a jagged flash reflection, ripple rings and twinkling glints.',
  params: { flash: 0, ripple: 0, glint: 0, reach: 0.86, strikeX: -0.26, strikeY: 0.08, strikeT: 0.22, motion: 1, still: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float rim = 0.87 + 0.035 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.020 * sin(ang * 5.0 - PLAY * 4.1);
  float dEdge = (length(uv) - rim) * 0.92;
  float inside = fillw(dEdge, 1.0);
  float ph = U * 6.2831853 * p_motion;
  // Deep water with slow crests in accent.
  float w1 = sin(uv.x * 9.5 + uv.y * 5.2 + ph);
  float w2 = sin(uv.x * 4.6 - uv.y * 7.8 + ph * 1.5 + 1.7);
  float wv = w1 * 0.55 + w2 * 0.45;
  float crest = smoothstep(0.42, 0.72, wv) * (1.0 - smoothstep(0.55, 0.94, length(uv)));
  vec3 col = mix(c1, c2, 0.72 * crest);
  col *= 0.50 + 0.15 * (1.0 - smoothstep(0.10, 0.92, length(uv)));
  // Wet rim round the edge of the pond, lifted by the flash.
  float bank = stroke(length(uv) - (rim - 0.030), 0.018);
  col = mix(col, c2, clamp(bank * (0.78 + 0.22 * p_flash), 0.0, 1.0));
  // Expanding rings from the strike, round in world units (the pond is 0.72 as deep as it is wide).
  float rt = mix(clamp((U - p_strikeT) / 0.36, 0.0, 1.0), 0.5, p_still);
  vec2 rq = vec2(uv.x - p_strikeX, (uv.y - p_strikeY) * 0.72);
  float rr = length(rq);
  float rings = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float rp = clamp(rt * 1.45 - fi * 0.27, 0.0, 1.0);
    float rad = 0.045 + rp * p_reach * (0.58 + 0.14 * fi);
    float w = 0.028 * (1.0 - 0.68 * rp) + 0.006;
    float band = 1.0 - smoothstep(w * 0.45, w, abs(rr - rad));
    float life = smoothstep(0.0, 0.07, rp) * (1.0 - smoothstep(0.55, 1.0, rp));
    rings = max(rings, band * life);
  }
  col = mix(col, mix(c2, c0, 0.16), clamp(rings * p_ripple * 1.05, 0.0, 1.0));
  // Reflection of the bolt down the water toward the viewer.
  float below = p_strikeY - uv.y;
  float along = clamp(below / 1.05, 0.0, 1.0);
  float cx = p_strikeX + 0.060 * sin(uv.y * 15.0 + PLAY * 9.0 + ph * 0.5) + 0.026 * sin(uv.y * 37.0 + 2.3);
  float wRef = 0.045 + 0.105 * along;
  float kr = abs(uv.x - cx) / wRef;
  float kern = 1.0 / (1.0 + kr * kr);
  float dashes = smoothstep(0.15, 0.82, 0.55 + 0.45 * sin(uv.y * 44.0 + sin(uv.y * 13.0 + PLAY * 7.0) * 2.2 + ph * 1.5));
  float reflZone = smoothstep(-0.02, 0.06, below) * (1.0 - smoothstep(0.55, 0.98, below));
  float refl = kern * dashes * reflZone * p_flash;
  col = mix(col, c0, clamp(refl * 1.65, 0.0, 1.0));
  col = mix(col, mix(c0, c2, 0.30), clamp(kern * reflZone * p_flash * 0.70, 0.0, 1.0));
  // Glow around the strike.
  col = mix(col, mix(c2, c0, 0.16), clamp(halo(rr, 0.50) * p_flash * 0.62, 0.0, 1.0));
  col = mix(col, c0, clamp(halo(rr, 0.15) * p_flash * 0.90, 0.0, 1.0));
  // Twinkling glints on the lit water.
  vec2 gp = uv * vec2(9.0, 6.5) + vec2(2.7, 1.3);
  vec2 gi = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float gh = hash21(gi + floor(PLAY * 43.0));
  float tw = 0.5 + 0.5 * sin(U * 6.2831853 * (2.0 + floor(gh * 3.0)) + gh * 29.0);
  vec2 go = (vec2(hash21(gi + 1.7), hash21(gi + 8.3)) - 0.5) * 0.5;
  vec2 gq = gf - go;
  float armL = max(0.34, PIXEL * 9.0);
  float armT = max(0.055, PIXEL * 9.0 * 0.7);
  float sx = max(0.0, 1.0 - abs(gq.x) / armL - abs(gq.y) / armT);
  float sy = max(0.0, 1.0 - abs(gq.y) / armL - abs(gq.x) / armT);
  float star = max(max(sx, sy), max(0.0, 1.0 - length(gq) / max(armT * 1.3, 0.06)));
  float twk = pow(max(tw, 0.0), 4.0);
  float spark = star * twk * p_glint * (1.0 - smoothstep(0.32, 0.92, length(uv)));
  col = mix(col, c0, clamp(spark * 1.5, 0.0, 1.0));
  return vec4(inked(col, dEdge), inside);
}`,
});

/**
 * A water beetle seen from above: a domed, split carapace with a pronotum and head, six jointed legs, two
 * antennae, and the lightning rim, sweeping sheen and hot specular glint that sweep across it when the
 * flash hits. A meniscus ripple ring on the water joins the same quad.
 */
export const pondBeetle = defineShape({
  name: 'pond-beetle',
  about: 'A top-view water beetle with split carapace, jointed legs and a lightning sheen sweeping over the shell.',
  params: { lit: 0, sheen: 0, ringR: 0.72, ringW: 0, ringA: 0, lightAng: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / max(dot(v, v), 1e-4), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 qm = vec2(uv.x, abs(uv.y));
  float lit = clamp((p_lit - 0.10) / 0.90, 0.0, 1.0);
  vec2 L = vec2(cos(p_lightAng), sin(p_lightAng));
  // Carapace (elytra), pronotum and head.
  vec2 eC = vec2(-0.10, 0.0);
  vec2 eR = vec2(0.50, 0.34);
  float ely = (length((qm - eC) / eR) - 1.0) * 0.30;
  float pron = (length((qm - vec2(0.36, 0.0)) / vec2(0.18, 0.245)) - 1.0) * 0.20;
  float head = (length((qm - vec2(0.52, 0.0)) / vec2(0.10, 0.13)) - 1.0) * 0.12;
  float body = min(ely, min(pron, head));
  // Six jointed legs and a pair of antennae.
  float leg = limb(qm, vec2(0.28, 0.20), vec2(0.40, 0.42));
  leg = min(leg, limb(qm, vec2(0.40, 0.42), vec2(0.58, 0.50)) - 0.006);
  leg = min(leg, limb(qm, vec2(0.12, 0.26), vec2(0.12, 0.50)));
  leg = min(leg, limb(qm, vec2(0.12, 0.50), vec2(0.02, 0.60)) - 0.006);
  leg = min(leg, limb(qm, vec2(-0.18, 0.25), vec2(-0.30, 0.45)));
  leg = min(leg, limb(qm, vec2(-0.30, 0.45), vec2(-0.48, 0.53)) - 0.006);
  leg -= 0.038;
  float ant = min(limb(qm, vec2(0.58, 0.05), vec2(0.70, 0.17)), limb(qm, vec2(0.70, 0.17), vec2(0.76, 0.30)) - 0.004) - 0.024;
  float eye = length(qm - vec2(0.54, 0.085)) - 0.042;
  // Lightning rim, sweeping sheen band and hot specular glint on the shell.
  vec2 nE = normalize((qm - eC) / (eR * eR) + 1e-5);
  float edgeIn = -ely;
  float rim = (1.0 - smoothstep(0.0, 0.085, edgeIn)) * smoothstep(-0.25, 0.85, dot(nE, L));
  float gx = p_sheen * 1.35 - 0.42;
  float bandT = (qm.x * 0.72 + qm.y * 0.42 - gx) / 0.165;
  float band = 1.0 / (1.0 + bandT * bandT);
  vec2 sp = vec2(-0.34 + 0.52 * p_sheen, 0.15);
  float spec = 1.0 - smoothstep(0.0, 1.0, length((qm - sp) / vec2(0.105, 0.075)));
  float sparkle = max(max(0.0, 1.0 - abs(qm.x - sp.x) / 0.17 - abs(qm.y - sp.y) / 0.022),
                      max(0.0, 1.0 - abs(qm.y - sp.y) / 0.12 - abs(qm.x - sp.x) / 0.022));
  vec3 paint = mix(c0 * 0.48, c0 * 0.72, smoothstep(-0.03, 0.03, ely));
  paint = mix(paint, c1, 0.14 * lit);
  // Slightly warmer shoulders and head under the flash.
  paint = mix(paint, c1, 0.18 * lit * (1.0 - smoothstep(-0.04, 0.04, ely)));
  // Dark wet seam between the elytra, always there; it catches the glint when lit.
  float seamOn = step(uv.x, 0.18) * (1.0 - smoothstep(0.0, 0.018, abs(uv.y))) * (1.0 - smoothstep(-0.02, 0.0, ely));
  paint = mix(paint, c0 * 0.28, seamOn * 0.65);
  paint = mix(paint, c1, clamp(rim * 1.25 * lit, 0.0, 1.0));
  paint = mix(paint, mix(c1, c2, 0.35), clamp(band * 0.85 * lit, 0.0, 1.0));
  paint = mix(paint, c2, clamp(spec * 1.20 * lit, 0.0, 1.0));
  paint = mix(paint, c2, clamp(sparkle * 1.30 * lit * band, 0.0, 1.0));
  paint = mix(paint, c2, clamp(seamOn * lit * (0.35 + 0.55 * band), 0.0, 1.0));
  // Eyes.
  paint = mix(paint, mix(c0, c2, 0.55 + 0.35 * lit), fillw(eye, 0.07));
  vec3 legPaint = mix(c0 * 0.55, c1, 0.20 + 0.62 * lit);
  float aBody = fillw(body, 0.30);
  float aLeg = fillw(min(leg, ant), 0.10);
  vec3 bodyPaint = inked(paint, body);
  vec3 col = mix(legPaint, bodyPaint, clamp(aBody, 0.0, 1.0));
  float a = max(aBody, aLeg);
  // Meniscus ripple ring on the water round the beetle.
  float ringCov = stroke(length(uv) - p_ringR, p_ringW) * smoothstep(0.02, 0.10, p_ringA);
  vec3 ringPaint = mix(c2, c1, 0.22 + 0.42 * (1.0 - clamp(p_ringA, 0.0, 1.0)));
  col = mix(ringPaint, col, clamp(a, 0.0, 1.0));
  a = max(a, ringCov);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
