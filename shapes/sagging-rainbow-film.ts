import { defineShape } from '../core/define.ts';

export const filmBead = defineShape({
  name: 'film-bead',
  about: 'A refracting water bead with a curved lower reflection and a small high glint.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float radius = length(uv);
  float d = radius - 0.67;
  float glint = fillw(length(uv - vec2(-0.22,0.21)) - 0.18,0.19);
  float edge = smoothstep(0.25,0.62,radius);
  vec3 lens = mix(c1,c0,0.22 + 0.72*edge);
  float arc = smoothstep(0.26,0.55,-uv.y) * (1.0-edge*0.52);
  return vec4(inked(mix(lens,c2,max(glint,arc)),d),fillw(d,0.55));
}`,
});

export const hangingFilm = defineShape({
  name: 'hanging-film',
  about: 'A pinned film with a pooling meniscus and migrating thin-film interference fringes.',
  params: { bow: 0.16, pool: 0.14, bands: 1.4, phase: 0, drift: 0, spectrum: 1, opacity: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.9;
  float span = max(0.0, 1.0 - x*x);
  float top = p_bow * span;
  float bottom = span * (1.0 - p_pool + p_pool * exp(-13.0*x*x) + 0.25*x*x);
  float y = 0.5 - 0.62 * uv.y;
  float d = max(abs(uv.x)-0.9, max(top-y, y-bottom) / 0.62);
  float v = (y-top) / max(0.04, bottom-top);
  // Fringes bunch on the flanks and curl around the thicker central lens.
  float fold = sin(x*5.0 + p_phase + v*3.0) * 0.095 + 0.06 * sin(9.0*x - v*4.0 + p_drift);
  float fringe = p_bands * (0.68*v + 0.32*y + fold + 0.11*x) - p_drift*0.22;
  float angle = 6.2831853 * fringe;
  float wave = 0.5 + 0.5*cos(angle);
  vec3 paint = mix(mix(c1, c0, smoothstep(0.03,0.8,wave)), c2, smoothstep(-0.2,0.9,sin(angle)));
  // Rotate the theme pigment around its neutral axis; custom palettes keep their exact hues.
  vec3 axis = normalize(vec3(1.0));
  vec3 grey = axis * dot(axis, c0);
  vec3 dye = grey + (c0-grey)*cos(angle) + cross(axis,c0)*sin(angle);
  vec3 tint = mix(paint, max(dye,vec3(0.0)), p_spectrum*0.76);
  float seam = smoothstep(0.72, 1.0, v);
  float streak = smoothstep(0.84,1.0,wave);
  float alpha = EDGE > 0.2 ? min(1.0,p_opacity*(0.45+0.45*wave+0.48*streak+0.7*seam)) : 1.0;
  float gloss = smoothstep(0.55,0.98,wave) * (1.0 - seam);
  vec3 body = mix(tint, (c0 + c2)*0.5, (1.0 - p_opacity)*0.68*(1.0 - gloss));
  return vec4(inked(body * (0.83 + 0.24*streak + 0.15*seam),d), fillw(d,0.32)*alpha);
}`,
});
