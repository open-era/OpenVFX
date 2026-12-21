// Shapes for rune-carved stone blocks tumbling down a flight of stone steps:
// the 3D projected stair flight of four slabs with carved glowing risers, a tumbling
// faceted stone block whose broad faces carry a glowing rune, and the flat ground
// rune sigils that flare on each tread as a stone lands.
// Every colour comes from c0, c1 and c2; no colour values are written into the GLSL.
import { defineShape } from '../core/define.ts';

// Four original angular rune glyphs and a segment distance helper, shared by the shapes below.
const RUNES = `
float rsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float rsRune(vec2 p, float id) {
  float d = 1.0e3;
  if (id < 0.5) {
    // Sideways stave with three rising branches and a foot bar.
    d = min(d, rsSeg(p, vec2(-0.12, -0.84), vec2(-0.12, 0.84)));
    d = min(d, rsSeg(p, vec2(-0.12, 0.56), vec2(0.56, 0.16)));
    d = min(d, rsSeg(p, vec2(-0.12, 0.04), vec2(0.48, -0.32)));
    d = min(d, rsSeg(p, vec2(-0.12, -0.46), vec2(0.40, -0.76)));
    d = min(d, rsSeg(p, vec2(-0.62, -0.84), vec2(0.26, -0.84)));
    return d;
  }
  if (id < 1.5) {
    // Two stacked chevrons hung on a long stem.
    d = min(d, rsSeg(p, vec2(-0.58, 0.22), vec2(0.0, 0.82)));
    d = min(d, rsSeg(p, vec2(0.58, 0.22), vec2(0.0, 0.82)));
    d = min(d, rsSeg(p, vec2(-0.58, -0.44), vec2(0.0, 0.16)));
    d = min(d, rsSeg(p, vec2(0.58, -0.44), vec2(0.0, 0.16)));
    d = min(d, rsSeg(p, vec2(0.0, 0.16), vec2(0.0, -0.86)));
    return d;
  }
  if (id < 2.5) {
    // Diamond eye with a kicking tail.
    d = min(d, rsSeg(p, vec2(0.0, 0.86), vec2(0.52, 0.36)));
    d = min(d, rsSeg(p, vec2(0.52, 0.36), vec2(0.0, -0.14)));
    d = min(d, rsSeg(p, vec2(0.0, -0.14), vec2(-0.52, 0.36)));
    d = min(d, rsSeg(p, vec2(-0.52, 0.36), vec2(0.0, 0.86)));
    d = min(d, rsSeg(p, vec2(-0.14, -0.10), vec2(-0.14, -0.86)));
    d = min(d, rsSeg(p, vec2(-0.14, -0.86), vec2(0.56, -0.62)));
    d = min(d, rsSeg(p, vec2(-0.14, -0.42), vec2(0.42, -0.20)));
    return d;
  }
  // Twin pillar with ladder rungs and a rising hook.
  d = min(d, rsSeg(p, vec2(-0.38, -0.84), vec2(-0.38, 0.64)));
  d = min(d, rsSeg(p, vec2(0.34, -0.84), vec2(0.34, 0.30)));
  d = min(d, rsSeg(p, vec2(-0.38, -0.38), vec2(0.34, -0.38)));
  d = min(d, rsSeg(p, vec2(-0.38, 0.08), vec2(0.34, 0.08)));
  d = min(d, rsSeg(p, vec2(-0.38, 0.64), vec2(0.60, 0.82)));
  d = min(d, rsSeg(p, vec2(0.34, -0.84), vec2(0.60, -0.62)));
  return d;
}
`;

