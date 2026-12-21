// Shapes for the colour-draining flower patch. One quad covers the whole patch and a shared seeded layout lays out
// every blossom, stem, pigment stream and the puddle, so all parts stay aligned across seeds, styles and restyles.
import { defineShape } from '../core/define.ts';

// Shared layout and compositing helpers. Each shape is a self-contained fragment program, so this text is repeated
// in each one. Positions are in effect units; `count`, `spread`, `height` and `bloom` are already scaled by intensity.
const LAYOUT = `float flHash(int i, float salt) { return hash21(vec2(float(i) + 0.5, PLAY * 9.0 + salt)); }
float flF(int i, float count) { return count <= 1.0 ? 0.5 : float(i) / (count - 1.0); }
float flX(int i, float count, float spread) {
  float f = flF(i, count);
  return (f - 0.5) * spread + (flHash(i, 1.0) - 0.5) * 0.18;
}
float flH(int i, float count, float height) { return height * (0.84 + 0.22 * flHash(i, 2.0)); }
float flR(int i, float count, float bloom) { return bloom * (0.88 + 0.2 * flHash(i, 3.0)); }
float flLean(int i, float count) {
  float f = flF(i, count);
  return (flHash(i, 4.0) - 0.5) * 0.36 + (f - 0.5) * 0.16;
}
float flStart(int i, float count) {
  float f = flF(i, count);
  return 0.09 + 0.12 * f + 0.025 * flHash(i, 5.0);
}
float flPhase(int i) { return flHash(i, 6.0) * 6.2831853; }
float flRise(float u) {
  float x = clamp(u / 0.075, 0.0, 1.0);
  return 1.0 - (1.0 - x) * (1.0 - x) * (1.0 - x);
}
float flEnd(float u) { return 1.0 - smoothstep(0.0, 1.0, clamp((u - 0.75) / 0.19, 0.0, 1.0)); }
float flDrain(float u, float start, float span) { return smoothstep(0.0, 1.0, clamp((u - start) / span, 0.0, 1.0)); }
vec4 flOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec3 flFaded(vec3 col, float drain) {
  float lum = dot(col, VFX_LUMA);
  vec3 pale = mix(vec3(lum), c0, 0.10) * 0.92;
  float k = clamp(drain, 0.0, 1.0);
  return mix(col, pale, k) * mix(1.0, 0.88, k);
}
`;

