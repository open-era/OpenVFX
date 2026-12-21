import { defineShape } from '../core/index.ts';

// Damp brick courses with wet mortar joints, damp staining and a creeping moss film. Both passes share the same
// course and running-bond layout, so frond bases placed on the mortar lines line up with the joints.
export const dampBrick = defineShape({
  name: 'damp-brick',
  about: 'Damp brick courses with wet mortar joints, stains and sheen, plus a creeping moss film along the joints.',
  params: { pass: 0, courses: 3, cols: 4, wet: 0.62, front: 0, phase: 1, span: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float span = p_span;
  vec2 q = uv + 0.006 * vec2(vnoise(9.0 * uv + p_phase), vnoise(12.0 * uv - p_phase)) - 0.003;
  float ch = 2.0 * span / max(p_courses, 1.0);
  float bw = 2.0 * span / max(p_cols, 1.0);
  float h = (q.y + span) / ch;
  float row = floor(h);
  float fy = fract(h);
  float off = 0.5 * mod(row, 2.0);
  float c = (q.x + span) / bw + off;
  float col = floor(c);
  float fx = fract(c);
  float dy = min(fy, 1.0 - fy) * ch;
  float dx = min(fx, 1.0 - fx) * bw;
  float jd = min(dx, dy);
  float frame = max(abs(q.x) - span, abs(q.y) - span);
  float jw = 0.032;
  float grit = vnoise(q * 47.0 + p_phase);
  float pits = vnoise(q * 23.0 - p_phase);
  if (p_pass < 0.5) {
    float clay = hash21(vec2(col, row) + vec2(p_phase, 2.3 * row));
    float bevel = smoothstep(jw, jw + 0.06, jd);
    float damp = p_wet * (0.42 * (1.0 - smoothstep(jw, jw + 0.17, jd))
      + 0.58 * smoothstep(0.34, 0.72, vnoise(q * 3.3 + vec2(p_phase, 4.0))));
    float tone = 0.38 + 0.34 * clay + 0.16 * (grit - 0.5) + 0.12 * (pits - 0.5);
    vec3 face = mix(c1 * 0.72, c0, clamp(tone, 0.0, 1.0) * (1.0 - 0.5 * damp));
    float light = 0.55 * (q.y / span) + 0.3 * (q.x / span);
    face = mix(face, c0 * 1.14 + 0.03, max(0.0, light) * 0.3 * bevel);
    face = mix(face, c1 * 0.62, max(0.0, -light) * 0.34);
    float pool = smoothstep(0.42, 0.8, vnoise(q * 2.7 - vec2(p_phase, 1.3)) + 0.24 * p_wet);
    float sheen = smoothstep(0.5, 0.88, vnoise(vec2(q.x * 5.2 + 2.2 * sin(q.y * 3.1 + p_phase), q.y * 2.3) + p_phase)) * pool * p_wet;
    face = mix(face, c2, 0.68 * sheen * bevel);
    vec3 mortar = mix(c1 * 0.5, c2, 0.46 + 0.3 * vnoise(q * 19.0 + p_phase));
    mortar = mix(mortar, c2, 0.6 * p_wet * smoothstep(0.45, 0.85, vnoise(q * 7.5 + 5.0 * p_phase)));
    float seam = smoothstep(jw + 0.022, jw - 0.022, jd);
    vec3 rgb = mix(face, mortar, seam);
    rgb *= 1.0 - 0.38 * p_wet * (1.0 - smoothstep(jw, jw + 0.06, jd));
    return vec4(inked(rgb, frame), fillw(frame, 0.12));
  }
  float n = 0.58 * vnoise(q * 6.2 + p_phase) + 0.42 * vnoise(q * 15.0 - vec2(2.7 * p_phase, 1.7));
  float fuzz = vnoise(q * 88.0 + p_phase);
  float reach = p_front * (0.62 + 0.8 * n) - 0.012 + 0.016 * (fuzz - 0.5);
  float d = jd - reach;
  d = max(d, frame + 0.018);
  float clump = vnoise(q * 27.0 + vec2(1.3 * p_phase, 0.0));
  float tips = smoothstep(0.5, 0.9, vnoise(q * 42.0 - p_phase));
  vec3 moss = mix(c0 * 0.4, c0, clamp(0.15 + 0.62 * clump + 0.25 * (n - 0.5), 0.0, 1.0));
  moss = mix(moss, c1, 0.2);
  moss = mix(moss, c2, 0.36 * tips * (0.35 + 0.65 * clamp(reach / 0.2, 0.0, 1.0)));
  moss = mix(moss, c0 * 0.3, 0.55 * smoothstep(-0.05, 0.0, d));
  return vec4(inked(moss, d * 2.4), fillw(d, 0.085));
}`,
});

// A single fern frond growing from the quad centre (uv 0,0) toward +x: a coiled fiddlehead at unfurl 0 that
// unrolls into a curved midrib with paired leaflets, opened from base to tip.
export const fernFrond = defineShape({
  name: 'fern-frond',
  about: 'A tiny fern frond that uncurls from a coiled fiddlehead into a stem with paired leaflets.',
  params: { unfurl: 0, curl: 0.62, leaf: 1, phase: 0, flip: 0 },
  glsl: `vec2 rachPt(float s) {
  float u = clamp(p_unfurl, 0.0, 1.0);
  float turns = mix(5.2, 0.45 + 0.85 * p_curl, u);
  float reach = mix(0.62, 0.97, u);
  float a = turns * s;
  return (reach / turns) * vec2(sin(a), 1.0 - cos(a));
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t);
}
vec4 shape(vec2 uv) {
  if (p_flip > 0.5) uv.y = -uv.y;
  float unf = clamp(p_unfurl, 0.0, 1.0);
  float turns = mix(5.2, 0.45 + 0.85 * p_curl, unf);
  float len = mix(0.62, 0.97, unf);
  float dR = 1.0;
  for (int i = 0; i < 8; i++) {
    float s0 = float(i) / 8.0;
    float s1 = float(i + 1) / 8.0;
    dR = min(dR, segDist(uv, rachPt(s0), rachPt(s1)));
  }
  float sTip = clamp(length(uv) / max(len, 0.2), 0.0, 1.0);
  float thick = max(mix(0.036, 0.013, sTip), 0.5 * PIXEL);
  float dStem = dR - thick;
  float dP = 1.0;
  float leafN = 0.0;
  float leafT = 0.0;
  float ca = cos(0.68);
  float sa = sin(0.68);
  for (int j = 0; j < 8; j++) {
    float fj = float(j) / 7.0;
    float sj = 0.16 + 0.78 * (float(j) + 0.5) / 8.0;
    float ang = turns * sj;
    vec2 P = rachPt(sj);
    vec2 lt = vec2(cos(ang), sin(ang));
    vec2 ln = vec2(-sin(ang), cos(ang));
    vec2 q = uv - P;
    float tt = dot(q, lt);
    float nn = abs(dot(q, ln));
    float along = tt * ca + nn * sa;
    float across = -tt * sa + nn * ca;
    float open = smoothstep(0.05 + 0.36 * fj, 0.28 + 0.4 * fj, unf);
    float taper = 1.0 - 0.78 * pow(fj, 1.15);
    float mid = 0.72 + 0.28 * sin(3.14159 * clamp(sj, 0.0, 1.0));
    float l = 0.36 * p_leaf * taper * mid * open;
    float w = 0.09 * p_leaf * (0.55 + 0.45 * taper) * open;
    if (l > 0.005 && w > 0.002) {
      vec2 e = vec2((along - 0.5 * l) / (0.5 * l), across / w);
      float dj = (length(e) - 1.0) * min(0.5 * l, w) * 0.92;
      if (dj < dP) {
        dP = dj;
        leafN = across / w;
        leafT = along / l;
      }
    }
  }
  float openTip = smoothstep(0.45, 0.9, unf);
  if (openTip > 0.01) {
    float angT = turns;
    vec2 P = rachPt(1.0);
    vec2 lt = vec2(cos(angT), sin(angT));
    vec2 ln = vec2(-sin(angT), cos(angT));
    vec2 q = uv - P;
    float tt = dot(q, lt);
    float nn = abs(dot(q, ln));
    float ltLen = 0.15 * p_leaf * openTip;
    float ltW = 0.07 * p_leaf * openTip;
    vec2 e = vec2((tt - 0.5 * ltLen) / (0.5 * ltLen), nn / ltW);
    float dj = (length(e) - 1.0) * min(0.5 * ltLen, ltW) * 0.92;
    if (dj < dP) {
      dP = dj;
      leafN = nn / ltW;
      leafT = tt / ltLen;
    }
  }
  vec3 stemC = mix(c1, c0, 0.8);
  stemC = mix(stemC, c2, 0.18 + 0.42 * smoothstep(0.6, 1.0, sTip));
  vec3 leafC = mix(c1, c0, 0.88 + 0.1 * clamp(leafT, 0.0, 1.0));
  float vein = 1.0 - smoothstep(0.0, 0.22, abs(leafN));
  leafC = mix(leafC, c2, 0.32 * vein * smoothstep(0.05, 0.3, leafT) * (1.0 - smoothstep(0.78, 1.0, leafT)));
  leafC = mix(leafC, c2, 0.1 * smoothstep(0.6, 1.0, abs(leafN)) * smoothstep(0.25, 0.9, leafT));
  float isStem = dStem <= dP ? 1.0 : 0.0;
  vec3 rgb = mix(leafC, stemC, isStem);
  float d = min(dStem, dP);
  return vec4(inked(rgb, d * 1.6), fillw(d, 0.14));
}`,
});