// A flight of four stone step slabs in the same cabinet projection as the tumbling stones:
// dark worn treads with rune ticks, glowing rune-carved risers and shaded front profiles.
export const runeStairFlight = defineShape({
  name: 'rune-stair-flight',
  about: 'Four descending stone step slabs with dark treads, glowing rune-carved risers and shaded fronts.',
  params: { span: 2.9, run: 1.12, rise: 0.66, depth: 1.12 },
  glsl: RUNES + `vec4 shape(vec2 uv) {
    vec4 paint = vec4(0.0);
    vec3 eye = vec3(0.58, 0.56, -1.0);
    vec3 hb = vec3(0.5 * p_run / p_span, 0.5 * p_rise / p_span, 0.5 * p_depth / p_span);
    vec3 span = hb + abs(eye) * hb.z;
    float endLen = length(eye.xy);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 center = vec2((fi - 1.5) * p_run / p_span, (1.5 - fi) * p_rise / p_span);
      vec3 base = vec3(uv - center, 0.0);
      vec3 exitT = (sign(eye) * hb - base) / eye;
      float t = min(exitT.x, min(exitT.y, exitT.z));
      vec3 hit = (base + eye * t) / hb;
      vec2 side = abs(base.xy) - span.xy;
      float endCut = abs(base.x * eye.y - base.y * eye.x) - dot(abs(eye.yx), hb.xy);
      float d = max(max(side.x, side.y), endCut / endLen);
      float grain = vnoise(vec2(hit.x * 4.5, hit.z * 3.2) + 7.3);
      float wear = vnoise(vec2(hit.x * 2.1, hit.y * 2.4) + 13.9);
      vec3 rgb = c1;
      if (exitT.y <= min(exitT.x, exitT.z)) {
        // worn tread: shaded stone, border groove, bright lip and carved accent ticks
        rgb = mix(c1, c0, 0.34 + 0.22 * hit.x + 0.14 * (grain - 0.5));
        rgb *= 0.84 + 0.20 * wear;
        float border = abs(0.84 - max(abs(hit.x), abs(hit.z))) - 0.030;
        rgb = mix(rgb, c1 * 0.52, fillw(border, 0.07) * 0.8);
        float lip = 0.16 - abs(hit.z + 0.86);
        rgb = mix(rgb, c0, 0.42 * fillw(lip, 0.10));
        float tdx = abs(mod(hit.x + 0.25, 0.5) - 0.25) - 0.10;
        float tick = max(tdx, abs(hit.z + 0.52) - 0.20);
        rgb = mix(rgb, c2, 0.92 * fillw(tick, 0.09));
      } else if (exitT.x <= exitT.z) {
        // riser: accent-lit panel carrying a band of three bright primary glyphs
        rgb = mix(c2, c0, 0.10 + 0.16 * grain);
        rgb *= 0.88 + 0.14 * wear;
        float band = abs(hit.y + 0.06) - 0.40;
        rgb = mix(rgb, c1 * 0.55, fillw(abs(band - 0.05) - 0.036, 0.08) * 0.85);
        float inBand = fillw(band, 0.09);
        vec2 g = vec2(hit.z * 1.5, (hit.y + 0.06) * 1.55);
        float slot = floor(g.x * 0.72 + 2.5);
        vec2 cell = vec2(g.x - (slot - 2.0) * 1.388, g.y);
        float gd = rsRune(cell, mod(slot + 4.0, 4.0));
        rgb = mix(rgb, c1 * 0.50, fillw(gd - 0.20, 0.10) * 0.75 * inBand);
        rgb = mix(rgb, c0, 0.95 * inBand * fillw(gd - 0.14, 0.10));
        rgb = mix(rgb, c0, 0.30 * inBand * halo(max(gd - 0.14, 0.0), 0.30) * step(0.2, EDGE));
      } else {
        // front profile of the slab: deep shade with a chiselled seam and a worn top bevel
        rgb = c1 * (0.74 + 0.22 * grain) * (0.86 + 0.16 * wear);
        float seam = abs(hit.x * 0.9 + hit.y * 0.5) - 0.06;
        rgb = mix(rgb, c1 * 0.48, fillw(seam, 0.08) * 0.55);
        float rim = 0.82 - max(abs(hit.y), abs(hit.x));
        rgb = mix(rgb, c0, 0.34 * fillw(rim, 0.10));
      }
      float mask = fillw(d, 0.14);
      vec3 col = inked(rgb, d);
      paint.rgb = mix(paint.rgb, col, mask);
      paint.a = max(paint.a, mask);
    }
    return paint;
  }`,
});

// One chunky carved stone block turning about its depth axis: its broad faces carry a
// glowing angular rune, its long front edge a row of chisel notches.
export const runeStone = defineShape({
  name: 'rune-stone-block',
  about: 'A faceted stone block with a glowing carved rune on its broad faces and notched long edges.',
  params: { hx: 0.58, hy: 0.34, hz: 0.46, turn: 0, glyph: 0, rune: 1, glow: 1, rnd: 0 },
  glsl: RUNES + `vec4 shape(vec2 uv) {
    float cs = cos(p_turn), sn = sin(p_turn);
    mat2 invTurn = mat2(cs, sn, -sn, cs);
    vec3 eye = vec3(invTurn * vec2(0.58, 0.56), -1.0);
    vec3 base = vec3(invTurn * uv, 0.0);
    vec3 hb = vec3(p_hx, p_hy, p_hz);
    vec3 exitT = (sign(eye) * hb - base) / eye;
    float t = min(exitT.x, min(exitT.y, exitT.z));
    vec3 hit = (base + eye * t) / hb;
    vec3 span = hb + abs(eye) * hb.z;
    vec2 side = abs(base.xy) - span.xy;
    float endCut = abs(base.x * eye.y - base.y * eye.x) - dot(abs(eye.yx), hb.xy);
    float d = max(max(side.x, side.y), endCut / length(eye.xy));
    float chip = vnoise(hit.xy * 3.4 + hit.zx * 2.1 + p_rnd * 7.3);
    float grain = vnoise(hit.xy * 8.0 + p_rnd * 3.1 + 2.7);
    vec3 rock = c0 * (0.72 + 0.26 * chip) * (0.86 + 0.20 * grain);
    vec3 rgb = rock;
    if (exitT.y <= min(exitT.x, exitT.z)) {
      // broad carved faces: accent chamfer, dark border groove and the glowing rune
      float rimDist = 0.90 - max(abs(hit.x), abs(hit.z));
      rgb = mix(rgb, c1, 0.72 * fillw(rimDist, 0.085));
      rgb = mix(rgb, c0 * 0.55, fillw(abs(rimDist - 0.12) - 0.028, 0.07) * 0.8);
      vec2 gp = vec2(hit.x * sign(hit.y), hit.z) / (0.86 + 0.34 * (p_rune - 1.0));
      float gd = rsRune(gp, p_glyph);
      float sw = 0.16;
      rgb = mix(rgb, c0 * 0.46, fillw(gd - sw - 0.05, 0.08) * 0.75);
      rgb = mix(rgb, c2, fillw(gd - sw, 0.10) * (0.84 + 0.16 * p_glow));
      rgb = mix(rgb, c2, (0.20 + 0.20 * p_glow) * halo(max(gd - sw, 0.0), 0.34) * step(0.2, EDGE));
    } else if (exitT.z <= exitT.x) {
      // long front edge: shaded rock with a chiselled band of accent notches
      rgb = c0 * (0.60 + 0.22 * chip) * (0.82 + 0.22 * grain);
      float channel = abs(hit.y + 0.04) - 0.24;
      rgb = mix(rgb, c0 * 0.42, fillw(channel, 0.08) * 0.8);
      float ndx = abs(mod(hit.x + 0.24, 0.48) - 0.24) - 0.075;
      float nd = max(ndx, abs(hit.y + 0.04) - 0.15);
      rgb = mix(rgb, c1, (0.66 + 0.30 * p_glow) * fillw(nd, 0.09));
    } else {
      // cut end: darker quarried face with a worn bevel
      rgb = c0 * (0.52 + 0.20 * chip) * (0.82 + 0.20 * grain);
      rgb = mix(rgb, c1, 0.42 * fillw(0.74 - max(abs(hit.y), abs(hit.z)), 0.10));
    }
    return vec4(inked(rgb, d), fillw(d, 0.12));
  }`,
});

