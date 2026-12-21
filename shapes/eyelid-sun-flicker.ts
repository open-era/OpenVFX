import { defineShape } from '../core/define.ts';

// An elliptical cap between the crease and the lash line. Both passes sample the
// same surface, so the beam can also be played on its own over a portrait.
const cap = `
  float x = uv.x / 0.8;
  float bow = 1.0 - x*x;
  float seam = 0.04 + 0.055*x - 0.32*bow;
  float crown = 0.04 + 0.055*x + p_arch*bow;
  float edge = max(seam - uv.y, uv.y - crown);
  float v = (uv.y - seam) / max(0.001, (p_arch + 0.32)*bow);
  float z = sqrt(max(0.0, bow * 4.0*v*(1.0-v)));
  vec3 normal = normalize(vec3(x, (2.0*v - 1.0)*0.8, z + 0.01));`;

export const sleepingLid = defineShape({
  name: 'sleeping-lid',
  about: 'The rounded plane above a closed lash line, with a folded upper edge.',
  params: { arch: 0.31 },
  glsl: `vec4 shape(vec2 uv) {${cap}
  float soft = 0.5 + 0.5*dot(normal, normalize(vec3(-0.3,0.52,0.8)));
  float fold = crown - uv.y - 0.105*bow;
  vec3 rgb = mix(c1, c0, smoothstep(0.48,1.0,soft));
  rgb = mix(rgb, c1, 0.75*fillw(fold,0.15));
  float rim = smoothstep(0.69,0.92,v)*(1.0 - smoothstep(0.92,1.0,v));
  rgb = mix(rgb, c2, 0.65*rim*smoothstep(0.05,0.4,bow));
  return vec4(inked(rgb,edge*1.7),fillw(edge,0.32));
}`,
});

export const grazingSun = defineShape({
  name: 'grazing-sun',
  about: 'A shaft of sunlight and two broken slivers projected onto a curved eyelid.',
  params: { arch: 0.31, angle: 0.4, offset: 0, beam: 0.14, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {${cap}
  vec3 sun = normalize(vec3(sin(p_angle),0.65,cos(p_angle)));
  vec3 surface = vec3(uv,0.26*z);
  float ray = dot(surface, vec3(cos(p_angle),-sin(p_angle),-0.34*sin(p_angle))) - p_offset;
  float lit = max(0.0,dot(normal,sun));
  float width = p_beam*(0.42 + 0.58*p_strength)*(0.72 + 0.28*lit);
  float d = abs(ray) - width;
  d = min(d,abs(ray + 1.7*p_beam) - 0.32*width);
  d = min(d,abs(ray - 2.2*p_beam) - 0.17*width);
  float mask = max(edge+0.008, d);
  float shine = smoothstep(0.48,0.94,lit)*p_strength;
  vec3 color = mix(c1,c0,0.18 + 0.75*lit);
  color = mix(color,c2,shine*smoothstep(0.0,0.8,-d/p_beam));
  float penumbra = EDGE*0.48*halo(max(0.0,d),0.09)*fillw(edge,0.18);
  float opacity = EDGE < 0.2 ? 1.0 : 0.45 + 0.55*p_strength;
  return vec4(color, max(fillw(mask,0.22),penumbra)*opacity);
}`,
});
