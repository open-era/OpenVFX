// Shapes for the hanging chain loop: the loop of interlocking forged links with a light pulse
// chasing around it, the ceiling eyelet and plate it hangs on, and the soft glow under the
// loop's low point.
import { defineShape } from '../core/define.ts';

/** Length of one closed loop of chain in the base uv units the shader works in. */
const LOOP_MATH = `float loopLen() {
  float invR = 1.0 / max(p_box, 1e-4);
  float top = p_top * invR;
  float spread = p_spread * invR;
  float depth = p_depth * invR;
  float dx = max(spread - top, 1e-4);
  float dy = max(depth - spread - top, 1e-4);
  return 3.14159265 * top + 2.0 * sqrt(dx * dx + dy * dy) + 3.14159265 * spread;
}

/** Point on the closed loop at arc length sp (wraps around the loop). */
vec2 loopPos(float sp) {
  float invR = 1.0 / max(p_box, 1e-4);
  float top = p_top * invR;
  float spread = p_spread * invR;
  float depth = p_depth * invR;
  float dx = max(spread - top, 1e-4);
  float dy = max(depth - spread - top, 1e-4);
  float ltop = 3.14159265 * top;
  float lside = sqrt(dx * dx + dy * dy);
  float lbot = 3.14159265 * spread;
  float ss = mod(sp, ltop + 2.0 * lside + lbot);
  if (ss < ltop) {
    float th = ss / max(top, 1e-4);
    return vec2(-top * cos(th), -top + top * sin(th));
  }
  ss -= ltop;
  if (ss < lside) {
    float t = ss / max(lside, 1e-4);
    return vec2(top + dx * t, -top - dy * t);
  }
  ss -= lside;
  if (ss < lbot) {
    float th = ss / max(spread, 1e-4);
    return vec2(spread * cos(th), -(depth - spread) - spread * sin(th));
  }
  ss -= lbot;
  float t = clamp(ss / max(lside, 1e-4), 0.0, 1.0);
  return vec2(-spread + dx * t, -(depth - spread) + dy * t);
}

/** Local coordinates (along, across, signed distance, parity) of the link centred at arc length idx * pitch. */
vec4 linkInfo(float idx, vec2 q, float pitch) {
  float invR = 1.0 / max(p_box, 1e-4);
  float wire = p_width * invR;
  float sC = idx * pitch;
  vec2 pc = loopPos(sC);
  vec2 tc = loopPos(sC + 0.03 * pitch) - loopPos(sC - 0.03 * pitch);
  tc = tc / max(length(tc), 1e-5);
  vec2 nc = vec2(-tc.y, tc.x);
  vec2 off = q - pc;
  float a = dot(off, tc);
  float b = dot(off, nc);
  float par = mod(mod(idx, 2.0) + 2.0, 2.0);
  float ro = max(0.33 * pitch, 1.5 * wire);
  float hlo = max(0.52 * pitch - ro, 0.01 * pitch);
  float d;
  if (par < 0.5) {
    float dO = length(vec2(max(abs(a) - hlo, 0.0), b)) - ro;
    float inner = max(ro - wire, 0.12 * ro);
    float dI = length(vec2(max(abs(a) - hlo, 0.0), b)) - inner;
    d = max(dO, -dI);
  } else {
    float rb = max(0.9 * wire, 0.10 * pitch);
    float hlb = max(0.52 * pitch - rb, 0.01 * pitch);
    d = length(vec2(max(abs(a) - hlb, 0.0), b)) - rb;
  }
  return vec4(a, b, d, par);
}`;

