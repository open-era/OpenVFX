import { defineShape } from '../core/define.ts';

export const silkMoth = defineShape({
  name: 'silk-moth',
  about: 'A pale moth with swept forewings, scalloped hindwings and paired eyespots.',
  params: { span: 1, sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x) / p_span, uv.y);
    q.y -= p_sweep * q.x;
    vec2 fore = q - vec2(0.45, 0.19);
    vec2 hind = q - vec2(0.31,-0.185);
    vec2 a = vec2(dot(fore,vec2(0.90,0.436)),dot(fore,vec2(-0.436,0.90)));
    vec2 b = vec2(dot(hind,vec2(0.79,-0.61)),dot(hind,vec2(0.61,0.79)));
    float f = length(a * vec2(0.54,1.0)) - 0.26 - 0.065*a.x;
    float h = length(b * vec2(0.67,1.0)) - 0.22 + 0.016*sin(b.y*37.0);
    float body = length(uv*vec2(1.0,0.23)) - 0.088;
    float feeler = length(vec2(abs(uv.x),uv.y) - vec2(0.04,0.24) - vec2(0.17,0.24) * clamp(dot(vec2(abs(uv.x),uv.y)-vec2(0.04,0.24),vec2(0.17,0.24))/0.0865,0.0,1.0)) - 0.021;
    float d = min(min(f,h),min(body,feeler));
    float eye = length(a - vec2(0.19,0.02));
    vec3 wing = mix(c0,c1,0.34 * step(f,h) * smoothstep(-0.12,-0.02,f));
    wing = mix(wing,c1,0.35 * step(h,f));
    wing = mix(wing,c2,0.85 * (1.0-smoothstep(0.061,0.093,eye)));
    wing = mix(wing,c0,1.0-smoothstep(0.015,0.04,eye));
    wing = mix(wing,c2,1.0-smoothstep(-0.01,0.015,min(body,feeler)));
    return vec4(inked(wing, d), fillw(d, 0.24));
  }`,
});

export const rimeHusk = defineShape({
  name: 'rime-husk',
  about: 'Paired ice facets over wound silk, split by a jagged seam.',
  params: { gape: 0, crack: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float gap = p_gape * (0.28 + 0.25 * uv.y);
    float a = uv.y + 0.08;
    float seam = 0.082 * (abs(fract(a * 2.7 + PLAY) - 0.5) - 0.25)
               + 0.045 * (abs(fract(a * 5.2) - 0.5) - 0.25);
    float side = sign(uv.x - seam);
    float x = uv.x - gap * side;
    float y = uv.y + p_gape * abs(x) * 0.28;
    float h = abs(y + 0.04);
    float w = 0.42 - max(0.13 * h, max(0.42 * h - 0.111, 0.94 * h - 0.45));
    float edge = max(abs(x) - w, h - 0.9);
    float cut = (seam - x) * side;
    float d = max(edge, cut - (1.0 - p_crack) * 0.07);
    float face = abs(x - 0.08 * y) + 0.15 * h;
    float facet = 0.16 + 0.24 * step(0.16, face) + 0.42 * step(0.32, face);
    float silk = abs(fract(4.4 * (y + 0.54*x*x) + 1.35*x) - 0.5);
    float crossSilk = abs(fract(3.1 * y - x * 2.4) - 0.5);
    vec3 ice = mix(c0, c1, facet);
    ice = mix(ice, c1, 0.56 * step(0.37, silk));
    float shine = max(0.60 * step(0.44, crossSilk), 0.86 * step(0.46, silk));
    shine = max(shine, 0.84 * smoothstep(-0.052,-0.014,edge));
    shine = max(shine, p_crack * smoothstep(-0.08,-0.02,cut));
    return vec4(inked(mix(ice, c2, shine), d), fillw(d, 0.29));
  }`,
});
