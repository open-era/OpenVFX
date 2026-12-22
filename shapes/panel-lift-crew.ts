import { defineShape } from '../core/define.ts';

// The crew is drawn in one quad laid across the wall face: convert uv into world-sized units (one uv.y unit
// equals the quad's half-height in world units) so every worker keeps its proportions while the wall width changes.
export const crewFigure = defineShape({
  name: 'panel-lift-crew',
  about: 'A row of hard-hat workers in pairs, crouching and straightening up as they heave a panel.',
  params: {
    halfW: 2.4, halfH: 0.86, workerH: 1.48, panelW: 1.42, count: 3,
    liftDur: 0.7, start0: 0.06, stagger: 0.22, dur: 2.1, phase: 0.5,
  },
  glsl: `float crewSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float crewBox(vec2 p, vec2 c, vec2 hs, float r) {
  vec2 d = abs(p - c) - hs + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float r = 1.0 / max(p_halfH, 1e-4);
  float wx = uv.x * p_halfW * r;
  float wy = uv.y + 1.0;
  float n = max(1.0, p_count);
  float pitch = p_panelW * r * 0.5;
  float ji = clamp(floor(wx / pitch + n), 0.0, 2.0 * n - 1.0);
  float bay = floor(ji * 0.5);
  float workerX = (ji - (n - 0.5)) * pitch;
  float t = U * p_dur - (p_start0 + bay * p_stagger);
  float e = clamp(t / p_liftDur, 0.0, 1.0);
  float base = e * e * (3.0 - 2.0 * e);
  float after = clamp((t - p_liftDur) / 0.24, 0.0, 1.0);
  float heave = clamp(base + 0.07 * sin(after * 3.14159265) * (1.0 - after), 0.0, 1.0);
  vec2 q = vec2(wx - workerX, wy);
  float var = hash21(vec2(ji + 1.3, p_phase * 37.0 + 2.0));
  float H = p_workerH * r * (0.95 + 0.10 * var);
  float hipY = mix(0.32, 0.44, heave) * H;
  float shY = mix(0.50, 0.67, heave) * H;
  float headY = shY + 0.115 * H;
  float handY = mix(0.62, 1.0, heave) * H;
  float hipX = 0.078 * H;
  float footX = 0.122 * H;
  float shX = 0.122 * H;
  float sway = (var - 0.5) * 0.036 * H;
  float legL = crewSeg(q, vec2(-hipX, hipY), vec2(-footX, 0.075 * H)) - 0.058 * H;
  float legR = crewSeg(q, vec2(hipX, hipY), vec2(footX, 0.075 * H)) - 0.058 * H;
  float bootL = crewBox(q, vec2(-footX - 0.018 * H, 0.045 * H), vec2(0.082 * H, 0.045 * H), 0.026 * H);
  float bootR = crewBox(q, vec2(footX + 0.018 * H, 0.045 * H), vec2(0.082 * H, 0.045 * H), 0.026 * H);
  float trousers = min(min(legL, legR), min(bootL, bootR));
  float chestY = mix(hipY, shY, 0.68);
  float torso = min(crewSeg(q, vec2(0.0, hipY), vec2(0.0, shY)) - 0.122 * H,
    crewBox(q, vec2(0.0, chestY), vec2(0.142 * H, 0.098 * H), 0.064 * H));
  float neck = crewSeg(q, vec2(0.0, shY), vec2(0.0, headY - 0.03 * H)) - 0.044 * H;
  float head = length(q - vec2(0.0, headY)) - 0.07 * H;
  float dome = max(length(q - vec2(0.0, headY + 0.024 * H)) - 0.108 * H, (headY + 0.024 * H) - q.y);
  float brim = crewBox(q, vec2(0.0, headY + 0.032 * H), vec2(0.15 * H, 0.016 * H), 0.012 * H);
  vec2 elL = vec2(-0.172 * H, shY + mix(0.07, 0.15, heave) * H);
  vec2 elR = vec2(0.172 * H, shY + mix(0.07, 0.15, heave) * H);
  vec2 hdL = vec2(-0.14 * H + sway, handY);
  vec2 hdR = vec2(0.14 * H + sway, handY);
  float armL = min(crewSeg(q, vec2(-shX, shY), elL), crewSeg(q, elL, hdL)) - 0.036 * H;
  float armR = min(crewSeg(q, vec2(shX, shY), elR), crewSeg(q, elR, hdR)) - 0.036 * H;
  float arms = min(armL, armR);
  float gloves = min(length(q - hdL), length(q - hdR)) - 0.048 * H;
  vec3 col = c0 * 0.55;
  float best = trousers;
  if (torso < best) { col = c0; best = torso; }
  if (arms < best) { col = c0 * 0.9; best = arms; }
  if (neck < best) { col = mix(c0, c2, 0.45); best = neck; }
  if (head < best) { col = mix(c0, c2, 0.45); best = head; }
  if (gloves < best) { col = c2; best = gloves; }
  if (dome < best) { col = c1; best = dome; }
  if (brim < best) { col = c1; best = brim; }
  float stripe = step(abs(q.y - chestY - 0.008 * H), 0.017 * H) * step(torso, 0.0);
  col = mix(col, c2, stripe);
  float dAll = min(min(trousers, torso), min(neck, head));
  dAll = min(dAll, min(arms, min(gloves, min(dome, brim))));
  return vec4(inked(col, dAll * 2.4), fillw(dAll, 0.75));
}`,
});

