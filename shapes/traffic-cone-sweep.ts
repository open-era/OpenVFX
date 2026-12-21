import { defineShape } from '../core/define.ts';

// A horizontal section through the tapered shell is circular. Project its
// front half onto the upright plane so the tape dips around the near face.
export const coneShell = defineShape({
  name: 'road-cone-shell',
  about: 'Hollow traffic cone with a rolled lip and two curved retroreflective sleeves.',
  params: { tape: 1, shine: 0, side: 0, reflection: 0, flare: 1, slant: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 face = vec2(uv.x * (1.0+1.6*p_reflection), uv.y);
    float y = face.y;
    float radius = 0.54 - 0.393 * clamp(y, -0.8, 0.82);
    float x = clamp(face.x / radius, -1.0, 1.0);
    float front = sqrt(max(0.0, 1.0 - x*x));
    float latitude = y + 0.103 * radius * front;
    float outer = max((abs(face.x) - radius)*0.65, max(-0.83-latitude, y-0.82));
    float collar = length(vec2(uv.x * 0.42, y - 0.82)) - 0.094;
    float hole = length(vec2(uv.x * 0.36, (y - 0.848)*1.48)) - 0.05;
    float shell = min(outer, collar);
    float stripe = min(abs(latitude + 0.24) - 0.143*p_tape, abs(latitude - 0.345) - 0.119*p_tape);
    float wrap = fillw(stripe, 0.18);
    float key = clamp(0.56*front - x*0.27 + 0.29, 0.0, 1.0);
    float highlight = halo(abs(x + 0.51 - p_side*0.22), 0.15);
    float focus = halo(abs(x - p_side), 0.48);
    if (p_reflection > 0.5) {
      float edge = max(stripe + (EDGE < 0.2 ? (1.0-p_shine)*0.135*p_tape : 0.0), outer);
      vec3 shine = mix(c1, c2, 0.52 + 0.18*focus) + c0 * (0.33 + 0.27*focus);
      float exposure = EDGE < 0.2 ? smoothstep(0.14,0.28,p_shine) : p_shine;
      vec2 offset = face-vec2(0.59*p_side,-0.30);
      vec2 q = abs(vec2(offset.x*0.44, (offset.y-offset.x*p_slant)*1.8)) / max(0.001,p_flare);
      float ray = fillw((sqrt(q.x)+sqrt(q.y)-0.94)*0.36,0.12);
      float flare = max(ray,EDGE*0.7*halo(length(q),0.56))*exposure;
      return vec4(mix(shine*(1.13+0.68*focus), c0+c2, ray), max(flare,fillw(edge,0.24)*exposure));
    }
    vec3 plastic = mix(c1*0.72, c0, key*0.9) * (0.63 + 0.36*p_shine);
    plastic += c0 * highlight * (0.21 + 0.23*p_shine);
    plastic *= 1.0 - 0.36*fillw(abs(latitude+0.735)-0.023,0.05);
    vec3 sleeve = mix(c1, c2, 0.42 + 0.56*front) * (0.62 + 0.18*key);
    vec3 surface = mix(plastic, sleeve, wrap);
    surface = mix(surface, c1*0.15, fillw(hole,0.08));
    return vec4(inked(surface,shell),fillw(shell,0.48));
  }`,
});

export const coneFoot = defineShape({
  name: 'road-cone-foot',
  about: 'A bevelled square ground plate with a raised socket and a shaded front edge.',
  params: { shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv) - vec2(0.77,0.69);
    float plate = length(max(q,0.0)) + min(max(q.x,q.y),0.0) - 0.127;
    float inset = fillw(plate + 0.135,0.12);
    float lip = fillw(abs(length(uv)-0.686)-0.052,0.1);
    vec3 rubber = mix(c0*0.46, c0*0.87, inset);
    rubber += c1*(0.2 + 0.65*p_shine)*lip;
    return vec4(inked(rubber,plate),fill(plate));
  }`,
});

export const roadSpill = defineShape({
  name: 'road-cone-spill',
  about: 'Headlamp fan stretching along the roadway with broken glints in the road grain.',
  params: { side: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = uv.y*0.5+0.5;
    float x = uv.x - (t-0.74)*p_side*0.52;
    float d = length(vec2(x/(0.32+0.57*t),uv.y));
    float grain = vnoise(vec2(uv.x*4.0,uv.y*42.0));
    float light = max(0.0,1.0-d) * (0.58+0.42*grain);
    if (EDGE < 0.2) light = fillw(d + 0.55 - grain*0.44,0.18);
    return vec4(mix(c1,c0,light),light);
  }`,
});
