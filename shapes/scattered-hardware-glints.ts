import { defineShape } from '../core/define.ts';

// Only reflected light: leave the recess, slot and unlit side open to the host surface.
export const bevelCatch = defineShape({
  name: 'hardware-bevel-catch',
  about: 'Broken arcs of reflected light on a countersunk rim and the lip of a driver slot.',
  params: { phase: 0, shine: 0, width: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 face = uv * 1.32;
    float r = length(face);
    float w = max(p_width, min(0.29, PIXEL));
    vec2 lit = vec2(cos(p_phase), sin(p_phase));
    float facing = dot(face, lit);
    float rim = max(abs(r - 0.78) - 0.68*w, -0.07 - facing);
    float back = max(abs(r - 0.76) - 0.57*w, facing + 0.14);
    float lip = max(r - 0.56, 0.085 - abs(uv.y));
    float d = min(min(rim, back), lip);
    vec3 metal = mix(c1, c0, smoothstep(-0.4, 0.35, facing));
    float strike = smoothstep(0.38, 0.78, facing) * p_shine;
    float bevel = (1.0 - smoothstep(0.46, 0.62, r)) * smoothstep(-0.3, 0.15, uv.y);
    vec3 col = mix(metal, c2, max(strike, bevel));
    return vec4(inked(col, d), fillw(d, w));
  }`,
});

export const facetFlare = defineShape({
  name: 'hardware-facet-flare',
  about: 'Tapered diffraction streak with a short cross ray and a hot centre.',
  params: { width: 0.08, cross: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float w = max(p_width, PIXEL * 0.78);
    float a = q.y - w * pow(max(0.0, 1.0 - q.x), 2.4);
    float b = q.x - w * pow(max(0.0, 1.0 - q.y / p_cross), 2.0);
    float d = min(max(a, q.x - 0.94), max(b, q.y - p_cross));
    float r = length(uv);
    d = min(d, r - w * 1.35);
    float body = fillw(d, w);
    float pool = halo(r, 0.46) * EDGE * 0.64;
    vec3 ray = mix(c0, c2, smoothstep(0.1, 0.64, r));
    return vec4(mix(c1, ray, body), max(body, pool));
  }`,
});
