import { defineShape } from '../core/define.ts';

// Pinhole view of two wall returns and a door hinged on the left jamb.
// Door and wall planes meet at the sill, not at a moving vanishing point.
export const rockingRoom = defineShape({
  name: 'rocking-room',
  about: 'Bowing panelled walls, a bevelled doorway and a partly open door leaf.',
  params: { pass: 0, roll: 0, bow: 0, span: 0.23, depth: 0.26, hinge: 0.65, bays: 3 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv + vec2(0., .5);
    if (p_pass > 2.5) {
      vec2 floorPoint = uv;
      float t = -floorPoint.y;
      float w = .16 + .21 * max(0., t);
      float d = max(abs(floorPoint.x - .36 - .58 * p_roll * t) - w, abs(t - .35) - .59);
      float seam = abs(fract(t * 3.) - .5);
      vec3 shade = mix(c0, c1, clamp(t, 0., 1.));
      return vec4(mix(shade, c2, .35 * fillw(seam - .032, .08)), fillw(d, .25) * (1. - smoothstep(.45, 1., t)));
    }
    // Rotate the casing about its foot. The wall joins it at the inner edge,
    // but flexes more near the camera and lags the swing at mid height.
    float cs = cos(p_roll), sn = sin(p_roll);
    vec2 frame = vec2(cs*q.x - sn*q.y, sn*q.x + cs*q.y);
    float w = p_span;
    float h = .968;
    if (p_pass < .5) {
      float bend = p_bow * sin(clamp(q.y, 0., 1.2) * 2.62);
      float x = q.x - q.y * sn / cs;
      float reach = smoothstep(w, .73, abs(x));
      x += reach * (q.y * sn * .73 - bend * .72);
      float side = abs(x);
      float farX = w + .105;
      float run = .74 - farX;
      // Intersect a ray with each side plane. Divide by projected scale
      // for the true height and even spacing of the recessed panels.
      float t = clamp((side - farX) / run, 0., 1.);
      float scale = 1. + p_depth * t;
      float z = t * (1. + p_depth) / scale;
      float y = (q.y - .51) / scale + .51 + sn * x * (1. - t);
      float edge = max(side - .74, abs(y - .54) - .54);
      float hole = min(w + .024 - abs(frame.x), h + .015 - frame.y);
      float d = max(edge, hole);
      float panel = abs(fract(z * p_bays) - .5);
      float inlay = max((panel - .405) * run / p_bays, abs(y - .615) - .324);
      float rail = min(abs(y - .223) - .028, abs(y - 1.018) - .032);
      float trim = min(rail, min(abs(y - .05) - .025, abs(y - .166) - .008));
      vec3 wood = mix(c0, c1, .11 + .23 * z + .12 * sign(x));
      wood *= .64 + .32 * y;
      wood = mix(wood, c0 * .45, .75 * fillw(inlay, .05));
      wood = mix(wood, c1, .72 * stroke(inlay, .009));
      wood = mix(wood, c1 * .82, fillw(trim, .06));
      wood = mix(wood, c2, .68 * stroke(trim, .008));
      return vec4(inked(wood, d * 2.4), fillw(d, .14));
    }
    if (p_pass < 1.5) {
      float jamb = max(abs(frame.x) - w, frame.y - h);
      float d = max(jamb - .075, -frame.y);
      float lip = abs(jamb - .048) - .009;
      vec3 casing = mix(c0, c1, smoothstep(.008, .078, jamb));
      casing = mix(casing, c2, fillw(lip, .05));
      vec3 light = mix(c2, c0, .77 * smoothstep(.02, h, frame.y));
      vec3 rgb = mix(casing, light, fillw(jamb, .12));
      rgb = mix(rgb, c1 * .54, fillw(abs(jamb) - .011, .05));
      return vec4(inked(rgb, d * 2.6), fillw(d, .11));
    }
    // The free edge turns into the room: the further it swings from the
    // viewer, the shorter it looks and the wider the shaft of light.
    float dx = frame.x + w;
    float inv = max(.4, cos(p_hinge) - dx * sin(p_hinge) * .72);
    float along = dx / inv;
    float y = .48 + (frame.y - .48) * (1. + along * sin(p_hinge) * .72);
    float d = max(abs(along - w) - w, abs(y - .484) - .48);
    float inset = max(abs(along - w) - .72 * w, min(abs(y - .254) - .153, abs(y - .692) - .183));
    float handle = length(vec2(along - 1.72 * w, y - .456)) - .029;
    vec3 leaf = mix(c0, c1, .19 + .47 * along / (2. * w));
    leaf = mix(leaf, c1 * .67, fillw(inset, .06));
    leaf = mix(leaf, c0, stroke(inset, .014));
    leaf = mix(leaf, c2, .66 * stroke(along - 1.96 * w, .011));
    leaf = mix(leaf, c2, fillw(handle, .045));
    return vec4(inked(leaf, d * 2.8), fillw(d, .1));
  }`,
});
