import { defineShape } from '../core/define.ts';

// One quad carries four passes of the same turning lattice: the lit ground pool, the soft penumbra of the cast
// shadow, the crisp cast shadow bars, and the grille seen from above that flat views draw in place of the solid mesh.
export const rotatingGrid = defineShape({
  name: 'rotating-grid-shadow',
  about: 'A lit ground pool under a turning lattice, its soft penumbra, its solid cast grid shadow and the bright grille.',
  params: {
    pass: 0, cells: 4, gcells: 3, span: 0.68, bar: 0.2, frame: 1.35, angle: 0, softness: 0.014,
    depth: 0.86, pool: 0.92,
  },
  glsl: `vec2 turnP(vec2 q, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y);
}

// Signed distance to the lattice (bars, outer frame and hub) in quad uv, negative inside a solid part.
// Also reports the position across the nearer bar (-1..1) and how much of the point is in the hub.
float latticeD(vec2 uv, out float across, out float hub) {
  vec2 p = turnP(uv, p_angle) / p_span;
  float cells = p_pass > 2.5 ? max(p_gcells, 1.0) : p_cells;
  float step = 2.0 / cells;
  float width = max(p_bar * step, 0.07);
  vec2 c = (p * 0.5 + 0.5) * cells;
  vec2 off = abs(fract(c + 0.5) - 0.5);
  float sX = 0.5 * width - off.x * step;
  float sY = 0.5 * width - off.y * step;
  float dBar = (sX > 0.0 && sY > 0.0) ? -min(sX, sY) : -max(sX, sY);
  float fw = width * p_frame;
  float sq = max(abs(p.x), abs(p.y));
  float dFrame = (1.0 - sq) - fw;
  float dHub = length(p) - max(0.16, width * 0.9);
  float d = min(min(dBar, dFrame), dHub);
  float tx = (fract(c.x + 0.5) - 0.5) * step / max(0.5 * width, 1e-4);
  float ty = (fract(c.y + 0.5) - 0.5) * step / max(0.5 * width, 1e-4);
  hub = 1.0 - smoothstep(-0.04, 0.0, dHub);
  across = clamp(sX > sY ? tx : ty, -1.0, 1.0) * (1.0 - hub);
  return d * p_span;
}

vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    // Pass 0: the lit pool of ground under the turning lattice, static as the shadow turns over it.
    vec2 rs = abs(uv) - vec2(p_pool - 0.14);
    float sd = length(max(rs, 0.0)) + min(max(rs.x, rs.y), 0.0) - 0.14;
    float cov = fillw(sd, 0.1);
    float r = length(uv) / max(p_pool, 0.2);
    float lit = clamp(1.0 - 0.78 * r * r, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.0, 0.9, lit));
    col = mix(col, c2, 0.5 * smoothstep(0.46, 1.0, lit));
    float rim = fillw(abs(sd + 0.065) - 0.03, 0.08);
    // The rim is a deeper band than the pool beside it, so shrinking the card never brightens a cell on its way out.
    col = mix(col, mix(c1, c0, 0.3), 0.62 * rim);
    float ef = clamp((1.0 - max(abs(uv.x), abs(uv.y))) * 14.0, 0.0, 1.0);
    if (EDGE > 0.2) {
      float g = halo(max(sd, 0.0), 0.24) * ef;
      return vec4(mix(mix(c1, c0, 0.7), col, cov), max(cov, 0.4 * g));
    }
    return vec4(col, cov);
  }

  float across;
  float hub;
  float d = latticeD(uv, across, hub);
  vec2 pp = turnP(uv, p_angle) / p_span;
  float sqm = fillw((max(abs(pp.x), abs(pp.y)) - 1.0) * p_span, 0.05);

  if (p_pass < 1.5) {
    // Pass 1: the soft penumbra around the cast bars; in flat themes a crisp outer rim band instead.
    float soft = max(p_softness, 0.004);
    vec3 col = mix(c1, c0, 0.35 + 0.35 * halo(max(d, 0.0), soft));
    if (EDGE > 0.2) {
      float pen = halo(max(d, 0.0), soft) * sqm;
      return vec4(col, pen * p_depth * 0.5);
    }
    float pen = fillw(d - soft * 0.9, 0.1) * sqm;
    return vec4(col, pen);
  }

  if (p_pass < 2.5) {
    // Pass 2: the solid cast grid shadow: crisp bars, frame and hub blob turning on the ground.
    float cov = fillw(d, 0.12) * sqm;
    float dep = clamp(p_depth, 0.0, 1.0);
    float bevel = smoothstep(-0.05, -0.006, d) * cov;
    vec3 body = mix(c1, c0, 0.3 + 0.6 * dep);
    body = mix(body, c2, 0.5 * bevel);
    float a = cov * (EDGE > 0.2 ? mix(0.45, 1.0, dep) : 1.0);
    return vec4(body, a);
  }

  // Pass 3: the solid grille from above, drawn in the flat view where the 3D mesh is not rendered.
  float cov = fillw(d, 0.1) * sqm;
  float hl = 1.0 - across * across;
  vec3 body = mix(c1, c0, 0.22 + 0.42 * hl);
  body = mix(body, c2, 0.45 * smoothstep(0.55, 1.0, abs(across)));
  body = mix(body, c0, 0.45 * hub);
  float edge = smoothstep(-0.05, -0.004, d) * cov;
  body = mix(body, c2, 0.55 * edge);
  float ef = clamp((1.0 - max(abs(uv.x), abs(uv.y))) * 14.0, 0.0, 1.0);
  if (EDGE > 0.2) {
    float g = halo(max(d, 0.0), 0.11) * sqm * ef;
    return vec4(mix(c2, body, cov), max(cov, 0.32 * g));
  }
  return vec4(body, cov);
}`,
});
