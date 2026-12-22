import { defineShape } from '../core/define.ts';

/**
 * The raw open gash on the skin: a dark ragged slit with a swollen inflamed lip and wet glints. Its opening and
 * lip narrow as `open` falls and `seal` draws the whole cut away as it closes under the scab.
 */
export const scabWound = defineShape({
  name: 'scab-wound',
  about: 'A ragged open gash with a swollen raw lip and wet glints, narrowing and closing as it heals.',
  params: { len: 0.56, gap: 0.17, lip: 0.075, open: 1, seal: 0, tilt: 0.08, phase: 0, aspect: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_aspect);
  vec2 w = rot2(p_tilt) * q;
  float a = p_phase;
  float L = max(0.08, p_len * (1.0 - 0.35 * p_seal));
  float span = max(0.0, 1.0 - (w.x / L) * (w.x / L));
  float bow = 0.05 * (w.x * w.x / (L * L) - 0.45);
  float wy = w.y - bow;
  float edgeN = 0.72 + 0.56 * vnoise(vec2(w.x * 12.0 + a * 9.0, 2.3 + a * 4.0));
  float lipW = p_lip * (0.4 + 0.6 * p_open) * edgeN;
  float hl = p_gap * p_open * pow(span, 0.6) * (0.72 + 0.56 * vnoise(vec2(w.x * 8.0 + a * 7.0, 5.1)));
  float dSlit = max(abs(wy) - hl, abs(w.x) - L);
  float dLip = dSlit - lipW;
  float grain = vnoise(w * 26.0 + vec2(a * 13.0, 3.0));
  float strand = pow(0.5 + 0.5 * cos(w.x * 42.0 + 3.4 * vnoise(w * 6.0 + a * 5.0)), 5.0);
  // Raw inside: dark wet depth with brighter torn strands.
  vec3 deep = mix(c1 * 0.34, c1 * 0.72, clamp(0.35 + 0.55 * grain, 0.0, 1.0));
  deep = mix(deep, c0 * 0.5, 0.38 * strand);
  // Swollen lip: raw flesh, brightest along its inner edge, folding darker toward the outside.
  float rim = 1.0 - smoothstep(0.0, max(lipW * 0.75, 0.012), abs(dSlit));
  vec3 flesh = mix(c0 * 0.86, c0 * 1.12, clamp(0.35 * grain + 0.55 * rim, 0.0, 1.0));
  flesh = mix(flesh, c1 * 0.7, smoothstep(0.15, 0.95, dSlit / max(lipW, 0.01)) * 0.55);
  vec3 rgb = mix(deep, flesh, smoothstep(-0.006, 0.012, dSlit));
  // Wet glints riding the inner lip.
  float glint = pow(0.5 + 0.5 * sin(w.x * 27.0 + a * 9.0), 12.0) * rim;
  rgb = mix(rgb, c2 * 1.35, clamp(0.75 * glint * p_open, 0.0, 1.0));
  float d = dLip + p_seal * 0.9;
  return vec4(inked(rgb, d), fillw(d, 0.22));
}`,
});

/**
 * The scab crust creeping over the gash: a wet dark clot along the cut that thickens outward into a crusty, cracked,
 * mottled plate, dries from glossy to matte, and crumbles away as `lift` rises and `front` grows.
 */
export const scabCrust = defineShape({
  name: 'scab-crust',
  about: 'A wet clot spreading from a gash into a ragged, mottled scab that dries, cracks open and crumbles off.',
  params: { len: 0.56, bulge: 0.46, rag: 0.6, tilt: 0.08, phase: 0, aspect: 0.72, front: 0, dry: 0, crack: 0, lift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_aspect);
  vec2 w = rot2(p_tilt) * q;
  float a = p_phase;
  float L = p_len * (0.94 + 0.10 * p_front) * (1.0 - 0.22 * p_lift);
  float span = max(0.0, 1.0 - (w.x / L) * (w.x / L));
  float bow = 0.05 * (w.x * w.x / (L * L) - 0.45);
  float wy = w.y - bow;
  // Ragged lobed outline that creeps wider as the crust spreads.
  float rag = 1.0 + p_rag * (vnoise(vec2(w.x * 5.5 + a * 11.0, 1.7)) - 0.5)
              + p_rag * 0.55 * (vnoise(vec2(w.x * 14.0 - a * 7.0, 4.2)) - 0.5);
  float grow = clamp(p_front, 0.0, 1.2);
  float hw = (0.04 + p_bulge * pow(grow, 0.78) * (1.0 - 0.30 * p_lift)) * pow(span, 0.42) * rag;
  float dBody = max(abs(wy) - hw, abs(w.x) - L);
  // Erosion while lifting: the margin and noise break through and leave islands that shrink away.
  float en = vnoise(w * 7.2 + vec2(a * 17.0, 3.1));
  float d = dBody + p_lift * (0.5 + 0.65 * en);
  d += (1.0 - smoothstep(0.0, 0.09, grow)) * 0.12;
  d += smoothstep(0.85, 1.0, p_lift) * 0.4;
  // Lumps and spiderweb fissures.
  float lump = 0.52 * vnoise(w * 8.5 + vec2(a * 9.0, 2.0)) + 0.48 * vnoise(w * 21.0 - vec2(a * 6.0, 5.0));
  float r1 = abs(vnoise(w * 5.6 + vec2(a * 13.0, 1.3)) - 0.5);
  float r2 = abs(vnoise(vec2(w.x * 9.0 - w.y * 4.5, w.y * 8.0 + w.x * 3.0) + vec2(a * 5.0, 7.7)) - 0.5);
  float ridge = min(r1, r2);
  float crack = (1.0 - smoothstep(0.0, 0.035 + 0.05 * p_crack, ridge)) * p_crack;
  // Fresh wet clot: deep glossy body with bright wet bands.
  vec3 wetBody = mix(c0 * 0.78, c1 * 0.58, clamp(0.25 + 0.6 * lump, 0.0, 1.0));
  float gloss = pow(0.5 + 0.5 * sin(w.x * 21.0 + w.y * 4.0 + a * 6.0 + lump * 3.0), 9.0);
  wetBody = mix(wetBody, c2 * 1.2, clamp(0.66 * gloss * (0.35 + 0.65 * lump), 0.0, 1.0));
  // Dried crust: lighter matte plate with dusty peaks and dark crevices.
  vec3 dryBody = mix(c1 * 0.98, c2 * 0.95, smoothstep(0.68, 0.9, lump) * 0.35);
  dryBody = mix(dryBody, c0 * 0.68, (1.0 - smoothstep(0.25, 0.55, lump)) * 0.55);
  dryBody *= 0.82 + 0.38 * lump;
  vec3 rgb = mix(wetBody, dryBody, p_dry);
  // Advancing rim: dark wet edge while spreading, crusty bright lip when dry and lifting.
  float rim = 1.0 - smoothstep(0.0, 0.14, -d);
  rgb = mix(rgb, mix(c0 * 0.62, c2 * 1.12, p_dry * 0.72), rim * (0.32 + 0.36 * p_lift));
  rgb = mix(rgb, c2 * 1.1, (1.0 - p_dry) * rim * 0.3);
  // Cracks open dark, with a thin flaking lip beside them.
  rgb = mix(rgb, c0 * 0.34, clamp(crack * 0.8, 0.0, 1.0));
  float lipCrack = (1.0 - smoothstep(0.0, 0.028, abs(ridge - (0.09 + 0.05 * p_crack)))) * p_crack * 0.5;
  rgb = mix(rgb, c2, lipCrack * (0.35 + 0.4 * p_dry));
  rgb *= 0.86 + 0.16 * smoothstep(0.0, 0.4, -d);
  return vec4(inked(rgb, d), fillw(d, 0.22));
}`,
});