export const drainingStems = defineShape({
  name: 'draining-stems',
  about: 'Every stem and its two leaves in the flower patch, greying as pigment runs down to the soil.',
  params: { count: 5, spread: 2.6, height: 1.85, wilt: 0.65, drainSpan: 0.5, sway: 1, pad: 0.15 },
  glsl: `${LAYOUT}float stemEllipse(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(0.004));
  float k0 = length(q);
  float k1 = length(p / max(r * r, vec2(0.0001)));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}
float stemLine(float y, float lean, float sway) {
  float t = clamp((y + 1.0) * 0.5, 0.0, 1.0);
  return lean * (t * t * (3.0 - 2.0 * t)) + sway * sin(t * 3.14159265) * 0.1;
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float groundY = w.y + SIZE.y - p_pad;
  float count = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float span = max(0.05, p_drainSpan * 0.62);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 7; i += 1) {
    float fi = float(i);
    if (fi < count) {
      float x = flX(i, count, p_spread);
      float h = flH(i, count, p_height);
      float dir = x >= 0.0 ? 1.0 : -1.0;
      float st = flStart(i, count);
      float drain = flDrain(U, st, span);
      float stemDrain = smoothstep(0.0, 1.0, clamp((U - st - span * 0.22) / (span * 0.9), 0.0, 1.0));
      float hh = h * 0.5 * flRise(U) * max(0.0008, flEnd(U));
      if (hh > 0.004) {
        float phase = flPhase(i);
        float lean = flLean(i, count) + dir * 0.34 * p_wilt * drain + p_sway * 0.05 * sin(U * 6.2831853 * 1.4 + phase) * drain;
        float swayQ = p_sway * 0.096 * sin(U * 6.2831853 * 1.5 + phase);
        vec2 q = vec2((w.x - x) / hh, groundY / hh - 1.0);
        float t = clamp((q.y + 1.0) * 0.5, 0.0, 1.0);
        float sx = stemLine(q.y, lean, swayQ);
        float sw = mix(0.14, 0.075, t);
        float dStem = max(max(abs(q.x - sx) - sw, q.y - 1.0), -1.0 - q.y);
        float y1 = -0.48;
        float ax1 = stemLine(y1, lean, swayQ);
        vec2 lp1 = rot2(-0.6) * (q - vec2(ax1 + 0.14, y1 + 0.08));
        float dL1 = stemEllipse(lp1, vec2(0.24, 0.13));
        float y2 = 0.12;
        float ax2 = stemLine(y2, lean, swayQ);
        vec2 lp2 = rot2(0.6) * (q - vec2(ax2 - 0.14, y2 + 0.08));
        float dL2 = stemEllipse(lp2, vec2(0.24, 0.13));
        float dLeaf = max(max(min(dL1, dL2), q.y - 1.0), -1.0 - q.y);
        float leafMid = min(abs(lp1.y), abs(lp2.y));
        float shine = 1.0 - smoothstep(0.0, sw * 0.85, abs(q.x - sx + sw * 0.4));
        vec3 stemCol = mix(c0, c1, smoothstep(0.05, 0.95, t));
        stemCol = mix(stemCol, c2, shine * 0.4);
        stemCol = flFaded(stemCol, stemDrain);
        float leafT = smoothstep(0.03, 0.34, abs(q.x - sx));
        vec3 leafCol = mix(c0, c1, 0.3 + 0.7 * leafT);
        leafCol = mix(leafCol, c2, (1.0 - smoothstep(0.0, 0.04, leafMid)) * 0.55);
        leafCol = flFaded(leafCol, stemDrain);
        vec4 sp = vec4(inked(stemCol, dStem), fillw(dStem, 1.0));
        sp = flOver(vec4(inked(leafCol, dLeaf), fillw(dLeaf, 0.62)), sp);
        float dAll = min(dStem, dLeaf);
        float glowA = EDGE * 0.28 * halo(max(dAll, 0.0), 0.16) * (1.0 - 0.72 * drain);
        float aOut = max(sp.a, glowA);
        vec3 rgbOut = mix(c1, sp.rgb, sp.a / max(aOut, 1e-4));
        acc = flOver(vec4(rgbOut, aOut), acc);
      }
    }
  }
  return acc;
}`,
});

