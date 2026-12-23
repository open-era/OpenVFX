import { defineShape } from '../core/define.ts';

// A wet film lying on the ground. Three passes share one surface: the body
// with its beaded, scalloped rim; the sheen and waterline glint; and the
// settled beads along the edge that flatten away as the film levels.
export const beadEdgeFilm = defineShape({
  name: 'bead-edge-film',
  about: 'A wet film on the ground with a beaded edge that levels into a smooth glossy sheet.',
  params: { rim: 0.84, lobes: 9, bulge: 0.14, bead: 0.09, smooth: 0, ripple: 0.1, phase: 0, sweep: 0.4, gloss: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float cs = cos(a * p_lobes + p_phase);
  float bump = pow(abs(0.5 + 0.5 * cs), 2.0);
  float amp = p_bulge * (1.0 - p_smooth);
  float R = p_rim * (1.0 + amp * (bump - 0.42));
  float d = r - R;
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  float rip = 1.0 - p_smooth;
  float menisc = smoothstep(0.45, 1.0, t);
  float wave = 0.5 + 0.5 * sin(r * 17.0 - p_phase * 2.0 + cos(a * 3.0 + p_phase) * 1.4);
  float wave2 = 0.5 + 0.5 * sin(r * 29.0 + a * 5.0 - p_phase);
  float ripple = rip * p_ripple * (0.68 * wave + 0.32 * wave2) * (0.3 + 0.7 * menisc);

  if (p_layer < 0.5) {
    // Body: thick wet rim in the accent, centre folding from secondary to primary.
    vec3 body = mix(c1, c0, 0.34 + 0.42 * t);
    body = mix(body, c2, smoothstep(0.7, 1.0, t) * 0.85);
    body = mix(body, c2, ripple * 2.4);
    float opacity = EDGE > 0.2 ? 0.5 + 0.36 * smoothstep(0.45, 1.0, t) + 0.2 * ripple : 1.0;
    return vec4(inked(body, d), fillw(d, 0.45) * clamp(opacity, 0.0, 1.0));
  }
  if (p_layer < 1.5) {
    // Sheen: a curved glint sliding across, a crescent specular near the rim and a waterline glint.
    float inFilm = (1.0 - smoothstep(-0.05, 0.0, d));
    float dir = uv.x * 0.78 + uv.y * 0.62 + 0.42 * (uv.x * uv.x - uv.y * uv.y);
    float bx = (dir - mix(-1.15, 1.15, p_sweep)) / (0.1 * p_gloss + 0.03);
    float band = exp(-bx * bx);
    float sector = max(0.0, cos(a - 2.35 + 0.35 * sin(p_phase * 3.0)));
    float crescent = smoothstep(0.5, 0.96, t) * smoothstep(0.15, 0.9, sector);
    float glintWave = 0.55 + 0.45 * cs;
    float rimLine = 1.0 - smoothstep(0.0, 0.05, abs(d + 0.045));
    float shine = (band * 0.54 + crescent * 0.62 + rimLine * (0.3 + 0.35 * glintWave) * (0.55 + 0.45 * rip)) * inFilm;
    float cov = fillw(0.45 - shine, 0.16);
    vec3 gl = mix(c1, c0, smoothstep(0.35, 0.9, shine));
    gl = mix(gl, c2, clamp(rimLine * 0.65 + crescent * 0.3, 0.0, 1.0) * inFilm);
    return vec4(gl, cov);
  }
  // Beads: glossy domes seated on the bead peaks, shrinking into the film as it levels.
  float th = (a * p_lobes + p_phase) / 6.2831853;
  float fk = fract(th + 0.5) - 0.5;
  float ang = fk * (6.2831853 / p_lobes);
  float br = p_bead * pow(max(1.0 - p_smooth, 0.0), 0.7);
  float bb = max(br, 0.02);
  float alive = smoothstep(0.0, 0.03, p_bead * (1.0 - p_smooth));
  float rc = p_rim * (1.0 + amp * 0.36) - bb * 0.34;
  vec2 q = vec2(ang * max(rc, 0.05), r - rc) / bb;
  float ln = length(q);
  float bd = (ln - 1.0) * bb + (1.0 - alive) * 0.2;
  float cover = fillw(bd, max(bb * 0.55, 0.02)) * alive;
  float hi = 1.0 - smoothstep(0.0, 0.62, length(q - vec2(-0.28, 0.34)));
  vec3 bc = mix(c2, c1, smoothstep(-0.95, -0.1, ln - 1.0));
  bc = mix(bc, c0, hi);
  return vec4(inked(bc, bd * 2.2), cover);
}`,
});
