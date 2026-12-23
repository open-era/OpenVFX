// A surf barrel seen from behind the rider, looking down the tube. Lengths are in uv units (the quad is 2 across).
import { defineShape } from '../core/define.ts';

/**
 * The wall of a breaking wave round a tunnel of water, in three modes by `mode`: 0 the wave and the tunnel (a thick
 * wall that thins to a bright, translucent lip over the top, streaming ripples on its face, a deep tube with the far
 * end lit), 1 the sunbeams that fall through the lip into the tube, 2 a rider's dark silhouette standing on the water
 * inside. The three share one outline, so layers drawn with the same numbers stay together. `a` and `h` are the
 * tunnel's half-width and height above the waterline `fl`, `wall` the thickness of its sides, `lip` of its roof and
 * `base` how far the water goes down below the waterline. `open` scales the tunnel (0 shut), `sun` is the strength of
 * the light, `light` how deep into the tube it reaches and `ph` the phase of the ripples, in turns of 2 pi.
 */
export const barrel = defineShape({
  name: 'barrel',
  about: 'A curling wave seen end-on: a glassy tube with a thin bright lip, sunbeams through it and a rider inside.',
  params: { a: 0.5, h: 0.6, fl: -0.4, wall: 0.25, lip: 0.07, base: 0.15, open: 1, sun: 1, light: 0.5, ph: 0, mode: 0, rider: 0.2, bloom: 1 },
  glsl: `vec4 shape(vec2 q) {
  float open = max(p_open, 0.0);
  float a = p_a * open;
  float h = p_h * open;
  float yb = q.y - p_fl;
  // The wave leans over from the left: its crest is taller and its wall thicker there, and it slopes away to a low
  // shoulder on the right. ys is the height measured along that lean.
  float ys = yb + 0.3 * q.x;
  // The tunnel: half an ellipse above the waterline.
  vec2 e = vec2(q.x / max(a, 0.001), max(ys, 0.0) / max(h, 0.001));
  float dAp = max((length(e) - 1.0) * min(a, h), -yb);
  // The wave round it: thin over the roof (the lip), thick at the left side, thinner at the right, and a lens of water
  // below the waterline.
  float side = mix(1.35, 0.55, smoothstep(-0.3, 0.3, q.x));
  float ao = a + p_wall * side * (0.4 + 0.6 * min(open, 1.0));
  float ho = h + p_lip;
  vec2 e2 = vec2(q.x / max(ao, 0.001), ys > 0.0 ? ys / max(ho, 0.001) : 0.0);
  float dOut = (length(e2) - 1.0) * min(ao, ho);
  if (yb < 0.0) dOut = (length(vec2(q.x / max(ao, 0.001), -yb / max(p_base, 0.001))) - 1.0) * min(ao, p_base);

  if (p_mode > 1.5) {
    // The rider: board, crouched body, head and a leading arm, as one dark shape standing at the tunnel's mouth.
    float s = max(p_rider, 0.001);
    vec2 r = (q - vec2(0.0, p_fl + 0.012)) / s;
    float dB = (length(vec2(r.x / 0.95, (r.y - 0.04) / 0.07)) - 1.0) * 0.07;
    vec2 pa = r - vec2(-0.05, 0.2);
    vec2 ba = vec2(0.11, 0.4);
    float dT = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - 0.17;
    float dH = length(r - vec2(0.1, 0.86)) - 0.13;
    vec2 pb = r - vec2(0.08, 0.58);
    vec2 bb = vec2(0.34, -0.18);
    float dA = length(pb - bb * clamp(dot(pb, bb) / dot(bb, bb), 0.0, 1.0)) - 0.065;
    float d = min(min(dB, dT), min(dH, dA)) * s;
    return vec4(c0 * 0.1, (1.0 - smoothstep(-0.003, 0.003, d)) * step(0.01, p_rider));
  }

  if (p_mode > 0.5) {
    // Sunbeams: slanted bands that start at the lip and reach down into the tube as far as the light does.
    vec2 bd = normalize(vec2(0.35, -1.0));
    vec2 org = vec2(-0.35 * a, p_fl + h);
    float along = dot(q - org, bd);
    float across = dot(q - org, vec2(bd.y, -bd.x));
    float reach = h * (0.7 + 1.5 * p_light);
    float bands = 0.5 + 0.5 * sin(across * SIZE.x * 4.2 + 1.3 * sin(across * SIZE.x * 1.7) - p_ph * 1.0);
    bands = smoothstep(0.45, 0.8, bands);
    bands = mix(step(0.62, bands), bands, smoothstep(0.0, 0.5, EDGE));
    float fade = smoothstep(0.0, 0.1 * h, along) * (1.0 - smoothstep(0.35 * reach, reach, along));
    float inTube = fill(dAp) * step(0.0, yb);
    float a2 = bands * fade * inTube * clamp(p_sun, 0.0, 1.0) * 0.55;
    // Hard-edged styles have no see-through paint: a beam is either there or not, never a checker or a ghost.
    if (EDGE < 0.2) a2 = step(0.2, a2) * 0.7;
    return vec4(mix(c0, c1, smoothstep(0.0, reach, along)), a2);
  }

  float cover = max(fill(dOut), EDGE * p_bloom * 0.4 * smoothstep(0.0, 0.06, open) * halo(max(dOut, 0.0), 0.1));

  // The wall: deep water at the base and sides, brighter higher up, with ripples that stream along its face (they
  // follow the tunnel's outline) and a lip that turns thin, bright and green as the sun comes through it.
  float thick = max(dAp, 0.0) - dOut;
  float thin = exp(-thick / max(p_lip * 1.5, 0.01));
  float rip = 0.5 + 0.5 * sin(dAp * SIZE.x * 7.0 - p_ph * 2.0 + q.x * 3.0);
  rip = mix(step(0.55, rip), rip, smoothstep(0.0, 0.5, EDGE));
  vec3 wall = mix(c2 * 0.75, c0, 0.1 + 0.5 * smoothstep(-0.5, 0.6, q.y));
  wall = mix(wall, mix(c0, c1, 0.4), rip * 0.4 * (1.0 - thin));
  wall = mix(wall, mix(c0, c1, 0.75), thin * clamp(p_sun, 0.0, 1.2) * 0.85);
  // Foam where the crest breaks: the outer edge over the top, whitest at the left.
  float foam = (1.0 - smoothstep(0.0, 0.05 + 0.04 * (1.0 - smoothstep(-0.4, 0.4, q.x)), -dOut)) * step(0.0, yb);
  foam = mix(step(0.5, foam), foam, smoothstep(0.0, 0.5, EDGE));
  wall = mix(wall, c1, foam * 0.85);

  // The tube: dark at its sides, with the far end lit; the water on its floor catches the light.
  vec2 lc = vec2(0.0, p_fl + 0.4 * h);
  float rr = length((q - lc) / vec2(max(a, 0.001), max(h, 0.001)));
  float lt = clamp(1.0 - rr / (0.22 + 0.6 * p_light), 0.0, 1.0);
  lt = lt * lt * (3.0 - 2.0 * lt);
  lt = mix(step(0.3, lt) * 0.55 + step(0.65, lt) * 0.45, lt, smoothstep(0.0, 0.5, EDGE));
  vec3 tube = mix(c2 * 0.4, c0 * 0.7, (1.0 - smoothstep(0.1, 1.3, rr)));
  tube = mix(tube, c1, lt * clamp(p_sun, 0.0, 1.0) * 0.8);
  float floorLine = 1.0 - smoothstep(0.0, 0.16 * max(h, 0.001), yb);
  float fr = 0.5 + 0.5 * sin(yb * SIZE.x * 22.0 - p_ph * 3.0);
  fr = mix(step(0.5, fr), fr, smoothstep(0.0, 0.5, EDGE));
  tube = mix(tube, mix(c0, c1, 0.45), floorLine * (0.35 + 0.35 * fr));

  float inside = fill(dAp);
  // The recessed water extends under the lip, so an oblique view sees the inner wall.
  // Mode zero remains the complete projection for callers using a single layer.
  if (p_mode < -2.5) {
    // A wet return along the inside of the curling wall. It stops short of the outer foam.
    float lining = fill(dOut + p_lip * 0.35) * (1.0 - fill(dAp)) * smoothstep(0.0, 0.15, open);
    return vec4(mix(tube, wall, 0.42), lining);
  }
  if (p_mode < -1.5) {
    float recess = min(p_wall * side * 0.82, a * 0.55);
    float back = max((length(vec2(q.x / max(a + recess, 0.001), e.y)) - 1.0) * min(a, h), -yb - p_base * 0.84);
    return vec4(tube, fill(back - p_lip * 0.32) * cover * smoothstep(0.0, 0.12, open));
  }
  if (p_mode < -0.5) cover *= 1.0 - fill(dAp + 0.006);
  vec3 col = mix(wall, tube, inside);
  // A dark line where the wall meets the tunnel, so the lip reads against the light.
  col = mix(col, c2 * 0.35, stroke(dAp, 0.008) * 0.8);
  return vec4(inked(col, dOut), cover);
}`,
});
