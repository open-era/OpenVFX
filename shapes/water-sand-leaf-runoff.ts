import { defineShape } from '../core/define.ts';

// The wet line and the current share the same meander as the leaf tracks.
export const sandRun = defineShape({
  name: 'sand-run-channel',
  about: 'Sand scalloped by a rivulet, with a damp lip and lines of drifting foam.',
  params: { shore: 0, bend: 0.18, width: 0.25, bank: 0.26, offset: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y + 0.22*x - p_bend*sin(4.4*x+p_offset);
    vec2 q = vec2(x,y);
    float grain = vnoise(uv*68.0+PLAY*17.0);
    float lumps = vnoise(uv*8.0+PLAY*6.0)-0.5;
    float shoal = p_width*(1.0+0.12*sin(8.0*x+p_offset)+0.065*sin(15.0*x-0.8));
    float edge = abs(y) - shoal + 0.065*lumps;
    float cap = max(abs(x)-0.73,0.0);
    float d = edge + 6.2*cap*cap;
    if (p_shore > 0.5) {
      float dunes = 0.70+0.21*sin(7.0*x+2.4*sign(y))+0.5*lumps;
      float outside = max(d-p_bank*dunes, abs(x)-0.956+0.035*lumps);
      float lip = smoothstep(-0.01,0.08,edge);
      float stria = sin(92.0*y+7.0*sin(4.0*x)+9.0*lumps);
      float speck = smoothstep(0.73,0.83,grain);
      vec3 sand = mix(c0,c1,0.15+0.23*grain+0.14*lumps+0.09*stria);
      sand = mix(sand,c2,0.55*speck);
      sand = mix(c1*0.61,sand,lip);
      float bank = max(outside,-d-0.045);
      return vec4(inked(sand,bank*3.0),fillw(bank,0.08));
    }
    float a = p_phase;
    float lane = y/max(shoal,0.01);
    float stream = sin(16.0*x-3.0*a+3.0*lane)+0.5*sin(29.0*x-5.0*a+lane);
    float caustic = sin(15.0*lane+stream+1.3*sin(4.0*x-a));
    float glint = smoothstep(0.88,0.99,caustic)*smoothstep(0.1,0.75,stream);
    float froth = stroke(d+0.025+0.009*stream,0.014)*(0.5+0.5*sin(18.0*x-3.0*a+lane));
    vec3 water = mix(c1,c0,clamp(0.61+0.23*lane+0.12*caustic+0.10*stream,0.0,1.0));
    water = mix(water,c2,min(1.0,glint*0.79+froth));
    float bank = max(d,abs(x)-0.938);
    return vec4(inked(water,bank*4.0),fillw(bank,0.08));
  }`,
});

export const runLeaf = defineShape({
  name: 'sand-run-leaf',
  about: 'A bent floating blade with folded halves, a stem and paired veins.',
  params: { curl: 0.1, breadth: 0.48 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y - p_curl*(1.0-x*x);
    float t = clamp((x+0.63)/1.52,0.0,1.0);
    float w = p_breadth*pow(max(0.0,sin(3.14159*t)),0.76)*(1.16-0.39*t);
    float blade = max(abs(y)-w*(1.0+0.052*sin(29.0*x)),max(-0.63-x,x-0.89));
    float stem = max(abs(y)-0.041,abs(x+0.68)-0.25);
    float d = min(blade,stem);
    float rib = abs(fract((x-abs(y)*0.68)*3.1+0.5)-0.5);
    float veins = (1.0-smoothstep(0.025,0.075,rib))*(1.0-smoothstep(0.13,0.41,abs(y)));
    vec3 leaf = mix(c0,c1,0.12+0.44*smoothstep(-0.02,0.02,y));
    leaf = mix(leaf,c2,0.5*veins+0.78*(1.0-smoothstep(0.012,0.046,abs(y))));
    return vec4(inked(leaf,d),fillw(d,0.29));
  }`,
});
