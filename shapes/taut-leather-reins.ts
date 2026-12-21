import { defineShape } from '../core/define.ts';

// Each pass follows the same centreline, including the light when the tack is hidden.
export const reinPair = defineShape({
  name: 'rein-pair',
  about: 'A stitched pair of reins folded back around the bit rings, with a running edge light.',
  params: { pass: 0, gap: 0.34, halfBand: 0.04, bend: 0.1, draw: 0, eye: 0.1, pitch: 0.36,
    stitches: 19, phase: 0, front: 0.5, energy: 1, spread: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
    float startX = -0.69 + p_draw;
    float endX = 0.65 - 1.5 * (p_eye - 0.10);
    float run = endX - startX;
    float grip = p_halfBand * 2.8;
    float s = clamp((uv.x - startX) / run, 0.0, 1.0);
    float crossY = (0.5 - s) * p_pitch - 4.0 * s * (1.0 - s) * p_bend;
    float side = sign(uv.y - crossY);
    float rail = abs(uv.y - crossY) - mix(grip, p_gap, s);
    float slope = (-p_pitch - 4.0 * (1.0 - 2.0 * s) * p_bend + side * (p_gap - grip)) / run;
    // Ease the normal correction into the round grip and the folded ends.
    slope *= smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.92, 1.0, s));
    float h = rail / sqrt(1.0 + slope * slope);
    float w = p_halfBand;
    float tab = smoothstep(0.76, 0.79, s) - smoothstep(0.97, 1.0, s);
    float band = w * (1.0 + 0.28 * tab);
    float d = length(vec2(max(uv.x - endX, 0.0), h)) - band;
    if (uv.x < startX) {
      h = length(uv - vec2(startX, 0.5 * p_pitch)) - grip;
      d = abs(h) - w;
    }
    vec2 bit = vec2(uv.x - endX - p_eye, abs(uv.y + 0.5 * p_pitch) - p_gap);
    float radial = length(bit);
    float metal = abs(radial - p_eye) - p_eye * 0.22;
    float crest = exp(-pow(abs(s - p_front) * 5.0, 2.0));
    float hot = p_energy * (0.34 + 0.66 * crest);
    if (p_pass < 0.5) {
      float dist = min(d, metal);
      float fog = halo(max(dist, 0.0), p_spread) * hot;
      if (EDGE < 0.2) fog = fillw(dist - p_spread * hot * 0.26, 0.04);
      return vec4(mix(c0, c1, crest), fog);
    }
    if (p_pass < 1.5) {
      float polish = clamp(0.52 + 0.44 * sin(atan(bit.y, bit.x) * 3.0 + p_phase) + (radial - p_eye) / p_eye, 0.0, 1.0);
      vec3 alloy = mix(c0, c1, polish);
      alloy = mix(alloy, c2, smoothstep(0.75, 1.0, polish));
      return vec4(inked(alloy, metal * 4.0), fillw(metal, 0.05));
    }
    if (p_pass < 2.5) {
      float grain = vnoise(vec2(uv.x * 34.0 + p_phase, h * 190.0));
      float sheen = 0.34 + 0.22 * grain + 0.24 * side * h / band;
      vec3 hide = mix(c0, c1, clamp(sheen, 0.0, 1.0));
      hide *= 0.55 + 0.25 * tab + 0.20 * smoothstep(-band, -0.35 * band, h);
      float dash = abs(fract(s * p_stitches + p_phase) - 0.5) - 0.30;
      float seam = max(abs(h - band * 0.31) - 0.16 * w, dash * run / p_stitches);
      if (uv.x > startX && s < 0.76) hide = mix(hide, c2, fillw(seam, 0.018));
      float loop = abs(s - 0.82) * run;
      hide = mix(hide, c0 * 0.42, fillw(loop - 0.65 * w, 0.03));
      hide = mix(hide, c2, fillw(loop - 0.38 * w, 0.02));
      float stud = length(vec2((s - 0.92) * run, h));
      hide = mix(hide, c0 * 0.35, fillw(stud - 0.60 * w, 0.03));
      hide = mix(hide, c2, fillw(stud - 0.38 * w, 0.02));
      return vec4(inked(hide, d * 3.5), fillw(d, 0.08));
    }
    float lip = abs(d) - w * (0.13 + 0.21 * hot);
    float light = fillw(lip, 0.03);
    vec3 tint = mix(c0, c1, crest);
    float travel = clamp(p_front, 0.0, 1.0);
    vec2 shine = vec2(uv.x - startX - travel * run,
      abs(uv.y - ((0.5 - travel) * p_pitch - 4.0 * travel * (1.0 - travel) * p_bend)) - mix(grip, p_gap, travel));
    float ray = pow(abs(shine.x), 0.55) + pow(abs(shine.y), 0.55);
    float twinkle = fillw(ray - 0.30 * p_energy, 0.04) * smoothstep(0.0, 0.12, travel) * (1.0 - smoothstep(0.9, 1.0, travel));
    return vec4(mix(tint, c2, twinkle), max(light, twinkle));
  }`,
});
