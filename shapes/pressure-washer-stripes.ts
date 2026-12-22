import { defineShape } from '../core/define.ts';

/**
 * The grimy ground patch and the clean wet stripes a pressure washer cuts through it. Each stripe row is laid
 * across the patch; rows already passed are washed clean, the active row is clean behind the moving spray front,
 * with a ridge of pushed dirt and a churning foam splash at the contact point.
 */
export const washerGrime = defineShape({
  name: 'pressure-washer-grime',
  about: 'A mottled grimy patch cut into successive clean glossy wet stripes, with a pushed dirt ridge and foam at the spray contact.',
  params: { lanes: 4, row: 0, front: -2, cx: 0, cy: 0, hit: 0, band: 0.66, gloss: 0.75, mottle: 0.7, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 patchHalf = SIZE * vec2(0.94, 0.86);
  float rag = 0.06 * (fbm(p * 2.3 + vec2(p_seed * 5.1, p_seed * 1.7)) - 0.5) + 0.025 * (vnoise(p * 8.7 + p_seed * 3.0) - 0.5);
  vec2 q = abs(p) - (patchHalf - 0.07);
  float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.07;
  float d = box + rag;

  float innerY = SIZE.y * 0.84;
  float pitch = 2.0 * innerY / max(1.0, p_lanes);
  float laneQ = (innerY - p.y) / pitch;
  float r = floor(laneQ);
  float fy = laneQ - r - 0.5;
  float rowValid = step(0.0, r) * step(r, p_lanes - 0.5);
  float dir = (mod(r, 2.0) < 0.5) ? 1.0 : -1.0;
  float xp = SIZE.x * 0.94;
  float frontU = p_front * dir;
  float uAlong = p.x * dir;
  float ahead = uAlong - frontU;
  float edgeRag = 0.055 * (vnoise(vec2(p.y * 4.1 + p_seed * 3.0, r * 2.7 + 1.3)) - 0.5);
  float cut = 1.0 - smoothstep(-0.03, 0.03, uAlong - (frontU + edgeRag));
  float done = step(r, p_row - 0.5);
  float actRow = step(abs(r - p_row), 0.5);
  float covered = max(done, actRow * cut);
  float xrag = 0.04 * (vnoise(vec2(p.y * 6.3 + p_seed * 2.0, 2.1)) - 0.5);
  float xmask = 1.0 - smoothstep(xp - 0.05, xp + 0.02, abs(p.x) + xrag);
  float bandRag = 0.055 * (vnoise(vec2(p.x * 3.2 + p_seed * 7.0, r * 5.1 + 0.7)) - 0.5);
  float bandHalf = 0.5 * p_band;
  float inBand = 1.0 - smoothstep(bandHalf - 0.03, bandHalf + 0.03, abs(fy) + bandRag);
  float stripe = rowValid * covered * inBand * xmask;

  float mott = fbm(p * vec2(2.1, 2.8) + vec2(p_seed * 6.1, 2.3));
  float fine = vnoise(p * 12.0 + p_seed * 4.0);
  float drag = vnoise(vec2(p.x * 2.4 + p_seed * 5.0, p.y * 8.0 + 1.6 * mott));
  float dirtTone = clamp(0.62 + p_mottle * (0.9 * (mott - 0.5) + 0.35 * (drag - 0.5)), 0.12, 1.25);
  vec3 dirt = c0 * (0.6 + 0.5 * dirtTone);
  float patchMask = smoothstep(0.5, 0.8, mott * 0.62 + fine * 0.38);
  dirt = mix(dirt, c0 * 0.52, 0.5 * patchMask * p_mottle);
  float speck = smoothstep(0.84, 0.95, vnoise(p * 24.0 + p_seed * 6.0));
  dirt = mix(dirt, c0 * 0.46, 0.55 * speck);

  float wetStreak = vnoise(vec2(p.x * 1.6 + p_seed * 4.0, fy * 8.5 + r * 3.1));
  float wetFine = vnoise(vec2(p.x * 5.8 + p_seed * 2.0, fy * 24.0));
  float wet = 0.6 * wetStreak + 0.4 * wetFine;
  float glossMask = smoothstep(0.52, 0.86, wet);
  vec3 clean = mix(c1 * 0.62, c1, 0.3 + 0.7 * wet);
  clean = mix(clean, c2, p_gloss * 0.72 * glossMask);

  float rimBase = rowValid * covered * xmask;
  float rim = rimBase * (1.0 - smoothstep(0.0, 0.07, abs(abs(fy) - bandHalf)));

  float ridgeAlong = actRow * rowValid * smoothstep(-0.02, 0.015, ahead) * (1.0 - smoothstep(0.02, 0.16, ahead));
  float ridgeBand = 1.0 - smoothstep(bandHalf + 0.04, bandHalf + 0.14, abs(fy));
  float ridge = ridgeAlong * ridgeBand * xmask;
  float crest = actRow * rowValid * xmask * (1.0 - smoothstep(0.0, 0.035, abs(ahead - 0.02))) * ridgeBand;
  dirt = mix(dirt, c0 * 0.56, 0.72 * ridge);
  dirt = mix(dirt, mix(c2, c1, 0.3), p_gloss * 0.7 * crest);

  vec2 pc = p - vec2(p_cx, p_cy);
  float cr = length(pc);
  float ang = atan(pc.y, pc.x);
  float churn = vnoise(vec2(ang * 3.2 + p_seed * 4.0, cr * 14.0 - T * 11.0));
  float churn2 = vnoise(vec2(ang * 6.0 - p_seed, cr * 26.0 - T * 17.0));
  float splash = p_hit * (1.0 - smoothstep(0.04, 0.3 + 0.06 * churn, cr));
  float ringR = 0.2 + 0.06 * churn;
  float ring = p_hit * (1.0 - smoothstep(0.0, 0.045, abs(cr - ringR))) * (0.45 + 0.55 * churn2);
  vec3 foam = mix(c1, c2, 0.35 + 0.55 * churn2);
  foam = mix(foam, c2, 0.45 * smoothstep(0.55, 0.9, churn));

  vec3 col = mix(dirt, clean, stripe);
  col = mix(col, c2, p_gloss * 0.32 * rim * (0.35 + 0.65 * wet));
  col = mix(col, foam, splash * (0.8 + 0.2 * p_gloss));
  col = mix(col, mix(c1, c2, 0.65), ring * 0.85);
  if (EDGE < 0.2) {
    float big = hash21(floor(p * 2.4) + p_seed * 5.0);
    float cell = hash21(floor(p * 4.6) + p_seed * 2.0);
    vec3 fd = mix(c0 * 0.7, c0 * 1.0, step(0.5, big));
    fd = mix(fd, c0 * 0.58, step(0.78, cell));
    vec3 fc = mix(c1 * 0.82, c1, step(0.45, wet));
    fc = mix(fc, c2, step(0.56, wet) * step(0.3, p_gloss));
    col = mix(fd, fc, step(0.5, stripe));
    col = mix(col, c0 * 0.55, step(0.42, ridge));
    col = mix(col, foam, step(0.4, splash));
    col = mix(col, mix(c1, c2, 0.65), step(0.5, ring));
    col = floor(col * 4.0 + 0.5) / 4.0;
  }
  return vec4(inked(col, d * 1.2), fillw(d, 0.3));
}`,
});

/** Top-down painted pressure washer lance for the flat views: spray gun body, grip, shaft and bell nozzle. */
export const washerWand = defineShape({
  name: 'pressure-washer-wand',
  about: 'A top-down pressure washer gun and lance painted in plan for flat hosts.',
  params: { seed: 1 },
  glsl: `float wwSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.42, 0.16);
  float dShaft = wwSeg(p, vec2(-0.16, 0.0), vec2(0.20, 0.0)) - 0.038;
  float dBell = length((p - vec2(0.245, 0.0)) * vec2(1.0, 1.12)) - 0.058;
  float dTip = wwSeg(p, vec2(0.255, 0.0), vec2(0.31, 0.0)) - 0.028;
  float dBody = wwSeg(p, vec2(-0.16, 0.0), vec2(-0.28, 0.005)) - 0.075;
  float dGrip = wwSeg(p, vec2(-0.27, 0.03), vec2(-0.35, 0.1)) - 0.045;
  float dTrig = wwSeg(p, vec2(-0.19, -0.03), vec2(-0.22, -0.1)) - 0.025;
  float d = min(min(dShaft, dBell), min(dTip, min(dBody, min(dGrip, dTrig))));
  float metal = 0.5 + 0.5 * sin(p.x * 26.0 + p_seed * 3.0);
  vec3 shaft = mix(c0 * 0.72, c0, 0.45 + 0.35 * metal);
  shaft = mix(shaft, c2, 0.6 * (1.0 - smoothstep(0.0, 0.018, abs(p.y - 0.014))));
  vec3 body = mix(c1 * 0.6, c0, 0.45);
  vec3 bell = mix(c0 * 0.8, c2, 0.35 + 0.35 * metal);
  bell = mix(bell, c2, 1.0 - smoothstep(0.0, 0.02, abs(length(p - vec2(0.245, 0.0)) - 0.042)));
  vec3 col = shaft;
  col = mix(col, body, fillw(dBody, 0.2));
  col = mix(col, body * 0.8, fillw(min(dGrip, dTrig), 0.2));
  col = mix(col, bell, fillw(min(dBell, dTip), 0.2));
  if (EDGE < 0.2) col = floor(col * 5.0 + 0.5) / 5.0;
  return vec4(inked(col, d * 2.6), fillw(d, 0.16));
}`,
});
