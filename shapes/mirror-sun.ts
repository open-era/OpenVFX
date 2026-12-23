// Shapes for a mirror that catches sunlight and throws three separate flashes.
import { defineShape } from '../core/define.ts';

/** An oval framed mirror with a hot sun spot sliding across its glass. */
export const mirrorPlate = defineShape({
  name: 'mirror-plate',
  about: 'An oval framed mirror: c0 lit glass, c1 the sun spot and sheen, c2 the frame.',
  params: { spotX: 0, spotY: 0, spotR: 0.28, blaze: 0.4, frame: 0.14, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float rx = uv.x / 0.78;
  float ry = uv.y / 0.9;
  float r = length(vec2(rx, ry));
  float dOut = (r - 1.0) * 0.86;
  float dGlass = (r - 0.8) * 0.86;
  float dFrame = max(dOut, -dGlass);
  float glass = fillw(dGlass, 0.26);
  float frame = fillw(dFrame, 0.2);

  // Glass: a shaded diagonal sweep and one bright diagonal sheen band (flat tones on flat styles).
  float sweep = clamp(0.5 + 0.55 * (uv.x * 0.72 - uv.y * 0.66), 0.0, 1.0);
  float band = exp(-pow(abs((uv.x * 0.60 + uv.y * 0.76 - 0.18) / 0.11), 2.0));
  vec3 softGlass = mix(c0 * 0.42, c0, sweep);
  softGlass = mix(softGlass, c1, clamp(band * p_sheen * 0.7, 0.0, 0.82));
  vec3 crispGlass = mix(c0 * 0.5, c0, step(0.5, sweep));
  crispGlass = mix(crispGlass, c1, step(0.42, band) * clamp(p_sheen + 0.25, 0.0, 1.0));
  vec3 glassCol = mix(crispGlass, softGlass, smoothstep(0.08, 0.35, EDGE));

  // The sun spot sliding over the glass, brighter when a reflection fires.
  float sd = length(uv - vec2(p_spotX, p_spotY)) - p_spotR;
  float spotFill = fillw(sd, max(p_spotR * 1.6, 0.08));
  float spotHalo = EDGE * halo(max(sd, 0.0), max(p_spotR * 1.1, 0.1)) * (0.4 + 0.6 * p_blaze);
  glassCol = mix(glassCol, c1, clamp(spotFill * (0.55 + 0.45 * p_blaze) + spotHalo * 0.55, 0.0, 1.0));

  // Frame: metal rim lit along one side, inked on the band edges.
  float rim = clamp(0.5 + 0.5 * (-uv.x * 0.45 + uv.y * 0.55), 0.0, 1.0);
  vec3 softFrame = mix(c2 * 0.55, c2, rim);
  vec3 crispFrame = mix(c2 * 0.55, c2, step(0.46, rim));
  vec3 frameBase = mix(crispFrame, softFrame, smoothstep(0.08, 0.35, EDGE));
  float inkD = dFrame * max(1.0, 0.14 / max(p_frame, 0.04));
  vec3 frameCol = inked(mix(frameBase, c1, 0.26 * rim * p_blaze), inkD);

  float cov = max(glass, frame);
  vec3 rgb = mix(glassCol, frameCol, clamp(frame / max(glass + frame, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/** A sunburst flash: long concave rays around a hot hub. c1 hub, c0 rays, c2 tips. */
export const sunStar = defineShape({
  name: 'sun-star',
  about: 'A sunburst flash of concave rays round a hot hub: c1 hot centre, c0 ray shaft, c2 ray tips.',
  params: { rays: 8, reach: 0.86, pinch: 3.2, hub: 0.14, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float n = max(2.0, floor(p_rays + 0.5));
  float sector = 6.2831853 / n;
  float ang = atan(uv.y + 1e-5, uv.x + 1e-5);
  float a = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
  float off = abs(a) / (sector * 0.5);
  float reach = max(p_reach, 0.0);
  float len = p_hub + (reach - p_hub) * pow(max(0.0, 1.0 - off), p_pinch);
  float d = (r - len) * mix(1.0, 0.72, off);
  float live = step(1.4 * px, reach);
  float body = fillw(d, max(reach * 0.5, 0.08)) * live;
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);
  float glowA = EDGE * p_bloom * 0.42 * halo(max(d, 0.0), max(reach * 0.22, 0.08)) * edgeFade * live;
  float cov = max(body, glowA);

  float t = clamp(r / max(reach, 0.001), 0.0, 1.0);
  vec3 softCol = mix(c1, c0, smoothstep(0.04, 0.24, t));
  softCol = mix(softCol, c2, smoothstep(0.42, 0.84, t));
  vec3 crispCol = mix(c1, c0, step(0.24, t));
  crispCol = mix(crispCol, c2, step(0.52, t));
  vec3 base = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));
  float inkD = d * max(1.0, 0.16 / max(reach * 0.42, 0.04));
  vec3 filled = inked(base, inkD);
  vec3 glowRgb = mix(c0, c2, smoothstep(0.25, 0.8, t));
  return vec4(mix(glowRgb, filled, clamp(body / max(cov, 1e-4), 0.0, 1.0)), cov);
}`,
});

/** A reflected beam of sunlight running from its base to a needle tip. c1 base flare, c0 shaft, c2 tip. */
export const sunBeam = defineShape({
  name: 'sun-beam',
  about: 'A reflected sunbeam shooting from a flared base to a needle tip: c1 hot base, c0 shaft, c2 tip.',
  params: { length: 0.88, width: 0.1, taper: 1.6, flare: 0.55, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float x0 = -0.92;
  float span = max(p_length - x0, 0.05);
  float t = (uv.x - x0) / span;
  float inside = step(0.0, t) * step(t, 1.0);
  float tt = clamp(t, 0.0, 1.0);
  float h = p_width * pow(max(1.0 - tt, 0.0), p_taper) * (0.5 + 0.5 * smoothstep(0.0, 0.2, tt))
    + p_width * p_flare * exp(-tt * 6.0) * (1.0 - 0.35 * tt);
  float dLine = abs(uv.y) - h;
  float dCap = max(x0 - uv.x, uv.x - p_length);
  float d = max(dLine, dCap);
  float live = step(1.4 * px, p_length - x0);
  float body = fillw(d, 0.16) * live;
  float glowA = EDGE * p_bloom * 0.34 * halo(max(d, 0.0), 0.12) * (0.45 + 0.55 * (1.0 - tt)) * inside * live;
  float cov = max(body, glowA);

  vec3 softCol = mix(c1, c0, smoothstep(0.02, 0.22, tt));
  softCol = mix(softCol, c2, smoothstep(0.55, 0.97, tt));
  vec3 crispCol = mix(c1, c0, step(0.2, tt));
  crispCol = mix(crispCol, c2, step(0.62, tt));
  vec3 base = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));
  vec3 filled = inked(base, d * max(1.0, 0.16 / max(p_width, 0.02)));
  return vec4(mix(c0, filled, clamp(body / max(cov, 1e-4), 0.0, 1.0)), cov);
}`,
});
