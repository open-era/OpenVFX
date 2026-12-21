import { defineShape } from '../core/define.ts';

// Reflect both jaws about the seal. Each cutting edge is flat, with the corners
// relieved so that the extruded rubber can curl past the ends of the blade.
export const pinchBlades = defineShape({
  name: 'pinch-blades',
  about: 'Opposing steel blades with ground edges, slotted fasteners and a moving reflection.',
  params: { gap: 0.3, span: 0.5, depth: 0.26, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = abs(uv.y) - p_gap;
  float x = abs(uv.x);
  float side = x - p_span + 0.34 * h;
  float d = max(max(-h, h - p_depth), max(side, side + h - p_depth + 0.062));
  float f = h / p_depth;
  float shine = abs(uv.x + 0.47 * uv.y - p_glint);
  float beam = 1.0 - smoothstep(0.012, 0.105, shine);
  vec3 steel = mix(c0, c1, 0.16 + 0.35 * f + 0.35 * beam);
  steel *= 0.63 + 0.28 * smoothstep(0.36, 0.8, f);
  steel = mix(steel, c1, 0.55 * fillw(abs(f - 0.88) * p_depth - 0.009, 0.04));
  vec2 bolt = vec2(x - (p_span - 0.165), h - p_depth * 0.64);
  float r = length(bolt);
  steel = mix(steel, c0 * 0.32, fillw(r - 0.052, 0.12));
  steel = mix(steel, mix(c0,c2,0.44), fillw(r - 0.038, 0.1));
  steel = mix(steel, c0 * 0.35, fillw(max(r - 0.029, abs(bolt.y + bolt.x * 0.65) - 0.009), 0.055));
  vec3 bevel = mix(c1, c2, 0.24 + 0.57 * beam);
  bevel = mix(bevel, c2, fillw(h - 0.023, 0.05));
  steel = mix(steel, bevel, fillw(h - p_depth * 0.34, 0.1));
  return vec4(inked(steel, d * 2.7), fillw(d, 0.24));
}`,
});

export const pinchedRubber = defineShape({
  name: 'pinched-rubber',
  about: 'A flat gasket with a mould line that bends out over two rounded shoulders under load.',
  params: { span: 0.5, gauge: 0.22, gap: 0.2, load: 0, swell: 0.2, bias: 0, seam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float squeeze = p_load * (1.0 + sign(uv.x) * p_bias);
  float reach = p_swell * squeeze;
  float shoulder = p_span - 0.105 + reach;
  float halfGap = min(p_gap, p_gauge);
  float rad = min(halfGap * 0.6, 0.08);
  vec2 q = abs(uv) - vec2(shoulder, halfGap) + rad;
  float bed = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - rad;
  vec2 radii = vec2(0.118 + 0.36 * reach, p_gauge * (0.97 + 0.24 * squeeze));
  vec2 bulb = vec2(x - shoulder, uv.y) / radii;
  float lobe = (length(bulb) - 1.0) * min(radii.x, radii.y);
  float join = max(0.055 - abs(bed - lobe), 0.0);
  float d = min(bed, lobe) - join * join / 0.22;
  float roll = smoothstep(shoulder - radii.x, shoulder + radii.x, x);
  if (p_seam > 0.5) {
    float bend = halfGap * 0.19 + p_gauge * p_load * 0.32 * sin(roll * 3.14159);
    float line = max(d + 0.038, abs(uv.y - bend) - 0.016);
    return vec4(mix(c0, c1, roll), fillw(line, 0.06));
  }
  float edge = smoothstep(-min(0.105, halfGap * 0.7), 0.0, d);
  float lightSide = smoothstep(-halfGap, halfGap, uv.y);
  vec3 rubber = mix(c1, c0, 0.56 + 0.4 * lightSide);
  float ribs = abs(x - (0.22 * p_span + 0.24 * reach)) - 0.048;
  float groove = fillw(abs(ribs) - 0.012, 0.05);
  rubber = mix(rubber, c1 * 0.66, 0.68 * groove);
  rubber *= 1.0 - 0.38 * edge;
  float gloss = length((bulb - vec2(0.36, 0.55)) * vec2(1.05, 2.5));
  rubber = mix(rubber, c2, 0.72 * (1.0 - smoothstep(0.16, 0.48, gloss)));
  return vec4(inked(rubber, d * 2.1), fillw(d, 0.2));
}`,
});
