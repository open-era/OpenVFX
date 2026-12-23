import { defineShape } from '../core/define.ts';

// A coin tumbling on the wind seen from the front at an angle: its face narrows to an ellipse as it turns, the
// reeded rim shows on the edge turned away, and a sun-star is stamped inside a raised ring on the face.
export const windblownCoin = defineShape({
  name: 'windblown-coin',
  about:
    'A coin tumbling at an angle: face narrows with c, a reeded rim shows on the turning edge, a sun-star is stamped ' +
    'on the face. thick is the rim depth, reeds the grooves, shine the sweeping glint and star the emblem size.',
  params: {
    radius: 0.8,
    thick: 0.13,
    face: 1,
    reeds: 26,
    shine: 0,
    star: 0.34,
  },
  glsl: `float coinEll(vec2 p, vec2 ab) {
  vec2 a = p / ab;
  float k0 = length(a);
  float k1 = length(p / (ab * ab));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
vec4 shape(vec2 uv) {
  const float PI = 3.14159265;
  float R = clamp(p_radius, 0.25, 0.92);
  float c = clamp(p_face, -1.0, 1.0);
  float ac = max(abs(c), 0.07);
  float sg = c >= 0.0 ? 1.0 : -1.0;
  float s = sqrt(max(0.0, 1.0 - c * c));
  float ah = clamp(p_thick, 0.02, 0.35) * (0.25 + 0.75 * s);
  vec2 ab = vec2(R * ac, R);
  vec2 nc = vec2(sg * ah, 0.0);
  vec2 fc = vec2(-sg * ah, 0.0);
  float dNear = coinEll(uv - nc, ab);
  float dFar = coinEll(uv - fc, ab);
  vec2 rb = abs(uv) - vec2(ah, R);
  float dBand = max(rb.x, rb.y);
  float dHull = min(min(dNear, dFar), dBand);

  // Face: local circular coordinates, so the stamped ring and star squash with the turning coin.
  vec2 q = vec2((uv.x - nc.x) / ac, uv.y - nc.y);
  float rn = length(q) / R;
  float ang = atan(q.y, q.x);
  vec3 face = mix(c1, c0, 0.28 + 0.72 * (1.0 - smoothstep(0.08, 1.06, rn)));
  float ringD = abs(rn - 0.67) - 0.055;
  float starD = rn - p_star * (0.56 + 0.44 * cos(5.0 * ang + 0.35));
  float dotD = rn - 0.105;
  float embD = min(ringD, min(starD, dotD));
  float k = clamp(ac * 1.1, 0.16, 1.0);
  float emb = fill(embD * k * R);
  face = mix(face, c1, 0.52 * smoothstep(-0.07, 0.01, dNear));
  face = mix(face, c2, emb * (0.74 + 0.26 * smoothstep(0.1, 0.5, rn)));
  float sweep = sin(2.5 * (q.x + 0.62 * q.y) / max(R, 0.3) + p_shine * 6.2831853);
  float sheen = smoothstep(0.68, 0.99, sweep);
  face = mix(face, mix(c2, c0, 0.55), 0.55 * sheen * (1.0 - emb));

  // Reeded rim on the turning edge.
  float reeds = max(p_reeds, 4.0);
  float groove = 0.5 + 0.5 * cos(uv.y * reeds * PI / max(R, 0.2));
  vec3 rim = mix(c1, c2, 0.16 + 0.34 * groove);
  rim = mix(rim, c0, 0.3 * smoothstep(0.55, 1.0, groove));
  float faceMask = step(dNear, dBand);
  vec3 col = mix(rim, face, faceMask);

  // A glint on the rim that comes round as the coin turns, strongest when the face is edge on.
  float glintD = abs(uv.y - 0.52 * R) - 0.09 * R;
  float glint = fill(glintD * 2.4) * (1.0 - faceMask) * s;
  col = mix(col, c0, 0.65 * glint);
  return vec4(inked(col, dHull * 0.9), fill(dHull));
}`,
});
