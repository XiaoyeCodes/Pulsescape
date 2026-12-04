export const head = '#version 300 es\nprecision highp float;\n'
export const uniforms = `uniform vec2 res; uniform float t,energy,bass,phase,pulse,amount,detail,bar;uniform vec3 c0,c1,c2;uniform sampler2D history;`
export const quad =
  head +
  `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`
export const surface =
  head +
  uniforms +
  `layout(location=0)in vec2 mesh;out vec2 uv;out float elevation;out float depth;
float hill(vec2 p,vec2 center,vec2 spread){vec2 d=(p-center)/spread;return exp(-dot(d,d));}
void main(){
 uv=mesh;float x=uv.x,z=uv.y;float time=t*.13;
 float bends=.11*sin(z*6.9+time)+.034*sin(z*14.-time);
 float ridge=hill(uv,vec2(.34+bends,.47),vec2(.108,.47))*.40
   + hill(uv,vec2(.62-.09*cos(z*5.8+time),.38),vec2(.14,.39))*.33
   + hill(uv,vec2(.83+.045*sin(z*7.+time),.55),vec2(.113,.42))*.255
   + hill(uv,vec2(.11+.035*sin(z*9.),.55),vec2(.10,.28))*.18;
 float fold=.075*sin(x*14.+z*7.+sin(z*7.+x*4.+time)*1.36+time)+.027*sin(x*31.-z*11.+time*.6);
 float amp=sin(3.14159*z)*(.65+.35*sin(3.14159*x));
 float h=(ridge+fold*amp)*(0.85+amount*.15)+texture(history,vec2(x,1.-z)).r*.115*amount;
 float sx=(x-.5)*1.36+.5+(z-.5)*.205;
 float sy=.42+z*.43-h*(.83+bass*.2)-.09*(x-.5);
 elevation=h;depth=z;
 gl_Position=vec4(sx*2.-1.,1.-sy*2.,.8-z*1.5,1.);
}`
export const terrainFragment =
  head +
  uniforms +
  `in vec2 uv;in float elevation;in float depth;out vec4 outColor;
void main(){float bands=uv.y*detail;float d=abs(fract(bands+.5)-.5)/max(fwidth(bands),.01);
 float line=1.-smoothstep(.18,1.,d);
 float crossD=abs(fract(uv.x*208.+.5)-.5)/max(fwidth(uv.x*208.),.01);
 float crossline=(1.-smoothstep(.12,.85,crossD))*.095;
 float crest=smoothstep(.015,.42,elevation);
 float shine=.5+.5*sin(uv.x*13.-uv.y*5.+elevation*6.);
 vec3 shade=mix(c0,c1,crest*.6+shine*.28);shade=mix(shade,c2,pow(crest,2.)*.48);
 float fade=smoothstep(.0,.16,depth)*(1.-smoothstep(.67,1.,depth)*.89);
 float weave=.85+.15*sin(uv.x*1360.+uv.y*217.);
 vec3 base=mix(vec3(.036,.030,.035),c0*.095,crest);
 outColor=vec4(base+shade*(line*weave+crossline)*fade*(.54+crest*.85)+shade*exp(-2.*d)*.20*fade,1.);
}`
export const fragments = {
  background: `float haze=exp(-dot(p-vec2(.18,.03),p-vec2(.18,.03))*3.6);float dust=pow(fract(sin(dot(floor(uv*res*.55),vec2(12.9898,78.233)))*43758.5453),2400.);col+=c0*haze*.059+c1*dust*.24;`,
  tunnel: `float angle=atan(p.y,p.x),r=max(.01,length(p));float n=detail;float bend=cos(floor(.5+angle/(6.283/n))*(6.283/n)-angle);float z=1./(r*bend);float rings=abs(fract(z*.76-t*.85)-.5);float wall=abs(fract(angle/6.283*n+.5)-.5);float l=exp(-rings*32.)+exp(-wall*55.)*.5;col+=mix(c0,c2,fract(z*.17))*(l+.10*exp(-rings*5.))*smoothstep(.025,.23,r)*(.66+energy);`,
  fractal: `float a=atan(p.y,p.x),n=detail+floor(bar*4.),r=length(p);a=abs(mod(a,6.283/n)-3.14159/n);vec2 q=vec2(cos(a),sin(a))*r;for(int i=0;i<4;i++){q=abs(fract(q*1.8+.5)-.5);float d=abs(length(q)-.21-.04*sin(t*.45+float(i)));col+=mix(c0,c2,float(i)/3.)*.011/(.013+d*3.)*(1.+energy);}col*=1.-smoothstep(.19,1.36,r);`,
}
export function fragment(body: string) {
  return (
    head +
    uniforms +
    `in vec2 uv;out vec4 outColor;void main(){vec2 p=(uv-.5)*vec2(res.x/res.y,1.8);vec3 col=vec3(.035,.032,.044); ` +
    body +
    `outColor=vec4(col,1.);}`
  )
}
export const points =
  head +
  uniforms +
  `out float brightness;out float hue;
float rand(float n){return fract(sin(n)*43758.5453);}
void main(){float id=float(gl_VertexID)+.1,seed=rand(id*13.37),a=rand(id*.724)*6.283,r=pow(rand(id*2.5),.6)*.86;
 float swirl=a+(1.-r)*3.5+t*.12;float bloom=1.+pulse*.65*amount;
 vec2 p=vec2(cos(swirl)*r,sin(swirl)*r*.56)*bloom;p.y+=sin(p.x*5.+t*.34)*.11;
 p.x*=1.6*res.y/res.x;gl_Position=vec4(p,0,1);gl_PointSize=max(1.,seed*seed*2.1*res.y/550.+energy);brightness=.12+seed*seed*.74;hue=r;}`
export const pointsFragment =
  head +
  uniforms +
  `in float brightness;in float hue;out vec4 outColor;void main(){float d=length(gl_PointCoord-.5)*2.;outColor=vec4(mix(c0,c2,hue)*brightness,exp(-d*d*3.)*.7);}`