/**
 * The smooth new skin revealed under the scab as it lifts away: a pale fresh patch growing out of the old wound,
 * with a soft warm healing rim that fades out as the new skin shrinks away.
 */
export const healedSkin = defineShape({
  name: 'healed-skin',
  about: 'Smooth pale new skin growing across the healed gash, ringed by a soft warm healing rim.',
  params: { len: 0.56, bulge: 0.46, tilt: 0.08, phase: 0, aspect: 0.72, reveal: 0, shrink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_aspect);
  vec2 w = rot2(p_tilt) * q;
  float a = p_phase;
  float rv = clamp(p_reveal, 0.0, 1.0);
  float L = p_len * (0.94 + 0.08 * rv);
  float span = max(0.0, 1.0 - (w.x / L) * (w.x / L));
  float bow = 0.05 * (w.x * w.x / (L * L) - 0.45);
  float wy = w.y - bow;
  float rag = 1.0 + 0.10 * (vnoise(vec2(w.x * 6.0 + a * 5.0, 2.2)) - 0.5);
  float hw = p_bulge * 0.86 * pow(rv, 0.72) * pow(span, 0.46) * rag;
  float d = max(abs(wy) - hw, abs(w.x) - L);
  d += (1.0 - smoothstep(0.0, 0.06, rv)) * 0.15;
  d += p_shrink * 0.8;
  float mott = 0.6 * vnoise(w * 6.5 + a * 7.0) + 0.4 * vnoise(w * 15.0 - a * 4.0);
  float inner = smoothstep(0.0, 0.6, -d / max(hw, 0.05));
  vec3 rgb = mix(mix(c2, c0, clamp(0.28 + 0.44 * inner, 0.0, 1.0)), c0 * 1.06, 0.3 * mott);
  // Fresh warm rim along the outer edge of the new skin.
  float rim = 1.0 - smoothstep(0.0, 0.085, -d);
  rgb = mix(rgb, c1 * 1.05, clamp(rim * 0.7, 0.0, 1.0));
  float body = fillw(d, 0.2);
  if (EDGE > 0.2) {
    float g = halo(max(d, 0.0), 0.2);
    rgb = mix(rgb, c1 * 0.98, clamp(g * (1.0 - body), 0.0, 1.0));
    return vec4(inked(rgb, d), max(body, g * 0.5));
  }
  return vec4(inked(rgb, d), body);
}`,
});
