import { defineShape } from '../core/define.ts';

/** The bottom of every pleat, its woven band and its hanging drop share a fabric coordinate. */
export const duskCurtain = defineShape({
  name: 'dusk-curtain',
  about: 'A gathered shade with a braided hem drawn down across low hills and a setting sun.',
  params: { layer: 0, phase: 0, travel: 0, gust: 0, folds: 5, sag: 0.14, braid: 0.1, sun: 0.2, radius: 0.23, aspect: 1, depth: 1.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float pane = max(abs(x) - 0.9, abs(y) - 0.88);
  if (p_layer < 0.5) {
    vec2 sky = vec2((x - p_sun) * p_aspect, y + 0.22 + 0.19 * p_travel);
    float r = length(sky) - p_radius;
    float afterglow = smoothstep(-0.32, 0.46, -y);
    vec3 dusk = mix(c0 * 0.19, c1 * 0.77, afterglow);
    dusk = mix(dusk, c0, 0.48 * smoothstep(0.17, 0.48, -y));
    dusk = mix(dusk, c2, 0.53 * halo(max(0.0, r), 0.34));
    dusk = mix(dusk, c2, fillw(r, 0.14));
    float ridge = -0.48 + 0.09 * sin(7.3*x + p_phase) + 0.052 * sin(12.0*x - 0.3) + 0.04 * sin(21.5*x);
    float nearHill = -0.71 + 0.11 * sin(4.2*x + 0.3) + 0.037 * cos(16.0*x);
    dusk = mix(dusk, mix(c0,c1,0.19) * 0.56, fillw(y - ridge, 0.18));
    dusk = mix(dusk, c0 * 0.24, fillw(y - nearHill, 0.15));
    return vec4(inked(dusk, pane), fillw(pane, 0.13));
  }
  float loose = 0.9 - y;
  float crosswind = p_gust * loose * (0.52 + 0.34 * cos(4.3*x + p_phase));
  float warp = (x - crosswind) * (1.09 - 0.095 * loose) + 0.035 * sin(5.0*x + 1.8*y + p_phase);
  float cell = warp * p_folds / 1.84;
  float a = 6.2831853 * cell;
  float billow = 0.5 + 0.5 * cos(a);
  float hem = 0.55 - p_depth * p_travel - p_sag * (0.6 * billow + 0.4 * (1.0 - x*x)) + 0.058 * sin(3.5*x + p_phase + p_gust * 14.0);
  float h = y - hem;
  float sides = max(abs(x - crosswind) - 0.932, y - 0.9);
  float fabric = max(sides, -h);
  float lit = smoothstep(-0.96, 0.92, cos(a - 0.62) + 0.23 * sin(2.0*a));
  float sheen = pow(max(0.0, cos(a - 0.93)), 12.0);
  if (p_layer < 1.5) {
    vec3 velvet = mix(c0 * 0.24, c1 * 0.73, lit);
    velvet = mix(velvet, c2, 0.22 * sheen * (0.9 - 0.42*y));
    velvet *= 0.76 + 0.24 * smoothstep(0.0, 0.55, loose);
    float crest = p_layer > 1.1 ? smoothstep(0.28, 0.88, billow) : 1.0;
    return vec4(inked(velvet, fabric), crest * fillw(fabric, 0.12));
  }
  if (p_layer < 2.5) {
    float row = h / p_braid;
    float border = max(fabric, h - p_braid);
    float motif = PIXEL > 0.0 ? 1.0 : 3.0;
    float zig = abs(fract(motif*cell) - 0.5) * 2.0;
    float pattern = abs(zig + abs(row - 0.5) * 2.6 - 0.87);
    float yarn = max(1.0 - smoothstep(0.17, 0.29, pattern), smoothstep(0.29, 0.37, abs(row - 0.5)));
    vec3 trim = mix(c1, c0, yarn) * (0.5 + 0.5*lit);
    trim = mix(trim, c2, 0.75 * fillw(h - 0.018, 0.025));
    return vec4(trim, fillw(border, 0.06));
  }
  float dx = abs(fract(cell + 0.5) - 0.5) * 1.84 / p_folds;
  float tassel = max(dx * p_aspect - 0.01, abs(h + 0.03) - 0.042);
  float bead = dx * p_aspect + 0.62 * abs(h + 0.086) - 0.033;
  float drop = max(sides, min(tassel, bead));
  return vec4(mix(c0, c1, smoothstep(-0.12, -0.04, h)), fillw(drop, 0.028));
}`,
});
