import { defineShape } from '../core/index.ts';

// The bucket water, its fading mirror, its ripples and the falling drop share one ground-plane layout:
// uv spans the water disc (the quad's half-size is the water radius) and q = vec2(uv.x, uv.y / pitch)
// turns it into an ellipse matching the round bucket mouth in the flat host's 30-degree look-down.

/** Dark water in a bucket with soft swell bands, drip rings and a shadowed rim. */
export const bucketWater = defineShape({
  name: 'bucket-water',
  about: 'Dark water in a bucket with soft swell bands, drip rings and a shadowed rim.',
  params: { pitch: 0.56, waves: 6, phase: 0, ox: 0, oy: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_pitch);
  float r = length(q);
  if (r > 1.01) return vec4(0.0);
  float t = U * 6.2831853 + p_phase * 6.2831853;
  float a = atan(q.y, q.x + 0.0001);
  float swell = 0.5 + 0.5 * sin(q.x * 2.6 - q.y * p_waves * 1.2 + t * 0.7 + 0.6 * sin(a * 3.0 + t * 0.4));
  vec2 dq = q - vec2(p_ox, p_oy);
  float rr = length(dq);
  float rings = 0.5 + 0.5 * sin(rr * p_waves * 3.2 - t * 1.8 + 0.4 * sin(a * 2.0 + p_phase * 6.2831853));
  float tone = smoothstep(0.0, 0.95, r);
  vec3 col = mix(c1, c0, 0.26 + 0.58 * tone);
  col = mix(col, c2, 0.13 * swell * smoothstep(0.1, 0.85, r));
  col = mix(col, c1, 0.18 * rings * smoothstep(0.18, 0.85, r));
  col = mix(col, c0 * 0.42, smoothstep(0.58, 0.99, r) * 0.72);
  float d = r - 0.94;
  return vec4(col, fillw(d, 0.26));
}`,
});

/** A mirrored sky with a bright moon, drifting clouds and an overhanging twig, sliced by ripples until it fades. */
export const bucketReflection = defineShape({
  name: 'bucket-reflection',
  about: 'A mirrored sky with a bright moon, drifting clouds and an overhanging twig, sliced by ripples until it fades.',
  params: { pitch: 0.78, waves: 6, chop: 0.1, phase: 0, fade: 0, seed: 0, moon: 0.22, moonX: 0.1, moonY: 0.16, ox: 0, oy: -0.166 },
  glsl: `float bseg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_pitch);
  float t = U * 6.2831853 + p_phase * 6.2831853;
  float sd = p_seed * 6.2831853;
  vec2 dq = q - vec2(p_ox, p_oy);
  float rr = length(dq);
  float ang = atan(dq.y, dq.x + 0.0001);
  float wave = sin(rr * p_waves * 3.2 - U * 16.0 + 0.5 * sin(ang * 3.0 + sd * 2.0));
  vec2 dir = dq / max(rr, 0.001);
  q += dir * (p_chop * 0.34 * wave);
  q.x += p_chop * 0.16 * sin(q.y * p_waves * 2.2 + sd + U * 9.0);
  q.y += p_chop * 0.05 * sin(q.x * 4.0 - sd * 1.3 + U * 7.0);
  float r = length(q);
  float up = clamp(q.y * 0.85 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.9, up + 0.10 * wave));
  float cl = fbm(q * 1.7 + vec2(sd * 2.7 + U * 0.35, 0.55));
  float cloud = smoothstep(0.54, 0.80, cl + 0.10 * wave);
  col = mix(col, mix(c0, c2, 0.35), cloud * 0.55);
  float md = length(q - vec2(p_moonX, p_moonY));
  col = mix(col, c0, halo(max(md - p_moon, 0.0), p_moon * 1.9 + 0.18) * 0.62);
  col = mix(col, c2, fillw(md - p_moon, p_moon * 1.5));
  float stem = min(min(bseg(q, vec2(-0.82, 0.60), vec2(-0.44, 0.42)), bseg(q, vec2(-0.44, 0.42), vec2(-0.06, 0.30))), bseg(q, vec2(-0.44, 0.42), vec2(-0.30, 0.20)));
  float twig = fillw(stem - 0.036, 0.12);
  float leaves = 0.0;
  leaves = max(leaves, fillw(length(vec2(q.x + 0.56, (q.y - 0.55) * 0.62)) - 0.095, 0.2));
  leaves = max(leaves, fillw(length(vec2(q.x + 0.22, (q.y - 0.38) * 0.62)) - 0.090, 0.2));
  leaves = max(leaves, fillw(length(vec2(q.x + 0.36, (q.y - 0.20) * 0.62)) - 0.080, 0.2));
  leaves = max(leaves, fillw(length(vec2(q.x + 0.70, (q.y - 0.44) * 0.62)) - 0.080, 0.2));
  float dark = max(twig, leaves);
  col = mix(col, mix(c1, c0, 0.2) * 0.30, dark * 0.85);
  float gap = smoothstep(-0.86, -0.64, wave);
  float shine = smoothstep(0.62, 0.96, wave) * (1.0 - dark);
  col = mix(col, c2, 0.28 * shine);
  float n = fbm(q * 2.9 + vec2(sd * 4.1, -U * 1.1));
  float band = 0.5 + 0.5 * sin(rr * 8.5 - U * 20.0 + sd * 2.0);
  float field = clamp(0.34 * n + 0.34 * up + 0.32 * band, 0.0, 1.0);
  float cut = p_fade * 1.34 - 0.16;
  float keep = smoothstep(cut, cut + 0.085, field);
  col = mix(col, c1 * 0.62, 0.55 * p_fade);
  float d = r - 0.89;
  return vec4(col, fillw(d, 0.22) * keep * gap);
}`,
});

/** Bent ripple crests spreading out across the bucket water from one drip. */
export const bucketRipple = defineShape({
  name: 'bucket-ripple',
  about: 'Bent ripple crests spreading out across the bucket water from one drip.',
  params: { pitch: 0.56, progress: 0, rings: 3, reach: 0.84, width: 0.085, start: 0.07, ox: 0, oy: 0, arcs: 3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_pitch);
  vec2 dq = q - vec2(p_ox, p_oy);
  float r = length(dq);
  float a = atan(dq.y, dq.x + 0.0001);
  float sd = p_phase * 6.2831853;
  float n = clamp(floor(p_rings + 0.5), 1.0, 4.0);
  float sum = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n) {
      float lag = fi * 0.12;
      float u = clamp((p_progress - lag) / max(1.0 - lag, 0.01), 0.0, 1.0);
      float e = 1.0 - (1.0 - u) * (1.0 - u);
      float rr = mix(p_start, p_reach, e);
      rr += (0.016 + 0.022 * u) * (sin(a * 4.0 + sd + fi * 1.7) + 0.55 * sin(a * 2.0 - sd * 1.3));
      float w = p_width * (0.45 + 0.55 * (1.0 - u)) * sin(3.141593 * u) * (1.0 - 0.15 * fi);
      float arc = sin(a * p_arcs + sd + fi * 2.1 + 1.2 * sin(a * 2.0 + fi));
      float broken = smoothstep(-0.38, -0.10, arc);
      float crest = stroke(r - rr, max(w, 0.001)) * broken * step(0.02, u) * step(u, 0.995);
      vec3 tone = mix(c1, c0, 0.35 + 0.65 * (0.5 + 0.5 * sin(a * 2.0 + sd + fi)));
      col = mix(col, tone, clamp(crest, 0.0, 1.0));
      sum = max(sum, crest);
    }
  }
  float mask = fillw(length(q) - 0.94, 0.2);
  return vec4(col, clamp(sum, 0.0, 1.0) * mask);
}`,
});

