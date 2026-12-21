import { defineShape } from '../core/define.ts';

// A straight cut with two bevels that meet at a point at either end.
export const skylightCut = defineShape({
  name: 'skylight-cut',
  about: 'A narrow luminous aperture with a pale inner lip and pointed ends.',
  params: { bevel: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float h = 0.76 * (1.0 - smoothstep(1.0 - p_bevel, 1.0, x));
    float d = max(abs(uv.y) - h, x - 0.995);
    float lip = (1.0 - smoothstep(0.28, 0.56, abs(uv.y - 0.07))) * (1.0 - smoothstep(0.62, 0.96, x));
    vec3 metal = mix(c0, c1, 0.75 * smoothstep(0.32, 0.98, x));
    return vec4(inked(mix(metal, c2, lip), d), fill(d));
  }`,
});

export const skylightSpill = defineShape({
  name: 'skylight-spill',
  about: 'Striated light falling through a long opening, fading into separate shafts.',
  thin: 'aperture',
  params: { offset: 0, fan: 0.15, reach: 1, aperture: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = max(0.0, 0.84 - uv.y) / (1.84 * max(p_reach, 0.001));
    float top = fillw(uv.y - 0.84, 0.04) * step(0.001, p_reach);
    float x = uv.x / (max(p_aperture, 0.001) * (0.72 + p_fan * t));
    float flutes = vnoise(vec2(x * 9.0 + p_offset, 1.3));
    float grain = vnoise(vec2(x * 32.0 + p_offset, 3.8));
    float ribs = flutes * 0.68 + grain * 0.32;
    float border = 1.0 - smoothstep(0.65, 1.0, abs(x));
    float shaft = border * (0.16 + 0.84 * ribs);
    float beam = shaft * pow(max(0.0, 1.0 - t), 2.4);
    vec3 col = mix(c0, c1, smoothstep(0.06, 0.65, t));
    if (EDGE < 0.2) {
      float cell = x * 6.5 + 0.5;
      float len = 0.10 + 0.34 * hash21(vec2(floor(cell) + 8.0, p_offset));
      float crossSection = abs(fract(cell) - 0.5) - 0.24 * (1.0 - t / len);
      float cut = max(crossSection, max(t - len, abs(x) - 0.91));
      return vec4(mix(c0, c1, step(0.08, t)), top * fillw(cut, 0.035));
    }
    return vec4(col, top * 0.78 * beam * fillw(abs(x) - 1.0, 0.08));
  }`,
});
