#pragma once
#include <vector>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <thread>
#include <atomic>
#include <functional>
struct V{float x,y,z;V(float a=0,float b=0,float c=0):x(a),y(b),z(c){}V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};}V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};}V operator*(float s)const{return{x*s,y*s,z*s};}V operator*(V o)const{return{x*o.x,y*o.y,z*o.z};}float operator[](int i)const{return i==0?x:i==1?y:z;}};
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}inline V norm(V a){float l=std::sqrt(dot(a,a));return l>0?a*(1/l):a;}
inline V mn(V a,V b){return{std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}inline V mx(V a,V b){return{std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
struct Hit{float t=1e30f,u=0,v=0;int id=-1;};
struct BVH{struct N{V lo,hi;int a,n;};std::vector<N>n;std::vector<V>p;std::vector<int>ix;
void build(const std::vector<V>&q){p=q;int m=p.size()/3;ix.resize(m);std::vector<V>c(m);for(int i=0;i<m;i++){ix[i]=i;c[i]=(p[3*i]+p[3*i+1]+p[3*i+2])*(1/3.f);}n.reserve(m*2);n.push_back({});rec(0,0,m,c);}
void rec(int k,int s,int e,std::vector<V>&c){V lo(1e30,1e30,1e30),hi(-1e30,-1e30,-1e30),cl=lo,ch=hi;for(int i=s;i<e;i++){for(int j=0;j<3;j++){lo=mn(lo,p[3*ix[i]+j]);hi=mx(hi,p[3*ix[i]+j]);}cl=mn(cl,c[ix[i]]);ch=mx(ch,c[ix[i]]);}
n[k].lo=lo;n[k].hi=hi;if(e-s<=4){n[k].a=s;n[k].n=e-s;return;}V d=ch-cl;int ax=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2);
// binned SAH
const int B=12;int bestb=-1;float bc=1e30;if(d[ax]>1e-9){struct Bn{V l{1e30,1e30,1e30},h{-1e30,-1e30,-1e30};int c=0;}b[B];auto bi=[&](int t){return std::min(B-1,int((c[t][ax]-cl[ax])/d[ax]*B));};for(int i=s;i<e;i++){auto&q=b[bi(ix[i])];q.c++;for(int j=0;j<3;j++){q.l=mn(q.l,p[3*ix[i]+j]);q.h=mx(q.h,p[3*ix[i]+j]);}}
auto ar=[](V l,V h){V q=h-l;return q.x<0?0:q.x*q.y+q.y*q.z+q.z*q.x;};for(int x=1;x<B;x++){Bn L,R;for(int i=0;i<B;i++){Bn&o=i<x?L:R;if(b[i].c){o.c+=b[i].c;o.l=mn(o.l,b[i].l);o.h=mx(o.h,b[i].h);}}float q=L.c*ar(L.l,L.h)+R.c*ar(R.l,R.h);if(L.c&&R.c&&q<bc){bc=q;bestb=x;}}
if(bestb>0){auto it=std::partition(ix.begin()+s,ix.begin()+e,[&](int t){return bi(t)<bestb;});int m=it-ix.begin();return split(k,s,m,e,c);}}
int m=(s+e)/2;std::nth_element(ix.begin()+s,ix.begin()+m,ix.begin()+e,[&](int a,int b){return c[a][ax]<c[b][ax];});split(k,s,m,e,c);}
void split(int k,int s,int m,int e,std::vector<V>&c){int a=n.size();n.push_back({});n.push_back({});n[k].a=a;n[k].n=0;rec(a,s,m,c);rec(a+1,m,e,c);}
template<class F>bool hit(V o,V d,Hit&h,F ok,bool any=false)const{V iv(1/d.x,1/d.y,1/d.z);int st[96],sp=0;st[sp++]=0;auto bx=[&](const N&q){float t0=0,t1=h.t;for(int i=0;i<3;i++){float a=(q.lo[i]-o[i])*iv[i],b=(q.hi[i]-o[i])*iv[i];if(a>b)std::swap(a,b);if(a>t0)t0=a;if(b<t1)t1=b;}return t0<=t1?t0:1e31f;};
while(sp){const N&q=n[st[--sp]];if(bx(q)>h.t)continue;if(q.n){for(int i=0;i<q.n;i++){int t=ix[q.a+i];V e1=p[3*t+1]-p[3*t],e2=p[3*t+2]-p[3*t],pv=cross(d,e2);float dt=dot(e1,pv);if(std::fabs(dt)<1e-14)continue;float iD=1/dt;V tv=o-p[3*t];float u=dot(tv,pv)*iD;if(u<-1e-6||u>1.000001)continue;V qv=cross(tv,e1);float v=dot(d,qv)*iD;if(v<-1e-6||u+v>1.000001)continue;float tt=dot(e2,qv)*iD;if(tt>1e-5&&tt<h.t&&ok(t,tt)){h.t=tt;h.id=t;h.u=u;h.v=v;if(any)return true;}}}else{float a=bx(n[q.a]),b=bx(n[q.a+1]);if(a<b){if(b<1e30)st[sp++]=q.a+1;if(a<1e30)st[sp++]=q.a;}else{if(a<1e30)st[sp++]=q.a;if(b<1e30)st[sp++]=q.a+1;}}}return h.id>=0;}};
inline void par(int n,std::function<void(int)>f,int T=12){std::atomic<int>i{0};std::vector<std::thread>t;for(int k=0;k<T;k++)t.emplace_back([&]{int j;while((j=i++)<n)f(j);});for(auto&x:t)x.join();}
