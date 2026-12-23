import { defineShape } from '../core/define.ts';

// A hanging spur gear with one heavy striker lug on its rim. `turn` is the world angle of the lug, so it swings
// clockwise through angle 0 and meets the bell hanging to its right. `phase` turns only the teeth against the lug.
export const hangingCog = defineShape({
  name: 'hanging-cog',
  about: 'A five-spoked machine cog with a bright striker lug set in its toothed rim.',
  params: { turn: 0, teeth: 12, phase: 0, spoke: 0.075, hub: 0.26, bore: 0.11, lit: 0, shine: 0.7 },
  glsl: `float cogSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float n = max(6.0, floor(p_teeth + 0.5));
  float pitch = 6.2831853 / n;
  float tl = mod(a - p_turn - p_phase + 0.5 * pitch, pitch) - 0.5 * pitch;
  float rr = clamp((r - 0.66) / 0.18, 0.0, 1.0);
  float hw = pitch * (0.34 - 0.18 * rr);
  float tooth = max(r - 0.84, (abs(tl) - hw) * 0.74);
  float dOuter = min(r - 0.66, tooth);
  float spitch = 1.2566371;
  float ss = mod(a - p_turn, spitch) - 0.5 * spitch;
  float bar = abs(r * sin(ss)) - p_spoke;
  float rimInner = 0.545;
  float dHole = max(max(p_hub - r, r - rimInner), -bar);
  float dWheel = max(max(dOuter, -dHole), p_bore - r);
  float dl = mod(a - p_turn + 3.1415927, 6.2831853) - 3.1415927;
  vec2 lugQ = vec2(dl * max(r, 0.55), r);
  float dLug = cogSeg(lugQ, vec2(0.0, 0.68), vec2(0.0, 0.86)) - 0.100;
  float d = min(dWheel, dLug);
  float lugMask = 1.0 - smoothstep(-0.006, 0.006, dLug - dWheel);
  float light = 0.5 + 0.5 * cos(a - 2.35);
  float gloss = abs(cos(a - 2.15 + 0.22 * sin(3.0 * p_turn)));
  float sheen = smoothstep(0.74, 0.97, gloss);
  float lit = clamp(p_lit, 0.0, 1.0);
  vec3 metal = mix(c1, c0, 0.26 + 0.50 * light + 0.28 * sheen * (0.25 + 0.75 * p_shine));
  float bevel = smoothstep(-0.048, -0.010, dWheel);
  metal = mix(metal, mix(c1, c2, 0.28 + 0.42 * lit), bevel * 0.50);
  float groove = 1.0 - smoothstep(0.006, 0.016, abs(r - (p_hub + 0.058)));
  metal *= 1.0 - 0.34 * groove;
  float hubMask = 1.0 - smoothstep(p_hub - 0.014, p_hub + 0.014, r);
  metal = mix(metal, mix(c0, c2, 0.22 + 0.50 * lit), hubMask);
  vec3 lugCol = mix(c2, c0, 0.22 * (1.0 - lit));
  lugCol = mix(lugCol, c0, 0.22 * light);
  metal = mix(metal, mix(lugCol, c2, 0.45 * lit), lugMask);
  metal = mix(metal, c2, lit * 0.42 * smoothstep(0.30, 0.92, r));
  return vec4(inked(metal, d * 1.5), fillw(d, 0.15));
}`,
});

