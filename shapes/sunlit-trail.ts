import { defineShape } from '../core/define.ts';

// The unlit trail and the light projected onto it share one ground coordinate system.
export const woodlandTrail = defineShape({
  name: 'woodland-trail',
  about: 'A winding trail through rough moss banks, or the advancing sun filtered by the canopy above it.',
  params: { bend: 0.2, span: 0.3, phase: 0, front: 0, slope: 0.4, holes: 1, sun: 0, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv + vec2(p_phase, 0.23);
    float grain = vnoise(q * vec2(24., 37.));
    float tuft = vnoise(q * 10.0);
    float y = uv.y;
    float x = uv.x - p_bend * sin(4.7*y + 0.28) + 0.06 * y;
    float edge = abs(x) - p_span * (1.0 - 0.32*y) + 0.09*(tuft - 0.5) + 0.038*(grain - 0.5);
    float border = length(uv * vec2(1.1, 0.96)) - 0.87 + 0.18*(tuft-0.5) + 0.08*(grain-0.5);
    float mask = max(border, length(uv) - p_reveal * 1.1 + (tuft-0.5)*0.21);
    float road = fillw(edge, 0.12);
    float tracks = smoothstep(0.08, 0.32, abs(x)/p_span) * (1.0 - smoothstep(0.48, 0.8, abs(x)/p_span));
    float fleck = smoothstep(0.71, 0.8, grain);
    if (p_sun < 0.5) {
      vec3 moss = mix(c0, c1, 0.14 + 0.5*tuft + fleck*0.27) * (0.25 + 0.27*tuft);
      vec3 dirt = mix(c0, c2, 0.19 + 0.2*grain + 0.17*tracks) * (0.57 + 0.21*tuft - 0.22*fleck);
      return vec4(inked(mix(moss, dirt, road), mask*2.0), fillw(mask, 0.25));
    }
    // A canopy gap opens from the far bend. Behind the edge the leaf shadows stay put.
    float beam = y - p_slope*uv.x;
    float gap = vnoise(q * vec2(7., 11.) * p_holes) * 0.7 + 0.3 * grain;
    float reach = p_front - beam + (0.48-gap)*0.42;
    float shades = vnoise(vec2((uv.x + 0.65*y)*8.0 + p_phase, y*1.5));
    float penumbra = 0.42 - gap - 0.08*road + 0.28*(0.5-shades);
    float lit = max(max(reach, penumbra), max(mask, edge-0.06-0.32*gap));
    float bright = smoothstep(0.22,0.86,gap) * (0.6+0.4*shades);
    float rim = 1.0 - smoothstep(0.0,0.14,abs(reach));
    vec3 light = mix(c0, c1, 0.2 + 0.6*bright);
    light = mix(light, c2, clamp(0.48*rim + 0.34*bright + 0.16*tracks + fleck*0.2,0.0,1.0));
    float coverage = fillw(lit,0.18);
    float fringe = halo(max(lit,0.0),0.095) * EDGE * 0.45 * fillw(mask,0.25);
    return vec4(light * (0.59+0.41*road),max(coverage,fringe));
  }`,
});

export const firShade = defineShape({
  name: 'trail-fir-shade',
  about: 'Tapered shadows from a row of conifers lengthen as the sun reaches each tree.',
  params: { side: 1, height: 0.45, count: 4, bend: 0.19, slope: 0.48, front: 1, grow: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float d = 1.0;
    for (int i=0; i<5; ++i) {
      if (float(i) < p_count) {
        float f = float(i);
        float y = 0.62 - 1.18*f/(p_count-1.) + 0.05*sin(p_phase + f*3.7 + p_side);
        float x = p_side*(0.71-0.46*y*y+0.05*cos(2.1*f+p_phase)) + 0.32*p_bend*sin(4.7*y+0.28);
        float lit = smoothstep(-0.09,0.18,y - p_slope*x - p_front);
        float reach = p_height*p_grow*(0.32+0.56*lit)*(0.68-0.32*p_side);
        vec2 q = uv-vec2(x,y);
        float along = dot(q,vec2(0.89,-0.455));
        float crossway = abs(dot(q,vec2(0.455,0.89)));
        float t = clamp(along/max(0.001,reach),0.,1.);
        float span = (1.-t)*(0.16-0.065*fract(3.*t))*p_height*p_grow;
        d = min(d,max(crossway-span,max(-along,along-reach)));
      }
    }
    return vec4(c0 * 0.23,fillw(d,0.04)*smoothstep(0.0,0.08,p_grow));
  }`,
});

export const trailFir = defineShape({
  name: 'trail-fir',
  about: 'Tiered fir boughs with a sunward edge for the flat projection of a conifer.',
  params: { light: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = (uv.y+1.)*0.5;
    float x = uv.x - p_lean*t;
    float d = max(abs(x)-0.105,abs(t-0.17)-0.15);
    float tier = 0.;
    for (int i=0; i<3; ++i) {
      float f = float(i);
      float h = t-0.16-f*0.21;
      float r = 0.88-f*0.21;
      float branch = max(abs(x)-r*(1.-h/0.4), -h*2.0 - 0.08*abs(x));
      if (branch < 0.) tier = 0.2 + 0.17*f;
      d = min(d, branch);
    }
    vec3 bough = mix(c0,c1,tier + 0.12*step(0.,-x))*(0.38+0.36*tier);
    float sun = p_light * smoothstep(0.0,0.45,-x+0.13) * (0.3+0.7*tier);
    return vec4(inked(mix(bough,c2,sun),d),fillw(d,0.2));
  }`,
});
