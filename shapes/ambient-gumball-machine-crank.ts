// Shapes for ambient.gumball-machine-crank: a vintage machined brass coin-slot escutcheon plate,
// a round copper coin catching lamp light as it drops into the slot, a travelling rim glint,
// and concentric brass chime echo waves.
import { defineShape } from '../core/define.ts';

/**
 * Machined vertical brass coin-slot escutcheon plate with bevelled shoulder, recessed throat,
 * narrow vertical slot opening and top/bottom dome rivets.
 * c0: brushed brass body (secondary), c1: lit brass bevel shoulder (primary), c2: specular lip flash (core).
 */
export const brassSlotPlate = defineShape({
  name: 'gumball-brass-slot-plate',
  about:
    'A vertical rounded brass coin-slot escutcheon plate with bevelled collar, rivets and narrow vertical slot: ' +
    'c0 brushed body, c1 lit bevel shoulder, c2 specular lip highlight.',
  params: {
    /** Brief lip highlight when the coin clicks into the slot, 0..1. */
    flash: 0,
    /** Specular sheen strength multiplier. */
    glint: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier for crisp bevel lines in toon/pixel. */
    chunk: 1,
  },
  thin: '',
  glsl: `
float gbSdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float asp = max(ASPECT, 0.35);
  vec2 q = vec2(uv.x * asp, uv.y);

  // Outer vertical stadium-shaped brass escutcheon plate (comfortably inside quad with glow/ink margin).
  float dPlate = gbSdRoundBox(q, vec2(0.50, 0.80), 0.30);
  float dInner = gbSdRoundBox(q, vec2(0.41, 0.70), 0.23);
  float dCollar = gbSdRoundBox(q, vec2(0.16, 0.44), 0.09);
  float dSlit = gbSdRoundBox(q, vec2(0.056, 0.36), 0.028);

  // Two machined dome rivets at top and bottom of the escutcheon plate.
  vec2 rv = vec2(q.x, abs(q.y) - 0.57);
  float dRivet = length(rv) - 0.062;

  float bodyCov = fillw(dPlate, 0.20);
  float innerMask = fillw(dInner, 0.16);
  float collarMask = fillw(dCollar, 0.16);
  float slitMask = fillw(dSlit, 0.12);
  float rivetMask = fillw(dRivet, 0.14);

  // Brushed vertical metallic grain & top-left lamp falloff.
  float grain = vnoise(vec2(q.x * 26.0, q.y * 5.0 + floor(PLAY * 41.0) * 0.7));
  float lamp = clamp(0.52 - 0.38 * q.x + 0.32 * q.y, 0.0, 1.0);
  float glintK = clamp(p_glint, 0.3, 2.0);

  // Predominantly deeper brushed c0 (secondary) body with crisp lit c1 (primary) bevels so the bright copper coin pops clearly against it.
  vec3 outerBevel = mix(c0, c1, clamp(0.26 + 0.44 * lamp + 0.10 * grain, 0.0, 1.0));
  vec3 innerFace = mix(c0 * 0.88, c1, clamp(0.12 + 0.28 * lamp + (1.0 - S) * 0.12 * grain, 0.0, 1.0));
  vec3 rgb = mix(outerBevel, innerFace, innerMask);

  // Crisp bevel step line between outer collar and inner recessed face.
  float bevelW = 0.017 * p_chunk;
  float bevelLine = stroke(dInner, max(bevelW, 0.75 * PIXEL));
  rgb = mix(rgb, mix(c1, c2, 0.52), bevelLine * (0.58 + 0.25 * lamp));

  // Recessed coin-guide dish with bright machined rim catching lamp light + coin click flash.
  vec3 collarCol = mix(c0 * 0.58, c1, clamp(0.16 + 0.36 * lamp + 0.38 * p_flash, 0.0, 1.0));
  rgb = mix(rgb, collarCol, collarMask);
  float lipW = 0.019 * p_chunk;
  float lipLine = stroke(dSlit, max(lipW, 0.88 * PIXEL));
  rgb = mix(rgb, mix(c1, c2, clamp(0.45 + 0.50 * p_flash * glintK, 0.0, 1.0)), lipLine * 0.94);

  // Deep recessed vertical slot opening (darkened from c0, never a fixed colour).
  vec3 slitDark = c0 * 0.14;
  rgb = mix(rgb, slitDark, slitMask);

  // Top & bottom dome rivets with specular dot.
  float rivSpec = (1.0 - smoothstep(0.0, 0.05, length(rv - vec2(-0.02, 0.02))));
  vec3 rivetCol = mix(c0 * 0.72, mix(c1, c2, 0.65), clamp(0.35 + 0.65 * rivSpec, 0.0, 1.0));
  rgb = mix(rgb, rivetCol, rivetMask);

  // Soft outer lamp halo around the brass plate on soft themes only.
  float haloA = (1.0 - S) * EDGE * 0.20 * (0.45 + 0.55 * p_flash) * glintK * halo(max(dPlate, 0.0), 0.16);
  float a = clamp(max(bodyCov, haloA), 0.0, 1.0);
  rgb = inked(rgb, dPlate * 1.15);
  a *= step(mix(0.0, 0.8 * px, S), 0.50);
  return vec4(rgb, a);
}`,
});

