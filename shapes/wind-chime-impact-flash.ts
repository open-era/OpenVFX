import { defineShape } from '../core/define.ts';

// Shapes for light.wind-chime-impact-flash: a hanging chime tube that lights up when struck, and the round
// weighted striker clapper that swings into it.

export const chimeTube = defineShape({
  name: 'chime-tube',
  about: 'A hollow hanging wind-chime tube with a rolled lip, a sun catch-light and a hot strike flash.',
  params: { flash: 0, hit: 0, shine: 0, width: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Padded local space so the soft edge and strike halo never touch the quad border.
  vec2 q = uv * vec2(1.18, 1.16);
  // Slim metal pipe, a touch wider at the open mouth; p_width lets a flat theme thin it as it fades.
  float wScale = max(p_width, 0.05);
  float halfW = (0.78 + 0.05 * (0.5 - 0.5 * q.y)) * wScale;
  vec2 b = vec2(halfW, 0.92) - 0.15;
  vec2 p = abs(q) - b;
  float d = length(max(p, vec2(0.0))) + min(max(p.x, p.y), 0.0) - 0.15;

  // Hollow mouth and the rolled lip just above it.
  float mouthD = length(vec2(q.x / (0.62 * wScale), (q.y + 0.70) / 0.11)) - 1.0;
  float lipD = length(vec2(q.x / (0.74 * wScale), (q.y + 0.80) / 0.10)) - 1.0;

  float across = clamp(q.x / max(halfW, 0.05), -1.0, 1.0);
  // Cylinder shading: lit left edge, darker right side.
  vec3 body = mix(c0, c1, 0.12 + 0.74 * smoothstep(-0.35, 0.95, across));
  // Moving stripe of caught light.
  float stripe = 1.0 - smoothstep(0.03, 0.21, abs(across - p_shine * 0.62));
  body = mix(body, c2, stripe * 0.70);
  // Cool edge light on the left rim.
  float rim = smoothstep(-0.96, -0.70, across) * (1.0 - smoothstep(-0.62, -0.28, across));
  body = mix(body, c2, rim * 0.32);
  // Dark mouth interior and its lit lip.
  float hollow = 1.0 - smoothstep(-0.12, 0.32, mouthD);
  body = mix(body, c1, hollow * 0.62);
  float lip = 1.0 - smoothstep(-0.22, 0.14, lipD);
  body = mix(body, c2, lip * 0.40);

  // Strike flash: a hot bloom at the contact height that also washes down the pipe.
  float dy = (q.y - p_hit) / 0.48;
  float hit = exp(-dy * dy);
  float wash = 0.42 + 0.58 * (0.5 + 0.5 * cos((q.y - p_hit) * 2.5));
  float hot = clamp(p_flash * (hit + 0.24 * wash * p_flash), 0.0, 1.0);
  body = mix(body, c2, hot * 0.94);

  float alpha = max(fillw(d, 0.12), EDGE * 0.28 * p_flash * halo(max(d, 0.0), 0.09));
  return vec4(inked(body, d * 1.45), alpha);
}`,
});

export const clapperBob = defineShape({
  name: 'clapper-bob',
  about: 'A round weighted striker clapper with a top neck, a catch-light and a brief heat glow after the hit.',
  params: { heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Padded local space so the soft edge never reaches the quad border.
  vec2 q = uv * 1.2;
  float r = length(q);
  float d = r - 0.78;
  // Neck where the clapper string ties on.
  vec2 nq = abs(q - vec2(0.0, 0.82)) - vec2(0.19, 0.15);
  float dn = length(max(nq, vec2(0.0))) + min(max(nq.x, nq.y), 0.0) - 0.06;
  float all = min(d, dn);

  // Shaded like a round wooden and metal bob lit from the upper left.
  float lit = clamp(0.5 - 0.42 * q.x - 0.5 * q.y, 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.18 + 0.82 * lit);
  float rim = smoothstep(0.50, 0.76, r);
  body = mix(body, c1, rim * 0.55);
  float gloss = 1.0 - smoothstep(0.0, 0.24, length(q - vec2(-0.26, 0.28)));
  body = mix(body, c2, gloss * (0.78 + 0.22 * p_heat));
  body = mix(body, c2, p_heat * 0.52 * (1.0 - smoothstep(0.05, 0.78, r)));

  return vec4(inked(body, all * 1.3), fillw(all, 0.12));
}`,
});
