import { defineShape } from '../core/define.ts';

/**
 * A long flat tape standing on its own axis: bright edge rails, diagonal stripes and a row of graduation ticks, with
 * a lateral bow so the taut band can quiver. Coordinates are worked in units of the quad's half-length so every
 * width, slant and stripe stays the same size on screen whatever the tape's length.
 */
export const tapeBand = defineShape({
  name: 'taut-tape-band',
  about: 'A long flat band with bright edge rails, diagonal stripes, graduation ticks and a slight tension bow.',
  params: {
    halfLen: 1,
    quadH: 1.5,
    halfWidth: 0.25,
    bow: 0,
    stripeFreq: 2,
    tickFreq: 3,
    slant: 0.7,
    rail: 0.065,
    tickHalfW: 0.028,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float H = max(p_halfLen, 1e-4);
  float QH = max(p_quadH, 1e-4);
  float inv = 1.0 / QH;
  // Q coordinates: one unit is the quad's half-height in effect units, so x and y stay square on screen.
  float e = 1.0 - uv.y;
  float padQ = clamp(1.0 - H * inv, 0.0, 0.95);
  float span = max(2.0 * H * inv, 1e-4);
  float f = clamp((e - padQ) / span, 0.0, 1.0);
  float bowK = sin(3.14159265 * f);
  float cx = p_bow * inv * bowK;
  float dx = uv.x * ASPECT - cx;
  float bw = max(p_halfWidth, 0.02) * inv;
  float dV = max(padQ - e, e - (2.0 - padQ));
  float dBand = max(abs(dx) - bw, dV);
  float band = fillw(dBand, clamp(bw, 0.02, 0.6));
  if (band <= 0.002) return vec4(0.0);
  // Material coordinates in effect units, measured down from the tip.
  float wm = f * 2.0 * H;
  float wx = dx * QH;
  float periodW = 1.0 / max(p_stripeFreq, 1e-3);
  float ph = p_phase + p_stripeFreq * (wm + p_slant * wx);
  float sw = fract(ph);
  float grad = sqrt(1.0 + p_slant * p_slant);
  float sdStripeW = (abs(sw - 0.5) - 0.19) * periodW / grad;
  float stripe = fillw(sdStripeW * inv, clamp(0.19 * periodW * inv / grad, 0.008, 0.5));
  // Bright rails along both long edges.
  float rw = max(p_rail, 0.004) * inv;
  float dRail = abs(abs(dx) - (bw - 0.5 * rw)) - 0.5 * rw;
  float rail = fillw(dRail, clamp(0.5 * rw, 0.008, 0.5));
  // Graduation ticks from the left edge, alternating long and short.
  float tcyc = wm * p_tickFreq;
  float tf = fract(tcyc);
  float distC = min(tf, 1.0 - tf);
  float tickW = max(p_tickHalfW, 0.008);
  float dTickY = (distC / max(p_tickFreq, 1e-3) - tickW) * inv;
  float alt = mod(floor(tcyc + 0.5), 4.0);
  float lenF = 0.42 + 0.56 * step(alt, 0.5) + 0.24 * step(1.5, alt) * step(alt, 2.5);
  float fromEdge = dx + bw;
  float dTickX = max(fromEdge - lenF * 2.0 * bw, -fromEdge);
  float dTick = max(dTickY, dTickX);
  float tick = fillw(dTick, clamp(tickW * inv, 0.008, 0.5));
  vec3 col = mix(c0, c1, stripe);
  col = mix(col, c2, max(rail, tick));
  return vec4(col, band);
}`,
});

/**
 * The bright rounded end cap on the tip of a rising tape, with a soft crown glow in soft styles and a crisp inked
 * pill in flat ones.
 */
export const tapeLead = defineShape({
  name: 'taut-tape-lead',
  about: 'A bright rounded end cap with a central hot core and a soft surrounding glow.',
  params: { capW: 0.68, capH: 0.36, glowR: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = min(p_capW, p_capH) * 0.42;
  vec2 q = abs(p - vec2(0.0, -0.08)) - vec2(p_capW - r, p_capH - r);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float body = fillw(sd, 0.55);
  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.62, 0.98, max(abs(p.x), abs(p.y)));
  float glow = soft * halo(max(sd, 0.0), p_glowR) * 0.85 * edgeFade;
  float a = max(body, glow);
  float core = clamp(1.0 - length((p - vec2(0.0, -0.12)) * vec2(1.15, 1.55)) * 1.25, 0.0, 1.0);
  vec3 base = mix(c1, c0, core);
  vec3 rgb = mix(base, inked(base, sd), body);
  return vec4(rgb, a);
}`,
});

/**
 * A slanted glint band that slides up the face of the tape: hard diagonal bar in flat styles, soft halo in soft
 * ones.
 */
export const tapeSheen = defineShape({
  name: 'taut-tape-sheen',
  about: 'A slanted glint band, crisp in flat styles and haloed in soft ones.',
  params: { skew: 0.55, bandW: 0.34, glowR: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float c = uv.y - p_skew * uv.x;
  float d = abs(c) - p_bandW;
  float soft = step(0.2, EDGE);
  float crisp = fillw(d, 0.38);
  float glow = soft * halo(max(d, 0.0), p_glowR) * 0.8;
  float mx = fillw(abs(uv.x) - 0.86, 0.3);
  float my = fillw(abs(uv.y) - 0.82, 0.3);
  crisp *= mx * my;
  glow *= mx * my;
  float a = max(crisp, glow);
  float k = clamp(1.0 - abs(c) / max(p_bandW, 1e-3), 0.0, 1.0);
  return vec4(mix(c1, c0, k), a);
}`,
});
