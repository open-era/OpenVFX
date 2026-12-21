import { defineShape } from '../core/define.ts';

// A side view of a helicoid around the x axis. At a fixed x the blade is a radial
// segment (r sin a, r cos a) in yz. Split at z = 0 to put the axle between passes.
export const flight = defineShape({
  name: 'auger-flight',
  about: 'A cut screw flight with a polished land and a bevel on the pushing side.',
  params: { phase: 0, turns: 4, hub: 0.3, gauge: 0.16, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.96;
    float y = uv.y / 0.88;
    float a = 6.2831853 * (0.5 * (x+1.0) * p_turns - p_phase);
    // Project the outer land and the root at each height. The land reaches
    // the crown first; the inner face wraps away behind it toward the axle.
    float v = clamp(y,-1.0,1.0);
    float edgeAngle = asin(v);
    float rootAngle = asin(clamp(v/p_hub,-1.0,1.0));
    float mid = (edgeAngle + rootAngle) * 0.5;
    float theta = p_side > 0.0 ? a : 3.14159265-a;
    float delta = mod(theta-mid+3.14159265,6.2831853)-3.14159265;
    float halfBand = 0.5 * abs(rootAngle-edgeAngle) + p_gauge;
    float d = max(max(abs(x)-1.0,abs(y)-1.0), (abs(delta)-halfBand)*0.42);
    float edge = abs(delta + mid - edgeAngle + sign(v)*p_gauge*0.42);
    float face = 0.51 + 0.29*v + 0.16*cos(theta);
    vec3 metal = mix(c1,c0,face);
    metal = mix(metal,c1,0.5*smoothstep(0.3,1.0,edge));
    metal = mix(metal,c2,0.84*(1.0-smoothstep(0.07,0.24,edge)));
    return vec4(inked(metal,d*1.7), fillw(d,0.13));
  }`,
});

// Project the spheres carried in a single pitch, repeating them along the axle.
// The trough constrains their centres to a small arc around the lower quadrant.
export const charge = defineShape({
  name: 'auger-charge',
  about: 'Rounded pellets tumbling in the pockets of a screw conveyor.',
  params: { phase: 0, turns: 4, count: 5, grain: 0.14, pitch: 1.3, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.96;
    float y = uv.y / 0.88;
    float station = 0.5*(x+1.0)*p_turns - p_phase;
    float d = 5.0;
    vec3 col = c0;
    for(int i=0;i<8;i++) {
      float n = float(i);
      if(n < p_count) {
        float f = (n+0.5)/p_count;
        float seed = hash21(vec2(n+0.13,p_seed+0.71));
        float angle = -1.16 + 0.19*sin(6.2831853*(p_phase+seed));
        float radial = 0.93 - 0.24*mod(n,2.0) + 0.05*seed;
        vec2 yz = radial*vec2(sin(angle),cos(angle));
        float offset = -0.04 + 0.64*f + 0.045*seed + 0.045*yz.y;
        float dx = (fract(station-offset+0.5)-0.5)*p_pitch;
        vec2 q = vec2(dx,y-yz.x);
        float r = p_grain*(0.88+0.24*seed);
        float edge = length(q)-r;
        if(edge<d) {
          d = edge;
          vec2 normal = q/r;
          float shade = clamp(0.58 + 0.42*normal.y - 0.26*normal.x,0.0,1.0);
          col = mix(c1,c0,0.5+0.5*shade);
          col = mix(col,c2,0.92*(1.0-smoothstep(0.15,0.44,length(normal-vec2(-0.29,0.35)))));
        }
      }
    }
    d = max(d, (abs(x)-1.0)*p_pitch*p_turns*0.5);
    return vec4(inked(col,2.7*d),fillw(d,0.07));
  }`,
});

export const rail = defineShape({
  name: 'auger-rail',
  about: 'The rolled lip of a feed trough beneath the screw.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x/0.96,uv.y/0.76);
    float d = max(abs(q.x)-1.0,abs(q.y+1.08)-0.08);
    vec3 col = mix(c1,c0,0.78-0.25*abs(q.x));
    col = mix(col,c2,0.56*smoothstep(-1.08,-1.015,q.y));
    return vec4(inked(col,d*3.0),fillw(d,0.08));
  }`,
});

export const spindle = defineShape({
  name: 'auger-spindle',
  about: 'Turned cylindrical stock with a stepped drive collar and revolving flutes.',
  params: { hub: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float left = -x;
    float collar = step(0.77,left);
    float radius = mix(p_hub,0.78,collar);
    radius *= 1.0 - 0.18 * smoothstep(0.93,0.98,abs(x));
    float d = max(abs(x)-0.98,abs(y)-radius);
    float v = clamp(y/radius,-1.0,1.0);
    float light = sqrt(max(0.0,1.0-v*v)) * 0.65 + 0.24*v;
    float flute = cos(6.0*(asin(v)+6.2831853*p_phase));
    vec3 col = mix(c1,c0,clamp(light+collar*flute*0.27,0.0,1.0));
    col = mix(col,c2,0.74*(1.0-smoothstep(0.04,0.21,abs(v-0.44))));
    col = mix(col,c1,1.0-smoothstep(0.013,0.021,abs(left-0.81)));
    col = mix(col,c2,0.67*(1.0-smoothstep(0.012,0.018,abs(left-0.94))));
    return vec4(inked(col,d*2.1),fillw(d,0.1));
  }`,
});