export const drainingBlooms = defineShape({
  name: 'draining-blooms',
  about: 'Every multi-petal blossom in the flower patch: vivid petals that pale to ash and narrow as their pigment drains.',
  params: { count: 5, spread: 2.6, height: 1.85, bloom: 0.5, petals: 5, wilt: 0.65, drainSpan: 0.5, sway: 1, pad: 0.15 },
  glsl: `${LAYOUT}vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  vec2 ww = vec2(w.x, w.y + SIZE.y - p_pad);
  float count = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float span = max(0.05, p_drainSpan * 0.62);
  float n = clamp(floor(p_petals + 0.5), 3.0, 8.0);
  float sector = 6.2831853 / n;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 7; i += 1) {
    float fi = float(i);
    if (fi < count) {
      float x = flX(i, count, p_spread);
      float h = flH(i, count, p_height);
      float rad = flR(i, count, p_bloom);
      float dir = x >= 0.0 ? 1.0 : -1.0;
      float st = flStart(i, count);
      float drain = flDrain(U, st, span);
      float rise = flRise(U);
      float shrink = max(0.0008, flEnd(U));
      float lean = flLean(i, count) + dir * 0.34 * p_wilt * drain + p_sway * 0.05 * sin(U * 6.2831853 * 1.4 + flPhase(i)) * drain;
      float hh = h * 0.5 * rise * shrink;
      float R = rad * rise * shrink;
      if (R > 0.004) {
        vec2 c = vec2(x + lean * hh, 2.0 * hh);
        float rot = lean * 0.55 + p_sway * 0.06 * sin(U * 6.2831853 * 1.6 + flPhase(i)) * drain;
        vec2 p = rot2(-rot) * ((ww - c) / R);
        float wilt = clamp(p_wilt * drain, 0.0, 1.0);
        float r = length(p);
        float ang = atan(p.y, p.x);
        float a = mod(ang + sector * 0.5, sector) - sector * 0.5;
        float reach = mix(1.0, 0.8, wilt);
        float wide = mix(1.0, 0.56, wilt);
        vec2 q = vec2(r * cos(a), r * sin(a));
        float cx = 0.48 * reach;
        float rx = 0.43 * reach;
        float ry = 0.34 * wide;
        float dPetal = (length(vec2((q.x - cx) / rx, q.y / ry)) - 1.0) * min(rx, ry);
        float heartR = 0.23 * mix(1.0, 0.82, wilt);
        float dHeart = r - heartR;
        float d = min(dPetal, dHeart);
        float t = clamp((q.x - (cx - rx)) / (2.0 * rx), 0.0, 1.0);
        float vein = smoothstep(0.55, 0.95, abs(sin(q.y * 15.0)));
        float ridge = 1.0 - smoothstep(0.0, 0.034, abs(q.y));
        vec3 petal = mix(c1, c0, smoothstep(0.16, 0.7, t));
        petal = mix(petal, c2, smoothstep(0.72, 0.98, t) * 0.82);
        petal *= 1.0 - 0.12 * vein - (0.1 + 0.16 * drain) * ridge;
        vec3 heartCol = mix(c1, c2, smoothstep(0.0, heartR * 0.85, r));
        heartCol = mix(heartCol, c0, (1.0 - smoothstep(0.0, heartR * 0.45, r)) * 0.55);
        float hcov = fillw(dHeart, 0.34);
        vec3 paint = flFaded(mix(petal, heartCol, hcov), drain);
        float haloA = EDGE * 0.4 * halo(max(d, 0.0), 0.2) * (1.0 - 0.72 * drain);
        float aFlower = max(fillw(d, 1.0), haloA);
        acc = flOver(vec4(inked(paint, d), aFlower), acc);
      }
    }
  }
  return acc;
}`,
});

export const drainingRivulets = defineShape({
  name: 'draining-rivulets',
  about: 'Pigment streams leaving each blossom and running down the stalk in wavy coloured lanes to the roots.',
  params: {
    count: 5, spread: 2.6, height: 1.85, streams: 2, wilt: 0.65, drainSpan: 0.5, sway: 1, flow: 1,
    width: 0.17, lane: 0.22, groundY: 0.045, scale: 1, pad: 0.15,
  },
  glsl: `${LAYOUT}vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  vec2 ww = vec2(w.x, w.y + SIZE.y - p_pad);
  float groundY = ww.y;
  float count = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float ns = clamp(floor(p_streams + 0.5), 1.0, 3.0);
  float span = max(0.05, p_drainSpan * 0.62);
  float laneSp = max(0.05, p_lane);
  float laneC = 0.5 * (ns - 1.0);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 7; i += 1) {
    float fi = float(i);
    if (fi < count) {
      float x = flX(i, count, p_spread);
      float h = flH(i, count, p_height);
      float st = flStart(i, count);
      float drain = flDrain(U, st, span);
      float hh = h * 0.5;
      float dir = x >= 0.0 ? 1.0 : -1.0;
      float lean = flLean(i, count) + dir * 0.34 * p_wilt * drain;
      float topX = x + lean * hh;
      float topY = h * 0.97;
      float s = clamp((topY - groundY) / max(0.05, topY - p_groundY), 0.0, 1.0);
      float e = s * s * (3.0 - 2.0 * s);
      float turns = 0.55 + 0.4 * flHash(i, 7.0);
      float ph = flPhase(i) + 1.7;
      float amp = (0.08 + 0.07 * flHash(i, 8.0)) * p_scale * (0.3 + 0.7 * p_flow);
      float wig = amp * (1.0 + 0.12 * sin(U * 6.2831853 * 1.5 + ph))
        * sin(s * 3.14159265 * 1.6 * turns + ph) * sin(3.14159265 * s);
      float landX = x + (flHash(i, 9.0) - 0.5) * 0.44 * p_scale;
      float baseX = mix(topX, landX, e) + wig;
      float spreadS = 0.25 + 0.75 * sin(3.14159265 * s);
      float laneW = laneSp * spreadS;
      float t = (ww.x - baseX) / max(0.001, laneW);
      float kk = floor(t + laneC + 0.5);
      if (kk >= 0.0 && kk <= ns - 1.0) {
        float laneX = baseX + (kk - laneC) * laneW;
        float sj = st + kk * 0.042 + 0.018 * hash21(vec2(fi + 0.5, kk + 1.5 + PLAY * 2.0));
        float durj = 0.30 + 0.055 * hash21(vec2(fi + 0.5, kk + 4.5 + PLAY * 2.0));
        float p = clamp((U - sj) / durj, 0.0, 1.0);
        float head = p * p * (3.0 - 2.0 * p);
        float tailLen = 0.40 + 0.12 * hash21(vec2(fi + 0.5, kk + 7.5 + PLAY * 2.0));
        float tail = max(0.0, head * (1.0 + tailLen) - tailLen);
        if (s > tail && s < head) {
          float wpeak = p_width * pow(sin(3.14159265 * p), 0.45) * pow(sin(3.14159265 * s), 0.5);
          if (wpeak > 0.002) {
            float dx = ww.x - laneX;
            float d = abs(dx) - 0.5 * wpeak;
            float a = fillw(d, 0.25);
            float haloA = EDGE * 0.45 * halo(max(d, 0.0), 0.07);
            float aTot = max(a, haloA);
            vec3 col = mix(c0, c1, smoothstep(0.12, 0.52, s));
            col = mix(col, c2, smoothstep(0.58, 0.95, s));
            float core = 1.0 - smoothstep(0.0, max(0.001, 0.5 * wpeak), abs(dx));
            col = mix(col, c0, core * 0.45);
            vec3 rgb = mix(c1, col, a / max(aTot, 1e-4));
            acc = flOver(vec4(rgb, aTot), acc);
          }
        }
      }
    }
  }
  return acc;
}`,
});

