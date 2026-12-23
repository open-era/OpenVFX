import { defineShape } from '../core/index.ts';

// A square sail bows in the wind while an ice crust sits on it. Every pass works in the cloth's own material
// coordinates, so the plates, the fracture network and the cloth panels all ride the same flexing weave.
// Pass 0 draws the cloth and the yard it hangs from, pass 1 the faceted rime plates and pass 2 the fracture seam.
export const iceSailCrust = defineShape({
  name: 'ice-sail-crust',
  about: 'A flexing square sail with a yard under a cracked ice crust: the cloth, faceted rime plates and the glowing fracture seam.',
  params: { pass: 0, flex: 0.75, wave: 0, panels: 5, grain: 4.2, split: 0.05, front: 0, breach: 0, phase: 0 },
  glsl: `float sailBell(float v) {
  float t = clamp(v, 0.0, 1.0);
  return pow(max(sin(3.14159265 * t), 0.0), 1.15);
}
// Material coordinates of a point on the sail: x across -1..1, y up 0..1, distance to the cloth edge, foot height.
vec4 sailFrame(vec2 q, float flex, float wave) {
  float W = 0.86;
  float H = 0.74;
  float v0 = clamp((q.y + H) / (2.0 * H), 0.0, 1.0);
  float b = sailBell(v0);
  float wp = W * (1.0 - 0.20 * flex * b) * (1.0 + 0.02 * flex * sin(3.1 * v0 + wave));
  float ux = q.x / max(wp, 1e-3);
  float roach = flex * (0.20 + 0.06 * sin(2.4 * ux + wave)) * (1.0 - min(ux * ux, 1.0));
  float foot = -H + roach;
  float v = (q.y - foot) / max(H - foot, 1e-3);
  float slope = 2.0 * 0.20 * flex * ux / max(wp, 1e-3);
  float dFoot = (foot - q.y) / sqrt(1.0 + slope * slope);
  float d = max(max(abs(q.x) - wp, q.y - H), dFoot);
  return vec4(ux, v, d, foot);
}
// Height of the wind-filled cloth above the flat sheet: belly plus a ripple running up the weave.
float sailHeight(vec2 q, float flex, float wave) {
  vec4 f = sailFrame(q, flex, wave);
  float ux = clamp(f.x, -1.0, 1.0);
  float v = clamp(f.y, 0.0, 1.0);
  float ripple = 0.25 * sin(4.8 * v + 2.4 * ux + wave);
  return flex * (1.0 - ux * ux) * sailBell(v) * (1.0 + ripple) * 0.95;
}
// Voronoi ice plates in material coordinates: seam distance (material units), plate tint, vector to the plate centre.
vec4 icePlate(vec2 mp, float grain, float phase) {
  vec2 point = mp * vec2(grain, grain * 0.86) + vec2(phase * 4.7, 0.31 + phase * 2.3);
  vec2 base = floor(point);
  vec2 f = fract(point);
  float first = 10.0;
  float second = 10.0;
  vec2 face = vec2(0.0);
  float tint = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cell = vec2(float(i), float(j));
      vec2 key = base + cell + vec2(phase * 7.0);
      float n = hash21(key);
      vec2 d = cell + 0.12 + 0.76 * vec2(n, hash21(key + 7.2)) - f;
      float dd = dot(d, d);
      if (dd < first) {
        second = first;
        first = dd;
        face = d;
        tint = n;
      } else {
        second = min(second, dd);
      }
    }
  }
  float seam = (sqrt(second) - sqrt(first)) * 0.5 / grain;
  return vec4(seam, tint, face.x, face.y);
}
// Distance in material units behind the fracture front, grown from five seeded origins with a jagged edge.
float crackWave(vec2 mp, float phase) {
  float w = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 o = vec2(0.18 + 0.64 * hash21(vec2(fi * 2.0 + 1.0, phase * 9.0)),
                  0.20 + 0.60 * hash21(vec2(fi * 2.0 + 2.0, phase * 9.0)));
    w = min(w, length(mp - o));
  }
  w += 0.075 * (vnoise(mp * vec2(7.0, 9.0) + phase * 4.0) - 0.5);
  return max(w, 0.0);
}
vec4 shape(vec2 uv) {
  float flex = p_flex;
  float phase = p_phase;
  vec4 f = sailFrame(uv, flex, p_wave);
  float ux = f.x;
  float v = clamp(f.y, 0.0, 1.0);
  float dBorder = f.z;
  float wp = 0.86 * (1.0 - 0.20 * flex * sailBell(v)) * (1.0 + 0.02 * flex * sin(3.1 * v + p_wave));
  vec2 mp = vec2(ux * 0.5 + 0.5, v);
  float flatT = 1.0 - smoothstep(0.15, 0.25, EDGE);
  float e = 0.011;
  float hx = sailHeight(uv + vec2(e, 0.0), flex, p_wave) - sailHeight(uv - vec2(e, 0.0), flex, p_wave);
  float hy = sailHeight(uv + vec2(0.0, e), flex, p_wave) - sailHeight(uv - vec2(0.0, e), flex, p_wave);
  vec2 grad = vec2(hx, hy) / (2.0 * e);
  vec3 n = normalize(vec3(-grad * 0.85, 1.0));
  vec3 L = normalize(vec3(-0.52, 0.62, 0.62));
  float hf = sailHeight(uv, flex, p_wave);
  float lit = clamp(0.36 + 1.30 * (dot(n, L) - L.z) + 0.20 * hf + 0.10 * (1.0 - ux * ux), 0.0, 1.35);
  lit = mix(lit, floor(lit * 5.0 + 0.5) / 5.0, flatT);

  if (p_pass < 0.5) {
    float np = max(2.0, floor(p_panels + 0.5));
    float ds = abs(fract(mp.x * np + 0.5) - 0.5) / np;
    float seamUv = ds * 2.0 * wp;
    // Cloth: shaded between the main and deeper roles, accent only on crisp trims.
    vec3 cloth = mix(c0, c1, smoothstep(0.22, 0.88, lit));
    cloth *= 1.0 + 0.06 * sin(97.0 * mp.x + 13.0 * v) * sin(93.0 * v + 11.0 * mp.x) * smoothstep(0.2, 0.6, EDGE);
    // Panel seams along the warp, bending with the belly, plus the bound foot and head bands.
    float seamLine = stroke(seamUv, 0.005 + 0.003 * flex) * step(abs(ux), 0.985) * step(0.015, v) * step(v, 0.985);
    cloth = mix(cloth, c2, 0.85 * seamLine);
    float band = fillw(v - 0.098, 0.06);
    cloth = mix(cloth, c2, 0.92 * band);
    cloth = mix(cloth, c1, 0.7 * stroke(v - 0.112, 0.007));
    float head = fillw(0.925 - v, 0.05);
    cloth = mix(cloth, c2, 0.9 * head);
    float clew = fillw(max(abs(ux) - 0.84 + 0.22 * v, v - 0.19), 0.06);
    cloth = mix(cloth, c2, 0.82 * clew);
    // Wrinkles fanning from the lower corners while the cloth bows.
    float cw = (1.0 - abs(clamp(ux, -1.0, 1.0))) * wp;
    float ch = v * 1.48;
    float r = length(vec2(cw, ch));
    float ang = atan(ch, max(cw, 1e-4));
    float step_ = 0.19;
    float kk = floor(ang / step_ + 0.5);
    float distW = abs(ang - kk * step_) * r;
    float wrinkle = stroke(distW, 0.010 + 0.005 * flex) * (1.0 - smoothstep(0.05, 1.35, r)) * clamp(0.35 + 0.65 * flex, 0.0, 1.0)
      * step(0.5, kk) * step(kk, 6.5) * step(0.04, v);
    cloth = mix(cloth, c2, 0.6 * wrinkle);
    float hem = 1.0 - smoothstep(0.0, 0.045, -dBorder);
    cloth = mix(cloth, c0, 0.35 * hem);

    // The yard the head of the sail is lashed to, bowing down a little with the flex.
    float yc = 0.795 - 0.030 * flex * (1.0 - min(uv.x * uv.x / 0.81, 1.0));
    vec2 yp = vec2(uv.x, uv.y - yc);
    float barR = 0.040;
    float dYard = length(vec2(max(abs(yp.x) - 0.935 + barR, 0.0), yp.y)) - barR;
    float yards = fillw(dYard, 0.07);
    vec3 wood = mix(c0, c1, clamp(0.5 - yp.y / (2.0 * barR) * 0.85, 0.0, 1.0));
    float lx = abs(fract((uv.x + 0.86) * 2.2 + 0.5) - 0.5) / 2.2;
    float lwrap = stroke(lx, 0.011) * fillw(dYard + 0.004, 0.05) * step(abs(uv.x), 0.90);
    wood = mix(wood, c2, 0.8 * lwrap);
    float dAll = min(dBorder, dYard);
    vec3 rgb = mix(cloth, wood, yards);
    return vec4(inked(rgb, dAll * 2.6), fillw(dAll, 0.10));
  }

  vec4 pl = icePlate(mp, p_grain, phase);
  float seamUv = pl.x * 2.0 * wp;
  float tint = pl.y;
  vec2 face = vec2(pl.z, pl.w);
  float wave = crackWave(mp, phase);
  float rev = smoothstep(wave, wave + 0.055, p_front);
  float open = smoothstep(wave - 0.02, wave + 0.26, p_front);
  float gap = 0.5 * p_split * rev * (0.25 + 0.75 * open);
  vec2 cellC = mp + face / vec2(p_grain, p_grain * 0.86);
  float cwave = crackWave(cellC, phase);
  float lrev = smoothstep(cwave, cwave + 0.055, p_front);
  float lose = smoothstep(cwave + 0.06 + 0.10 * tint, cwave + 0.34 + 0.10 * tint, p_breach) * lrev;
  float dPlate = gap - seamUv - 0.0002 + lose * (0.95 / max(p_grain, 1.0));
  // The crust sits inset from the cloth edge, so a hem of sailcloth stays visible around it.
  float dCrust = dBorder + 0.10;

  if (p_pass < 1.5) {
    float dIce = max(dCrust, dPlate);
    float facet = step(0.0, face.x * 0.85 + face.y * 0.55);
    float speck = vnoise(mp * p_grain * 5.0 + phase * 9.0);
    vec3 ice = mix(c1, c0, clamp(0.18 + 0.34 * tint + 0.26 * facet + 0.34 * lit + 0.12 * speck, 0.0, 1.0));
    float sheen = smoothstep(0.74, 0.86, fract(mp.x * 1.8 + mp.y * 1.4 + 0.17 * tint + 0.45 * p_wave));
    ice = mix(ice, c0, 0.55 * sheen);
    float bevel = (1.0 - smoothstep(0.0, 0.030, seamUv - gap + 0.002)) * rev;
    ice = mix(ice, c2, 0.85 * bevel);
    ice = mix(ice, c2, 0.75 * (1.0 - smoothstep(0.0, 0.045, -dIce)));
    return vec4(inked(ice, dIce * 2.7), fillw(dIce, 0.10));
  }

  // The fracture seam lights up in the open gap, brightest at its advancing tip.
  float lw = gap + max(0.014, 0.55 * PIXEL);
  float nearTip = 1.0 - smoothstep(0.0, 0.22, abs(wave - p_front + 0.05));
  float inner = 1.0 - smoothstep(0.0, 0.5 * lw + 0.001, seamUv);
  float dLine = max(seamUv - lw, max(wave - p_front + 0.045, dCrust));
  vec3 line = mix(c1, c2, 0.2 * (1.0 - nearTip));
  line = mix(line, c0, inner * (0.6 + 0.4 * nearTip));
  return vec4(line, fillw(dLine, 0.05));
}`,
});