// A bell hanging from its crown loop: domed skirt, rolled flared lip, bead and clapper. `lit` warms it when struck.
export const hangingBell = defineShape({
  name: 'hanging-bell',
  about: 'A hanging bell with a crown loop, rolled flared lip, swinging clapper and a glow when struck.',
  params: { lit: 0, flare: 0.5, clap: 0, bloom: 0.6 },
  glsl: `float bellMask(float da, float db) {
  return 1.0 - smoothstep(-0.006, 0.006, da - db);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float ax = abs(p.x);
  float yTop = 0.64;
  float yBot = -0.24;
  float t = clamp((p.y - yBot) / (yTop - yBot), 0.0, 1.0);
  float w = 0.12 + (0.30 + 0.10 * p_flare) * pow(1.0 - t, 0.62);
  float bqx = ax - w;
  float bqy = max(p.y - yTop, yBot - p.y);
  float dBody = length(vec2(max(bqx, 0.0), max(bqy, 0.0))) + min(max(bqx, bqy), 0.0);
  float lipW = 0.12 + 0.30 + 0.10 * p_flare + 0.020;
  float lipY = yBot - 0.020;
  float dLip = length(vec2(max(ax - lipW, 0.0), p.y - lipY)) - 0.050;
  float dCol = length(vec2(max(ax - 0.150, 0.0), p.y - 0.665)) - 0.034;
  float dLoop = abs(length(p - vec2(0.0, 0.780)) - 0.095) - 0.032;
  float cx = p_clap * 0.16;
  vec2 pa = p - vec2(0.0, -0.22);
  vec2 ba = vec2(cx, -0.20);
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float dStem = length(pa - ba * h) - 0.028;
  float dBall = length(p - vec2(cx, -0.50)) - 0.095;
  vec2 mq = vec2(p.x / (lipW * 0.70), (p.y - (lipY - 0.010)) / 0.036);
  float dMouth = (length(mq) - 1.0) * 0.05;
  float dBell = min(min(dBody, dLip), min(dCol, dLoop));
  float dClap = min(dStem, dBall);
  float d = min(dBell, dClap);
  float lit = clamp(p_lit, 0.0, 1.0);
  float side = clamp(p.x / max(w, 0.05), -1.0, 1.0);
  float rim = smoothstep(0.35, 1.0, abs(side));
  float sx = (p.x + 0.15 + 0.05 * lit) / 0.12;
  float spec = exp(-sx * sx) * smoothstep(yBot, yBot + 0.26, p.y) * (1.0 - smoothstep(yTop - 0.28, yTop, p.y));
  float band = 0.5 + 0.5 * sin(p.y * 7.5 + 0.7);
  float lower = 1.0 - smoothstep(yBot, yBot + 0.32, p.y);
  vec3 body = mix(c0, c1, 0.12 + 0.56 * rim + 0.10 * band + 0.20 * lower);
  body = mix(body, c2, 0.22 * spec + 0.20 * spec * lit + 0.44 * lit * (0.42 + 0.58 * spec));
  float waist = 1.0 - smoothstep(0.010, 0.026, abs(p.y - (yBot + 0.30)));
  body = mix(body, mix(c1, c2, 0.22 + 0.30 * lit), 0.45 * waist);
  float crown = 1.0 - smoothstep(0.0, 0.06, abs(p.y - (yTop - 0.07)));
  body = mix(body, mix(c0, c2, 0.35 + 0.35 * lit), 0.32 * crown);
  vec3 lipCol = mix(mix(c0, c1, 0.12), c2, 0.22 + 0.36 * lit);
  vec3 mouthCol = mix(c1, c0, 0.06);
  vec3 colCol = mix(c0, c1, 0.25);
  vec3 loopCol = mix(c1, c0, 0.52 + 0.30 * (1.0 - smoothstep(-0.026, -0.008, abs(dLoop))));
  vec3 clapCol = mix(c1, c0, 0.42 + 0.28 * lit);
  float mouthCov = fillw(dMouth, 0.22);
  float lipMask = bellMask(dLip, dBody);
  float colMask = bellMask(dCol, min(dBody, dLip));
  float loopMask = bellMask(dLoop, min(dBody, min(dLip, dCol)));
  float clapMask = bellMask(dClap, dBell);
  vec3 mainCol = mix(body, lipCol, lipMask);
  mainCol = mix(mainCol, mouthCol, 0.88 * mouthCov * lipMask);
  mainCol = inked(mainCol, min(dBody, dLip) * 1.4);
  vec3 col = mix(mainCol, colCol, colMask);
  col = mix(col, loopCol, loopMask);
  col = mix(col, clapCol, clapMask);
  float cov = max(fillw(min(dBody, dLip), 0.18), max(fillw(min(dCol, dLoop), 0.10), fillw(dClap, 0.10)));
  float haze = EDGE * p_bloom * (0.08 + 0.92 * lit) * halo(max(d, 0.0), 0.08 + 0.025 * lit);
  float alpha = max(cov, haze);
  vec3 outCol = mix(mix(c0, c2, 0.48 * lit), col, clamp(cov / max(alpha, 0.001), 0.0, 1.0));
  return vec4(outCol, alpha);
}`,
});

