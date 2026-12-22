import { defineShape } from '../core/define.ts';

export const wildflower = defineShape({
  name: 'wildflower',
  about: 'A wildflower on a bowed stem with two lance leaves, its petals opening from a dim closed bud to a vivid bloom.',
  params: { open: 0, petals: 6, lean: 0, blossom: 1 },
  glsl: `float wfSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - (a + ab * t));
}
float wfBlade(vec2 q, vec2 v, float w) {
  float t = clamp(dot(q, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(q - t * v) - w * (4.0 * t * (1.0 - t));
}
float wfStem(vec2 p, vec2 base, vec2 head) {
  float d = 1e3;
  vec2 prev = base;
  for (int i = 1; i <= 4; i++) {
    float t = float(i) * 0.25;
    vec2 pt = vec2(head.x * pow(t, 1.7), mix(base.y, head.y, t));
    d = min(d, wfSeg(p, prev, pt));
    prev = pt;
  }
  return d;
}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float blo = max(p_blossom, 0.25);
  vec2 base = vec2(0.0, -0.96);
  vec2 head = vec2(p_lean * 0.56, 0.16 + 0.05 * blo);
  float dStem = wfStem(uv, base, head) - max(0.6 * PIXEL, 0.055);
  vec2 j1 = vec2(head.x * pow(0.28, 1.7), mix(base.y, head.y, 0.28));
  vec2 j2 = vec2(head.x * pow(0.46, 1.7), mix(base.y, head.y, 0.46));
  float dLeaf = min(wfBlade(uv - j1, vec2(-0.45, 0.28) * blo, 0.12 * blo),
                    wfBlade(uv - j2, vec2(0.41, 0.26) * blo, 0.10 * blo));
  vec2 q = uv - head;
  float r = length(q);
  float n = max(3.0, floor(p_petals + 0.5));
  float sector = 6.2831853 / n;
  float a = mod(atan(q.y, q.x + 1e-5) - 1.5707963 + 0.5 * sector, sector) - 0.5 * sector;
  vec2 e = vec2(cos(a), sin(a)) * r;
  float len = mix(0.07, 0.5, pow(open, 0.7)) * blo;
  float wid = mix(0.026, 0.175, pow(open, 0.55)) * blo;
  float hLen = len * 0.62;
  float mid = len * 0.70;
  float dPet = (length((e - vec2(mid, 0.0)) / vec2(hLen, wid)) - 1.0) * min(hLen, wid);
  float hr = mix(0.07, 0.13, open) * blo;
  float dHeart = r - hr;
  float budS = max(1.0 - open * 2.4, 0.0);
  float dBud = (length((q - vec2(0.0, 0.04)) / vec2(0.125 * blo, 0.22 * blo)) - 1.0) * 0.12 * blo * budS + (1.0 - budS) * 0.4;
  vec3 stemCol = mix(c1 * 0.5, mix(c1, c0, 0.42), open);
  vec3 leafCol = mix(c1 * 0.56, mix(c1, c2, 0.5), open);
  vec3 budCol = mix(c1 * 0.52, mix(c1, c0, 0.3), open);
  float tip = clamp(r / max(mid + hLen, 1e-4), 0.0, 1.0);
  vec3 petalCol = mix(c1, c0, smoothstep(0.2, 0.5, tip));
  petalCol = mix(petalCol, c2, 0.9 * smoothstep(0.76, 1.0, tip));
  float vein = 1.0 - smoothstep(0.0, 0.12, abs(e.y) / max(wid, 1e-4));
  petalCol = mix(petalCol, c2, 0.4 * vein * open);
  petalCol = mix(c1 * 0.55, petalCol, 0.2 + 0.8 * open) * (0.42 + 0.58 * open);
  vec3 heartCol = mix(c2, c0, smoothstep(0.0, hr, r));
  float d = dStem;
  vec3 rgb = stemCol;
  if (dLeaf < d) { d = dLeaf; rgb = leafCol; }
  if (dPet < d) { d = dPet; rgb = petalCol; }
  if (dBud < d) { d = dBud; rgb = budCol; }
  if (dHeart < d) { d = dHeart; rgb = heartCol; }
  return vec4(inked(rgb, d), fill(d));
}`,
});

export const dawnSun = defineShape({
  name: 'dawn-sun',
  about: 'A rising sun disc with a crown of rays and a soft warm halo: hot centre, warm rim and rays.',
  params: { radius: 0.6, rays: 12, raysLen: 0.42, halo: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = max(3.0, floor(p_rays + 0.5));
  float lobe = abs(cos(a * n * 0.5 + 0.6));
  float spike = pow(max(lobe, 0.0), 3.0);
  float edge = p_radius * (1.08 + p_raysLen * spike);
  float dRay = r - edge;
  float dDisc = r - p_radius;
  float d = min(dRay, dDisc);
  vec3 rayCol = mix(c2, c1, 0.25 + 0.55 * spike);
  vec3 discCol = mix(c0, c1, smoothstep(0.0, p_radius, r));
  vec3 rgb = mix(rayCol, discCol, fill(dDisc));
  float halo = EDGE > 0.2 ? EDGE * p_halo * pow(clamp(1.0 - r, 0.0, 1.0), 2.2) : 0.0;
  return vec4(inked(rgb, d), max(fill(d), halo));
}`,
});
