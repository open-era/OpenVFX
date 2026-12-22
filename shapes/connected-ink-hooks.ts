import { defineShape } from '../core/define.ts';

/** A calligraphy brush nib: a broad wet belly toward -x that tapers to a fine point at +x, with a bright sheen. */
export const brushNib = defineShape({
  name: 'connected-ink-brush-nib',
  about: 'A calligraphy brush tip: a rounded wet belly toward -x tapering to a fine point at +x.',
  params: { belly: 0.62, glint: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.88;
  float t = clamp((q.x + 0.9) / 1.86, 0.0, 1.0);
  float prof = p_belly * pow(abs(sin(3.14159265 * pow(t, 0.62))), 0.75);
  float d = max(abs(q.y) - prof, max(-0.9 - q.x, q.x - 0.96));
  float sheen = length((q - vec2(-0.16, 0.17)) / vec2(0.46, 0.15));
  vec3 col = mix(c0, c1, clamp(1.0 - sheen, 0.0, 1.0) * p_glint);
  col = mix(col, c2, smoothstep(0.55, 0.94, q.x) * p_glint * 0.85);
  return vec4(inked(col, d * 2.2), fillw(d, 0.55));
}`,
});

/** A pool of ink on the floor: an irregular wet blot with a darker rim and a small highlight. */
export const inkPool = defineShape({
  name: 'connected-ink-pool',
  about: 'An irregular pool of ink lying on the floor, darker at its wet rim with a small sheen.',
  params: { radius: 0.72, rough: 0.7, glint: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x);
  float r = length(uv);
  float lobes = 0.55 * sin(a * 3.0 + 0.8) + 0.30 * sin(a * 5.0 - 0.6) + 0.15 * sin(a * 8.0 + 1.7);
  float reach = p_radius * (1.0 + p_rough * 0.17 * lobes);
  float d = r - reach;
  float rim = smoothstep(p_radius * 0.35, reach, r);
  vec3 col = mix(c0, c1, rim * 0.85);
  float gl = length((uv - vec2(0.14, 0.12)) / vec2(0.34, 0.21));
  col = mix(col, c2, clamp(1.0 - gl, 0.0, 1.0) * p_glint);
  return vec4(inked(col, d), fill(d));
}`,
});
