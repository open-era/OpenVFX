import { defineShape } from '../core/define.ts';

// The upright smith's hammer: a tapered shaft with grip wraps, a pommel cap and a chamfered steel head.
// Drawn in world units through q = uv * vec2(hw, hh), so it shares head and shaft sizes with its cast shadow.
export const hammerIron = defineShape({
  name: 'hammer-iron',
  about: 'A heavy smith hammer standing upright with a wrapped shaft and a chamfered steel head.',
  params: { hw: 0.62, hh: 1.28, head: 0.4, thick: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(p_hw, p_hh);
    float hy = 0.52 * p_head;
    float yc = 0.56;
    float baseY = -0.88;
    float tY = clamp((q.y - baseY) / (yc - baseY), 0.0, 1.0);
    float w = p_thick * (1.14 - 0.24 * tY);
    float dShaft = max(abs(q.x) - w, max(baseY - q.y, q.y - yc));
    float dPom = length(q - vec2(0.0, baseY)) - w * 1.2;
    float by = mod(q.y - 0.06, 0.145) - 0.0725;
    float dBand = max(abs(q.x) - w * 1.1, abs(by) - 0.026);
    dBand = max(dBand, max(0.01 - q.y, q.y - (yc - 0.07)));
    vec2 h = q - vec2(0.0, yc);
    float hx = p_head;
    float dHead = max(abs(h.x) - hx, abs(h.y) - hy);
    dHead = max(dHead, (abs(h.x) + abs(h.y) - (hx + hy - 0.14 * p_head)) * 0.72);
    float d = min(min(dShaft, dPom), min(dHead, dBand));

    vec3 wood = mix(c0, c1, 0.22) * (0.62 + 0.42 * smoothstep(-w, w, q.x));
    wood *= 0.93 + 0.07 * sin(q.y * 22.0 - p_hw * 31.0);
    float lit = smoothstep(-hx, hx, h.x);
    vec3 steel = mix(c1, c0, 0.24 * lit) * (0.72 + 0.38 * lit);
    steel = mix(steel, mix(c2, c1, 0.35), 0.55 * smoothstep(hy - 0.06, hy - 0.012, h.y));
    steel = mix(steel, c2, 0.82 * (1.0 - smoothstep(0.045, 0.11, h.x + hx)) * (1.0 - smoothstep(-0.03, 0.01, dHead)));
    vec3 col = wood;
    col = mix(col, c2 * 0.92, 1.0 - smoothstep(-0.012, 0.012, dBand));
    col = mix(col, steel, 1.0 - smoothstep(-0.015, 0.015, dHead));
    float duv = d / min(p_hw, p_hh);
    return vec4(inked(col, duv), fillw(duv, 0.18));
  }`,
});

// The hammer's cast shadow lying on the floor: a stretched shaft and chamfered head, with a ragged penumbra
// that softens toward the far tip. origin and len are world floor units along +x; the quad spans [-side, side].
export const hammerCast = defineShape({
  name: 'hammer-cast',
  about: 'A hammer silhouette cast on the floor that stretches from its origin with a soft ragged penumbra.',
  params: { side: 2.0, depth: 1.05, origin: -0.98, len: 1.6, thick: 0.16, head: 0.4, softness: 0.15, tone: 0.34, phase: 0 },
  thin: 'len',
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * p_side - p_origin, uv.y * p_depth);
    float len = max(p_len, 0.05);
    float headX = 0.52 * p_head;
    float headY = p_head;
    float xHead = len - headX;
    float x0 = 0.05;
    float x1 = max(x0 + 0.05, len - 2.0 * headX);
    float grow = clamp(q.x / max(x1, 0.02), 0.0, 1.0);
    float hw = p_thick * (0.84 + 0.24 * grow);
    vec2 hs = vec2(max(max(x0 - q.x, q.x - x1), 0.0), q.y);
    float dShaft = length(hs) - hw;
    vec2 h = vec2(q.x - xHead, q.y);
    float dHead = max(abs(h.x) - headX, abs(h.y) - headY);
    dHead = max(dHead, (abs(h.x) + abs(h.y) - (headX + headY - 0.14 * p_head)) * 0.72);
    float d = min(dShaft, dHead);
    float wob = 0.012 * (sin(q.y * 17.0 + q.x * 4.7 + p_phase * 6.2831853) + 0.6 * sin(q.y * 31.0 - q.x * 6.1 + p_phase * 11.0));
    float dd = d + wob * (0.35 + 0.65 * grow);
    float t = clamp(q.x / max(len, 0.05), 0.0, 1.0);
    float soft = p_softness * (0.38 + 0.62 * t);
    float cov;
    float edgeLit = 1.0 - smoothstep(-soft * 0.55, soft * 0.35, dd);
    if (EDGE < 0.2) {
      cov = fillw(dd, 0.16);
    } else {
      float inner = 1.0 - smoothstep(-soft * 0.55, soft * 0.35, dd);
      float mid = 1.0 - smoothstep(-soft * 0.45, soft * 0.75, dd);
      float outer = 1.0 - smoothstep(-soft * 0.2, soft * 1.3, dd);
      cov = max(inner, max(0.42 * mid, 0.16 * outer));
    }
    vec3 umbra = mix(c0, c1, 0.14) * p_tone;
    vec3 fringe = mix(c1, c2, 0.34) * p_tone * 2.0 + c2 * 0.045;
    vec3 col = mix(fringe, umbra, edgeLit);
    float rim = smoothstep(0.35, 0.95, t) * smoothstep(-0.16, 0.02, d) * (1.0 - smoothstep(-0.02, 0.05, d));
    col = mix(col, mix(c2, c1, 0.3) * min(1.0, p_tone * 2.4), 0.5 * rim);
    return vec4(col, cov);
  }`,
});
