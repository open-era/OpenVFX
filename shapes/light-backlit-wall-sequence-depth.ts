import { defineShape } from '../core/index.ts';

// The floor wash cast by the backlit wall. The quad stands on the ground plane at the wall's foot: uv.x runs across
// the wall (same width as the wall quad, same pitch and lane layout) and uv.y = 0 is the foot line, with uv.y
// running negative out across the floor in front of the wall. Each tile throws a soft pool and the projected
// silhouette of its raised plaque onto the floor, chasing the same left-to-right wave as the wall itself.
export const wallFloorWash = defineShape({
  name: 'backlit-wall-floor-wash',
  about: 'Sequential pools of light and projected plaque silhouettes washing the floor in front of a backlit wall.',
  params: { count: 5, radius: 0.57, spread: 0.36, arch: 0.24, phase: 0, linger: 1.55, offset: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float f = -uv.y;
    if (f < -0.02) return vec4(0.0);
    float pitch = 1.86 / max(p_count, 1.0);
    float mid = (p_count - 1.0) * 0.5;
    float wallX = uv.x / pitch;
    float index = clamp(floor(wallX + mid + 0.5), 0.0, p_count - 1.0);
    float lane = index - mid;
    float cx = lane * pitch;
    float rise = mid > 0.5 ? p_arch * (1.0 - 2.0 * pow(abs(lane / mid), 2.0)) : 0.0;
    float delta = p_phase - index;
    float lit = smoothstep(-0.85 - p_calm, 0.0, delta) * (1.0 - smoothstep(0.15, p_linger + p_calm, delta));
    lit = mix(lit, 0.32 + 0.42 * lit, p_calm);
    float flowX = clamp(wallX, -mid, mid);
    float deltaC = p_phase - flowX;
    float litC = smoothstep(-0.85 - p_calm, 0.0, deltaC) * (1.0 - smoothstep(0.15, p_linger + p_calm, deltaC));
    litC = mix(litC, 0.32 + 0.42 * litC, p_calm);

    float f0 = 0.34 + 0.045 * rise;
    float rxW = (0.45 + 0.40 * p_spread) * pitch;
    float rf = 0.29 + 0.12 * p_spread;
    float qScale = 2.0 * SIZE.y / (pitch * max(SIZE.x, 0.001));
    vec2 q = vec2((uv.x - cx) * 2.0 / pitch, (f - f0) * qScale);
    float erx = rxW * 2.0 / pitch;
    float ery = rf * qScale;
    float er = length(vec2(q.x / max(erx, 0.001), q.y / max(ery, 0.001)));

    vec2 a = abs(q);
    float gr = p_radius * 0.82;
    float form = mod(index + p_offset, 5.0);
    float d = length(q) - gr;
    if (form < 0.5) d = (a.x + a.y - gr * 1.23) * 0.7071;
    else if (form < 1.5) d = max(a.x * 0.866 + q.y * 0.5, -q.y) - gr * 0.63;
    else if (form < 2.5) d = max(a.x, a.x * 0.5 + a.y * 0.866) - gr;
    else if (form < 3.5) d = max(a.x, a.y) - gr * 0.89;

    float front = 1.0 - smoothstep(-0.012, 0.012, uv.y);
    float seam = (1.0 - smoothstep(0.0, 0.24, f)) * (1.0 - smoothstep(0.86, 0.96, abs(uv.x)));

    if (EDGE < 0.2) {
      float lv = smoothstep(0.12, 0.34, lit);
      float lvc = smoothstep(0.12, 0.34, litC);
      float dEll = (er - 0.70) * min(erx, ery);
      float pool = fillw(dEll, 0.5) * lv;
      float foot = fillw((f - 0.18) * 1.2, 0.4) * fillw((abs(uv.x) - 0.915) * 0.6, 0.4) * lvc;
      float glyph = fillw(d, 0.42) * lv;
      vec3 tint = mix(c0, c2, fillw(dEll + 0.12 * min(erx, ery), 0.5));
      tint = mix(tint, c1, glyph);
      float alpha = max(max(pool, foot), glyph) * step(uv.y, 0.0);
      return vec4(tint, alpha);
    }

    float pool = 1.0 - smoothstep(0.0, 0.98, er);
    pool = pool * pool;
    float column = (1.0 - smoothstep(0.15, 0.62, abs(q.x) / max(erx, 0.001))) * (1.0 - smoothstep(0.20, 1.0, er));
    float glyph = 1.0 - smoothstep(-0.04, 0.24, d);
    float glow = halo(max(d, 0.0), 0.72);
    float mPool = (pool * 0.80 + column * 0.45) * lit;
    float mGlyph = (glyph * 0.45 + glow * 0.35) * lit;
    vec3 tint = mix(c1, c0, smoothstep(0.0, 0.50, er));
    tint = mix(tint, c2, 0.60 * smoothstep(0.45, 1.0, er));
    tint = mix(tint, c1, clamp(glyph, 0.0, 1.0) * 0.55);
    float alpha = clamp(mPool * 0.30 + mGlyph * 0.34 + seam * litC * 0.34, 0.0, 0.78) * front;
    return vec4(tint, alpha);
  }`,
});
