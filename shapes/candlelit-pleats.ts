import { defineShape } from '../core/index.ts';

// The two passes share a polar grid so the reflected light stays on the folds.
export const pleatedLeaf = defineShape({
  name: 'pleated-leaf',
  about: 'A hinged fan of alternating valley and mountain folds, with a separate reflected light pass.',
  params: { arc: 1.2, folds: 10, depth: 0.06, ray: 0, pool: 0.4, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 v = uv + vec2(0.0, 0.49);
    float r = length(v);
    float a = atan(v.x, max(0.0001, v.y));
    float side = (abs(a) - p_arc) * r;
    float cell = (0.5 + 0.5 * a / p_arc) * p_folds;
    float face = fract(cell);
    float ridge = 1.0 - abs(2.0 * face - 1.0);
    float rim = 0.98 - p_depth * (1.0 - ridge);
    float t = r / rim;
    float paper = max(side, max(r - rim, 0.31 * rim - r));
    float seam = abs(face - 0.5) * 2.0 * p_arc * r / p_folds;
    float stave = max(max(side, r - rim), max(0.036 - r, seam - 0.014));
    float endStick = max(max(abs(side + 0.014) - 0.017, r - (0.98 - p_depth)), 0.04 - r);
    float d = min(paper, min(stave, endStick));
    float facing = step(0.5, face);
    float pool = exp(-pow(abs(abs(a - p_ray) / p_pool), 2.0));
    if (p_shine > 0.5) {
      float strip = (0.022 + 0.28 * pool) * (1.12 - 0.54 * t);
      float glint = (abs(face - 0.5 + strip * 0.65) - strip) * 2.0 * p_arc * r / p_folds;
      float reach = r - rim * (0.47 + 0.53 * pool);
      float line = max(glint, reach);
      float hem = max(abs(t - 0.91) - 0.018, (abs(a - p_ray) - p_pool) * r);
      float lit = max(paper, min(line, hem));
      vec3 gleam = mix(c0, c1, 0.42 * smoothstep(0.35, 0.94, pool * (1.2 - 0.48 * t)));
      float wash = EDGE > 0.2 ? 0.38 * pool * fillw(paper, 0.18) * (1.0 - 0.7 * facing) : 0.0;
      return vec4(gleam, max(fillw(lit, 0.07), wash));
    }
    vec3 fabric = mix(c0, c1, 0.16 + 0.69 * facing);
    fabric *= 0.48 + 0.39 * ridge + 0.13 * t;
    float trim = max(stroke(t - 0.91, 0.03), stroke(t - 0.39, 0.035));
    float knot = abs(face - 0.5) + abs(t - 0.78) * 3.4;
    float foil = max(trim, fillw((knot - 0.22) * 0.15, 0.05));
    fabric = mix(fabric, c2, foil * (0.56 + 0.44 * ridge));
    fabric = mix(fabric, c2 * (0.54 + 0.4 * t), max(fillw(endStick, 0.08), 1.0 - step(0.31, t)));
    return vec4(inked(fabric, d * 2.5), fillw(d, 0.12));
  }`,
});

export const pleatTaper = defineShape({
  name: 'pleat-taper',
  about: 'A short wax taper with a melted lip and a leaning two-tone flame.',
  params: { fire: 0, lean: 0, height: 0.4, girth: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv + vec2(0.0, 0.42);
    float w = p_girth;
    if (p_fire > 0.5) {
      float h = clamp(q.y / p_height, 0.0, 1.0);
      float x = q.x - p_lean * h * h + 0.018 * sin(6.28 * h);
      float radius = w * 1.65 * sqrt(max(0.0, h)) * (1.0 - h) * 1.65;
      float d = max(abs(x) - radius, max(-q.y, q.y - p_height));
      float heart = length(vec2(x * 1.65, q.y - 0.27 * p_height)) - 0.65 * w;
      vec3 fire = mix(c0, c1, 0.38 * smoothstep(0.0, 0.75, h));
      fire = mix(fire, c2, 0.48 * fillw(heart, 0.12));
      float aura = length(vec2(q.x - 0.2 * p_lean, (q.y - 0.32 * p_height) * 0.8));
      float haze = EDGE > 0.2 ? 0.62 * halo(aura, w * 3.1) : 0.0;
      return vec4(fire, max(fillw(d, 0.12), haze));
    }
    float top = -0.058 + 0.013 * sin(3.8 * q.x / w);
    float wax = max(abs(q.x) - w, max(q.y - top, -0.34 - q.y));
    float wick = max(abs(q.x) - 0.018, abs(q.y + 0.033) - 0.055);
    float drip = length((q - vec2(-w * 0.42, -0.105)) * vec2(1.0, 0.38)) - 0.027;
    float lip = min(drip, abs(q.y - top) - 0.032);
    vec3 body = mix(c1, c0, smoothstep(-w, 0.45 * w, q.x));
    body = mix(body, c2, fillw(lip, 0.09));
    body = mix(body, c1 * 0.4, fillw(wick, 0.05));
    float d = min(wax, wick);
    return vec4(inked(body, d * 3.0), fillw(d, 0.13));
  }`,
});
