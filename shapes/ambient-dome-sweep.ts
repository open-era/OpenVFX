// Shapes for a surveillance dome sweeping a wedge of light across a plaza seen from above: the wedge with the
// afterimage it leaves hanging, and the dome whose lens turns.
//
// The beam swings from one end of its arc to the other and back, theta = -amp * cos(2 pi phase), with `phase` in whole
// turns per loop, so a looping effect closes. Because the swing is a known function, the shader works out for any point
// when the beam last crossed it, and so how faded its afterimage is: no history is stored.
import { defineShape } from '../core/define.ts';

/** The sweeping wedge, its slowly fading afterimage, the stone joints it lights and the pillars' shadows. */
export const sweepWedge = defineShape({
  name: 'sweep-wedge',
  about:
    'A wedge of light turning about a point ox from the quad centre, swinging +-amp about +x, with a fading afterimage over everything it ' +
    'has crossed: c0 the light, c1 its hot axis, c2 the colour the afterimage turns toward (tint). Works in units; ' +
    'pillars at angles a0..a3 cut shadow sectors out of it.',
  params: {
    /** Reach of the beam, in units. */
    radius: 2.4,
    /** Half the angle of the wedge, in radians. */
    half: 0.35,
    /** Half of the swing, in radians. */
    amp: 1,
    /** Turns of the swing so far (sweeps made); whole turns per period close the loop. */
    phase: 0,
    /** Time the afterimage takes to fade to a third, in there-and-back swings. */
    fade: 0.5,
    /** How far the afterimage's colour has turned from c0 toward c2, 0 to 1. */
    tint: 0.35,
    /** Strength of the stone joints, 0 for none. */
    stones: 0.6,
    /** Pillars casting shadow, 0 to 4. */
    count: 2,
    a0: 0,
    a1: 0,
    a2: 0,
    a3: 0,
    /** 1 for flat themes: nothing is see-through; the afterimage shrinks toward the dome as it ages. */
    solid: 0,
    /** Scale of what is drawn inside the quad; give a closing curve here as well as to size, so the content shrinks with the quad. */
    fit: 1,
    /** Units the dome is to the right of the quad's centre, negative when to its left. */
    ox: 0,
  },
  thin: 'fit',
  glsl: `float sweepWrap(float a) { return atan(sin(a), cos(a)); }
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE / max(p_fit, 0.001) + vec2(p_ox, 0.0);
  float r = length(q);
  float phi = atan(q.y, q.x);
  float turn = fract(p_phase);
  float theta = -p_amp * cos(6.2831853 * turn);
  // The wedge itself.
  float dphi = sweepWrap(phi - theta);
  float inner = 0.34;
  float lit = fill(-(p_half - abs(dphi)) * max(r, 0.2));
  float axis = exp(-pow(abs(dphi / max(p_half, 0.01)), 2.0) * 3.0);
  float radial = clamp(1.0 - r / p_radius, 0.0, 1.0);
  // The afterimage: when did the beam last cross this direction?
  float cp = clamp(phi / p_amp, -1.0, 1.0);
  float t1 = acos(-cp) / 6.2831853;
  float age = min(fract(turn - t1), fract(turn - (1.0 - t1)));
  float keep = exp(-age / max(p_fade, 0.05) * 1.1);
  float within = fill((abs(phi) - (p_amp + p_half)) * max(r, 0.2));
  // Soft themes fade the afterimage; flat ones draw it opaque and let it shrink toward the dome.
  float reach = mix(1.0, keep, p_solid);
  float trail = within * mix(keep * 0.5, 1.0, p_solid) * step(r, p_radius * reach);
  // Joints between paving stones, lit where the light is.
  vec2 cell = q / 0.5 + vec2(0.0, 0.5 * mod(floor(q.x / 0.5), 2.0));
  vec2 g = abs(fract(cell) - 0.5);
  float joint = stroke(min(0.5 - g.x, 0.5 - g.y) * 0.5, 0.012 + 0.012 * p_solid) * p_stones;
  // Pillars: each hides what lies behind it.
  float seen = 1.0;
  float aa[4] = float[4](p_a0, p_a1, p_a2, p_a3);
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_count - 0.5) {
      float fi = float(i);
      float away = 0.42 * p_radius * (1.0 + 0.25 * sin(fi * 2.1));
      float sh = asin(min(0.95, (0.1 + 0.03 * p_radius) / away));
      float inShadow = fill(-(sh - abs(sweepWrap(phi - aa[i]))) * r) * step(away, r);
      seen *= 1.0 - inShadow;
    }
  }
  float radialMask = fill(r - p_radius) * smoothstep(inner - 0.1, inner + 0.12, r);
  float beam = lit * mix(0.5 + 0.5 * radial, 1.0, p_solid);
  float a = max(beam, trail) * radialMask * seen;
  // Colours: the afterimage turns toward c2 by tint; the wedge keeps c0, hot on its axis and near the dome.
  vec3 trailCol = mix(c0, c2, p_tint);
  vec3 beamCol = mix(c0, c1, clamp(0.5 * axis + 0.45 * radial, 0.0, 1.0));
  vec3 col = mix(trailCol, beamCol, beam / max(beam + trail, 0.001));
  col = mix(col, c1, joint * 0.7 * a);
  a = clamp(a + joint * 0.35 * a, 0.0, 1.0);
  // A bright scan edge on the beam's far rim.
  float rim = stroke(r - p_radius * 0.97, 0.025 + 0.02 * p_solid) * lit * seen;
  col = mix(col, c1, rim);
  a = max(a, rim);
  return vec4(col, a);
}`,
});

/** The dome seen from above, its lens turned toward the beam. */
export const domeLens = defineShape({
  name: 'dome-lens',
  about:
    'A surveillance dome from above: c0 the glass, c1 the lens and highlight, c2 the housing. theta is the angle the lens ' +
    'faces, in radians; radius is the dome as a share of the quad half-size.',
  params: {
    radius: 0.8,
    theta: 0,
    /** Size of the lens, 0 to 2. */
    pupil: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float rr = clamp(r / p_radius, 0.0, 1.0);
  // Housing ring, then smoked glass shading from the middle to the rim.
  vec3 col = mix(c0, c2, smoothstep(0.55, 0.9, rr));
  col = mix(col, c2, step(0.86, rr));
  // The lens: a bright eye set toward where it looks, with a deep pupil.
  vec2 dir = vec2(cos(p_theta), sin(p_theta));
  vec2 eye = dir * 0.36 * p_radius;
  float ed = length(uv - eye) - 0.34 * p_radius * p_pupil;
  col = mix(col, c1, fillw(ed, 0.15));
  float pd = length(uv - eye - dir * 0.05) - 0.16 * p_radius * p_pupil;
  col = mix(col, c2, fillw(pd, 0.08));
  // A glint of light on the glass.
  float gd = length((uv - vec2(-0.3, 0.3) * p_radius) * vec2(1.0, 1.7)) - 0.12 * p_radius;
  col = mix(col, c1, fillw(gd, 0.1) * 0.6);
  return vec4(inked(col, d), fill(d));
}`,
});
