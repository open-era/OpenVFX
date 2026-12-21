import { defineShape } from '../core/define.ts';

/** A woven sleeve cuff whose hem puckers toward a snag, with a folded hem, running stitches and drape folds. */
export const sleeveCuff = defineShape({
  name: 'sleeve-cuff',
  about: 'A woven sleeve cuff with a folded stitched hem, its edge pulled into a tent toward the snag.',
  params: { pull: 0.5, wave: 0, quiver: 0, hem: 0.18 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float belly = exp(-y * y * 4.6);
  float edge = 0.85 + p_pull * 0.14 * belly * (0.8 + 0.2 * sin(11.0 * y + p_wave))
    + 0.009 * sin(6.0 * y - p_wave) + p_quiver * 0.010 * sin(22.0 * y + p_wave);
  float top = 0.955 + 0.022 * sin(4.1 * x + p_wave) * (0.35 + 0.65 * p_pull);
  float body = max(max(-0.985 - x, x - edge), max(y - top, -top - y));
  float gather = p_pull * belly;
  float ang = atan(y, x + 0.9);
  float rad = length(vec2(x + 0.9, y));
  float fan = sin(5.4 * ang + 1.1 * sin(4.0 * rad) + 0.9 * gather + 0.5 * p_wave);
  float drape = sin(4.2 * x + 1.6 * y + 1.6 * gather + 0.6 * p_wave);
  float fold = mix(drape, fan, 0.55 * smoothstep(0.0, 0.75, x + 0.98));
  fold += 0.28 * sin(10.5 * x - 2.6 * y + 0.7 * p_wave + 1.2 * gather);
  float shade = clamp(0.5 + 0.4 * fold, 0.0, 1.0);
  vec3 dye = mix(c1, c0, 0.26 + 0.58 * shade);
  float rolled = smoothstep(0.74, 0.955, abs(y));
  dye = mix(dye, c1, 0.55 * rolled);
  float ridge = smoothstep(0.68, 0.95, shade) * (1.0 - rolled);
  dye = mix(dye, c2, 0.26 * ridge);
  float twill = sin(70.0 * (x + y)) * sin(62.0 * (x - y) + 0.6 * p_wave);
  dye *= 0.945 + 0.055 * twill;
  float tent = exp(-y * y * 9.0) * smoothstep(0.3, 0.95, edge - x);
  dye = mix(dye, c2, 0.24 * tent);
  float band = edge - x;
  float hemW = max(p_hem, 0.03);
  float hemMask = 1.0 - smoothstep(hemW - 0.014, hemW + 0.016, band);
  vec3 hemDye = mix(c2, c1, 0.16 + 0.12 * sin(20.0 * y + p_wave));
  hemDye = mix(hemDye, c1, 0.35 * smoothstep(hemW * 0.72, hemW, band));
  dye = mix(dye, hemDye, hemMask * 0.9);
  dye = mix(dye, c1, 0.6 * stroke(band - hemW * 0.5, 0.014));
  float stitch = stroke(band - hemW * 0.5, 0.021);
  float dash = smoothstep(0.0, 0.45, sin(52.0 * y + 0.4 * sin(7.0 * y) + p_wave));
  dye = mix(dye, c0, 0.9 * stitch * dash);
  float inner = band - hemW - 0.03;
  float crease = stroke(inner, 0.007) * (1.0 - smoothstep(0.18, 0.62, abs(y)));
  dye = mix(dye, c1, 0.5 * crease);
  return vec4(inked(dye, body), fill(body));
}`,
});

/** A round burr seed pod ringed with tapered spines that curve over into small rounded hooks. */
export const burrPod = defineShape({
  name: 'burr-pod',
  about: 'A lumpy oval burr pod ringed with short curved spines that end in rounded hooks.',
  params: { hooks: 12, curl: 0.72, phase: 0, bristle: 1, rot: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ca = cos(p_rot);
  float sa = sin(p_rot);
  vec2 q = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  float r = length(q);
  float a = atan(q.y, q.x);
  float n = max(p_hooks, 5.0);
  float turn = a / 6.28318530718 * n;
  float cell = floor(turn + 0.5);
  float frac = turn - cell;
  float spacing = 6.28318530718 / n;
  float off = frac * spacing;
  float bodyR = 0.56 + 0.026 * sin(5.0 * a + p_phase) + 0.016 * sin(9.0 * a - 0.6 * p_phase);
  float dBody = r - bodyR;
  float id = mod(cell, 53.0) + 11.0;
  float h1 = hash21(vec2(id, 3.0 + 17.0 * SEED));
  float h2 = hash21(vec2(id + 23.0, 9.0 + 29.0 * SEED));
  float len = (0.22 + 0.14 * h1) * p_bristle;
  float rho = r - (bodyR - 0.08);
  float t = clamp(rho / len, 0.0, 1.0);
  float dir = (h2 - 0.5) * 2.0;
  float sp = min(spacing, 0.56);
  float curve = dir * sp * p_curl * (0.70 * t * t * t + 0.32 * t * t);
  float lat = (off - curve) * max(r, 0.14);
  float halfW = (0.058 + 0.022 * h1) * (1.0 - 0.62 * t * t);
  float dHook = max(abs(lat) - halfW, max(-rho, rho - len));
  float dTip = length(vec2(lat, rho - len)) - (0.044 + 0.014 * h1);
  dHook = min(dHook, dTip);
  float rr = clamp(r / bodyR, 0.0, 1.0);
  float shade = 0.5 + 0.5 * sin(6.0 * a + 4.5 * r + p_phase + 1.2 * sin(7.0 * r));
  vec3 podCol = mix(c1, c0, 0.18 + 0.60 * rr + 0.14 * rr * shade);
  podCol = mix(podCol, c2, 0.42 * smoothstep(0.55, 0.95, shade) * smoothstep(0.15, 0.6, rr));
  float lit = max(0.0, dot(normalize(q + vec2(0.0001)), vec2(-0.6, 0.8)));
  podCol = mix(podCol, c2, 0.26 * lit * smoothstep(0.1, 0.8, rr));
  podCol *= 0.86 + 0.14 * sin(31.0 * a + 2.0) * sin(19.0 * r + p_phase);
  vec3 hookCol = mix(c2, c0, 0.25 + 0.55 * t);
  hookCol = mix(hookCol, c1, 0.3 * (1.0 - t));
  hookCol = mix(hookCol, c2, 0.5 * smoothstep(len * 0.72, len, rho));
  float bodyCover = fill(dBody);
  float hookCover = fill(dHook);
  vec3 col = mix(inked(podCol, dBody), hookCol, hookCover);
  return vec4(col, max(bodyCover, hookCover));
}`,
});