// The flat ground rune circles: one active sigil per stone, flaring on the tread where the
// stone just landed and growing then shrinking away before the next landing.
export const runeSigilField = defineShape({
  name: 'rune-sigil-field',
  about: 'Flat glowing rune circles flaring on the treads under the landing rune stones.',
  params: { span: 3.2, posx: 0, posy: 0.66, run: 1.12, rise: 0.66, size: 0.34, count: 3, start: 0.13, step: 0.25, rate: 2.17, seed: 0 },
  glsl: RUNES + `vec4 shape(vec2 uv) {
    vec2 pt = uv * p_span + vec2(p_posx, p_posy);
    vec4 paint = vec4(0.0);
    float soft = step(0.2, EDGE);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      if (fi < p_count) {
        float lane = p_count > 1.5 ? (p_count - 1.0 - 2.0 * fi) / (p_count - 1.0) : 0.0;
        float zi = lane * 0.36 + 0.03 * sin(fi * 3.7 + p_seed * 6.283);
        float bias = 0.05 * cos(fi * 2.1 + p_seed * 4.7);
        float start = p_start + p_step * fi;
        float ph = clamp((T - start) * p_rate, 0.0, 3.0);
        float j = min(3.0, floor(ph));
        if (j > 0.5) {
          float age = T - start - j / max(p_rate, 0.0001);
          float s = age / 0.46;
          if (s >= 0.0 && s < 1.0) {
            float x = p_run * (j - 1.5) + bias + 0.58 * zi;
            float y = (3.0 - j) * p_rise;
            float word = j > 1.5 ? 2.45 : 1.9;
            float e = 1.0 - min(s, 1.0);
            float grow = 0.52 + 0.62 * (1.0 - e * e * e);
            float shrink = 1.0 - smoothstep(0.62, 1.0, s);
            float R = p_size * word * grow * shrink;
            if (R > 0.001) {
              vec2 q = (pt - vec2(x, y)) / R;
              float r = length(q);
              if (r < 1.02) {
                float ang = atan(q.y, q.x);
                float glyph = mod(fi + floor(p_seed * 4.0), 4.0);
                float spin = fract(sin(fi * 12.9898 + p_seed * 78.233) * 43758.5453) * 6.283 + s * 0.9;
                float outer = abs(r - 0.70) - 0.06;
                float inner = abs(r - 0.44) - 0.036;
                float sector = 6.2831853 / 8.0;
                float da = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
                float tick = max(abs(r - 0.57) - 0.078, da * r - 0.036);
                float gsc = 0.70 * 0.55;
                float gd = rsRune(rot2(spin) * q / gsc, glyph) * gsc - 0.07;
                float d = min(min(outer, inner), min(tick, gd));
                vec3 rgb = c0;
                rgb = mix(rgb, c2, 0.55 * fillw(r - 0.42, 0.10));
                rgb = mix(rgb, c1, fillw(gd, 0.10));
                float fade = smoothstep(0.0, 0.10, s) * (1.0 - smoothstep(0.78, 1.0, s));
                float aura = soft * 0.40 * fade * halo(max(d, 0.0), 0.22);
                float m = max(fillw(d, 0.10), aura);
                paint.rgb = mix(paint.rgb, rgb, m);
                paint.a = max(paint.a, m);
              }
            }
          }
        }
      }
    }
    return paint;
  }`,
});
