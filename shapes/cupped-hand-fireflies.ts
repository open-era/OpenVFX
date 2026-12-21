import { defineShape } from '../core/define.ts';

/** Two cupped hands seen from the front, with a seam of light between the palms and optional cast form. */
export const cuppedHands = defineShape({
  name: 'cupped-hands',
  about: 'Two cupped hands with curling fingers and wrists, lit from the hollow between them or cast flat as a shadow.',
  params: { open: 0.6, leak: 0.6, rim: 0.7, cast: 0 },
  glsl: `float cap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float fingerD(vec2 q, float bx, float by, float th1, float th2) {
  vec2 base = vec2(bx, by);
  vec2 dir1 = vec2(-sin(th1), cos(th1));
  vec2 mid = base + dir1 * 0.211;
  vec2 dir2 = vec2(-sin(th2), cos(th2));
  vec2 tip = mid + dir2 * 0.187;
  return min(cap(q, base, mid, 0.048, 0.041), cap(q, mid, tip, 0.041, 0.033));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float o = clamp(p_open, 0.0, 1.0);
  // palm, bowl base and wrist of one hand (mirrored for the other)
  float d = (length((q - vec2(0.225, -0.235)) / vec2(0.235, 0.245)) - 1.0) * 0.235;
  d = min(d, (length((uv - vec2(0.0, -0.255)) / vec2(0.265, 0.205)) - 1.0) * 0.205);
  d = min(d, cap(q, vec2(0.255, -0.770), vec2(0.232, -0.420), 0.145, 0.168));
  // four fingers held together, pointing up and curling inward as the hand closes
  float lean = mix(0.36, -0.28, o);
  float fan = mix(0.05, 0.30, o);
  float curl = mix(0.62, -0.05, o);
  d = min(d, fingerD(q, 0.105, -0.039, lean - 1.5 * fan, lean - 1.5 * fan + curl));
  d = min(d, fingerD(q, 0.199, -0.023, lean - 0.5 * fan, lean - 0.5 * fan + curl));
  d = min(d, fingerD(q, 0.293, -0.016, lean + 0.5 * fan, lean + 0.5 * fan + curl));
  d = min(d, fingerD(q, 0.382, -0.031, lean + 1.5 * fan, lean + 1.5 * fan + curl));
  // thumb lying along the outer edge of the hand
  d = min(d, cap(q, vec2(0.425, -0.265), vec2(0.534, -0.062), 0.082, 0.062));
  d = min(d, cap(q, vec2(0.534, -0.062), vec2(0.511, 0.070), 0.062, 0.047));
  // the seam between the two hands, where the glow leaks through
  float seamW = p_leak * (0.006 + 0.045 * smoothstep(-0.43, 0.31, uv.y));
  float seam = abs(uv.x) - seamW;
  d = max(d, -seam);
  if (p_cast > 0.5) {
    float fringe = smoothstep(-0.040, -0.004, d);
    vec3 body = mix(c1 * 0.20, c0 * 0.34, smoothstep(-0.9, 0.35, uv.y));
    vec3 col = mix(body, c2 * 0.70, clamp(fringe * 0.55 * p_rim, 0.0, 1.0));
    float a = fillw(d, 0.24);
    return vec4(col, EDGE > 0.2 ? a * 0.88 : a);
  }
  float ld = length(uv - vec2(0.0, 0.06));
  float spill = 1.0 - smoothstep(0.08, 0.62, ld);
  vec3 shade = mix(c0 * 0.12, c0 * 0.26, smoothstep(-0.72, 0.32, uv.y));
  shade = mix(shade, c1 * (0.42 + 0.20 * spill), spill * 0.72);
  float edge = smoothstep(-0.020, -0.003, d);
  float nearL = 1.0 - smoothstep(0.08, 0.60, ld);
  float rim = smoothstep(0.30, 0.72, edge * (0.85 + 0.45 * nearL) * p_rim);
  vec3 col = mix(shade, c2 * (0.86 + 0.30 * p_rim), rim);
  return vec4(col, fillw(d, 0.12));
}`,
});

/** A warm pool of firefly light: soft in gentle themes, a solid ray-edged burst in flat ones. */
export const fireflyGlow = defineShape({
  name: 'firefly-glow',
  about: 'A radial glow with a hot centre, a coloured rim and ray spikes in flat themes.',
  params: { power: 1, rays: 8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float b = clamp(p_power, 0.0, 1.6);
  vec3 col = mix(c2, c0, smoothstep(0.02, 0.26, r));
  col = mix(col, c1, smoothstep(0.30, 0.72, r));
  if (EDGE > 0.2) {
    float fall = 1.0 - smoothstep(0.10, 1.0, r);
    return vec4(col, clamp(pow(fall, 1.35) * (0.50 + 0.45 * b), 0.0, 1.0));
  }
  float spk = pow(abs(cos(ang * p_rays * 0.5)), 2.0);
  float reach = 0.44 + 0.28 * b;
  float d = r - reach * (0.84 + 0.16 * spk);
  vec3 burst = mix(c2, c0, smoothstep(reach * 0.18, reach * 0.34, r));
  burst = mix(burst, c1, smoothstep(reach * 0.40, reach * 0.78, r));
  return vec4(inked(burst, d), fillw(d, 0.22));
}`,
});