export const chainLoop = defineShape({
  name: 'hanging-chain-loop',
  about: 'A closed loop of interlocking forged chain links hanging from a hook, with a light pulse chasing around it.',
  params: {
    spread: 0.52,
    depth: 2.0,
    top: 0.22,
    width: 0.07,
    links: 12,
    phase: 0,
    sheen: 1,
    box: 1.3,
    cy: -1.15,
  },
  glsl: `${LOOP_MATH}
vec4 shape(vec2 uv) {
  float box = max(p_box, 1e-4);
  float invR = 1.0 / box;
  float scl = max(SIZE.x / box, 1e-4);
  vec2 q = vec2(uv.x, uv.y + (p_cy * invR) / scl);
  float spread = p_spread * invR;
  float depth = p_depth * invR;
  float top = p_top * invR;
  float wire = p_width * invR;
  float dx = max(spread - top, 1e-4);
  float dy = max(depth - spread - top, 1e-4);
  float ltop = 3.14159265 * top;
  float lside = sqrt(dx * dx + dy * dy);
  float lbot = 3.14159265 * spread;
  float ltot = ltop + 2.0 * lside + lbot;

  float bestD = 1e9;
  float bestS = 0.0;

  // Top bend over the hook.
  {
    vec2 c = vec2(0.0, -top);
    vec2 v = q - c;
    float rv = length(v);
    float th;
    if (v.y < 0.0) th = v.x <= 0.0 ? 0.0 : 3.14159265;
    else if (rv < 1e-5) th = 1.5707963;
    else th = clamp(atan(v.y, -v.x), 0.0, 3.14159265);
    vec2 pt = vec2(-top * cos(th), -top + top * sin(th));
    float d = length(q - pt);
    if (d < bestD) { bestD = d; bestS = top * th; }
  }
  // Straight strand down the right side.
  {
    vec2 a0 = vec2(top, -top);
    float t = clamp(dot(q - a0, vec2(dx, -dy)) / max(lside * lside, 1e-8), 0.0, 1.0);
    vec2 pt = a0 + vec2(dx, -dy) * t;
    float d = length(q - pt);
    if (d < bestD) { bestD = d; bestS = ltop + t * lside; }
  }
  // Rounded bottom bend.
  {
    vec2 c = vec2(0.0, -(depth - spread));
    vec2 w = q - c;
    float rw = length(w);
    float th;
    if (w.y > 0.0) th = w.x >= 0.0 ? 0.0 : 3.14159265;
    else if (rw < 1e-5) th = 1.5707963;
    else th = clamp(atan(-w.y, w.x), 0.0, 3.14159265);
    vec2 pt = c + vec2(spread * cos(th), -spread * sin(th));
    float d = length(q - pt);
    if (d < bestD) { bestD = d; bestS = ltop + lside + spread * th; }
  }
  // Straight strand up the left side.
  {
    vec2 a0 = vec2(-spread, -(depth - spread));
    float t = clamp(dot(q - a0, vec2(dx, dy)) / max(lside * lside, 1e-8), 0.0, 1.0);
    vec2 pt = a0 + vec2(dx, dy) * t;
    float d = length(q - pt);
    if (d < bestD) { bestD = d; bestS = ltop + lside + lbot + t * lside; }
  }

  float pitch = ltot / max(p_links, 4.0);
  float s = mod(bestS, ltot);
  float base = floor(s / pitch + 0.5);
  float aOff = mod(s + 0.5 * pitch, pitch) - 0.5 * pitch;
  vec4 near = linkInfo(base, q, pitch);
  vec4 other = linkInfo(base + (aOff >= 0.0 ? 1.0 : -1.0), q, pitch);
  vec4 pick = other.z < near.z ? other : near;
  float a = pick.x;
  float b = pick.y;
  float dBase = pick.z;
  float par = pick.w;
  float wireS = max(wire, 1e-4);

  // Shade each link across its wire: outer flank lit, inner flank in shade.
  float ro = max(0.33 * pitch, 1.5 * wire);
  float rb = max(0.9 * wire, 0.10 * pitch);
  float halfW = par < 0.5 ? ro : rb;
  float lit = clamp(0.5 + 0.5 * b / max(halfW, 1e-4), 0.0, 1.0);

  // Light pulse chasing around the loop.
  float t = s / max(ltot, 1e-4);
  float dphi = fract(t - p_phase + 0.5) - 0.5;
  float band = exp(-dphi * dphi / 0.0032);
  float wide = exp(-dphi * dphi / 0.03);
  float wave = p_sheen * (1.0 * band + 0.38 * wide);

  float rnd = hash21(vec2(base, 3.0 + 31.0 * PLAY));
  vec3 body;
  if (par < 0.5) {
    body = mix(c1, c0, lit);
    body = mix(body, c2, clamp(wave, 0.0, 0.92));
  } else {
    body = mix(c1, c2, smoothstep(0.58, 0.96, lit));
    body = mix(body, c0, clamp(wave * 0.85, 0.0, 0.85));
  }
  body *= 0.86 + 0.22 * rnd;

  float cover = fillw(dBase, max(wireS * 1.6, 0.012));
  return vec4(body, cover);
}`,
});

