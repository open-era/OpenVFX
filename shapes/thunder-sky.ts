// Distant thunder-flash shapes: a top-heavy backlit storm sky wash (fx.post), a billowing cumulus horizon cloud bank,
// and a far-away jagged forked bolt silhouette dropping from the upper cloud deck. All WGSL-portable (bounded loops,
// no break/continue, no literal colour vectors).
import { defineShape } from '../core/define.ts';

/**
 * Whole-screen atmospheric sky brightening for distant lightning (fx.post). Strongest at the top of the view and
 * fading cleanly toward the bottom, broken up by backlit storm-cloud billows and an electric epicentre above the
 * distant strike. c0 is the main overhead sky brightening (primary), c1 the deep atmospheric storm scatter (secondary),
 * c2 the electric cloud-rift and epicentre highlight (accent).
 */
export const thunderSky = defineShape({
  name: 'thunder-sky',
  about: 'A top-heavy whole-screen storm-sky brightening with backlit cloud billows and an electric epicentre.',
  params: { falloff: 1.35, clouds: 0.75, focusX: 0.0, crown: 0.7, stepped: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
  // uv.y runs -1 (bottom) to +1 (top). Map to 0 at bottom, 1 at top of view.
  float yTop = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float skyGrad = pow(yTop, max(p_falloff, 0.25));
  // Keep hash coordinates bounded so noise stays crisp on every GPU.
  float sx = fract(PLAY * 13.37) * 5.0;
  float sy = fract(PLAY * 29.71) * 5.0;
  vec2 cloudUv = vec2(uv.x * ASPECT * 1.1 + sx, yTop * 2.0 + sy);
  float billow = fbm(cloudUv);
  float wisp = vnoise(cloudUv * 2.3 + vec2(2.3, 1.1));
  float cloudPat = smoothstep(0.20, 0.84, billow * 0.74 + wisp * 0.26);
  float canopy = mix(1.0, 0.60 + 0.60 * cloudPat, p_clouds);

  // Horizontal epicentre brightening above where the distant horizon bolt strikes.
  float dx = (uv.x - p_focusX) * ASPECT;
  float dy = uv.y - 0.42;
  float epi = exp(-(dx * dx * 1.0 + dy * dy * 1.3)) * smoothstep(0.10, 0.62, yTop);

  // Fade completely to zero near the bottom so the ground stays dark and uncluttered.
  float bottomClear = smoothstep(0.0, 0.16, yTop);
  float rawA = clamp((skyGrad * canopy * 0.94 + epi * 0.44 * p_crown) * bottomClear, 0.0, 1.0);
  // Stylized graphic contour bands in flat/pixel themes while keeping smooth post alpha.
  float banded = floor(rawA * 4.5 + 0.22) / 4.5;
  float a = mix(rawA, mix(rawA, banded, 0.38), p_stepped);

  // Balanced three-role blend: secondary in deep lower scatter & cloud undersides, primary carrying the bright
  // overhead sky illumination, and accent highlighting the electric upper cloud rifts and strike epicentre.
  float upperMix = smoothstep(0.12, 0.62, yTop * 0.80 + cloudPat * 0.28);
  float rift = smoothstep(0.54, 0.85, billow * 0.65 + wisp * 0.35) * smoothstep(0.30, 0.90, yTop);
  float crownMix = clamp(epi * 0.46 * p_crown + rift * 0.44, 0.0, 0.60);
  vec3 col = mix(c1, c0, upperMix);
  col = mix(col, c2, crownMix);
  return vec4(col, a);
}`,
});

/**
 * Backlit distant billowing cumulus storm-cloud bank silhouetted along the horizon. Built in aspect-corrected space
 * from overlapping round cumulus domes smoothly joined over a flat horizon base, keeping all coverage strictly inside
 * its quad so no edge clips. Closes by sinking smoothly below the horizon line as one unbroken silhouette so flat and
 * pixel themes never break into disconnected dots or alpha ghosts.
 * c0 is the backlit storm-cloud body (secondary), c1 the lit upper billows (primary), c2 the bright silver-lining rim (accent).
 */
export const stormRidge = defineShape({
  name: 'storm-ridge',
  about: 'A backlit distant cumulus storm-cloud bank along the horizon with a glowing silver-lining crest.',
  params: { reveal: 1.0, rim: 0.085, focusX: 0.0, billow: 0.75, soft: 1.0 },
  glsl: `float sminCloud(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float cloudDome(vec2 q, vec2 c, float r) {
  return length(q - c) - r;
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  float shift = (fract(PLAY * 7.13) - 0.5) * 0.22;
  float hScale = 0.68 + 0.44 * p_billow;
  float baseY = -0.46;
  // Work in aspect-corrected coordinates so every cumulus dome is genuinely round and puffy, never squashed.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float maxX = ASPECT * 0.74;
  // Sink the cloud mass smoothly into the horizon line as reveal drops to 0: stays one unified silhouette all the way.
  float sink = (1.0 - rev) * (0.62 * hScale + 0.28);

  float d = 10.0;
  d = sminCloud(d, cloudDome(q, vec2(-maxX * 0.72 + shift * 0.5, baseY - sink + 0.02 * hScale), 0.34 * hScale), 0.12);
  d = sminCloud(d, cloudDome(q, vec2(-maxX * 0.42 + shift * 0.7, baseY - sink + 0.16 * hScale), 0.48 * hScale), 0.14);
  d = sminCloud(d, cloudDome(q, vec2(-maxX * 0.12 + shift,       baseY - sink + 0.28 * hScale), 0.56 * hScale), 0.15);
  d = sminCloud(d, cloudDome(q, vec2( maxX * 0.18 + shift * 0.8, baseY - sink + 0.26 * hScale), 0.54 * hScale), 0.15);
  d = sminCloud(d, cloudDome(q, vec2( maxX * 0.48 + shift * 0.6, baseY - sink + 0.14 * hScale), 0.44 * hScale), 0.13);
  d = sminCloud(d, cloudDome(q, vec2( maxX * 0.74 + shift * 0.4, baseY - sink + 0.02 * hScale), 0.32 * hScale), 0.12);

  // Crisp flat storm-cloud horizon base cut cleanly at baseY, strictly inside quad bounds.
  float dBase = baseY - uv.y;
  float dCloud = max(d, dBase);

  // Clean cutoff before flat/pixel themes could ever leave a 1-art-pixel sliver along baseY.
  float visible = step(mix(0.32, 0.08, EDGE), rev);
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));
  float body = fillw(dCloud, 0.30) * visible * edgeGuard;

  // Backlit silver-lining crest strictly along the upper rounded cloud tops.
  float aboveBase = smoothstep(baseY + 0.03, baseY + 0.16, uv.y);
  float rimW = p_rim * (0.45 + 0.55 * rev);
  float innerRim = fillw(abs(d + rimW * 0.42) - rimW * 0.62, 0.18) * body * aboveBase;

  // Brightest silver-lining illumination directly behind the distant bolt focus.
  float epi = exp(-3.4 * (uv.x - p_focusX) * (uv.x - p_focusX));
  float topShade = smoothstep(baseY - 0.02, baseY + 0.62 * hScale, uv.y);
  float litBillow = clamp(topShade * (0.45 + 0.38 * epi), 0.0, 0.86);

  vec3 bodyCol = mix(c0, c1, litBillow);
  bodyCol = mix(bodyCol, c2, clamp(innerRim * (0.58 + 0.42 * epi), 0.0, 0.95));
  bodyCol = inked(bodyCol, dCloud * 0.82);

  // Soft themes get an atmospheric backlit sky corona rising off the cloud tops, fading cleanly inside the quad.
  float outerHalo = halo(max(d, 0.0), 0.42) * smoothstep(baseY - 0.06, baseY + 0.08, uv.y) * rev * visible * edgeGuard;
  float glowA = p_soft * outerHalo * (0.46 + 0.42 * epi);
  vec3 glowCol = mix(c1, c2, 0.32 + 0.46 * epi);

  float a = body + glowA * (1.0 - body);
  vec3 rgb = (bodyCol * body + glowCol * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Far-away jagged forked lightning bolt silhouette near the horizon. Drops from the upper cloud deck down behind
 * the cumulus horizon bank and fades cleanly inside its quad before every border. Animates out by narrowing width
 * to 0 with a crisp minimum cutoff so flat and pixel themes stay razor-sharp with zero ghosts or hairline threads.
 * c0 is the incandescent filament core (core), c1 the electric main channel (primary), c2 the outer corona and forks (accent).
 */
export const distantBolt = defineShape({
  name: 'distant-bolt',
  about: 'A far-away jagged lightning bolt silhouette dropping from clouds to the distant horizon.',
  params: { jag: 0.45, width: 0.048, forks: 2.0, reach: 1.0, glowAmt: 1.0, lean: 0.0 },
  glsl: `float dBoltKink(float idx, float s) {
  return hash21(vec2(idx, s)) * 2.0 - 1.0;
}
float dBoltSeg(vec2 p, vec2 a, vec2 b, out float segT) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  segT = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * segT);
}
vec2 dBoltPoint(int idx, float jag, float lean, float s) {
  float fi = float(idx);
  float t = fi / 6.0;
  float endPin = sin(t * 3.14159);
  float x = (dBoltKink(fi + 1.0, s) * 0.56 * jag * endPin) + lean * (t - 0.5) * 0.44;
  float y = mix(-0.78, 0.78, t);
  return vec2(x, y);
}
vec4 shape(vec2 uv) {
  float s1 = 1.7 + fract(SEED * 37.3 + PLAY * 19.1) * 43.0;
  float wBase = max(p_width, 0.0);
  float dMain = 10.0;
  float mainT = 0.0;
  vec2 prev = dBoltPoint(0, p_jag, p_lean, s1);
  for (int i = 1; i <= 6; i++) {
    vec2 next = dBoltPoint(i, p_jag, p_lean, s1);
    float lt;
    float ds = dBoltSeg(uv, prev, next, lt);
    float segGlobalT = (float(i - 1) + lt) / 6.0;
    float pick = step(ds, dMain);
    dMain = mix(dMain, ds, pick);
    mainT = mix(mainT, segGlobalT, pick);
    prev = next;
  }

  // Leader illuminates from upper cloud deck (t = 1) down behind the horizon bank (t = 0).
  float lit = p_reach >= 0.99 ? 1.0 : smoothstep(0.95 - p_reach, 1.01 - p_reach, mainT);
  float taper = smoothstep(0.0, 0.10, mainT) * (1.0 - smoothstep(0.88, 1.0, mainT));
  float w = wBase * (0.72 + 0.48 * taper);

  // Two crisp distant side forks branching off the upper/mid main channel (bounded loop, no early exit).
  float dFork = 10.0;
  float forkMask = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, p_forks);
    int rootIdx = k == 0 ? 4 : 3;
    vec2 rPt = dBoltPoint(rootIdx, p_jag, p_lean, s1);
    float dirSign = (mod(fk + floor(PLAY * 2.0), 2.0) < 0.5) ? 1.0 : -1.0;
    float hA = hash21(vec2(s1 + 9.0, fk * 5.0 + 1.0));
    float hB = hash21(vec2(s1 + 17.0, fk * 5.0 + 2.0));
    vec2 midPt = rPt + vec2(dirSign * (0.16 + 0.18 * p_jag * hA), -(0.18 + 0.09 * hB));
    vec2 tipPt = midPt + vec2(dirSign * (0.13 + 0.16 * p_jag * hB), -(0.20 + 0.10 * hA));
    float t1;
    float t2;
    float ds1 = dBoltSeg(uv, rPt, midPt, t1);
    float ds2 = dBoltSeg(uv, midPt, tipPt, t2);
    float df = min(ds1, ds2);
    float fProgress = ds1 < ds2 ? t1 * 0.5 : 0.5 + t2 * 0.5;
    float rootT = float(rootIdx) / 6.0;
    float fLit = clamp((p_reach - (1.0 - rootT)) * 8.0, 0.0, 1.0);
    float fFade = on * fLit * (1.0 - 0.50 * smoothstep(0.55, 1.0, fProgress));
    float closer = step(df, dFork);
    dFork = mix(dFork, df, closer);
    forkMask = mix(forkMask, fFade, closer);
  }

  float edgeGuard = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float minW = mix(0.012, 0.002, EDGE);
  float activeW = step(minW, wBase);
  float mainBody = fillw(dMain - w * 1.12, 0.14) * lit * activeW * edgeGuard;
  float mainCore = fillw(dMain - w * 0.52, 0.12) * lit * activeW * edgeGuard;
  float forkBody = fillw(dFork - wBase * 0.72, 0.14) * forkMask * activeW * edgeGuard;
  float body = max(mainBody, forkBody);

  // Hot c0 core inside vivid c1 main trunk, with electric c2 highlighting the branching forks (never a hollow rim).
  vec3 boltCol = mix(c2, c1, clamp(mainBody / max(body, 1e-4), 0.0, 1.0));
  boltCol = mix(boltCol, c0, clamp(mainCore / max(body, 1e-4), 0.0, 1.0));

  // Soft electric corona on soft-edged themes; flat/pixel themes stay razor-sharp and ghost-free.
  float dGlow = min(dMain, dFork + (1.0 - step(0.05, forkMask)) * 5.0);
  float glowA = p_glowAmt * EDGE * halo(max(dGlow - w, 0.0), 0.32) * lit * activeW * edgeGuard * 0.90;
  vec3 glowCol = mix(c2, c1, clamp(halo(max(dGlow - w, 0.0), 0.16), 0.0, 1.0));

  float a = body + glowA * (1.0 - body);
  vec3 rgb = (boltCol * body + glowCol * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
