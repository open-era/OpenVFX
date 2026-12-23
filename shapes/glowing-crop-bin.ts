import { defineShape } from '../core/define.ts';

// A slatted wooden crate, open at the top, lit from inside and from a hot leak at its base.
export const cropBin = defineShape({
  name: 'crop-bin',
  about: 'A tapered wooden crate with plank seams and a rim lip, lit warm from beneath.',
  params: { planks: 5, lit: 1 },
  glsl: `float crateBox(vec2 p, vec2 h) {
  vec2 d = abs(p) - h;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float t = clamp((y + 0.98) / 1.84, 0.0, 1.0);
  float hw = mix(0.76, 0.95, t);
  float nx = x / hw;
  float body = max(max(-0.98 - y, y - 0.76), (abs(nx) - 1.0) * hw);
  float rim = crateBox(vec2(x, y - 0.76), vec2(0.97, 0.10));
  float d = min(body, rim);
  float px = (nx * 0.5 + 0.5) * p_planks;
  float seamX = (0.5 - abs(fract(px) - 0.5)) * 2.0 * hw / p_planks;
  float seams = min(seamX, min(abs(y + 0.74), abs(y - 0.44)));
  float pid = floor(px);
  float tone = hash21(vec2(pid + floor(PLAY * 17.0), 4.3));
  float below = 1.0 - smoothstep(-0.86, 0.62, y);
  float lit = clamp(p_lit, 0.0, 1.6);
  float post = smoothstep(0.84, 0.90, abs(nx)) * 0.55;
  float underRim = (1.0 - smoothstep(0.58, 0.70, y)) * smoothstep(0.40, 0.58, y);
  vec3 wood;
  vec3 rimCol;
  if (EDGE < 0.2) {
    wood = mix(c0, c1, step(0.40 - 0.10 * (lit - 1.0), below + 0.16 * (tone - 0.5)));
    wood = mix(wood, c2, step(0.87 - 0.06 * (lit - 1.0), below));
    wood = mix(wood, c0, step(0.86, abs(nx)) * 0.75 + step(0.42, underRim) * 0.45);
    vec3 seamCol = mix(INK, c2, step(0.58, below));
    wood = mix(wood, seamCol, stroke(seams, 0.030));
    rimCol = mix(c1, c2, step(0.80, y) * step(0.55, lit));
    rimCol = mix(rimCol, c0, step(y, 0.72) * 0.6);
  } else {
    wood = mix(c0, c1, clamp(0.10 + 0.80 * below + 0.30 * (tone - 0.5), 0.0, 1.0));
    wood = mix(wood, c0, post * 0.7 + underRim * 0.45);
    vec3 seamCol = mix(c0, c2, clamp(smoothstep(-0.55, 0.30, y) * lit * 0.95, 0.0, 1.0));
    wood = mix(wood, seamCol, stroke(seams, 0.026));
    wood = mix(wood, c2, (1.0 - smoothstep(-0.97, -0.70, y)) * 0.80 * clamp(lit, 0.0, 1.0));
    rimCol = mix(c1, c2, clamp(0.28 + 0.48 * lit + 0.28 * smoothstep(0.72, 0.86, y), 0.0, 1.0));
    rimCol = mix(rimCol, c0, (1.0 - smoothstep(0.68, 0.78, y)) * 0.55);
  }
  vec3 col = mix(wood, rimCol, fillw(rim, 0.18));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

// A mound of gourds and wheat ears overflowing the crate mouth, every underside catching the glow.
export const cropHeap = defineShape({
  name: 'crop-heap',
  about: 'A heap of round produce and upright wheat ears lit from beneath with hot undersides.',
  params: { heat: 1, phase: 0, sway: 0.5 },
  glsl: `float threshSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float inside(float d, float w) {
  return clamp(1.0 + d / w, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.02, d));
}
vec4 shape(vec2 uv) {
  float t = p_phase;
  float lit = clamp(p_heat, 0.0, 2.0);
  vec2 mq = (uv - vec2(0.0, -0.60)) / vec2(0.80, 0.36);
  float d = (length(mq) - 1.0) * 0.36;
  float tone = 0.45;
  float hot = 0.0;
  float inner = 0.0;
  vec2 nearP = vec2(0.0);
  float nearR = 1.0;
  float nearOn = 0.0;
  // five round gourds along the crest, two with a short stem
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float u = fi / 4.0;
    float cx = mix(-0.56, 0.56, u) + 0.035 * sin(fi * 2.1 + PLAY * 6.3);
    float cy = -0.11 + 0.20 * sin(3.14159265 * u) + 0.03 * cos(fi * 1.7 + PLAY * 4.1);
    float r = 0.285 + 0.040 * sin(fi * 1.3 + 1.0 + PLAY * 2.0);
    vec2 gp = uv - vec2(cx, cy);
    float dl = length(gp * vec2(1.0, 1.05)) / 1.05 - r;
    float under = clamp(-gp.y / r * 1.25, 0.0, 1.0);
    hot = max(hot, inside(dl, 0.115) * under);
    float lt = 0.25 + 0.50 * hash21(vec2(fi + 1.0 + floor(PLAY * 13.0), 5.7));
    float bodyD = dl;
    if (fi == 1.0 || fi == 3.0) {
      vec2 sa = vec2(cx, cy + r * 0.90);
      vec2 sb = vec2(cx + 0.05 * sin(fi + PLAY * 5.0), cy + r + 0.13);
      float ds = threshSeg(uv, sa, sb) - 0.030;
      if (ds < dl) { dl = ds; lt = 0.08; }
    }
    inner = max(inner, stroke(abs(dl), 0.020));
    if (dl < d) {
      d = dl;
      tone = lt;
      nearP = gp;
      nearR = r;
      nearOn = bodyD <= dl + 1e-4 ? 1.0 : 0.0;
    }
  }
  // six wheat stalks with plump grain ears and awns fanning through the gaps
  float stalkR = max(0.038, PIXEL * 0.55);
  float headR = max(0.112, PIXEL * 0.9);
  for (int j = 0; j < 6; j++) {
    float fj = float(j);
    float u = (fj + 0.5) / 6.0;
    vec2 b = vec2(mix(-0.54, 0.54, u) + 0.05 * sin(fj * 2.7 + PLAY * 3.1), -0.52);
    vec2 tip = vec2(mix(-0.70, 0.70, u) + 0.14 * sin(fj * 2.2 + 0.7 + PLAY * 5.0),
      0.40 + 0.22 * sin(3.14159265 * u + 0.35) + 0.05 * sin(fj * 1.8 + PLAY * 2.0));
    tip.x += 0.075 * p_sway * sin(t + fj * 1.4 + u * 2.2);
    vec2 dir = normalize(tip - b);
    vec2 hb = mix(b, tip, 0.60);
    vec2 hm = mix(hb, tip, 0.55);
    float stalk = threshSeg(uv, b, hb) - stalkR;
    float ear = min(threshSeg(uv, hb, hm) - headR, threshSeg(uv, hm, tip) - headR * 0.68);
    float awnL = threshSeg(uv, tip, tip + vec2(dir.x * 0.6 - 0.35, dir.y * 0.75) * 0.17) - max(0.016, PIXEL * 0.5);
    float awnR = threshSeg(uv, tip, tip + vec2(dir.x * 0.6 + 0.35, dir.y * 0.75) * 0.17) - max(0.016, PIXEL * 0.5);
    float grainy = min(min(stalk, ear), min(awnL, awnR));
    float earZone = smoothstep(hb.y, tip.y, uv.y);
    hot = max(hot, inside(ear, 0.10) * (0.82 - 0.34 * earZone));
    hot = max(hot, inside(stalk, 0.06) * 0.30);
    if (grainy < d) {
      d = grainy;
      tone = 0.80 + 0.15 * hash21(vec2(fj + 7.0 + floor(PLAY * 7.0), 2.3));
      nearOn = 0.0;
    }
  }
  hot = clamp(hot * (0.60 + 0.40 * lit), 0.0, 1.0);
  float rib = 0.0;
  if (nearOn > 0.5) {
    float ribD = min(abs(nearP.x - 0.42 * nearR), abs(nearP.x + 0.42 * nearR));
    rib = stroke(ribD, 0.024) * step(abs(nearP.y), nearR * 0.86);
  }
  vec3 col;
  if (EDGE < 0.2) {
    float gourd = step(0.48, tone) * step(tone, 0.78);
    col = mix(c0, c1, gourd);
    col = mix(col, c2, step(0.78, tone));
    col = mix(col, c0, step(tone, 0.12));
    col = mix(col, c2, step(0.50 - 0.08 * (lit - 1.0), hot));
    col = mix(col, INK, rib * 0.55);
    col = mix(col, INK, inner * step(d, 0.0));
  } else {
    col = mix(c0, c1, clamp(0.16 + 0.84 * smoothstep(-0.55, 0.55, uv.y) + 0.34 * (tone - 0.5), 0.0, 1.0));
    col = mix(col, c1, rib * 0.45);
    col = mix(col, c2, clamp(hot * 0.95 + smoothstep(0.78, 0.86, tone) * 0.72, 0.0, 1.0));
  }
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

// The warm light escaping upward between the crops: a fan of bending shafts over a hot mouth.
export const upGlow = defineShape({
  name: 'up-glow',
  about: 'Shafts of light fanning upward from a bin mouth, with a bright bloom at the base.',
  params: { heat: 1, phase: 0, rays: 5, sway: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 1.0) * 0.5;
  float t = p_phase;
  float fan = 0.30 + 0.70 * pow(y, 0.85);
  float x = uv.x / fan;
  float bend = p_sway * (0.17 * sin(t + y * 3.2) + 0.08 * sin(2.0 * t - y * 4.7 + 0.8) + 0.05 * sin(3.0 * t + 1.3)) * (0.2 + 0.8 * y);
  float s = x - bend;
  float a = s * p_rays * 3.14159265;
  float wave = 0.5 + 0.5 * cos(a + 0.9 * sin(t * 0.8 + y * 3.2 + s * 1.2));
  float shaft = pow(wave, 1.65);
  float side = 1.0 - smoothstep(0.66, 0.96, abs(s));
  float mouth = exp(-8.0 * (uv.x * uv.x * 1.5 + (y - 0.02) * (y - 0.02) * 8.0));
  float frame = smoothstep(-0.98, -0.78, uv.y) * (1.0 - smoothstep(0.88, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.92, 1.0, uv.y));
  if (EDGE < 0.2) {
    float sF = (shaft * side * (1.0 - smoothstep(0.62, 0.96, y)) + 0.8 * mouth) * p_heat * frame;
    float dOuter = 0.10 - sF;
    float dMid = 0.26 - sF;
    float dCore = 0.60 - sF;
    float cov = fillw(dOuter, 0.3);
    vec3 col = mix(c2, c1, fillw(dMid, 0.26));
    col = mix(col, c0, fillw(dCore, 0.22));
    return vec4(inked(col, dOuter), cov);
  }
  float rise = (1.0 - smoothstep(0.72, 1.0, y)) * exp(-0.90 * y);
  float glow = (shaft * side * rise + 0.90 * mouth) * p_heat * frame;
  vec3 col = mix(c1, c0, smoothstep(0.22, 0.90, glow));
  col = mix(col, c2, 0.55 * (1.0 - smoothstep(0.0, 0.35, glow)) * smoothstep(0.12, 0.62, y));
  float alpha = clamp(1.0 - exp(-2.1 * glow), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

// Light leaking out across the floor from underneath the crate, streaked like glow through slats.
export const underSpill = defineShape({
  name: 'under-spill',
  about: 'A flat pool of light with radial streaks, brightest under the middle and leaking outward.',
  params: { heat: 1, phase: 0, streaks: 7, sway: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 1.32));
  float ang = atan(uv.y, uv.x);
  float t = p_phase;
  float ray = 0.5 + 0.5 * cos(ang * p_streaks + 1.7 * sin(t + ang * 2.0) + 0.7 * sin(ang * 3.0 - t * 0.6));
  if (EDGE < 0.2) {
    float edge = (0.40 + 0.32 * ray * (0.45 + 0.55 * p_sway)) * (0.68 + 0.32 * p_heat);
    float dOuter = r - edge;
    float dMid = r - edge * 0.42;
    float dCore = r - edge * (0.18 + 0.06 * p_heat);
    float a = fillw(dOuter, 0.38);
    vec3 col = mix(c0, c1, fillw(dMid, 0.32));
    col = mix(col, c2, fillw(dCore, 0.26));
    return vec4(inked(col, dOuter), a);
  }
  float base = 0.82 + 0.14 * p_sway;
  float fall = clamp(1.0 - r / base, 0.0, 1.0);
  float glow = pow(fall, 1.4) * (0.50 + 0.50 * ray) * p_heat;
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.50, glow));
  col = mix(col, c2, smoothstep(0.52, 0.90, glow));
  float alpha = clamp(1.0 - exp(-2.5 * glow), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});