/** A bright bead of water falling in a stretched teardrop. */
export const bucketDrop = defineShape({
  name: 'bucket-drop',
  about: 'A bright bead of water falling in a stretched teardrop.',
  params: { stretch: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x /= max(0.25, 1.0 - 0.30 * p_stretch);
  q.y /= max(0.5, 1.0 + 0.38 * p_stretch);
  q.x *= 1.0 - 0.35 * smoothstep(0.05, 0.85, q.y);
  float d = length(q) - 0.62;
  float hi = fillw(length(q - vec2(-0.18, 0.16)) - 0.20, 0.22);
  vec3 col = mix(c1, c0, smoothstep(-0.7, 0.7, uv.y));
  col = mix(col, c2, hi * 0.85);
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

/** A plain painted wooden tub with a rolled rim and a dark lower hoop, for hosts without meshes. */
export const bucketTubFallback = defineShape({
  name: 'bucket-tub-fallback',
  about: 'A plain painted wooden tub with a rolled rim and a dark lower hoop, for hosts without meshes.',
  params: { mode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_mode < 0.5) {
    float wall = length(vec2(uv.x, (uv.y + 0.15) / 0.80)) - 0.94;
    wall = max(wall, -uv.y - 0.18);
    wall = max(wall, uv.y - 0.52);
    vec3 col = mix(c1, c0, clamp(uv.y * 0.7 + 0.35, 0.0, 1.0));
    col = mix(col, c1 * 0.45, smoothstep(0.62, 0.86, length(vec2(uv.x, (uv.y - 0.10) / 0.26))) * 0.75);
    float rimD = abs(length(vec2(uv.x, (uv.y - 0.42) / 0.26)) - 0.90) - 0.085;
    col = mix(col, c2, fillw(rimD, 0.2) * 0.9);
    return vec4(inked(col, min(wall, rimD)), max(fillw(wall, 0.24), fillw(rimD, 0.2)));
  }
  float hoopD = abs(length(vec2(uv.x, (uv.y + 0.30) / 0.34)) - 0.94) - 0.075;
  return vec4(inked(mix(c1, c0, 0.45), hoopD), fillw(hoopD, 0.2));
}`,
});
