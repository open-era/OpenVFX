// Jump-pad shapes: a mechanical floor launch pad ring, a tall narrowing column of light with rising chevrons,
// and horizontal perspective energy rings travelling up the column.
// All three shapes are loop-free, WGSL-safe, and switch cleanly between soft glowing themes (EDGE > 0.2)
// and crisp solid flat themes (toon, pixel) with zero translucent ghosts.
import { defineShape } from '../core/define.ts';

/**
 * The launch pad emitter plate on the floor (space: 'ground'): an outer c0 (secondary) mechanical ring,
 * six radial tech-emitter notches in c2 (accent), an inner c1 (primary) launch aperture, and a crisp ignition flash.
 */
export const jumpPadPlate = defineShape({
  name: 'jump-pad-plate',
  about: 'A tech jump-pad emitter ring on the floor: c0 outer bezel, c1 inner core ring, c2 radial emitter notches.',
  params: {
    /** Outer ring radius in quad uv. */
    radius: 0.74,
    /** Outer ring band thickness in quad uv. */
    width: 0.14,
    /** Ignition flash intensity, 0..1. */
    flash: 0,
    /** Constant per-play rotation angle, in radians. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);

  float ow = p_width * 0.5;
  float keep = step(0.55 * px, ow);

  // Outer emitter ring in c0 (secondary).
  float dOuter = abs(r - p_radius) - max(ow, PIXEL * 0.65);
  float outerA = fill(dOuter) * keep;

  // Inner aperture ring in c1 (primary), expanding slightly during the ignition flash.
  float innerR = p_radius * (0.48 + 0.08 * p_flash);
  float iw = p_width * 0.52;
  float dInner = abs(r - innerR) - max(iw, PIXEL * 0.6);
  float innerA = fill(dInner) * keep;

  // Six radial tech-segment notches around the pad in c2 (accent).
  float cell = 6.2831853 / 6.0;
  float ang = atan(uv.y, uv.x) - p_phase;
  float k = floor(ang / cell + 0.5);
  float ta = k * cell + p_phase;
  float ct = cos(ta);
  float st = sin(ta);
  float along = uv.x * ct + uv.y * st;
  float across = abs(-uv.x * st + uv.y * ct);
  float tIn = p_radius - p_width * 0.9;
  float tOut = p_radius + p_width * 1.15;
  float tW = max(p_width * 0.44, PIXEL * 0.72);
  float dTick = max(across - tW, max(tIn - along, along - tOut));
  float tickA = fillw(dTick, max(p_width * 1.4, 0.05)) * keep;

  // Ignition flash core disc inside the aperture on launch.
  float flashR = innerR * (0.85 * p_flash);
  float dFlash = r - flashR;
  float flashA = fill(dFlash) * step(0.06, p_flash) * keep;

  // Soft floor glow on glowing themes only.
  float glowA = soft * (0.36 + 0.48 * p_flash) * (
    pow(clamp(1.0 - r / (p_radius + 0.16), 0.0, 1.0), 1.4) * 0.7 +
    halo(max(dOuter, 0.0), p_width * 2.0 + 0.08)
  ) * edgeFade;

  float solidA = max(max(outerA, innerA), max(tickA, flashA));
  float cover = max(solidA, glowA);

  float oInk = max(1.0, 0.12 / max(ow, 1e-4));
  float iInk = max(1.0, 0.12 / max(iw, 1e-4));
  vec3 col = inked(c0, dOuter * oInk);
  col = mix(col, inked(c1, dInner * iInk), clamp(innerA / max(max(outerA, innerA), 1e-4), 0.0, 1.0));
  col = mix(col, inked(c2, dTick * 1.4), clamp(tickA / max(max(max(outerA, innerA), tickA), 1e-4), 0.0, 1.0));
  col = mix(col, c2, clamp(flashA / max(solidA, 1e-4), 0.0, 1.0));

  vec3 glowCol = mix(c0, c1, smoothstep(p_radius, 0.12, r));
  vec3 outCol = mix(glowCol, col, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * The tall narrowing column of launch light shooting upward from the pad.
 * Shoots from h=0 to h=p_rise, narrows toward the top by p_taper, and breaks apart upward as p_cut goes 0 -> 1.
 * Colours: c0 primary inner shaft, c1 secondary outer energy rails, c2 core hot spine and rising chevrons.
 */
export const jumpPadColumn = defineShape({
  name: 'jump-pad-column',
  about: 'A tall narrowing column of launch light with rising internal chevrons: c0 primary shaft, c1 secondary rails, c2 core.',
  params: {
    /** How high the column has shot up, 0..1. */
    rise: 1,
    /** How far the column has dissipated upward and narrowed away, 0..1. */
    cut: 0,
    /** Base half-width of the column at the pad, in quad uv (0.1..0.75). */
    width: 0.56,
    /** Narrowing factor from bottom to top (0.25 mild .. 0.9 sharp). */
    taper: 0.65,
    /** Phase of rising internal energy chevrons, increasing over time. */
    flow: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float flatMask = 1.0 - soft;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Vertical coordinate h: 0 at the floor pad (uv.y = -1), 1 at the column top (uv.y = +1).
  float h = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float hBot = 0.03 + 0.72 * p_cut * p_cut;
  float hTop = min(0.95, 0.04 + 0.91 * p_rise);
  float span = max(hTop - hBot, 0.001);
  float hn = clamp((h - hBot) / span, 0.0, 1.0);

  // Column narrows cleanly toward the top and pinches into a sleek needle point as p_cut -> 1.
  float alive = clamp(1.0 - p_cut, 0.0, 1.0);
  float baseW = p_width * (0.12 + 0.88 * pow(alive, 1.25));
  float topScale = 1.0 - p_taper * 0.74;
  // Tapered launch tip that sharpens as the column dissolves upward.
  float headPinch = smoothstep(1.0, mix(0.88, 0.65, p_cut), hn);
  float botPinch = smoothstep(0.0, mix(0.02, 0.22, p_cut), hn);
  float halfW = baseW * mix(1.0, topScale, pow(hn, 0.85)) * mix(0.18, 1.0, headPinch) * mix(0.25, 1.0, botPinch) * step(0.02, alive) * step(0.03, p_rise);

  float ax = abs(uv.x);
  float dBody = max(ax - halfW, max(hBot - h, h - hTop));
  float innerW = halfW * 0.56;
  float coreW = halfW * 0.22;
  float dInner = max(ax - innerW, max(hBot + 0.02 - h, h - (hTop - 0.02)));
  float dCore = max(ax - coreW, max(hBot + 0.03 - h, h - (hTop - 0.03)));

  // Rising chevron waves racing upward inside the column.
  float chevCoord = h * 4.2 - p_flow + (ax / max(halfW, 0.08)) * 0.42;
  float chevBand = smoothstep(0.55, 0.88, 0.5 + 0.5 * cos(chevCoord * 6.2831853));

  // Flat themes: 100% solid beam that narrows and wipes upward (zero translucent ghosts or pixel checker).
  float flatKeep = step(0.85 * px, halfW) * step(0.04, hTop - hBot);
  float bodySolid = flatMask * fillw(dBody, max(halfW * 1.4, 0.06)) * flatKeep;
  float innerMask = fillw(dInner, max(innerW * 1.2, 0.05));
  float coreMask = fillw(dCore, max(coreW * 1.2, 0.04));
  float flatChev = step(0.55, chevBand) * innerMask;

  // Soft themes: glowing vertical energy column with soft radial & vertical feathering (0% quad-clipped).
  float rx = ax / max(halfW, 0.05);
  float edgeFadeX = 1.0 - smoothstep(0.82, 0.99, ax);
  float edgeFadeY = smoothstep(hBot - 0.03, hBot + 0.10, h) * (1.0 - smoothstep(hTop - 0.14, hTop + 0.04, h));
  float shellGlow = exp(-rx * rx * 1.65) * 0.85 + exp(-rx * rx * 5.2) * 0.45;
  float softA = soft * alive * clamp(shellGlow * (0.78 + 0.28 * chevBand), 0.0, 1.0) * edgeFadeX * edgeFadeY * step(0.03, p_rise);

  float cover = max(bodySolid, softA);

  // Flat colouring: c1 (secondary) outer rails -> c0 (primary) main body -> c2 (core) hot spine & chevrons.
  vec3 flatCol = mix(c1, c0, innerMask);
  flatCol = mix(flatCol, c2, max(coreMask, flatChev * 0.7));
  float inkScale = max(1.0, 0.12 / max(halfW, 1e-4));
  flatCol = inked(flatCol, dBody * inkScale);

  // Soft colouring: c1 (secondary) outer sheath -> c0 (primary) luminous body -> c2 (core) hot centre & chevrons.
  vec3 softCol = mix(c1, c0, (1.0 - smoothstep(0.48, 1.15, rx)));
  softCol = mix(softCol, c2, clamp((1.0 - smoothstep(0.06, 0.42, rx)) + chevBand * 0.35 * (1.0 - smoothstep(0.2, 0.9, rx)), 0.0, 1.0));

  vec3 outCol = mix(softCol, flatCol, clamp(bodySolid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * A horizontal thruster energy ring travelling up the launch column (drawn inside a flattened view-space quad
 * so it reads as a 3D perspective ring hugging the vertical light column).
 * Colours: c0 accent ring body, c1 core hot inner crest, c2 secondary outer rim trim.
 */
export const jumpPadRing = defineShape({
  name: 'jump-pad-ring',
  about: 'A perspective energy thruster ring climbing a jump-pad column: c0 accent band, c1 hot core crest, c2 secondary rim.',
  params: {
    /** Ring radius in quad uv (leave margin outside for soft neon bloom). */
    radius: 0.58,
    /** Ring band thickness in quad uv. */
    width: 0.14,
    /** Soft glow bloom multiplier on soft themes. */
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.74, 0.94, r);

  // Use explicit p_width threshold rather than vertical PIXEL on this flattened perspective quad so toon/pixel rings read boldly without breaking into hairline dots.
  float hw = p_width * 0.5;
  float keep = step(0.045, p_width);
  float bandW = max(hw, PIXEL * 0.55);
  float d = abs(r - p_radius) - bandW;

  float solidA = fillw(d, max(p_width * 1.4, 0.1)) * keep;
  float glowA = soft * p_bloom * 0.65 * halo(max(d, 0.0), p_width * 1.6 + 0.06) * edgeFade * keep;
  float cover = max(solidA, glowA);

  // Hot c1 core along the ring centreline, bold c0 accent across the band, c2 secondary on the outer edge.
  float mid = 1.0 - clamp(abs(r - p_radius) / max(bandW, 1e-4), 0.0, 1.0);
  float outerSide = smoothstep(p_radius, p_radius + bandW, r);
  vec3 band = mix(c0, c2, outerSide * 0.35);
  band = mix(band, c1, smoothstep(0.55, 0.98, mid) * 0.55);
  float inkScale = max(1.0, 0.16 / max(bandW, 1e-4));
  vec3 solidCol = inked(band, d * inkScale);
  vec3 outCol = mix(c0, solidCol, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
