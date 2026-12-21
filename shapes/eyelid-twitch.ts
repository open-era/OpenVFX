import { defineShape } from '../core/index.ts';

// Keep every pass on the same aperture so the iris disappears under the lid,
// rather than stretching or travelling with it.
export const twitchEye = defineShape({
  name: 'twitch-eye',
  about: 'An almond aperture with an off-centre contraction, inset iris and luminous lid margins.',
  params: { layer: 0, arch: 0.32, pinch: 0, side: 0.2, iris: 0.26, gaze: 0, band: 0.05, fold: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.8;
    float bow = 1.0 - x*x;
    float taper = sqrt(max(0.0, bow));
    float tension = x - p_side;
    float localPull = 0.67 + 0.33 * exp(-3.2*tension*tension);
    float base = -0.235 * bow * (1.0 + 0.14*x);
    float rest = bow * p_arch * (1.0 - 0.16*x);
    float top = rest - min(p_pinch*localPull*bow, 0.77*(rest-base));
    float y = uv.y - 0.038*x;
    float endCap = abs(uv.x)-0.8;
    float aperture = max(endCap, max(y-top, base-y));
    float rim = p_band * taper;
    if (p_layer < 0.5) {
      vec2 eye = (uv - vec2(p_gaze, 0.035)) / p_iris;
      float r = length(eye);
      float shade = clamp((top-y)*2.8, 0.0, 1.0);
      vec3 body = mix(c0*0.14, c0*0.62, shade);
      float angle = atan(eye.y, eye.x+0.0001);
      float fibres = sin(31.0*angle+2.0*r) * sin(12.0*angle-r);
      float fire = clamp(0.5-0.42*eye.y+0.14*fibres, 0.0, 1.0);
      vec3 iris = mix(c1*0.55, c2, fire);
      iris *= 0.5 + 0.5*smoothstep(0.0, 0.18, top-y);
      iris = mix(iris, c0*0.08, fillw(r-0.48, 0.2));
      body = mix(body, c0*0.14, fillw(r-1.08, 0.3));
      body = mix(body, iris, fillw(r-0.95, 0.25));
      return vec4(inked(body, aperture), fillw(aperture, 0.24));
    }
    if (p_layer < 1.5) {
      float d = max(endCap, abs(y-base)-0.42*rim);
      return vec4(mix(c0, c1, taper), fillw(d, p_band));
    }
    if (p_layer < 2.5) {
      vec2 eye = (uv - vec2(p_gaze, 0.035)) / p_iris;
      float bead = length(eye-vec2(-0.32, 0.27))-0.185;
      float fleck = length(eye-vec2(0.32, -0.22))-0.079;
      float d = max(aperture, min(bead, fleck)*p_iris);
      return vec4(c0, fillw(d, 0.05));
    }
    if (p_layer < 3.5) {
      float crest = top + p_fold * bow + 0.055;
      float creaseWidth = max(0.57*PIXEL, 0.38*rim*(1.0-x*x));
      float d = max(abs(x+0.08)-0.71, abs(y-crest) - creaseWidth);
      return vec4(mix(c0, c1, taper), fillw(d, 0.03));
    }
    float dist = y-top-0.27*rim;
    float edge = max(endCap, abs(dist)-rim);
    vec3 colour = mix(c0, c1, smoothstep(-0.2, 0.85, taper));
    colour = mix(colour, c2, fillw(abs(dist+0.24*rim)-0.32*rim, 0.03)*taper);
    float a = fillw(edge, p_band);
    if (EDGE > 0.2) {
      float bloom = halo(max(0.0, edge), 2.5*p_band)*taper;
      a = max(a, 0.54*bloom);
    }
    return vec4(colour, a);
  }`,
});
