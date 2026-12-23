// Shapes for ambient.kerb-strip-chatter: alternating painted motorsport kerb blocks along a curved apex strip
// under stadium floodlights, brightening block-by-block in warm sheen as a car's shadow sweeps across.
//
// All animation reads U (0..1) with integer cycle counts (never T or SEED), so loops wrap with zero seam.
import { defineShape } from '../core/define.ts';

/** Shared world-to-uv stage and kerb strip layout inputs read by all three shapes. */
const KERB = {
  /** Quad half-width in world units. */
  hx: 2.81,
  /** Quad half-height in world units. */
  hy: 1.67,
  /** Half-length of the kerb strip in world units. */
  len: 2.25,
  /** Half-depth of the painted kerb blocks in world units. */
  depth: 0.48,
  /** Width of each alternating painted kerb block in world units. */
  stripe: 0.42,
  /** Apex bend amplitude in world units (-0.5..0.5). */
  curve: 0.28,
  /** Floodlight glare & sheen gain multiplier (0.3..1.9). */
  glare: 1.0,
  /** Integer shadow-sweep passes per loop period (1..3). */
  sweep: 1,
  /** Width of the crossing car shadow band in world units. */
  shadowW: 0.75,
  /** 1 for flat themes (fx.look.solid > 0); 0 for soft-light themes. */
  solid: 0,
  /** 1 in calm reduced-motion mode; 0 for full motion. */
  calm: 0,
  /** Per-play random offset in 0..1. */
  phase: 0,
};

// Shared curved kerb coordinate system and sweeping shadow + trailing block-brighten response.
const KERB_GLSL = `
struct KerbCoord {
  float x;       // world x along strip (-len..+len)
  float archY;   // centreline y of the curved kerb strip at x
  float dy;      // signed transverse offset from kerb centreline
  float shadow;  // 0..1 intensity of the passing car shadow right here
  float glow;    // 0..1 block brighten sheen right after the shadow crosses
  float blockId; // integer index of the painted block at x
  float blockT;  // 0..1 local coordinate inside this painted block
};
KerbCoord kerbCoord(vec2 w) {
  KerbCoord k;
  k.x = w.x;
  float nx = clamp(w.x / max(p_len, 0.3), -1.2, 1.2);
  // Smooth apex kerb arch centred around y = 0.
  k.archY = p_curve * (0.45 - nx * nx);
  k.dy = w.y - k.archY;

  // Integer painted block index & local position along each alternating kerb block.
  float sw = max(p_stripe, 0.14);
  float uBlock = (w.x + p_len) / sw;
  k.blockId = floor(uBlock);
  k.blockT = fract(uBlock);

  // Sweeping car shadow position wrapping smoothly across [-len - 0.9, +len + 0.9] once per integer sweep cycle.
  float spd = floor(p_sweep + 0.5);
  float span = p_len * 2.0 + 1.8;
  float sweepT = p_calm > 0.5 ? 0.52 : fract(U * spd + p_phase);
  float carX = -p_len - 0.9 + span * sweepT;

  // Evaluate shadow and post-shadow floodlight sheen per block centre so each block brightens crisply IN TURN!
  float blockCenterX = (k.blockId + 0.5) * sw - p_len;
  float sW = max(p_shadowW, 0.2);
  // Car shadow band right at carX (smooth wrapped periodic distance so there is zero seam).
  float distCar = blockCenterX - carX;
  k.shadow = exp(-pow(abs(distCar / (sW * 0.55)), 2.0));
  // As the car's shadow clears each block (trailing just behind carX), the block catches a bright warm floodlight flare
  // before settling back to matte!
  float trailDist = (carX - sW * 0.62) - blockCenterX;
  float rawBright = exp(-pow(abs(trailDist / (sW * 0.85)), 2.0)) * (1.0 - 0.55 * k.shadow);
  // Subtle baseline warm sheen across all blocks + strong per-block wave as shadow passes.
  k.glow = clamp(0.18 + 0.82 * rawBright, 0.0, 1.0);
  return k;
}`;