export const chainHook = defineShape({
  name: 'hanging-chain-hook',
  about: 'A round iron eyelet and ceiling plate the chain loop hangs from.',
  thin: '',
  params: {
    width: 0.07,
    cy: 0.1,
    flash: 0.4,
    box: 0.46,
  },
  glsl: `vec4 shape(vec2 uv) {
  float box = max(p_box, 1e-4);
  float invR = 1.0 / box;
  float scl = max(SIZE.x / box, 1e-4);
  vec2 q = vec2(uv.x, uv.y + (p_cy * invR) / scl);
  float wire = p_width * invR;

  // Eyelet ring hanging inside the loop.
  vec2 rc = vec2(0.0, -0.165 * invR);
  float rr = 0.095 * invR;
  float dRing = abs(length(q - rc) - rr) - 0.5 * wire;

  // Stem up to the ceiling plate.
  vec2 a0 = vec2(0.0, -0.055 * invR);
  vec2 a1 = vec2(0.0, 0.34 * invR);
  vec2 pa = q - a0;
  vec2 ba = a1 - a0;
  float hs = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
  float dStem = length(pa - ba * hs) - 0.042 * invR;

  // Horizontal ceiling plate.
  vec2 b0 = vec2(-0.17 * invR, 0.36 * invR);
  vec2 b1 = vec2(0.17 * invR, 0.36 * invR);
  vec2 pb = q - b0;
  vec2 bb = b1 - b0;
  float hp = clamp(dot(pb, bb) / max(dot(bb, bb), 1e-8), 0.0, 1.0);
  float dPlate = length(pb - bb * hp) - 0.052 * invR;

  float d = min(min(dRing, dStem), dPlate);
  float wireS = max(wire, 1e-4);

  float lit = clamp(0.5 + 0.9 * q.y / max(invR, 1e-4), 0.0, 1.0);
  vec3 body = mix(c1, c0, lit);
  body = mix(body, c2, clamp(p_flash, 0.0, 1.0) * (0.35 + 0.65 * lit));
  float cover = fillw(d, max(wireS * 1.6, 0.012));
  return vec4(body, cover);
}`,
});

export const dipGlow = defineShape({
  name: 'hanging-chain-glow',
  about: 'A soft pool of light under the low point of the loop that turns to a crisp solid disc in flat themes.',
  params: {
    radius: 0.76,
    power: 1.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.18, 0.42, EDGE);
  float haloA = pow(clamp(1.0 - r, 0.0, 1.0), p_power);
  float flatR = p_radius * 0.46;
  float discA = fillw(r - flatR, 0.5);
  float a = mix(discA, haloA, soft);
  vec3 softCol = mix(c1, c0, smoothstep(0.0, 1.0, r));
  vec3 flatCol = mix(c1, c0, smoothstep(0.0, flatR, r));
  return vec4(mix(flatCol, softCol, soft), a);
}`,
});