// The sound made by a struck bell: a bright front ring with two thinner rings trailing behind it.
export const chimeWave = defineShape({
  name: 'chime-wave',
  about: 'Three concentric sound rings spreading from a struck bell, with the impact star at their centre.',
  params: { radius: 0.6, width: 0.09, echo: 0.16, bloom: 0.8, flash: 0, spikes: 6 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float r0 = p_radius;
  float w0 = max(p_width * 0.5, 0.002);
  float r1 = max(r0 - p_echo, 0.08);
  float w1 = w0 * 0.62;
  float r2 = max(r0 - 1.85 * p_echo, 0.04);
  float w2 = w0 * 0.40;
  float l0 = abs(r - r0);
  float l1 = abs(r - r1);
  float l2 = abs(r - r2);
  float a0 = stroke(l0, w0);
  float a1 = stroke(l1, w1);
  float a2 = stroke(l2, w2);
  float d0 = l0 - w0;
  float d = min(min(d0, l1 - w1), l2 - w2);
  float haze = EDGE * p_bloom * 0.55 * halo(max(d0, 0.0), w0 * 3.0 + 0.05);
  float a = max(max(a0, max(a1 * 0.74, a2 * 0.48)), haze);
  float across = clamp((r - (r0 - w0)) / max(2.0 * w0, 0.001), 0.0, 1.0);
  vec3 wave = mix(c0, c2, 1.0 - abs(across - 0.5) * 1.4);
  wave = mix(wave, c1, a1 * 0.68);
  wave = mix(wave, c1, a2 * 0.52);
  float inkD = d * max(1.0, 0.11 / max(p_width, 0.01));
  vec3 baseCol = mix(c1, inked(wave, inkD), clamp(max(a0, max(a1, a2)) / max(a, 0.001), 0.0, 1.0));
  float sector = 6.2831853 / max(2.0, floor(p_spikes + 0.5));
  float ang = atan(uv.y, uv.x) + 0.35;
  float cell = floor(mod(ang + 0.5 * sector, 6.2831853) / sector);
  float s = abs(mod(ang + 0.5 * sector, sector) - 0.5 * sector) / (0.5 * sector);
  float jitter = 0.72 + 0.28 * hash21(vec2(cell, 7.0));
  float reach = max(p_flash, 0.0) * 0.78 * jitter;
  float edge = reach * mix(0.20, 1.0, pow(1.0 - s, 1.7));
  float dStar = r - edge;
  float dCore = r - reach * 0.34;
  float starCov = max(fillw(dStar, 0.25), fillw(dCore, 0.22)) * smoothstep(0.02, 0.08, p_flash);
  vec3 starCol = mix(c2, c0, 0.20 + 0.65 * (1.0 - clamp(r / max(reach, 0.001), 0.0, 1.0)));
  float outA = max(a, starCov);
  vec3 outCol = mix(baseCol, starCol, clamp(starCov / max(outA, 0.001), 0.0, 1.0));
  return vec4(outCol, outA);
}`,
});

// The overhead beam the cogs and bells hang from: rounded rail, end bosses, bevelled top and a face of rivets.
export const beamRail = defineShape({
  name: 'beam-rail',
  about: 'An overhead rail with rounded end bosses, a bevelled top edge and a row of rivets.',
  params: { shine: 0.7 },
  glsl: `float beamBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float dBar = beamBox(p, vec2(0.84, 0.33), 0.15);
  float dBoss = length(vec2(abs(p.x) - 0.68, p.y)) - 0.30;
  float d = min(dBar, dBoss);
  float top = smoothstep(-0.02, 0.24, p.y);
  vec3 metal = mix(c1, c0, 0.30 + 0.55 * top);
  float lip = smoothstep(0.12, 0.24, p.y) * (1.0 - smoothstep(0.25, 0.33, p.y));
  metal = mix(metal, c2, 0.55 * p_shine * lip);
  metal = mix(metal, c1, 0.38 * (1.0 - smoothstep(-0.33, -0.10, p.y)));
  float bossRing = abs(length(vec2(abs(p.x) - 0.68, p.y)) - 0.185) - 0.024;
  metal = mix(metal, mix(c1, c2, 0.30), (1.0 - smoothstep(0.0, 0.022, bossRing)) * 0.70);
  float rx = mod(p.x + 0.14, 0.28) - 0.14;
  float dr = length(vec2(rx, p.y + 0.02)) - 0.042;
  metal = mix(metal, mix(c2, c0, 0.35), (1.0 - smoothstep(0.0, 0.018, dr)) * 0.75);
  metal = mix(metal, c1, (1.0 - smoothstep(0.0, 0.014, abs(dr) - 0.008)) * 0.35);
  return vec4(inked(metal, d * 1.8), fillw(d, 0.30));
}`,
});
