// Shapes for a stemmed wine goblet throwing a warm firelight caustic ring on the table:
// the firelit goblet itself, the projected caustic ring with horns and facets, and the warm pool on the tabletop.
import { defineShape } from '../core/define.ts';

/** Half-width of the goblet bowl profile at height t (0 bottom of bowl, 1 rim), as a fraction of the bowl's max width. */
const GOBLET_PROFILE = `
float gobletHalf(float t) {
  if (t < 0.16) return 0.40 * sqrt(clamp(t / 0.16, 0.0, 1.0));
  if (t < 0.78) {
    float k = (t - 0.16) / 0.62;
    return 0.40 + 0.60 * pow(max(sin(k * 1.5707963), 0.0), 0.85);
  }
  float k = (t - 0.78) / 0.22;
  return 1.0 - 0.20 * k * k * (3.0 - 2.0 * k);
}`;

/**
 * The firelit wine goblet (object part). Bowl, rim, knop, stem and foot of a stemmed wine glass,
 * filled with wine to `p_wine`, catching warm firelight on the fire side with a flickering rim and specular streak.
 * c0 = primary lit glass, c1 = secondary shaded glass and wine, c2 = accent rim and highlights.
 */
export const wineGoblet = defineShape({
  name: 'wine-goblet-firelit',
  about: 'A stemmed wine goblet filled with wine and lit warmly from one side by firelight.',
  params: {
    wine: 0.45,
    flicker: 0.7,
    open: 1,
  },
  glsl: `${GOBLET_PROFILE}
vec4 shape(vec2 uv) {
  float on = step(0.02, p_open);
  float x = uv.x;
  float y = uv.y;
  float ph = PLAY * 6.2831853;
  float fl = 0.86 + 0.14 * p_flicker * (0.62 * sin(U * 18.8495559 + ph) + 0.38 * sin(U * 31.4159265 + ph * 2.0));
  float softOn = smoothstep(0.12, 0.30, EDGE);
  float border = 1.0 - smoothstep(0.80, 0.995, max(abs(x), abs(y)));

  // Bowl profile: rounded bottom, tulip swell, narrowing to the rim.
  float yb = -0.18;
  float yt = 0.82;
  float W = 0.84;
  float t = clamp((y - yb) / (yt - yb), 0.0, 1.0);
  float h = W * gobletHalf(t);
  float dBowl = max(abs(x) - h, max(yb - y, y - yt));

  // Stem with a small knop, and the flat foot resting on the table.
  float knop = 0.048 * (1.0 - smoothstep(0.0, 0.13, abs(y + 0.50)));
  float hs = 0.072 + knop;
  float dStem = max(abs(x) - hs, max(-0.90 - y, y + 0.16));
  vec2 fq = vec2(x / 0.76, (y + 0.90) / 0.085);
  float dFoot = (length(fq) - 1.0) * 0.085;
  float dGlass = min(min(dBowl, dStem), dFoot);

  // Rim opening ellipse.
  vec2 rq = vec2(x / 0.67, (y - 0.835) / 0.075);
  float dRim = (length(rq) - 1.0) * 0.075;

  // Wine and its bright meniscus line.
  float yW = yb + (0.10 + 0.74 * p_wine) * (yt - yb);
  float dWine = max(dBowl + 0.075, y - yW);
  float dSurf = max(abs(y - yW) - 0.022, abs(x) - max(h - 0.10, 0.0));

  // Warm firelight on the left flank of the glass, flickering with the flame.
  float side = clamp(-x / max(h, 0.15), 0.0, 1.0);
  float bodyA = fillw(dGlass, 0.6);
  float wineA = fillw(dWine, 0.45);
  float surfA = fillw(dSurf, 0.35);
  float rimA = stroke(dRim, 0.030);
  float litBand = (1.0 - smoothstep(0.0, 0.15, -dGlass)) * smoothstep(0.08, 0.82, side) * fl;
  vec2 sq = vec2((x + 0.34 * h) / 0.085, (y - 0.36) / 0.40);
  float specA = fillw((length(sq) - 1.0) * 0.085, 0.4);
  float stemGleam = fillw(max(abs(x + 0.018) - 0.020, max(-0.80 - y, y + 0.24)), 0.3);
  float glowA = EDGE * 0.30 * halo(max(dGlass, 0.0), 0.18) * (0.65 + 0.35 * fl) * border;

  // Flat themes keep the glass solid and crisp; soft themes let the light behind show through.
  float bodyAlpha = mix(1.0, 0.62, clamp(EDGE * 1.3, 0.0, 1.0));
  float wineAlpha = mix(1.0, 0.86, clamp(EDGE, 0.0, 1.0));

  float flatAlpha = max(max(bodyA, max(wineA * bodyA, rimA)), max(max(surfA * bodyA, specA * bodyA), stemGleam));
  float softAlpha = max(max(bodyA * bodyAlpha, wineA * bodyA * wineAlpha), max(rimA * 0.95,
    max(max(surfA * bodyA, specA * bodyA * 0.95), max(stemGleam * 0.85, glowA))));
  float a = clamp(mix(flatAlpha, softAlpha, softOn), 0.0, 1.0) * on;

  vec3 glassCol = mix(c1, c0, clamp(0.30 + 0.58 * side + 0.12 * fl * side, 0.0, 1.0));
  vec3 wineCol = mix(c1, c0, 0.24);
  vec3 rgb = mix(glassCol, wineCol, clamp(wineA / max(bodyA, 0.001), 0.0, 1.0));
  float hi = clamp(max(max(rimA, max(surfA, specA * (0.55 + 0.45 * fl))), max(litBand * 0.85, stemGleam * (0.5 + 0.5 * fl))), 0.0, 1.0);
  rgb = mix(rgb, c2, hi);
  float solid = clamp(max(bodyA, rimA) / max(a, 0.001), 0.0, 1.0);
  rgb = mix(mix(c0, c2, 0.4), rgb, solid);
  return vec4(inked(rgb, dGlass), a);
}`,
});

