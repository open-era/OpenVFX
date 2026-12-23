// Custom shapes for water.rain-coaxing-whistles: kiln-fired whistle jar on potter's wheel & ascending note rings.
import { defineShape } from '../core/define.ts';

/**
 * Glazed clay rain-whistle jar turning on a wooden potter's wheel disc, with a sculpted belly,
 * luminous fired-glaze collar band, trimming throat neck, and glossy specular highlight strip.
 * Uses c0 (glazed upper jar body & lip rim), c1 (earthen stoneware base & potter's wheel), c2 (glaze band, shine & throat breath glow).
 */
export const kilnWhistleJar = defineShape({
  name: 'kiln-whistle-jar',
  about: 'Glazed kiln-fired clay whistle jar spinning on a potter wheel with a trimming open throat and glossy glaze shine.',
  thin: '',
  params: {
    throat: 1.0,
    trim: 0.0,
    glaze: 1.0,
    spin: 0.0,
    bloom: 0.65,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  vec2 p = uv * 1.26;

  // 1. Turning potter's wheel head & narrow turntable hub under the clay jar (clean ellipse, zero corner nubs).
  float dWheelTop = length((p - vec2(0.0, -0.66)) * vec2(0.86, 3.25)) - 0.52;
  float dWheelHub = sdRoundBox(p - vec2(0.0, -0.74), vec2(0.24, 0.065), 0.03);
  float dWheel = min(dWheelTop, dWheelHub);

  // 2. Sculpted round-bellied ceramic whistle jar + open neck whose throat trims cleanly narrower.
  float th = clamp(p_throat, 0.4, 1.8);
  float tr = clamp(p_trim, 0.0, 1.0);
  float neckW = clamp((0.15 + 0.11 * th) * (1.0 - 0.22 * tr), 0.11, 0.36);

  float dBelly = length((p - vec2(0.0, -0.22)) * vec2(1.06, 1.28)) - 0.48;
  float dFoot = sdRoundBox(p - vec2(0.0, -0.56), vec2(0.28, 0.08), 0.03);
  float dNeck = sdRoundBox(p - vec2(0.0, 0.24), vec2(neckW, 0.24), 0.045);
  float dBody = smin(smin(dBelly, dFoot, 0.08), dNeck, 0.14);

  // Flared whistle mouth lip ring & dark open interior mouth cavity.
  float lipW = neckW + 0.075;
  float dLip = sdRoundBox(p - vec2(0.0, 0.46), vec2(lipW, 0.052), 0.035);
  float dJar = min(dBody, dLip);

  // Open circular/oval mouth throat aperture at the top of the lip.
  float dMouth = length((p - vec2(0.0, 0.47)) * vec2(1.0 / max(neckW * 0.92, 0.08), 1.0 / 0.062)) - 1.0;

  // Decorative ceramic glaze shoulder stripe + glossy vertical glaze specular streak.
  float bandWave = 0.025 * sin(p.x * 11.0 + p_spin * 6.2831853);
  float dBand = max(dBody, abs(p.y + 0.08 + bandWave) - (0.075 + 0.03 * clamp(p_glaze, 0.3, 2.0)));
  float glossW = 0.045 + 0.045 * clamp(p_glaze, 0.3, 2.0);
  float glossX = -0.17 + 0.03 * sin(p_spin * 6.2831853);
  float dGloss = max(dBody, sdRoundBox(vec2((p.x - glossX) - 0.07 * sin((p.y + 0.2) * 3.2), p.y + 0.14), vec2(glossW, 0.28), glossW * 0.8));

  // Potter's wheel spin groove marks.
  float wheelDash = 0.5 + 0.5 * sin(p.x * 18.0 - p_spin * 12.56637);

  float wheelMask = fillw(dWheel, 0.26);
  float jarMask = fillw(dJar, 0.3);
  float lipMask = fillw(dLip, 0.22);
  float bandMask = fillw(dBand, 0.22) * jarMask;
  float glossMask = fillw(dGloss, 0.24) * jarMask;
  float mouthMask = fillw(dMouth, 0.2) * jarMask;

  // Clay body shading: warm light upper shoulder (c0) over earthy lower belly (c1), accented by glaze band & shine (c2).
  float shadeX = (1.0 - smoothstep(-0.35, 0.45, p.x));
  float shadeY = smoothstep(-0.55, 0.35, p.y);
  vec3 wheelCol = inked(mix(c1, c0, 0.18 + 0.22 * wheelDash * smoothstep(-0.76, -0.62, p.y)), dWheel);
  vec3 jarCol = mix(c1, c0, 0.32 + 0.45 * shadeY + 0.2 * shadeX);
  jarCol = mix(jarCol, c2, bandMask * 0.82);
  jarCol = mix(jarCol, mix(c2, c0, 0.45), glossMask * clamp(0.42 + 0.32 * p_glaze, 0.2, 0.92));
  jarCol = mix(jarCol, mix(c0, c2, 0.45), lipMask * 0.55);
  jarCol = mix(jarCol, mix(c2, c1, 0.35 - 0.25 * tr), mouthMask * 0.85);
  jarCol = inked(jarCol, dJar);

  float dUnion = min(dWheel, dJar);
  float solid = max(wheelMask, jarMask);
  vec3 solidCol = mix(wheelCol, jarCol, jarMask);

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float mouthGlow = halo(max(length((p - vec2(0.0, 0.47)) * vec2(1.0, 1.6)) - neckW, 0.0), 0.22) * (0.35 + 0.45 * tr + 0.25 * p_glaze);
  float rimGlow = halo(max(dUnion, 0.0), 0.14) * (0.25 + 0.2 * p_glaze);
  float glow = EDGE * p_bloom * (mouthGlow + rimGlow) * borderFade;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.52);
  return vec4(mix(glowCol, solidCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});

/**
 * Ascending harmonic whistle-note oval rings & pale musical breath crest rising from the
 * open jar mouth, spacing and shimmering faster as the throat is trimmed and pitch sharpens.
 * Uses c0 (pale note rings), c1 (cool harmonic shadow band) and c2 (bright tuned crest rim).
 */
export const whistleNoteHalo = defineShape({
  name: 'whistle-note-halo',
  about: 'Ascending concentric acoustic whistle-note rings rising out of the tuned ceramic jar mouth.',
  thin: '',
  params: {
    rise: 0.0,
    pitch: 1.0,
    glaze: 1.0,
    life: 1.0,
    bloom: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.26;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float life = clamp(p_life, 0.0, 1.0);
  float lifeClean = clamp(life * 1.15 - 0.12, 0.0, 1.0);
  float r = clamp(p_rise, 0.0, 1.0);
  float pit = clamp(p_pitch, 0.4, 2.0);

  float dAll = 10.0;
  float dCoreAll = 10.0;
  float bestRingT = 0.0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ringProg = clamp(r * 1.35 - fi * 0.22, 0.0, 1.0);
    float ringLife = smoothstep(0.0, 0.18, ringProg) * (1.0 - smoothstep(0.68, 1.0, ringProg)) * lifeClean;
    float ry = -0.6 + ringProg * (0.94 + 0.26 * pit);
    float rx = 0.06 * sin(ringProg * 6.2831853 * pit + fi * 2.1);
    float radX = (0.17 + 0.36 * ringProg) * (1.12 - 0.12 * pit);
    float radY = (0.068 + 0.095 * ringProg);
    float thick = (0.028 + 0.014 * clamp(p_glaze, 0.3, 2.0)) * ringLife;

    // Ellipse distance approximation scaled smoothly so rings stay crisp and musical in soft, toon, and pixel themes.
    vec2 ep = p - vec2(rx, ry);
    float dEll = abs(length(vec2(ep.x / max(radX, 0.03), ep.y / max(radY, 0.02))) - 1.0) * radY - thick;
    float minCut = EDGE < 0.2 ? max(0.95 * px, 0.014) : max(0.8 * px, 0.008);
    float on = step(minCut, thick);
    dAll = min(dAll, mix(10.0, dEll, on));
    if (dEll < 0.04 && on > 0.5) {
      bestRingT = max(bestRingT, ringProg);
    }
    float dCrest = length(ep - vec2(0.0, radY * 0.45)) - (0.042 * ringLife);
    dCoreAll = min(dCoreAll, mix(10.0, dCrest, on));
  }

  float softFade = EDGE >= 0.2 ? lifeClean : 1.0;
  float ringMask = fillw(dAll, 0.28) * softFade;
  float crestMask = fillw(dCoreAll, 0.2) * softFade;
  float solid = max(ringMask, crestMask);

  vec3 col = mix(c0, c2, 0.35 + 0.45 * bestRingT);
  col = mix(col, c1, 0.25 * (1.0 - bestRingT));
  col = mix(col, c2, crestMask * 0.7);
  vec3 inkedCol = inked(col, min(dAll, dCoreAll));

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.4 + 0.25 * p_glaze) * lifeClean * halo(max(min(dAll, dCoreAll), 0.0), 0.14) * borderFade;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.5);
  return vec4(mix(glowCol, inkedCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});
