import { defineShape } from '../core/index.ts';

// A lustrous pearl button seen at a slight tilt: a domed nacre face with swirling
// bands, an engraved ring, a travelling gleam and a thick reeded rim below it.
export const pearlDisc = defineShape({
  name: 'pearl-disc',
  about: 'A tilted pearl coin with swirling nacre bands, an inner groove and a reeded rim.',
  params: { shade: 0, nacre: 0.65, spin: 0, gleam: 0, thick: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float th = p_thick;
  vec2 c = vec2(0.0, 0.105);
  vec2 q = uv - c;
  vec2 qb = uv - vec2(c.x, c.y - th);
  float faceR = 0.828 + 0.020 * (vnoise(uv * 3.6 + p_spin + 7.0) - 0.5);
  float dT = length(q) - faceR;
  float dB = length(qb) - faceR;
  float dU = min(dT, dB);
  float face = fillw(dT, 0.26);
  float r = length(q) / faceR;
  vec2 n2 = q / max(0.0001, faceR);
  float dome = sqrt(max(0.0, 1.0 - min(1.0, dot(n2, n2))));
  vec3 N = vec3(n2.x, n2.y, dome);
  vec3 L = normalize(vec3(-0.44, 0.60, 0.67));
  float lit = smoothstep(-0.12, 0.92, dot(N, L));
  // Pearl body: shaded flank from c0 up to the lit dome from c1.
  vec3 body = mix(c0, c1, 0.10 + 0.78 * lit);
  // Swirling nacre bands in c2.
  float ang = atan(q.y, q.x + 0.0001) + p_spin;
  float wob = 0.055 * sin(ang * 3.0 + p_spin * 2.3) + 0.030 * sin(ang * 5.0 - p_spin);
  float rr = r + wob;
  float swirl = vnoise(vec2(ang * 1.45 + p_spin, rr * 4.8 + 2.0));
  float band = 0.5 + 0.5 * sin(rr * 9.5 - ang * 1.8 + swirl * 4.2);
  float nacre = smoothstep(0.38, 0.92, band) * (0.40 + 0.60 * swirl);
  body = mix(body, c2, clamp(p_nacre * 0.90 * nacre * (0.35 + 0.65 * lit), 0.0, 1.0));
  // Engraved inner ring and thin bevel ring.
  float groove = abs(r - 0.58) - 0.040;
  body *= 1.0 - 0.30 * fillw(groove, 0.12);
  body = mix(body, c2, 0.26 * fillw(abs(r - 0.69) - 0.022, 0.09) * (0.35 + 0.65 * lit));
  // Rounded rim: darkened edge with a bright crescent on the light side.
  vec2 ld = normalize(vec2(-0.52, 0.66));
  vec2 edgeDir = q / max(0.0001, length(q));
  float rim = smoothstep(0.76, 1.0, r);
  body *= 1.0 - 0.44 * rim;
  body = mix(body, c0 * 0.55, smoothstep(0.88, 1.0, r) * 0.55);
  body = mix(body, c2, 0.62 * smoothstep(0.80, 0.93, r) * (1.0 - smoothstep(0.93, 1.0, r)) * smoothstep(0.10, 0.85, dot(edgeDir, ld)));
  // Soft specular spot and a travelling gleam band.
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float spec = pow(max(dot(N, H), 0.0), 12.0);
  body = mix(body, c2, 0.78 * spec);
  float sweep = (1.0 - smoothstep(0.0, 0.19, abs(q.x * 0.86 + q.y * 0.30 - p_gleam * 0.70)));
  body = mix(body, c2, 0.60 * sweep * (0.55 + 0.45 * dome));
  // Thick reeded rim below the face, dark enough to separate stacked discs.
  float vSide = clamp((uv.y + 0.97) / max(0.001, th + 0.10), 0.0, 1.0);
  float reed = 0.5 + 0.5 * sin(uv.x * 22.0 + p_spin * 1.8);
  vec3 side = mix(c0 * 0.30, c0 * 0.56, vSide);
  side *= 0.80 + 0.30 * reed;
  float lx = (uv.x - 0.18) / 0.27;
  float ls = exp(-lx * lx);
  side = mix(side, c2, 0.44 * ls * (0.30 + 0.70 * vSide));
  vec3 col = mix(side, body, face);
  // Shade grade along the stack: pale at the foot, deep at the crown.
  col *= 1.0 - 0.42 * p_shade;
  return vec4(inked(col, dU * 0.45), fillw(dU, 0.30));
}`,
});