export const kerbTrackShadow = defineShape({
  name: 'kerb-track-shadow',
  about:
    'Tarmac shoulder apron, painted track boundary stripe, and the dark passing car shadow sweeping across the kerb: ' +
    'c0 deep asphalt verge & car shadow, c1 subtle tarmac kerb reflection, c2 painted trackside edge stripe.',
  params: {
    ...KERB,
    /** Thinning handle for flat themes. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${KERB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  KerbCoord k = kerbCoord(w);

  // Curved asphalt verge apron framing the raised kerb blocks above and below.
  float halfH = p_depth * 1.48;
  float halfL = p_len + 0.16;
  float dY = abs(k.dy) - halfH;
  float dX = abs(k.x) - halfL;
  float dApron = (dY > 0.0 || dX > 0.0) ? length(vec2(max(dX, 0.0), max(dY, 0.0))) - 0.10 : max(dY, dX) - 0.10;
  float dUv = dApron / max(p_hy, 0.1);

  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float apronA = fillw(dUv, 0.42) * mix(0.84, 1.0, S) * edgeGuard;

  // Crisp painted track-edge boundary line along the lower tarmac apron + outer verge trim stripe along the upper edge!
  float lineBot = -p_depth * 1.18;
  float lineTop = p_depth * 1.18;
  float dLineB = max(abs(k.dy - lineBot) - 0.052, abs(k.x) - p_len * 0.99);
  float dLineT = max(abs(k.dy - lineTop) - 0.042, abs(k.x) - p_len * 0.97);
  float lineA = max(fillw(dLineB / max(p_hy, 0.1), 0.24), fillw(dLineT / max(p_hy, 0.1), 0.24) * 0.85) * apronA;

  // Continuous sweeping car shadow silhouette crossing smoothly across the tarmac apron.
  float spd = floor(p_sweep + 0.5);
  float span = p_len * 2.0 + 1.8;
  float sweepT = p_calm > 0.5 ? 0.52 : fract(U * spd + p_phase);
  float carX = -p_len - 0.9 + span * sweepT;
  float shadBand = exp(-pow(abs((w.x - carX) / max(p_shadowW * 0.65, 0.2)), 2.0));
  float shadS = mix(shadBand, step(0.45, shadBand), S * 0.8);

  // Tarmac base (c0) darkened sharply where car shadow crosses, lifted subtly in c1 behind the shadow, plus c2 track lines!
  vec3 col = mix(c0, c1, 0.20 + 0.28 * k.glow * clamp(p_glare * 0.65, 0.2, 1.3));
  col *= (1.0 - 0.56 * shadS);
  col = mix(col, c2, lineA * 0.92);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(col, S > 0.5 ? dUv : -1.0), apronA * on);
}`,
});

export const kerbPaintedStrip = defineShape({
  name: 'kerb-painted-strip',
  about:
    'Alternating painted motorsport kerb rumble-blocks (c0 coloured stripe, c1 bright white stripe, c2 warm floodlight bevel) ' +
    'that brighten block-by-block as the car shadow crosses and settle back to matte.',
  params: {
    ...KERB,
    /** Bevel thickness for flat-theme thinning. */
    width: 0.08,
  },
  thin: 'width',
  glsl: `${KERB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  KerbCoord k = kerbCoord(w);

  // Raised kerb strip silhouette with slightly tapered ends like real motorsport apex kerbs.
  float nx = abs(k.x) / max(p_len, 0.3);
  float endTap = 1.0 - 0.35 * smoothstep(0.84, 1.0, nx);
  float halfH = p_depth * 0.86 * endTap;
  float dY = abs(k.dy) - halfH;
  float dX = abs(k.x) - p_len;
  float dStrip = (dY > 0.0 || dX > 0.0) ? length(vec2(max(dX, 0.0), max(dY, 0.0))) - 0.05 : max(dY, dX) - 0.05;
  float dUv = dStrip / max(p_hy, 0.1);

  float bodyA = fillw(dUv, 0.30);

  // Alternating painted blocks: even blocks = c0 (red), odd blocks = c1 (bright white)!
  float isOdd = mod(abs(k.blockId), 2.0);
  // Crisp bevelled groove seam between concrete kerb blocks + horizontal rumble-ridge bevel near the top lip.
  float seamD = min(k.blockT, 1.0 - k.blockT) * max(p_stripe, 0.14);
  float seamLine = 1.0 - smoothstep(0.012, 0.036, seamD);
  float ridgeLip = 1.0 - smoothstep(0.0, 0.18, abs(k.dy - halfH * 0.34) / max(halfH, 0.05));
  float frontFace = (1.0 - smoothstep(-0.55, 0.15, k.dy / max(halfH, 0.05)));

  // Matte base paint vs floodlight specular brightening as the car shadow clears each block!
  float g = clamp(p_glare, 0.25, 2.0);
  float sheen = clamp(k.glow * (0.45 + 0.55 * clamp(g * 0.7, 0.2, 1.45)), 0.0, 1.0);
  float sheenS = mix(sheen, step(0.55, sheen), S * 0.82);

  // Alternating block colour: rich coloured block (c0) vs crisp bright white/ivory block (c1), accented with warm sheen (c2).
  vec3 matteBlock = mix(c0 * 0.86, min(c1 * 1.06, vec3(1.0)), isOdd);
  // Subtle 3D shading: brighter upper bevel, slightly deeper concrete front face, crisp groove seams.
  vec3 shaded = matteBlock * (0.76 + 0.24 * (1.0 - frontFace));
  shaded = mix(shaded, mix(shaded, c2, 0.76), ridgeLip * (0.48 + 0.52 * sheenS));
  // Floodlight brighten-in-turn: lit blocks flare warm toward c2/c1 while keeping alternating zebra contrast crisp!
  shaded = mix(shaded, mix(c2, c1, 0.28 + 0.48 * isOdd), sheenS * (0.48 + 0.20 * isOdd));
  shaded *= (1.0 - 0.48 * k.shadow);
  shaded *= (1.0 - 0.40 * seamLine);

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(inked(shaded, dUv), bodyA * on);
}`,
});

