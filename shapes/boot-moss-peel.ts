import { defineShape } from '../core/define.ts';

// All three cuts share one patch outline, one peel line and one set of ground coordinates.
// d is the ground position relative to the patch centre in effect units at full size; the quad's own size scales the
// whole design about the centre as the patch grows in and shrinks away.
const ground = `
vec2 gpos(vec2 uv) { return uv * (1.40 * p_k); }
float rrect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float patchMask(vec2 d) {
  vec2 b = vec2(1.30, 0.76) * p_k;
  float r = 0.30 * p_k;
  float edge = vnoise(d * 3.4 / p_k + p_seed * 7.0) * 0.68 + vnoise(d * 9.0 / p_k - p_seed * 3.0) * 0.32 - 0.5;
  return rrect(d, b, r) + edge * 0.17;
}
float peelLine(vec2 d) {
  float rag = (vnoise(vec2(d.y * 4.4 / p_k, p_seed * 5.0 + 2.0)) - 0.5) * 0.15
            + (vnoise(d * 9.0 / p_k + p_seed * 3.0) - 0.5) * 0.05;
  return (p_front + rag) - d.x;
}
float wetGlint(vec2 d, float density, float phase) {
  vec2 grid = d * density + phase;
  vec2 cell = floor(grid);
  vec2 q = fract(grid) - 0.5;
  float h = hash21(cell + floor(p_seed * 53.0 + phase));
  return (1.0 - smoothstep(0.0, 0.2, length(q * vec2(1.0, 1.8)))) * step(1.0 - 0.16 * p_wet, h);
}
`;

export const wetSoil = defineShape({
  name: 'boot-moss-wet-soil',
  about: 'Dark wet soil revealed under peeled moss, with a scraped boot furrow, glossy pools and glints.',
  params: { k: 1, front: 0.42, seed: 0, wet: 1, bhalf: 0.13, furrow: 1, bootY: 0.06 },
  glsl: ground + `vec4 shape(vec2 uv) {
  vec2 d = gpos(uv);
  float blob = patchMask(d);
  float cut = peelLine(d);
  float mask = max(blob, cut);
  float clod = fbm(d * 4.8 / p_k + vec2(p_seed * 4.0, 1.3));
  float grain = vnoise(d * 15.0 / p_k + p_seed * 6.0);
  vec3 col = mix(c0 * 0.44, c0 * 0.74, smoothstep(0.26, 0.78, clod));
  col = mix(col, c1 * 0.70, 0.38 * smoothstep(0.46, 0.88, clod));
  col *= 0.82 + 0.28 * grain;
  float sheen = smoothstep(0.50, 0.82, fbm(d * 3.4 / p_k - vec2(p_seed * 2.0, 0.6)));
  col = mix(col, c2 * 0.90, 0.36 * p_wet * sheen);
  float gloss = smoothstep(0.64, 0.90, vnoise(vec2(d.x * 8.0, d.y * 17.0) / p_k + p_seed * 3.0));
  col = mix(col, c2, 0.26 * p_wet * gloss);
  float fy = d.y - p_bootY - 0.025 * sin(d.x * 3.6 + p_seed * 6.0);
  float f = abs(fy) - p_bhalf - 0.028 * (vnoise(vec2(d.x * 5.2 / p_k, p_seed * 4.0)) - 0.5);
  float behind = smoothstep(0.10, 0.42, d.x - p_front);
  float trough = fillw(f, 0.16) * behind;
  float ridge = fillw(abs(f + 0.034) - 0.034, 0.07) * behind;
  float streak = fillw(max(abs(fy) - p_bhalf * 0.22, 0.030 * (vnoise(vec2(d.x * 10.0 / p_k, p_seed)) - 0.5)), 0.08) * behind;
  col = mix(col, c0 * 0.42, 0.72 * p_furrow * trough);
  col = mix(col, c1 * 0.94, 0.38 * p_furrow * ridge);
  col = mix(col, c2, 0.55 * p_wet * p_furrow * streak);
  float lip = fillw(abs(cut + 0.06) - 0.06, 0.09);
  col = mix(col, c0 * 0.44, 0.66 * lip);
  col = mix(col, c2 * 1.05, 0.72 * wetGlint(d / p_k, 10.0, 3.0));
  return vec4(inked(col, mask / 1.4), fillw(mask, 0.10));
}`,
});