/**
 * The firelight ring cast through the goblet onto the tabletop. A faceted caustic ring with a hot inner
 * crest, two bold lens horns inside it, crest glints and a soft warm halo.
 * c0 = primary ring, c1 = secondary halo and inner shade, c2 = accent hot crest and horns.
 */
export const firelightRing = defineShape({
  name: 'wine-glass-firelight-ring',
  about: 'A warm caustic ring projected on a surface, with two horn lobes inside it and beaded cut-glass facets.',
  params: {
    radius: 0.847,
    width: 0.075,
    cusp: 0.34,
    facets: 7,
    flicker: 0.7,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t = U * 6.2831853;
  float ph = PLAY * 6.2831853;
  float fl = 0.88 + 0.12 * p_flicker * (0.62 * sin(t * 3.0 + ph) + 0.38 * sin(t * 5.0 + ph * 2.0));
  float R = p_radius * (1.0 + 0.014 * p_flicker * sin(t * 2.0 + ph));
  float w = p_width * 0.5 * (0.80 + 0.20 * fl);
  float n = max(3.0, floor(p_facets + 0.5));
  float rot = ph * 0.6 + 0.22 * p_flicker * sin(t + ph);
  float fa = ang - rot;
  float bead = 0.62 + 0.38 * pow(0.5 + 0.5 * cos(fa * n), 1.6);
  float bandW = w * (0.72 + 0.48 * bead);
  float softOn = smoothstep(0.12, 0.30, EDGE);
  float border = 1.0 - smoothstep(0.82, 0.995, max(abs(uv.x), abs(uv.y)));

  // Main caustic ring and its hot inner crest.
  float ringD = abs(r - R) - bandW;
  float ringA = stroke(r - R, bandW);
  float coreA = stroke(r - R, bandW * 0.32) * step(0.55, bead);

  // Soft halo around the ring and dim warm interior, soft themes only.
  float glowA = EDGE * 0.26 * halo(abs(r - R), bandW * 3.0 + 0.035) * border;
  float inside = (1.0 - smoothstep(R * 0.84, R * 0.97, r)) * EDGE * 0.10 * fl * border;

  // Two bold opposite caustic horns (lens lobes) inside the ring.
  float lobe = abs(cos(fa));
  float lensR = R * (0.30 + 0.28 * (1.0 - p_cusp));
  float lensT = R * 0.26 * pow(lobe, 1.6) * (0.65 + 0.35 * bead) + R * 0.015;
  float dLens = abs(r - lensR) - lensT;
  float hornFill = fillw(dLens, 0.5);
  float hornA = hornFill * (0.72 + 0.28 * bead);
  float hornHot = stroke(r - (lensR + lensT * 0.45), R * 0.022) * smoothstep(0.20, 0.90, lobe);
  float hornGlow = EDGE * 0.22 * halo(max(dLens, 0.0), 0.08) * border;

  // Glints sitting on the facet crests.
  float cell = floor((fa / 6.2831853) * n);
  float cellD = abs(fract((fa / 6.2831853) * n) - 0.5) * (6.2831853 / n) * r;
  float glintD = max(abs(r - R) - bandW * 0.50, cellD - bandW * 0.42);
  float glintA = fillw(glintD, 0.3) * step(0.58, bead);
  float glintHi = glintA * (0.65 + 0.35 * sin(t * 4.0 + cell * 1.7));

  float softAlpha = clamp(max(max(max(ringA, hornA), max(glintA, max(coreA * 0.9, hornHot * 0.9))), max(max(glowA, inside), hornGlow)), 0.0, 1.0);
  float flatAlpha = max(max(ringA, hornFill), max(glintA, coreA));
  float alpha = clamp(mix(flatAlpha, softAlpha, softOn), 0.0, 1.0) * on;

  vec3 ringCol = mix(c1, c0, clamp(0.55 + 0.45 * ringA, 0.0, 1.0));
  vec3 hornCol = mix(c0, c2, 0.62 + 0.30 * hornFill);
  vec3 solidCol = mix(ringCol, hornCol, clamp(hornFill * (1.0 - ringA), 0.0, 1.0));
  vec3 hotCol = mix(solidCol, c2, clamp(coreA + hornHot * 0.6 + glintHi, 0.0, 1.0));
  vec3 haloCol = mix(c1, c0, 0.42);
  float solidW = max(max(ringA, hornFill), max(glintA, coreA));
  vec3 rgb = mix(haloCol, hotCol, clamp(solidW / max(alpha, 0.001), 0.0, 1.0));
  float inkD = min(ringD, dLens * 3.0);
  return vec4(inked(rgb, inkD), alpha);
}`,
});

/**
 * The warm firelight pool spilled on the tabletop around the goblet's foot.
 * Soft themes get a soft radial spill; flat themes get a bold warm band behind the caustic ring.
 * c0 = primary centre, c1 = secondary rim of the pool.
 */
export const firePool = defineShape({
  name: 'wine-glass-fire-pool',
  about: 'A soft warm pool of spilled firelight on a tabletop, a bold warm band in flat styles.',
  params: {
    radius: 0.94,
    power: 1.7,
    flicker: 0.7,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open);
  float r = length(uv);
  float t = U * 6.2831853;
  float ph = PLAY * 6.2831853;
  float fl = 0.84 + 0.16 * p_flicker * (0.6 * sin(t * 3.0 + ph) + 0.4 * sin(t * 5.0 + ph * 2.0));
  float R = p_radius * (0.97 + 0.03 * fl);
  float soft = smoothstep(0.12, 0.30, EDGE);
  float border = 1.0 - smoothstep(0.80, 0.995, max(abs(uv.x), abs(uv.y)));
  float x = clamp(1.0 - r / max(R, 0.05), 0.0, 1.0);
  float softA = clamp((pow(x, max(p_power, 0.2)) * 0.58 + 0.26 * halo(max(r - R * 0.92, 0.0), 0.20)) * fl, 0.0, 1.0) * border;
  float bandD = abs(r - R * 0.84) - R * 0.17;
  float flatA = fillw(bandD, 0.9);
  float a = clamp(mix(flatA, softA, soft), 0.0, 1.0) * on;
  vec3 softCol = mix(c1, c0, pow(x, max(p_power, 0.2)));
  vec3 flatCol = mix(c1, c0, clamp(1.0 - abs(r - R * 0.84) / max(R * 0.17, 0.01), 0.0, 1.0));
  vec3 rgb = mix(flatCol, softCol, soft);
  float edgeD = mix(bandD, r - R, soft);
  return vec4(inked(rgb, edgeD), a);
}`,
});
