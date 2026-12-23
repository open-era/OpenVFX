import { defineShape } from '../core/define.ts';

/**
 * A stylized botanical leaf with curved petiole stem, pointed ovate blade, crisp midrib and lateral veins.
 * Animates between a curled dry leaf (`open` low, `fresh` 0) and a wide-open fresh leaf (`open` 1, `fresh` 1)
 * as `c1` sweeps outward from the stem and veins across the `c0` blade, accented by `c2` veins.
 */
export const dryLeaf = defineShape({
  name: 'dry-leaf',
  about: 'A curled or unfurling botanical leaf with stem, midrib, lateral veins and a stem-to-tip colour wave.',
  params: { open: 0.4, fresh: 0, glow: 0.5, dualTone: 1 },
  glsl: `float sdSegLeaf(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.2, 1.0);
  // Curled dry leaf arches strongly along its spine; uncurling straightens it and fans the blade wide.
  float bend = (1.0 - op) * 0.32;
  vec2 q = uv;
  q.x -= bend * (q.y * q.y - 0.14) + 0.045 * sin(q.y * 3.14159);

  float y0 = -0.46;
  float y1 = 0.82;
  float t = clamp((q.y - y0) / (y1 - y0), 0.0, 1.0);

  // Tapered botanical leaf silhouette with a pronounced pointed tip and gently scalloped margin.
  float lobe = pow(max(t, 0.0005), 0.52) * pow(max(1.0 - t, 0.0005), 0.86);
  float serrate = 0.026 * sin(t * 15.7079) * sin(t * 3.14159);
  float widthMul = mix(0.44, 1.04, op);
  float halfW = max(0.0, (lobe * 1.64 + serrate) * widthMul);

  float dy = max(y0 - q.y, q.y - y1);
  float dx = abs(q.x) - halfW;
  float dBlade = dy > 0.0
    ? length(vec2(max(dx, 0.0), dy))
    : max(dx, -min(q.y - y0, y1 - q.y) * 0.85);

  // Curved petiole stem below the blade base.
  float stemW = max(0.044, PIXEL * 0.6);
  float dStem = sdSegLeaf(q, vec2(-0.07, -0.82), vec2(0.0, y0 + 0.05)) - stemW;
  float d = min(dBlade, dStem);

  // Curled margin fold and two-tone botanical shading (dualTone keeps c0/c1 balanced in default dry mode,
  // while uncurling mode lowers it so the leaf starts crisp solid dry c0 before turning vividly c1).
  float edgeFrac = clamp(abs(q.x) / max(halfW, 0.03), 0.0, 1.0);
  float curlLip = smoothstep(0.52, 0.9, edgeFrac) * (1.0 - op * 0.55);
  float sideSplit = smoothstep(-0.06, 0.1, q.x) * 0.46;
  float dryMix = clamp(sideSplit + curlLip * 0.52, 0.0, 0.82) * clamp(p_dualTone, 0.0, 1.0);

  // Fresh colour wave sweeping outward from the stem and central midrib toward tip and margins.
  float wavePos = t * 0.72 + edgeFrac * 0.34;
  float fEdge = p_fresh * 1.3 - 0.12;
  float freshMask = smoothstep(fEdge + 0.14, fEdge - 0.1, wavePos) * smoothstep(0.0, 0.05, p_fresh);

  vec3 bladeCol = mix(c0, c1, max(dryMix, freshMask * 0.96));

  // Crisp midrib and angled lateral veins in c2 (accent), bold enough to read in neon and pixel.
  float veinHalf = max(0.03, PIXEL * 0.48);
  float midW = mix(veinHalf * 1.35, veinHalf * 0.55, t);
  float dMid = abs(q.x) - midW;
  float inMidY = smoothstep(y0 - 0.02, y0 + 0.03, q.y) * smoothstep(y1 - 0.06, y1 - 0.16, q.y);
  float midMask = fillw(dMid, 0.09) * inMidY;

  float vPhase = (q.y - y0) * 3.1 - abs(q.x) * 2.6;
  float dVein = (abs(fract(vPhase + 0.18) - 0.5) / 3.1) - veinHalf * 0.78;
  float inBlade = (1.0 - smoothstep(-0.07, -0.015, dBlade)) * smoothstep(0.12, 0.2, t) * (1.0 - smoothstep(0.76, 0.86, t));
  float veinMask = fillw(dVein, 0.075) * inBlade * 0.88;

  // Stem tinted strongly with c2/c1 so it pops clearly on dark and light backdrops.
  float isStem = (1.0 - smoothstep(-0.01, 0.01, dStem - dBlade));
  vec3 col = mix(bladeCol, c2, clamp(max(midMask, veinMask) + isStem * 0.65, 0.0, 0.94));

  // Crisp highlight along the sunlit upper edge.
  float tipRim = smoothstep(0.62, 0.94, t) * (1.0 - smoothstep(-0.18, 0.22, q.x)) * 0.25;
  col = mix(col, c2, tipRim);

  float body = fill(d);
  float a = max(body, EDGE * 0.26 * p_glow * halo(max(d, 0.0), 0.09));
  return vec4(inked(col, d), a);
}`,
});

/**
 * A low, softly scalloped ground dust wave expanding beneath the leaf.
 * Draws solid with zero translucent halo in flat themes (`solid > 0.5`) so width-to-zero exits leave no ghost.
 */
export const leafDustRing = defineShape({
  name: 'leaf-dust-ring',
  about: 'A softly scalloped ring of ground dust spreading outward beneath a puff.',
  params: { radius: 0.6, width: 0.17, lobes: 6, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = fract(p_phase) * 6.2831853;
  float wave = 0.025 * cos(ang * p_lobes + ph) + 0.012 * sin(ang * (p_lobes + 3.0) - ph * 1.2);
  float bandW = max(p_width, 0.0);
  float halfW = bandW * (0.5 + 0.14 * sin(ang * p_lobes + ph));
  float d = abs(r - (p_radius + wave)) - halfW;
  float cut = step(0.002, bandW);

  float radial = clamp((r - p_radius) / max(bandW, 0.02) + 0.5, 0.0, 1.0);
  float crest = 0.5 + 0.5 * cos(ang * p_lobes + ph);
  vec3 col = mix(mix(c0, c1, radial), c2, crest * 0.34);

  float body = fill(d) * cut;
  float softHalo = (1.0 - step(0.5, p_solid)) * EDGE * 0.45 * halo(max(d, 0.0), bandW * 1.35 + 0.03) * cut;
  float a = max(body, softHalo);
  // Keep toon ink crisp and light so the band reads as dust rather than a heavy black hoop.
  float inkD = d * max(1.0, 0.18 / max(bandW, 0.002));
  return vec4(inked(col, inkD), a);
}`,
});
