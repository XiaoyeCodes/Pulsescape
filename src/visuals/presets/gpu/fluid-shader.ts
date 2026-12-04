export const fluidFragment = `in vec2 uv;out vec4 frag;uniform sampler2D state,pressure;uniform vec2 dx,source;uniform float dt,inject,time;uniform int pass;uniform vec3 colorA,colorB;
 void main(){vec4 s=texture(state,uv);vec2 v=s.xy-.5;
 vec2 vx=vec2(dx.x,0),vy=vec2(0,dx.y);
 if(pass==0){
 #ifdef TWO_DYES
 vec2 left=uv-source, right=uv-(1.-source);
 float a=exp(-dot(left,left)*450.), b=exp(-dot(right,right)*500.);
 vec2 swirl=vec2(-left.y,left.x)*exp(-dot(left,left)*22.)-vec2(-right.y,right.x)*exp(-dot(right,right)*28.);
 vec4 prev=texture(state,clamp(uv-v*dt*1.4,0.,1.));
 vec2 vel=(prev.xy-.5)*exp(-dt*1.5)+swirl*min(.25,dt*6.)+
   min(.06,dt*2.2)*vec2(cos(time*.9),sin(time))*(a-b);
 // Subtract a fraction of an RGBA8 step so faint dye can clear the grid.
 vec2 dye=max(vec2(0.),prev.zw*exp(-dt*.85)-.0021);
 dye+=vec2(a,b)*inject*min(1.6,dt*30.);
 frag=vec4(clamp(.5+vel,.01,.99),min(vec2(1.),dye));}
 #else
 vec4 prev=texture(state,clamp(uv-v*dt*.75,0.,1.));vec2 delta=uv-source;float ink=exp(-dot(delta,delta)*130.);
 vec2 vel=(prev.xy-.5)*.992+vec2(-delta.y,delta.x)*ink*.13+vec2(.18*sin(time),.12*cos(time*.7))*ink*dt;
 frag=vec4(clamp(.5+vel,.01,.99),min(1.,prev.z*.994+ink*inject),min(1.,prev.w*.99+ink*inject*(.55+.45*sin(time))));}
 #endif
 else if(pass==1){float div=(texture(state,uv+vx).x-texture(state,uv-vx).x+texture(state,uv+vy).y-texture(state,uv-vy).y)*.5;
 float p=(texture(pressure,uv+vx).r+texture(pressure,uv-vx).r+texture(pressure,uv+vy).r+texture(pressure,uv-vy).r-div)*.25;frag=vec4(vec3(p),1.);}
 else if(pass==2){vec2 grad=vec2(texture(pressure,uv+vx).r-texture(pressure,uv-vx).r,texture(pressure,uv+vy).r-texture(pressure,uv-vy).r)*.5;frag=vec4(s.xy-grad,s.zw);}
 else{
 #ifdef TWO_DYES
 float density=clamp(s.z+s.w,0.,1.);
 vec3 dye=mix(colorA,colorB,s.w/max(.001,s.z+s.w));
 float marble=.5+.5*cos(24.*density+2.*sin(time*.42));
 float edge=length(texture(state,uv+vx).zw-s.zw)+length(texture(state,uv+vy).zw-s.zw);
 vec3 linear=vec3(.003,.002,.006)+dye*density*(.22+.58*marble)+colorB*edge*1.4;
 frag=vec4(pow(linear,vec3(1./2.2)),1.);}
 #else
 float edge=length(vec2(texture(state,uv+vx).z-s.z,texture(state,uv+vy).z-s.z));frag=vec4(vec3(.028,.025,.038)+mix(colorA,colorB,s.w)*s.z+colorB*edge*2.,1.);}
 #endif
 }`