export const wetMoss = defineShape({
  name: 'boot-moss-mat',
  about: 'A thick wet moss mat with soft clumps, bright crowns and a dark lifting rim at the peel line.',
  params: { k: 1, front: 0.42, seed: 0, wet: 1 },
  glsl: ground + `vec4 shape(vec2 uv) {
  vec2 d = gpos(uv);
  float blob = patchMask(d);
  float cut = peelLine(d);
  float mask = max(blob, -cut);
  float n1 = fbm(d * 3.8 / p_k + vec2(p_seed * 3.0, 2.6));
  float n2 = vnoise(d * 11.0 / p_k - p_seed * 4.0);
  float n3 = vnoise(d * 25.0 / p_k + 4.0);
  vec3 col = mix(c0 * 0.84, c0 * 1.02, smoothstep(0.32, 0.74, n1));
  float tuft = smoothstep(0.64, 0.84, n1 * 0.62 + n2 * 0.38);
  col = mix(col, c1, 0.56 * tuft);
  col *= 0.90 + 0.18 * n3;
  float sheen = smoothstep(0.56, 0.84, fbm(d * 3.0 / p_k + vec2(0.7, p_seed * 2.0 + 2.0)));
  col = mix(col, c1 * 1.06, 0.24 * p_wet * sheen);
  float lift = smoothstep(0.26, 0.0, cut);
  col *= 1.0 - 0.40 * lift;
  float lip = fillw(abs(cut - 0.085) - 0.024, 0.05);
  col = mix(col, c2, 0.62 * p_wet * lip);
  col = mix(col, c2, 0.72 * wetGlint(d / p_k, 9.0, 7.3));
  return vec4(inked(col, mask / 1.4), fillw(mask, 0.10));
}`,
});

export const mossFlap = defineShape({
  name: 'boot-moss-flap',
  about: 'The folded-back underside of the peeled moss flap, wet root threads and a glossy rim.',
  params: { k: 1, front: 0.42, left: 0.42, seed: 0, wet: 1, rollW: 0.3 },
  glsl: ground + `vec4 shape(vec2 uv) {
  vec2 d = gpos(uv);
  float blob = patchMask(d);
  float edge = p_left + (vnoise(vec2(d.y * 4.8 / p_k, p_seed * 4.0 + 1.0)) - 0.5) * 0.13;
  float body = max(edge - d.x, d.x - (p_front + 0.02));
  float mask = max(blob, body);
  float n1 = fbm(vec2(d.x * 3.4, d.y * 6.4) / p_k + vec2(p_seed * 2.0, 1.1));
  vec3 col = mix(c0 * 0.78, c0 * 1.02, smoothstep(0.30, 0.78, n1));
  col = mix(col, c1 * 0.74, 0.34 * smoothstep(0.40, 0.80, n1));
  float roots = smoothstep(0.56, 0.84, vnoise(vec2(d.x * 7.0 / p_k - p_front * 3.0, d.y * 2.8 / p_k + p_seed * 5.0)));
  col = mix(col, c1 * 0.62, 0.34 * roots);
  col *= 0.90 + 0.20 * vnoise(d * 19.0 / p_k);
  float sheen = smoothstep(0.54, 0.84, fbm(d * 3.6 / p_k + vec2(p_seed, 4.4)));
  col = mix(col, c2 * 0.92, 0.34 * p_wet * sheen);
  float rollShadow = smoothstep(p_front - 1.5 * p_rollW, p_front - 0.55 * p_rollW, d.x);
  col *= 1.0 - 0.42 * rollShadow;
  float crest = fillw(abs(d.x - (p_front - 0.42 * p_rollW)) - 0.035, 0.06);
  col = mix(col, c2, 0.34 * p_wet * crest);
  return vec4(inked(col, mask / 1.4), fillw(mask, 0.10));
}`,
});