// Bright glints on the two top and two bottom corners of each bay as its panel seats.
export const lockGlints = defineShape({
  name: 'panel-lock-glints',
  about: 'Four-point glint stars popping on the corners of each panel slot as a panel locks in.',
  params: {
    halfW: 2.6, halfH: 1.5, midY: 1.4, panelW: 1.4, count: 3,
    liftDur: 0.7, start0: 0.06, stagger: 0.22, dur: 2.1, lift: 0.42,
    panelH: 1.55, glint: 0.24, life: 0.34,
  },
  glsl: `float lockStar(vec2 p, float sz) {
  float d = length(p);
  float a = atan(p.y, p.x);
  float ray = 0.26 + 0.74 * pow(abs(cos(2.0 * a)), 4.0);
  return d - sz * ray;
}
vec4 shape(vec2 uv) {
  float r = 1.0 / max(p_halfH, 1e-4);
  float wx = uv.x * p_halfW * r;
  float wy = p_midY * r + uv.y;
  float n = max(1.0, p_count);
  float w = p_panelW * r;
  float fi = clamp(floor(wx / w + n * 0.5), 0.0, n - 1.0);
  float cx = (fi - (n - 1.0) * 0.5) * w;
  float lockT = p_start0 + fi * p_stagger + p_liftDur + 0.02;
  float raw = U * p_dur - lockT;
  float q = clamp(raw / max(p_life, 0.02), 0.0, 1.0);
  float live = smoothstep(0.0, 0.035, raw) * (1.0 - smoothstep(p_life * 0.72, p_life, raw));
  float sz = p_glint * r * (0.55 + 0.9 * q) * (1.0 - 0.55 * q);
  float topY = (p_lift + p_panelH) * r;
  float botY = p_lift * r;
  float hx = w * 0.5;
  float d = min(min(lockStar(vec2(wx, wy) - vec2(cx - hx, topY), sz), lockStar(vec2(wx, wy) - vec2(cx + hx, topY), sz)),
    min(lockStar(vec2(wx, wy) - vec2(cx - hx, botY), sz * 0.7), lockStar(vec2(wx, wy) - vec2(cx + hx, botY), sz * 0.7)));
  float g = live * (1.0 - q) * (1.0 - q);
  vec3 col = mix(c1, c0, clamp(0.35 + g, 0.0, 1.0));
  col = mix(col, c2, clamp(1.0 - q * 2.0, 0.0, 1.0) * 0.35);
  return vec4(inked(col * (0.7 + 0.5 * g), d * 3.0), fillw(d, 0.14) * g);
}`,
});

// A dusty pool on the floor under the frame and crew, kept as a soft-edged oval so flat themes get a clean mark.
export const floorScuff = defineShape({
  name: 'panel-lift-floor',
  about: 'A dusty oval scuff pool with a soft rim and a denser core for the work area on the floor.',
  params: { core: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.9;
  vec3 col = mix(c0 * 0.3, mix(c0, c1, 0.25) * 0.5, smoothstep(p_core, 0.95, r));
  float a = max(fillw(d, 0.85), EDGE * 0.25 * halo(max(d, 0.0), 0.16));
  return vec4(inked(col, d), a);
}`,
});
