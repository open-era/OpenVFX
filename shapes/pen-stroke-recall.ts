import { defineShape } from '../core/index.ts';

/**
 * A calligraphic ink swash lying in its quad's plane. The inked part runs from a narrow, rounded base at uv.x = -0.78
 * out to `reach` along a bowed S-curve spine; everything beyond `reach` is empty, so animating `reach` down to 0
 * pulls the stroke back into its base. A small wet bead rides the moving end. `tall` is the quad's height ratio.
 */
export const inkStroke = defineShape({
  name: 'ink-recall-stroke',
  about: 'A tapered wet ink swash that retracts to its base with an elongated bead riding the moving end.',
  params: { weight: 0.22, reach: 1, bow: 0.42, twist: 0.25, bead: 0.55, dry: 0.5, tall: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y * p_tall;
  float t = (uv.x + 0.78) / 1.50;
  float tc = clamp(t, 0.0, 1.0);
  float live = smoothstep(0.0, 0.035, p_reach);
  float a1 = 3.14159265 * tc;
  float a2 = 6.28318531 * tc;
  float centre = p_bow * (0.62 * sin(a1) + 0.26 * p_twist * sin(a2));
  float slope = p_bow * (0.62 * 3.14159265 * cos(a1) + 0.26 * p_twist * 6.28318531 * cos(a2)) / 1.50;
  float sec = sqrt(1.0 + slope * slope);
  float swell = 0.30 + 0.70 * smoothstep(0.0, 0.20, tc);
  float tp = smoothstep(0.45, 1.0, tc);
  float taper = 1.0 - 0.95 * tp * (0.40 + 0.60 * tp);
  float side = y >= centre ? 1.0 : -1.0;
  float rag = 1.0 + p_dry * 0.20 * (vnoise(vec2(tc * 15.0 + PLAY * 23.0, side * 4.1 + SEED * 7.0)) - 0.5) * smoothstep(0.2, 0.8, tc);
  float w = p_weight * swell * taper * rag * live;
  float soff = (y - centre) / sec;
  float off = abs(soff);
  float xh = -0.78 + 1.50 * p_reach;
  float yh = p_bow * (0.62 * sin(3.14159265 * p_reach) + 0.26 * p_twist * sin(6.28318531 * p_reach));
  float dbody = max(off - w, max(-0.78 - uv.x, uv.x - xh));
  float dbase = length(vec2(uv.x + 0.78, y)) - p_weight * 0.32 * live;
  float dmain = min(dbody, dbase);
  float rb = min(0.09, p_weight * (0.30 + 0.45 * p_bead)) * (0.30 + 0.70 * smoothstep(0.0, 0.14, p_reach)) * live;
  vec2 bd = vec2((uv.x - xh) / 1.60, y - yh);
  float dbead = length(bd) - rb;
  float d = min(dmain, dbead);
  float q = d / p_tall + (1.0 - live) * 0.25;
  // Body: primary across the stroke, shaded to secondary at the rim, a wet highlight streak along the crown.
  float edge = clamp(off / max(w, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.14 + 0.78 * smoothstep(0.30, 1.05, edge));
  float streak = vnoise(vec2(tc * 9.0 + PLAY * 11.0, soff * 16.0 + SEED * 5.0));
  col = mix(col, c1, 0.24 * p_dry * streak * smoothstep(0.22, 0.9, tc));
  float hl = smoothstep(0.50, 0.92, 1.0 - abs(soff + 0.42 * w) / max(0.34 * w, 0.001));
  col = mix(col, c2, 0.75 * hl * (1.0 - 0.9 * smoothstep(0.55, 1.0, tc)));
  // The bead of wet ink at the moving end: bright crown, darker wet rim, a hard glint.
  float br = length(bd) / max(rb, 0.001);
  vec3 bcol = mix(c2, c0, 0.12 + 0.80 * smoothstep(0.15, 0.92, br));
  bcol = mix(bcol, c1, 0.40 * smoothstep(0.68, 0.98, br));
  bcol = mix(bcol, c2, 0.85 * (1.0 - smoothstep(0.0, 0.36, length(vec2((uv.x - xh) / 1.2 + rb * 0.30, y - yh - rb * 0.36)) / max(rb, 0.001))));
  float inkBody = dmain * max(1.0, 0.085 / max(w, 0.001));
  float inkBead = dbead * max(1.0, 0.090 / max(rb, 0.001));
  float cov = fillw(dbead / p_tall, 0.26);
  return vec4(mix(inked(col, inkBody), inked(bcol, inkBead), cov), fillw(q, 0.45));
}`,
});

/** A glossy bead of wet ink that gathers at the pen point: bright crown, darker rim, a hard highlight. */
export const inkBead = defineShape({
  name: 'ink-recall-bead',
  about: 'A glossy bead of wet ink with a bright crown and a darker wet rim.',
  params: { crown: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.80;
  vec3 col = mix(c0, c1, smoothstep(0.62, 0.96, r));
  col = mix(col, c1, 0.40 * smoothstep(0.20, 0.86, r) * (1.0 - smoothstep(0.62, 0.96, r)));
  float glint = length(uv - vec2(-0.27, 0.30));
  col = mix(col, c2, p_crown * (1.0 - smoothstep(0.02, 0.50, glint)));
  return vec4(inked(col, d), fillw(d, 0.9));
}`,
});

/**
 * The pen seen side on, for hosts that draw no meshes: a teardrop nib with a slit and breather hole, a collar and a
 * slim barrel, its point at the bottom edge of the quad.
 */
export const penFallback = defineShape({
  name: 'pen-recall-pen',
  about: 'A dip pen side on: teardrop metal nib, collar and slim barrel, its tip at the bottom of the quad.',
  params: { slit: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float v = uv.y;
  // Nib: from the point near v = -0.96 up to the shoulders around v = -0.32.
  float rise = smoothstep(-0.96, -0.36, v);
  float wn = 0.34 * pow(rise, 0.62) * (1.0 - 0.16 * smoothstep(-0.52, -0.30, v));
  float dn = max(abs(uv.x) - wn, max(-0.96 - v, v + 0.30));
  dn = min(dn, length(uv - vec2(0.0, -0.90)) - 0.052);
  // Barrel: rounded column from the collar up to the top.
  vec2 bq = abs(vec2(uv.x, v - 0.32)) - vec2(0.30, 0.62);
  float db = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.03;
  float d = min(dn, db);
  float glint = smoothstep(0.0, 1.0, 1.0 - abs(uv.x + 0.11 * (v > -0.30 ? 1.0 : 0.4)) / 0.30);
  vec3 metal = mix(c1, c0, 0.25 + 0.75 * glint * glint);
  float flank = smoothstep(0.55, 0.95, abs(uv.x) / max(wn, 0.05));
  metal = mix(metal, c2, 0.45 * flank);
  float slit = max(abs(uv.x) - 0.016 - 0.014 * p_slit, max(-0.95 - v, v + 0.56));
  float hole = length(uv - vec2(0.0, -0.46)) - 0.05 - 0.03 * p_slit;
  metal = mix(metal, c2, fillw(min(slit, hole), 0.06));
  vec3 barrel = mix(mix(c1, c0, 0.50), c2, 0.55 * glint * glint);
  float collar = max(abs(v + 0.30) - 0.045, abs(uv.x) - 0.35);
  barrel = mix(barrel, mix(c2, c0, 0.35), fillw(collar, 0.07));
  barrel = mix(barrel, c1, 0.35 * smoothstep(0.45, 0.95, v));
  vec3 col = mix(barrel, metal, fillw(dn + 0.03, 0.08));
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