export const drainingPuddle = defineShape({
  name: 'draining-puddle',
  about: 'A lobed puddle of marbled pigment that spreads, greys as it dries and shrinks away with p_spread.',
  params: { spread: 1, dry: 0, lobes: 3 },
  glsl: `vec3 puddleFaded(vec3 col, float dry) {
  float lum = dot(col, VFX_LUMA);
  vec3 pale = mix(vec3(lum), c0, 0.10) * 0.9;
  float k = clamp(dry, 0.0, 1.0);
  return mix(col, pale, k) * mix(1.0, 0.86, k);
}
vec4 shape(vec2 uv) {
  if (p_spread <= 0.002) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float lobes = max(2.0, floor(p_lobes + 0.5));
  float edge = 0.62 + 0.13 * sin(ang * lobes + PLAY * 6.283) + 0.06 * sin(ang * (lobes * 2.0 + 1.0) - PLAY * 4.0 + 1.3);
  float R = edge * clamp(p_spread, 0.0, 1.0) * 0.92;
  float d = r - R;
  float s = vnoise(vec2(uv.x * 2.6 + PLAY * 5.0, uv.y * 2.6 - PLAY * 3.0));
  float rr = clamp(r / max(R, 0.001), 0.0, 1.0);
  vec3 paint = mix(c0, c1, smoothstep(0.0, 0.6, rr + 0.3 * (s - 0.5)));
  paint = mix(paint, c2, smoothstep(0.45, 0.95, rr + 0.28 * (s - 0.5)) * 0.88);
  float dry = clamp(p_dry, 0.0, 1.0);
  float glint = smoothstep(0.62, 0.9, s) * (1.0 - smoothstep(0.22, 0.7, rr));
  paint = mix(paint, c2, glint * 0.35 * (1.0 - dry));
  paint *= 1.0 - 0.2 * smoothstep(0.84, 1.0, rr);
  paint = puddleFaded(paint, p_dry);
  float haloA = EDGE * 0.32 * halo(max(d, 0.0), 0.17) * (1.0 - 0.7 * dry);
  return vec4(inked(paint, d), max(fillw(d, 0.85), haloA));
}`,
});
