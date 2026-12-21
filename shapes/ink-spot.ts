import { defineShape } from '../core/index.ts';

// Round pools of ink lying on a surface. The harmonic contour keeps every spot round with a
// slight organic edge; as the wet film goes, the glassy sheen breaks into islands and the
// body turns matte with a dark pigment ring at the rim.
export const inkPool = defineShape({
  name: 'ink-spot',
  about: 'A round pool of ink with a raised wet lip that dries to a matte ringed stain.',
  params: { wobble: 0.35, dry: 0, ring: 1, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 n0 = normalize(uv + vec2(1e-5));
    vec2 n = rot2(PLAY * 6.2831853) * n0;
    float c3 = n.x * (n.x * n.x - 3.0 * n.y * n.y);
    float s3 = n.y * (3.0 * n.x * n.x - n.y * n.y);
    float s4 = 4.0 * n.x * n.y * (n.x * n.x - n.y * n.y);
    float wob = (0.55 * s3 + 0.35 * s4 + 0.25 * c3) * (0.028 + 0.075 * p_wobble);
    float d = length(uv) - (0.76 + wob);
    float depth = max(-d, 0.0);
    float t = smoothstep(0.0, 0.74, depth);
    float key = dot(n0, vec2(-0.55, 0.835));
    float wet = 1.0 - clamp(p_dry, 0.0, 1.0);
    float a1 = smoothstep(0.10, 0.17, depth);
    float a2 = smoothstep(0.30, 0.39, depth);
    vec3 body = mix(c1, c2, a1);
    body = mix(body, c0, a2);
    body *= 0.60 + 0.48 * wet;
    body *= 0.84 + 0.28 * smoothstep(-0.45, 0.8, key);
    float rim = 1.0 - smoothstep(0.025, 0.145, depth);
    body = mix(body, c1 * 0.62, rim * (0.35 + 0.5 * p_ring * p_dry));
    float grey = (body.r + body.g + body.b) * 0.33333;
    vec3 ink = mix(vec3(grey), body, 0.34) * 0.46;
    body = mix(ink, body, p_tint);
    float lip = fillw(abs(depth - 0.085) - 0.032, 0.16) * smoothstep(-0.25, 0.65, key) * wet;
    body = mix(body, c2, lip * 0.72);
    vec2 g = vec2(dot(uv, vec2(-0.835, -0.55)) / 0.20, (dot(uv, vec2(-0.55, 0.835)) - 0.20) / 0.30);
    body = mix(body, c2, halo(length(g), 1.0) * wet * 0.42);
    float low = fillw(abs(depth - 0.17) - 0.055, 0.22) * (1.0 - smoothstep(-0.65, 0.25, key)) * wet;
    body = mix(body, c2, low * 0.30);
    return vec4(inked(body, d), fillw(d, 0.28));
  }`,
});

export const inkSheen = defineShape({
  name: 'ink-sheen',
  about: 'Glassy curved reflections and rim glints on a wet ink pool that break apart as it dries.',
  params: { wobble: 0.35, wet: 1, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 n0 = normalize(uv + vec2(1e-5));
    vec2 n = rot2(PLAY * 6.2831853) * n0;
    float c3 = n.x * (n.x * n.x - 3.0 * n.y * n.y);
    float s3 = n.y * (3.0 * n.x * n.x - n.y * n.y);
    float s4 = 4.0 * n.x * n.y * (n.x * n.x - n.y * n.y);
    float wob = (0.55 * s3 + 0.35 * s4 + 0.25 * c3) * (0.028 + 0.075 * p_wobble);
    float r = length(uv);
    float d = r - (0.76 + wob);
    float depth = max(-d, 0.0);
    float key = dot(n0, vec2(-0.55, 0.835));
    float w = clamp(p_wet, 0.0, 1.0);
    float along = dot(uv, vec2(-0.55, 0.835));
    float across = dot(uv, vec2(-0.835, -0.55));
    float narrow = 0.42 + 0.58 * w;
    vec2 b = vec2(across / (0.15 * p_gloss * narrow + 0.015), (along - 0.20) / (0.25 * narrow + 0.03));
    float blob = fillw(length(b) - 0.90, 0.12);
    float crescent = fillw(abs(depth - 0.11) - 0.042 * p_gloss * narrow, 0.16)
                   * smoothstep(-0.25, 0.65, key);
    float pin = fillw(length(uv - vec2(-0.30, 0.33)) - 0.075 * p_gloss * narrow, 0.13);
    float pieces = max(blob, max(crescent, pin * 0.9));
    float nA = vnoise(uv * 3.1 + PLAY * 9.0) * 0.62 + vnoise(uv * 7.1 - PLAY * 5.0 + SEED * 3.0) * 0.38;
    float cut = mix(1.18, -0.12, w);
    float alive = smoothstep(cut - 0.09, cut + 0.09, nA + 0.14 * smoothstep(-0.25, 0.6, key) * w);
    float m = pieces * alive * fillw(d, 0.24);
    vec3 glint = mix(c0, c1, 0.10 + 0.42 * smoothstep(-0.2, 0.9, key));
    return vec4(glint, m);
  }`,
});

export const inkBead = defineShape({
  name: 'ink-bead',
  about: 'A small round satellite ink drop with a wet glint that dims to a dull dot as it dries.',
  params: { wobble: 0.2, dry: 0, gloss: 1, ring: 1, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 n0 = normalize(uv + vec2(1e-5));
    vec2 n = rot2(PLAY * 6.2831853) * n0;
    float s3 = n.y * (3.0 * n.x * n.x - n.y * n.y);
    float s4 = 4.0 * n.x * n.y * (n.x * n.x - n.y * n.y);
    float wob = (0.55 * s3 + 0.35 * s4) * (0.018 + 0.06 * p_wobble);
    float d = length(uv) - (0.72 + wob);
    float depth = max(-d, 0.0);
    float t = smoothstep(0.0, 0.62, depth);
    float wet = 1.0 - clamp(p_dry, 0.0, 1.0);
    vec3 body = mix(c1, c2, smoothstep(0.12, 0.26, t));
    body = mix(body, c0, smoothstep(0.38, 0.72, t));
    body *= 0.60 + 0.48 * wet;
    float rim = 1.0 - smoothstep(0.02, 0.16, depth);
    body = mix(body, c1 * 0.62, rim * 0.4);
    float grey = (body.r + body.g + body.b) * 0.33333;
    vec3 ink = mix(vec3(grey), body, 0.34) * 0.46;
    body = mix(ink, body, p_tint);
    float key = dot(n0, vec2(-0.55, 0.835));
    float glint = fillw(length(uv - vec2(-0.17, 0.19)) - 0.18 * p_gloss * (0.4 + 0.6 * wet), 0.22)
                * smoothstep(-0.2, 0.8, key) * wet;
    body = mix(body, c2, glint * 0.92);
    float ring = 1.0 - smoothstep(0.02, 0.16, depth);
    body = mix(body, body * 0.42, ring * (0.10 + 0.45 * p_ring * p_dry));
    return vec4(inked(body, d), fillw(d, 0.25));
  }`,
});
