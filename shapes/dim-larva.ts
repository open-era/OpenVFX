import { defineShape } from '../core/define.ts';

/**
 * One soft segmented grub lying on a quad. A curved, beaded body wriggles with U and dims in a slow wave
 * (`dims` cycles per loop, offset by `dphase`), so a cluster of these reads as glowing larvae breathing in
 * blue light. The body is solid with the theme's ink outline in flat themes; the soft halo only appears in
 * soft themes (EDGE > 0.2).
 */
export const dimLarva = defineShape({
  name: 'dim-larva',
  about: 'A plump segmented grub that wriggles and slowly dims; use on the ground in a cluster.',
  params: {
    len: 0.48,
    thick: 0.2,
    curl: 0.26,
    wriggle: 0.24,
    wave: 1,
    phase: 0,
    dphase: 0,
    segs: 5,
    dims: 1,
    depth: 0.65,
    glow: 0.62,
    haloR: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sx = clamp(uv.x / p_len, -1.0, 1.0);
  float wav = 6.2831853 * (p_wave * U - p_phase);
  float env = 0.55 + 0.45 * cos(sx * 0.9);
  float bend = p_curl * (sx * sx - 0.35);
  float wig = p_wriggle * sin(sx * 2.6 + wav) * env;
  float yc = bend + wig;
  float slope = (2.0 * p_curl * sx + p_wriggle * 2.6 * cos(sx * 2.6 + wav) * env
    - p_wriggle * sin(sx * 2.6 + wav) * 0.405 * sin(sx * 0.9)) / p_len;
  float ends = 1.0 - smoothstep(0.74, 1.0, abs(sx));
  float rings = 0.5 + 0.5 * sin(6.2831853 * (sx * 0.5 + 0.5) * p_segs);
  float halfw = p_thick * (0.22 + 0.78 * ends) * (0.8 + 0.2 * rings);
  float dy = uv.y - yc;
  float dx = max(abs(uv.x) - p_len, 0.0);
  float dn = length(vec2(dy / sqrt(1.0 + slope * slope), dx));
  float d = dn - halfw;

  float dimWave = 0.5 + 0.5 * cos(6.2831853 * (p_dims * U - p_dphase));
  float lit = clamp(p_glow * (1.0 - p_depth * (1.0 - dimWave)), 0.0, 1.0);

  float body = fill(d);
  float soft = step(0.2001, EDGE);
  float hal = soft * (0.12 + 0.72 * lit) * halo(max(d, 0.0), p_haloR);

  float spine = clamp(1.0 - dn / max(halfw, 1e-4), 0.0, 1.0);
  float head = smoothstep(0.2, 0.95, sx);
  float rear = smoothstep(-0.02, -0.72, sx);
  vec3 base = mix(c1, c0, clamp(0.35 + 0.65 * rings, 0.0, 1.0));
  vec3 bodyCol = mix(base, c0, clamp(0.35 * spine + 0.35 * head, 0.0, 1.0));
  bodyCol = mix(bodyCol, c2, 0.92 * rear);
  bodyCol *= (0.55 + 0.45 * rings) * (0.32 + 0.68 * lit);
  vec3 col = mix(mix(c1, c0, 0.5), inked(bodyCol, d), body);
  return vec4(col, clamp(max(body, hal), 0.0, 1.0));
}`,
});