/**
 * Round copper coin dropping from upper-left into the narrow vertical brass slot, turning cleanly
 * edge-on as it reaches the slot opening while catching a bright diagonal lamp-light glint.
 * c0: bright copper face (primary), c1: milled rim & edge thickness (accent/secondary), c2: lamp specular glint (core).
 */
export const copperCoin = defineShape({
  name: 'gumball-copper-coin',
  about:
    'A round copper coin with milled edge thickness, embossed inner ring, diagonal lamp glint and clean slot-lip ' +
    'clipping as it turns edge-on into the narrow brass slot: c0 face, c1 milled edge, c2 lamp sheen.',
  params: {
    /** Horizontal perspective squash (0.95 = round face, 0.26 = narrow edge-on aligning with the vertical slot). */
    turn: 0.9,
    /** Slot-lip vertical clip level in uv.y (-1.5 = unclipped, 0 = halfway inside slot, 1.2 = fully swallowed). */
    clipY: -1.5,
    /** Diagonal lamp-light specular sweep position across the coin face (-1.5..1.5). */
    glintPos: 0,
    /** Lamp glint brightness/width multiplier. */
    glintStr: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier. */
    chunk: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float turn = clamp(p_turn, 0.22, 1.0);
  float R = 0.72;

  // Milled 3D coin thickness offset slightly right as the coin turns edge-on toward the vertical slot.
  float thick = (1.0 - turn) * 0.20 + 0.05;
  vec2 faceP = vec2(uv.x / turn, uv.y);
  vec2 backP = vec2((uv.x - thick) / turn, uv.y);

  float dFace = (length(faceP) - R) * turn;
  float dBack = (length(backP) - R) * turn;
  float dCoin = min(dFace, dBack);

  // Clean horizontal clip at the slot lip so the turned coin slips straight inside the narrow slot throat.
  float dClip = p_clipY - uv.y;
  float dAll = max(dCoin, dClip);
  float cov = fillw(dAll, 0.16);

  float faceMask = fillw(max(dFace, dClip), 0.14);
  float edgeMask = clamp(cov - faceMask * 0.85, 0.0, 1.0);

  // Embossed circular inner rim & subtle stamped crest on the round copper face.
  float rFace = length(faceP);
  float dEmbRim = abs(rFace - R * 0.74) * turn;
  float rimW = 0.026 * p_chunk * max(turn, 0.4);
  float embRim = stroke(dEmbRim, max(rimW, 0.75 * PIXEL)) * faceMask;

  float dStamp = (abs(faceP.x) + abs(faceP.y) - R * 0.30) * turn;
  float stampMask = fillw(dStamp, 0.16) * faceMask;

  // Diagonal lamp-light specular reflection sweeping across the round coin face on its way in.
  float glintK = clamp(p_glintStr, 0.3, 2.2);
  float diag = faceP.x * 0.72 + faceP.y * 0.69;
  float bandW = 0.17 + 0.08 * glintK;
  float glintSoft = 1.0 - smoothstep(0.0, bandW, abs(diag - p_glintPos));
  float glintFlat = step(abs(diag - p_glintPos), bandW * 0.62);
  float glintCov = mix(glintSoft, glintFlat, S) * faceMask;

  // Crisp bright catch-light right at the slot lip contact.
  float lipCatch = (1.0 - smoothstep(0.0, 0.11, abs(uv.y - p_clipY))) * step(-0.95, p_clipY) * cov;

  // Bright warm copper face (c0 dominant) contrasting against the darker brushed brass plate.
  float shade = clamp(0.62 - 0.28 * faceP.x + 0.30 * faceP.y, 0.0, 1.0);
  vec3 faceCol = mix(c1, c0, clamp(0.58 + 0.40 * shade, 0.0, 1.0));
  faceCol = mix(faceCol, mix(c0, c2, 0.45), embRim * 0.78);
  faceCol = mix(faceCol, mix(c0, c2, 0.32), stampMask * 0.45);
  faceCol = mix(faceCol, c2, clamp(glintCov * (0.76 + 0.22 * glintK) + lipCatch * 0.62, 0.0, 1.0));

  vec3 edgeCol = mix(c1, mix(c0, c2, 0.45), 0.35 + 0.35 * clamp(uv.y + 0.5, 0.0, 1.0));
  vec3 rgb = mix(edgeCol, faceCol, clamp(faceMask + (1.0 - edgeMask) * 0.2, 0.0, 1.0));

  float haloA = (1.0 - S) * EDGE * 0.32 * glintK * (0.4 + 0.6 * glintCov) * halo(max(dAll, 0.0), 0.18);
  float a = clamp(max(cov, haloA), 0.0, 1.0);

  a *= step(p_clipY, R - 0.04) * step(mix(0.0, 0.8 * px, S), R - max(p_clipY, -R));
  rgb = inked(rgb, dAll * 1.15);
  return vec4(rgb, a);
}`,
});

/**
 * Sharp travelling specular glint running down the brass slot's vertical rim after the coin slips in.
 * c0: accent flare & rim sheen, c1: blazing core pinprick, c2: primary trailing catch-light.
 */
export const slotRimGlint = defineShape({
  name: 'gumball-slot-rim-glint',
  about:
    'A bright four-pointed specular glint and metallic edge streak sliding down the brass coin slot rim: ' +
    'c0 accent flare, c1 hot core centre, c2 warm rim trail.',
  params: {
    /** Glint travel along the slot rim from top (0) to bottom (1). */
    travel: 0.3,
    /** Size and brightness of the travelling glint star, 0..2. */
    strength: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier. */
    chunk: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float str = clamp(p_strength, 0.0, 2.2);
  float alive = step(0.04, str);

  // Glint centre glides straight down the right bevelled lip of the vertical slot (within -0.38..+0.38 for generous quad margin).
  float gy = mix(0.38, -0.38, clamp(p_travel, 0.0, 1.0));
  vec2 d = uv - vec2(0.0, gy);

  // Crisp 4-pointed diamond/lens star flare centred on the travelling glint point.
  float starR = (0.17 + 0.085 * str) * (0.88 + 0.12 * p_chunk);
  float ax = abs(d.x);
  float ay = abs(d.y);
  float pinch = 0.21 + 0.05 * S;
  float hSpike = max(ax / max(starR * 1.18, 1e-4) + ay / max(starR * pinch, 1e-4), 0.0) - 1.0;
  float vSpike = max(ay / max(starR * 1.32, 1e-4) + ax / max(starR * pinch, 1e-4), 0.0) - 1.0;
  float dStar = min(hSpike, vSpike) * starR * pinch;

  // Vertical sheen trail hugging the brass rim just behind the travelling glint (above gy).
  float trailLen = 0.28 * clamp(str, 0.35, 1.35);
  float dyTrail = uv.y - gy;
  float inTrail = smoothstep(0.0, 0.035, dyTrail) * (1.0 - smoothstep(0.0, max(trailLen, 0.04), dyTrail));
  float rimW = (0.016 + 0.008 * str) * p_chunk;
  float trailSoft = stroke(d.x, rimW) * inTrail * 0.85;
  float trailFlat = step(ax, max(rimW * 0.92, 0.95 * PIXEL)) * step(0.0, dyTrail) * step(dyTrail, trailLen * 0.72);
  float trailCov = mix(trailSoft, trailFlat, S);

  float starCov = mix(
    max(fillw(dStar, 0.14), EDGE * 0.85 * halo(max(dStar, 0.0), starR * 0.50)),
    fillw(dStar, 0.10) * step(1.1 * px, starR),
    S
  );

  // Hot white-core pinprick inside the star centre.
  float dPin = length(d) - starR * 0.25;
  float pinCov = fillw(dPin, 0.15);

  float edgeFade = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y)));
  float a = clamp(max(starCov, trailCov), 0.0, 1.0) * alive * mix(edgeFade, 1.0, S);
  vec3 rgb = mix(c2, c0, clamp(starCov * 1.15 + 0.25, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(pinCov * 0.95 + starCov * 0.45, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * Concentric metallic chime echo ripples radiating outward from the brass slot when the coin clicks home.
 * c0: primary chime wave (accent), c1: hot inner chime edge (core), c2: trailing echo tint (primary).
 */
export const slotChimeWaves = defineShape({
  name: 'gumball-chime-waves',
  about:
    'One to three concentric metallic chime ripples radiating from the coin slot, with spacing shaped by pitch ' +
    'and echo count/reach shaped by echo: c0 accent wave, c1 hot core ridge, c2 warm echo tint.',
  params: {
    /** Layer progress 0..1 over the chime ring duration. */
    progress: 0.3,
    /** Acoustic pitch multiplier (higher pitch = tighter spacing and brisker ripples). */
    pitch: 1,
    /** Echo strength (controls visibility and reach of secondary trailing echo rings). */
    echo: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Theme chunk multiplier. */
    chunk: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Gentle harmonic resonance on smooth themes; full unbroken chime circles on pixel themes so rings never break at top/bottom.
  float harmonic = PIXEL > 0.0 ? 1.0 : (0.86 + 0.14 * cos(ang * 2.0));
  float prog = clamp(p_progress, 0.0, 1.0);
  float pitchK = clamp(p_pitch, 0.5, 2.0);
  float echoK = clamp(p_echo, 0.3, 2.0);

  // Tighter echo spacing at higher chime pitches.
  float gap = mix(0.24, 0.13, clamp((pitchK - 0.65) / 1.0, 0.0, 1.0));
  float maxA = 0.0;
  vec3 accRgb = c0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float delay = fi * gap;
    float span = max(0.35, 1.0 - delay);
    float localU = clamp((prog - delay) / span, 0.0, 1.0);
    float started = step(delay + 0.001, prog) * step(prog, 0.995);

    // Primary ring always draws; 2nd & 3rd echo rings scale with p_echo.
    float echoGain = (i == 0) ? 1.0 : clamp((echoK - 0.22 * fi) / 0.75, 0.0, 1.0);
    float easeOut = 1.0 - pow(1.0 - localU, 2.4);
    float rad = mix(0.20, 0.87 - 0.07 * fi, easeOut);

    // Thinning ring width: goes cleanly to zero before localU = 1 so flat themes leave zero ghosts.
    float wBase = (0.048 - 0.009 * fi) * p_chunk * (0.78 + 0.22 * echoK) * harmonic;
    float wNow = wBase * (1.0 - smoothstep(0.14, 0.95, localU)) * echoGain * started;
    float wSolid = max(wNow, max(0.85 * px, 0.92 * PIXEL));
    float ringAlive = step(mix(0.001, 0.72 * px, S), wNow);

    float d = abs(r - rad);
    float softCov = max(stroke(d, wNow), EDGE * 0.82 * halo(max(d - wNow, 0.0), wNow * 2.8 + 0.02)) * (1.0 - localU * 0.74);
    float flatCov = (PIXEL > 0.0 ? stroke(d, wSolid) : 1.0 - smoothstep(wSolid - px * 0.55, wSolid + px * 0.55, d)) * ringAlive;
    float cov = mix(softCov, flatCov, S) * echoGain * started;

    cov *= mix(1.0 - smoothstep(0.85, 0.98, r), 1.0, S);

    if (cov > maxA) {
      vec3 ringBase = mix(c0, c2, 0.35 * fi * 0.5);
      float hot = stroke(d, max(wNow * 0.42, 0.45 * PIXEL)) * (1.0 - 0.35 * fi);
      accRgb = mix(ringBase, c1, clamp(hot * 0.78, 0.0, 1.0));
      maxA = cov;
    }
  }

  return vec4(accRgb, clamp(maxA, 0.0, 1.0));
}`,
});
