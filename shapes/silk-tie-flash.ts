import { defineShape } from '../core/index.ts';

// Each side folds back into a darker facing at the outside edge.
export const shirtPoints = defineShape({
  name: 'silk-shirt-points',
  about: 'Two turned-down shirt collar points with a folded rim and a pressed seam.',
  params: { spread: 1, panel: 0 },
  glsl: `vec4 shape(vec2 uv) {
    if (uv.x * p_panel < 0.0) return vec4(0.0);
    vec2 q = vec2(abs(uv.x) / p_spread, uv.y);
    float top = q.y - (0.92 - 0.35 * q.x);
    float inside = 0.015 + (0.91 - q.y) * 0.57 - q.x;
    float outside = q.x - 0.59 + abs(q.y - 0.48) * 0.69;
    float point = 0.25 + (q.x - 0.39) * 1.16 - q.y;
    float d = max(max(top, inside), max(outside, point));
    float fold = smoothstep(-0.01, 0.01, q.y - 0.98 + 1.09 * q.x);
    vec3 cloth = mix(c0, c1, 0.12 + 0.26 * q.x);
    cloth = mix(cloth, c2, 0.73 * fold);
    cloth = mix(cloth, c2, 0.48 * stroke(d + 0.045, 0.012));
    float band = max(q.x - 0.31, abs(q.y - 0.732 + 0.28 * q.x * q.x) - 0.092);
    float edge = min(d, band);
    vec3 shirt = mix(mix(c2, c1, 0.38), inked(cloth, d), fillw(d, 0.13));
    return vec4(inked(shirt, edge), fillw(edge, 0.16));
  }`,
});

export const silkBlade = defineShape({
  name: 'silk-tie-blade',
  about: 'A bias-striped silk necktie with a pinched knot and a travelling satin reflection.',
  params: { bend: 0.4, lift: 0, breadth: 1, bands: 4, phase: 0, gleam: 0, lengthScale: 1, panel: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float y = 0.49 + p_lift - uv.y;
    float t = y / (1.28 * p_lengthScale);
    float s = clamp(t, 0.0, 1.0);
    // The blade lags the knot; the tip is higher while it is swung aside.
    t += 0.34 * p_bend * p_bend * s;
    float x = uv.x - p_bend * (0.09 + s * (0.79 + 0.22 * s));
    float w = (0.064 + 0.13 * s) * p_breadth;
    float side = abs(x) - w;
    float hem = 1.28 * (t - 1.0) + 0.82 * abs(x) / p_breadth;
    float d = max(max(side, hem), -y - 0.055);
    float across = x / w;
    float bias = fract((t + x * 0.47) * p_bands + p_phase);
    float stripes = fillw(abs(bias - 0.44) - 0.088, 0.09) + 0.78 * fillw(abs(bias - 0.63) - 0.023, 0.05);
    float ridge = across + 0.36 - 0.24 * sin(t * 4.1 + p_phase);
    float sheen = exp(-6.0 * ridge * ridge);
    float lightBand = exp(-85.0 * pow(abs(t + 0.39 * x - p_gleam), 2.0));
    float facing = smoothstep(0.06, 0.21, across - 0.11 * sin(5.2 * t));
    vec3 silk = mix(c0, c1, 0.12 + 0.58 * facing + 0.24 * across * across);
    silk = mix(silk, c2, 0.82 * stripes);
    silk = mix(silk, c2, 0.26 * sheen + lightBand * (0.28 + 0.36 * sheen));
    silk *= 1.0 - 0.29 * exp(-16.0 * t * t) - 0.16 * stroke(side + 0.021, 0.012);
    float kx = (uv.x - 0.09 * p_bend) / p_breadth;
    float ky = y + 0.122 - kx * p_bend * 0.45;
    float knot = max(abs(kx) - 0.142 + 0.38 * ky, abs(ky) - 0.135);
    knot = max(knot, abs(kx) - 0.173);
    vec3 pleat = mix(c1, c0, 0.75 - 0.55 * smoothstep(0.06, 0.17, abs(kx)));
    pleat = mix(pleat, c2, 0.62 * exp(-180.0 * pow(abs(ky - 0.56 * kx + 0.038), 2.0)));
    pleat *= 1.0 - 0.38 * smoothstep(0.025, 0.13, ky) * exp(-900.0 * kx * kx);
    if (p_panel < -0.5) return vec4(inked(silk, d), fillw(d, 0.12));
    if (p_panel > 0.5) return vec4(inked(pleat, knot), fillw(knot, 0.12));
    vec3 dye = mix(silk, inked(pleat, knot), fillw(knot, 0.1));
    float border = min(knot, d);
    return vec4(inked(dye, border), fillw(border, 0.12));
  }`,
});

export const studioFlash = defineShape({
  name: 'silk-studio-flash',
  about: 'A bright shutter reflection with four long rays and four fine diagonal rays.',
  params: { rays: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    vec2 b = abs(vec2(uv.x + uv.y, uv.x - uv.y)) * 0.7071;
    float crossD = min(a.x, a.y) + 0.108 * max(a.x, a.y) - 0.096 * p_rays;
    float diag = min(b.x, b.y) + 0.083 * max(b.x, b.y) - 0.043 * p_rays;
    float d = min(min(crossD, diag), length(uv) - 0.155);
    vec3 light = mix(c0, c1, smoothstep(0.09, 0.67, length(uv)));
    return vec4(light, max(fillw(d, 0.14), 0.4 * halo(length(uv), 0.51)));
  }`,
});