export const kerbFloodGlare = defineShape({
  name: 'kerb-flood-glare',
  about:
    'Warm overhead stadium floodlight glare & diagonal specular gleam sweeping across each painted kerb block in turn: ' +
    'c0 bright floodlight peak, c1 warm amber glare halo, c2 painted kerb bounce.',
  params: {
    ...KERB,
    /** Width scale for flat-theme thinning. */
    width: 0.07,
  },
  thin: 'width',
  glsl: `${KERB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 w = uv * vec2(p_hx, p_hy);
  KerbCoord k = kerbCoord(w);

  float g = clamp(p_glare, 0.25, 2.0);
  float halfH = p_depth * 0.86;
  float inX = smoothstep(p_len + 0.12, p_len - 0.15, abs(k.x));
  float edgeGuard = (1.0 - smoothstep(0.78, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.98, abs(uv.y)));

  // Soft floodlight glare bloom hovering right over the lit blocks (concentrated along the raised painted lip!).
  float dLip = abs(k.dy - halfH * 0.28);
  float reachW = (0.26 + 0.30 * g) * (0.45 + 0.55 * k.glow);
  float glareSoft = (1.0 - S) * halo(dLip, reachW) * inX * pow(k.glow, 1.25) * clamp(0.48 + 0.48 * g, 0.28, 1.32) * (1.0 - 0.82 * k.shadow);

  // Crisp angled specular flash stripe across each brightening block (looks electric in toon, pixel & neon!).
  float diag = (k.blockT - 0.5) * max(p_stripe, 0.14) - k.dy * 0.35;
  float slashW = max(p_width * (0.42 + 0.38 * k.glow) / max(p_hy, 0.1), 0.82 * PIXEL * S);
  float inBlock = step(abs(k.dy), halfH * 0.88) * step(abs(k.x), p_len * 0.96);
  float slashSolid = stroke(diag / max(p_hy, 0.1), slashW) * inBlock * step(0.54, k.glow) * step(k.shadow, 0.35) * step(0.28, g);
  float slashSoft = (1.0 - S) * stroke(diag / max(p_hy, 0.1), slashW * 1.4) * inBlock * pow(k.glow, 1.8) * 0.75 * (1.0 - k.shadow);

  float a = clamp(max(max(glareSoft, slashSoft), slashSolid * S), 0.0, 1.0) * edgeGuard;
  vec3 col = mix(c2, c1, clamp(k.glow * 0.9, 0.0, 1.0));
  col = mix(col, c0, clamp(max(slashSoft, slashSolid) * 0.88 + pow(k.glow, 2.2) * 0.5, 0.0, 1.0));

  float on = step(mix(1e-4, 0.5 * px, S), p_width);
  return vec4(col, a * on);
}`,
});
