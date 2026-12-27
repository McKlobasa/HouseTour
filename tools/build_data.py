"""One-off: turns the vector plan (paths.json) + scan registration (reg.json) into data/house.json.
Units in the output are metres. Origin: inner SW corner region of the ground floor; x east, y north, z up, z=0 hallway P5 floor.
usage: build_data.py paths.json reg.json out.json"""
import json,sys,numpy as np
from shapely.geometry import Polygon,box,Point
from shapely.ops import unary_union
paths,reg=json.load(open(sys.argv[1])),json.load(open(sys.argv[2]));K=25.4/72*50
def walls(pg,kl):
    o=[]
    for r in paths[pg]:
        if r['op']=='f' and r['f']==[.788,.773,.741]:
            for p in r['p']:
                a=np.array([q for q in p if q!='z'])*K-[161.7*K,0]
                if pg=='1' or (a[:,1].mean()<9000)==kl: o.append(Polygon(a).buffer(0))
    return o
P=reg['P']
def xf(f):
    tx,ty,th=reg[f];c,s=np.cos(th),np.sin(th);C,Sn=np.cos(P[2]),np.sin(P[2])
    def g(pts):
        a=np.asarray(pts,float)/1000;w=a@np.array([[c,-s],[s,c]]).T+[tx,ty];return (w-[P[0],P[1]])@np.array([[C,-Sn],[Sn,C]])-[0,4.85]
    return g
def q(*c): return Polygon(c).convex_hull
FL={
'P':dict(pg='1',kl=0,z0=-.035,z1=2.516,base=-.13,top=2.645,
 rooms={'P1':('Veža',3000,13500,-.032,2.516),'P2':('Predprostor',5300,15000,-.008,2.453),'P3':('WC',6500,15000,.054,2.382),'P4':('Kopalnica',6000,16300,.079,2.382),
  'P5':('Hodnik s stopniščem',4300,10500,0,2.453),'P6':('Shramba',6000,9500,-.022,2.474),'P7':('Dnevna soba',5000,6500,-.007,2.431),'P8':('Soba s pečjo',1500,10500,-.008,2.451),'P9':('Oranžna soba',1000,6500,-.026,2.471)},
 op={'V1':('entrance',0,2.081,q((1514,12724),(1834,12724),(1847,13770),(1527,13770))),
 'V2':('glassdoor',0,2.099,q((6991,12806),(7311,12806),(7308,13994),(6988,13994))),
 'V3':('rough',0,2.016,q((4720,14318),(5545,14340),(5545,14488),(4720,14520))),
 'V4':('rough',0,2.043,q((3922,12238),(4839,12242),(4839,12581),(3922,12580))),
 'V5':('rough',0,1.955,q((5104,15634),(5104,15809),(5781,15636),(5781,15795))),
 'V6':('frame',0,1.937,q((5957,15268),(6118,15268),(5963,14615),(6118,14615))),
 'V7':('frame',0,1.974,q((3484,10787),(3663,10787),(3467,9976),(3643,9976))),
 'V8':('frame',0,1.976,q((4955,9883),(5126,9883),(4966,9073),(5131,9073))),
 'V9':('frame',0,1.979,q((3946,8750),(3946,8946),(4755,8761),(4755,8963))),
 'V10':('rough',0,2.001,q((67,8685),(67,8852),(851,8696),(851,8866))),
 'O1':('window',.825,1.108,q((6878,16361),(7198,16361),(6851,17343),(7171,17343))),
 'O2':('window',.834,1.102,q((6894,14751),(7214,14751),(6884,15341),(7204,15341))),
 'O3':('window',.998,1.153,q((7356,9322),(7676,9322),(7344,10085),(7724,10085))),
 'O4a':('window',.465,1.662,q((7485,5733),(7805,5733),(7467,6935),(7787,6935))),
 'O4b':('balcony',0,2.127,q((7467,6935),(7787,6935),(7455,7713),(7775,7713))),
 'O5':('window2',1.004,1.110,q((-344,9700),(-24,9700),(-355,11432),(-35,11432))),
 'O6':('window2',1.009,1.114,q((-302,5897),(18,5897),(-318,7635),(2,7635))),
 'O7':('glassblock',1.840,1.915,q((7394,10731),(7714,10731),(7379,11701),(7699,11701)))},
 cut=[('P8-P9',0,8600,1786,8890),('dimnik-P',1786,8710,3460,9230),('P9-P7',2090,4850,2380,8730),('P5-P8',3451,8945,3700,12238),
  ('P5-P7',3451,8740,4968,8968),('P6-P7',4968,8750,7356,9000),('P5-P6-vrata',4940,8955,5135,9883),('P5-P6-stopnice',4940,9883,7344,10300),
  ('P1-P8',-30,12230,3484,12582),('P1-P5',3484,12230,7373,12806),('P1-P2',4720,14300,5962,14530),('P1-P3',5962,14300,6894,14530),
  ('P2-P3',5950,14480,6122,15640),('P2-P4',4730,15600,5957,15820),('P3-P4',5957,15600,6884,15800),
  ('Z-jug',-900,4000,9000,4850),('Z-zahod',-900,4850,72,13000),('Z-vzhod',7330,4850,9000,12582),
  ('Z-P1-vzhod',6880,12582,9000,14500),('Z-P4-sever',4000,17645,9000,18500),('Z-P34-vzhod',6800,14500,9000,17645),('Z-P1-sever',1000,14200,4710,15000),('Z-P24-zahod',4000,14500,4740,17645),('Z-P1-zahod',1000,12500,1900,14260)]),
'N':dict(pg='2',kl=0,z0=2.605,z1=5.085,base=2.453,top=5.25,
 rooms={'N1':('Hodnik s stopniščem',4300,16500,2.645,2.421),'N2':('Shramba',6000,15700,2.611,2.471),'N3':('Spalnica',5500,12500,2.633,2.431),'N4':('Soba z omaro',1500,16500,2.640,2.438),'N5':('Temno modra soba',1500,12500,2.650,2.426)},
 op={'V11':('door',2.645,1.975,q((3620,16388),(3781,16388),(3644,15578),(3805,15578))),
 'V12':('doorglass',2.645,1.976,q((4950,16029),(5101,16029),(4941,15209),(5092,15209))),
 'V13':('door',2.645,1.971,q((3972,14788),(3972,15043),(4783,14784),(4783,15032))),
 'V14':('door',2.645,1.976,q((881,14720),(881,14957),(1679,14744),(1679,14979))),
 'O8':('window2',2.640+.997,1.121,q((-363,15741),(-43,15741),(-388,17478),(-68,17478))),
 'O9':('window2',2.650+1.003,1.126,q((-325,11931),(-5,11931),(-350,13662),(-30,13662))),
 'O10a':('window',2.633+.468,1.667,q((7478,11775),(7798,11775),(7461,12978),(7781,12978))),
 'O10b':('balcony',2.633,2.135,q((7461,12978),(7781,12978),(7450,13751),(7770,13751))),
 'O11':('window',2.611+.951,1.176,q((7435,15355),(7755,15355),(7419,16148),(7739,16148))),
 'O7n':('glassblock',1.840,1.915,q((7408,16781),(7728,16781),(7395,17751),(7715,17751)))},
 cut=[('dimnik-N',1855,14720,3640,15275),('N4-N5',-40,14680,1855,14990),('N5-N3',3330,10885,3562,14795),('N1-N4',3560,15045,3830,18293),('N1-N3',3540,14770,4939,15045),('N2-N3',4939,14770,7435,15045),
  ('N1-N2-vrata',4935,15030,5105,16029),('N1-N2-stopnice',4935,16029,7419,16360),('Z-jug-N',-900,10000,9000,10890),('Z-sever-N',-900,18291,9000,19000),('Z-zahod-N',-900,10890,20,18310),('Z-vzhod-N',7100,10890,9000,18300)]),
'K':dict(pg='2',kl=1,z0=-2.155,z1=-.13,base=-2.35,top=-.13,
 rooms={'K1':('Predprostor s stopnicami',4300,6400,-2.151,2.021),'K2':('Kurilnica',1500,6000,-2.146,2.014)},
 op={'V15':('frame',-2.151,1.684,q((3442,6053),(3646,6053),(3462,6768),(3673,6768))),'O12':('window',-2.146+1.281,.479,q((-283,5382),(37,5382),(-292,5977),(28,5977)))},
 cut=[('K1-K2',3397,4436,3699,7350),('Z-sever-K',-900,7313,9000,8000),('Z-zahod-K',-900,3000,60,7313),('Z-vzhod-K',7250,5000,9000,7420),('Z-K1-jug',3640,5000,7290,5470),('Z-K2-jug',-900,3000,4000,4440)])}
def ring(g,f): 
    c=np.array(g.exterior.coords)[:-1]
    if not g.exterior.is_ccw: c=c[::-1]
    return [[round(float(a),4),round(float(b),4)] for a,b in xf(f)(c)]
out=dict(units='m',levels={},rooms=[],walls=[],openings=[])
for f,d in FL.items():
    W=unary_union(walls(d['pg'],d['kl'])).buffer(0);O=unary_union([o[3] for o in d['op'].values()])
    A=unary_union([W.buffer(3,join_style=2),O.buffer(3,join_style=2)]).buffer(-3,join_style=2)
    A=max(getattr(A,'geoms',[A]),key=lambda g:g.area);holes=[Polygon(h) for h in A.interiors if Polygon(h).area>5e4]
    out['levels'][f]={k:d[k] for k in('z0','z1','base','top')}
    for rid,(n,x,y,z,h) in d['rooms'].items():
        g=[h_ for h_ in holes if h_.contains(Point(x,y))];assert len(g)==1,(rid,len(g))
        g=g[0].simplify(1.5);print(rid,round(g.area/1e6,2));out['rooms'].append(dict(id=rid,level=f,name=n,floor=z,ceil=round(z+h,4),poly=ring(g,f)))
    left=A;pcs=[]
    for c in d['cut']:
        g=left.intersection(box(*c[1:]));left=left.difference(box(*c[1:]))
        gs=[x for x in getattr(g,'geoms',[g]) if x.geom_type=='Polygon' and x.area>200];assert gs,c
        pcs.append([c[0],gs])
    for x in getattr(left,'geoms',[left]):
        if x.area>200: print('  remainder',f,round(x.area),[round(v) for v in x.bounds]); b=min(pcs,key=lambda p:min(z.distance(x) for z in p[1])); u=unary_union(b[1]+[x]).buffer(2,join_style=2).buffer(-2,join_style=2); b[1]=list(getattr(u,'geoms',[u]))
    solids={}
    for n,gs in pcs:
        s=[]
        for g in gs:
            r=g.difference(O.buffer(.01,join_style=2)); s+=[x for x in getattr(r,'geoms',[r]) if x.area>400]
        out['walls'].append(dict(id=n,level=f,exterior=n.startswith('Z-'),polys=[ring(x.simplify(.05),f) for x in s]));solids[n]=unary_union(gs)
    for o,(k,z,h,g) in d['op'].items():
        w=max(solids,key=lambda n:solids[n].intersection(g).area)
        if solids[w].intersection(g).area<.9*g.area: print('  opening',o,w,'covers',solids[w].intersection(g).area/g.area)
        out['openings'].append(dict(id=o,level=f,wall=w,kind=k,z0=round(z,4),z1=round(z+h,4),poly=ring(g,f)))
    tot=sum(g.area for _,gs in pcs for g in gs);print(f,'area kept',round(tot/A.area,4))
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False,separators=(',',':'))

# ---- stage 2: thresholds, holes, stairs, fixtures (coordinates read off the plan's section drawings) ----
Y=lambda y:y-4.85
R={r['id']:Polygon(r['poly']) for r in out['rooms']}
def rect(x0,y0,x1,y1): return box(x0,Y(y0),x1,Y(y1))
def rr(g):
    g=max(getattr(g,'geoms',[g]),key=lambda a:a.area);c=np.array(g.exterior.coords)[:-1]
    if not g.exterior.is_ccw: c=c[::-1]
    return [[round(float(a),4),round(float(b),4)] for a,b in c]
holeK=unary_union([rect(4.958,11.262,9,13),rect(5.304,9,9,11.262)]).intersection(R['P5']).intersection(R['K1'])
holeN=rect(4.970,10.2,9,13).intersection(R['P5'])
holes={'P5':(holeK,holeN),'K1':(None,holeK),'N1':(holeN,None)}
for r in out['rooms']:
    hf,hc=holes.get(r['id'],(None,None));g=R[r['id']]
    r['floorPoly']=rr(g.difference(hf).buffer(-.01,join_style=2).buffer(.01,join_style=2)) if hf else r['poly'];r['ceilPoly']=rr(g.difference(hc).buffer(-.01,join_style=2).buffer(.01,join_style=2)) if hc else r['poly']
g3=next(o for o in out['openings'] if o['id']=='O3');g3['sillPoly']=rr(Polygon(g3['poly']).intersection(box(7.43,-1,9,9)))
xn=xf('N')
for o,a,b in (('V11',(3632,15590),(2800,15590)),('V12',(5095,16018),(5915,16018)),('V13',(3985,14785),(3985,13965)),('V14',(1667,14720),(1667,13900))):
    h,e=xn([a,b]);next(z for z in out['openings'] if z['id']==o)['leaf']=[[round(float(v),4) for v in h],[round(float(v),4) for v in e]]
st=[]
def S(id,mat,g,z0,z1,**k): st.append(dict(id=id,mat=mat,poly=rr(g),z0=round(z0,4),z1=round(z1,4),**k))
well=R['P5'];cel=R['K1']
for i,(x,z) in enumerate(zip((4.931,5.149,5.374,5.586,5.804,6.021),(.240,.423,.603,.789,.972,1.157))): S(f'A{i+1}','wood',rect(x,11.275,x+.235,12.3).intersection(well),z-.035,z)
S('podest','wood',unary_union([rect(6.241,11.24,9,12.4),rect(6.481,10,9,11.24)]).intersection(well),1.306,1.341)
for i,(x,z) in enumerate(zip((6.269,6.054,5.838,5.621,5.408,5.194,4.973),(1.517,1.704,1.890,2.074,2.261,2.444,2.642))): S(f'B{i+1}','wood',rect(x,10.2,x+.235,11.220).intersection(well),z-.035,z)
xs=(5.304,5.648,5.994,6.330);zs=(-.179,-.362,-.541)
for i in range(3): S(f'C{i+1}','tile',rect(xs[i],10.2,xs[i+1],11.262).intersection(well),max(zs[i]-.3,-.138-.531*(xs[i+1]-4.883)),zs[i])
S('kletni podest','tile',rect(6.328,10.2,9,12.3).intersection(cel),-2.151,-.732)
xs=(4.803,5.005,5.195,5.407,5.606,5.892,6.328);zs=(-1.960,-1.756,-1.553,-1.340,-1.165,-.965)
for i in range(6): S(f'D{i+1}','tile',rect(xs[i],11.395,xs[i+1],12.3).intersection(cel),-2.151,zs[i])
S('polica','tile',rect(5.603,10.2,6.328,11.257).intersection(cel),-1.225,-1.165)
out['stairs']=st
bm=[]
def B(a,b,w,h,mat='rail'): bm.append(dict(a=[round(float(v),4) for v in a],b=[round(float(v),4) for v in b],w=w,h=h,mat=mat))
for y in (11.50,12.02): B((4.97,Y(y),.06),(6.28,Y(y),1.22),.05,.12)
for y in (10.48,11.02): B((4.99,Y(y),2.50),(6.50,Y(y),1.22),.05,.12)
for d in (0,.24,.48):
    B((4.798,Y(11.265),.918-d),(6.480,Y(11.265),2.268-d),.035,.09); B((4.848,Y(11.225),3.625-d),(6.430,Y(11.225),2.300-d),.035,.09)
    B((4.848,Y(11.225),3.60-d*1.3),(4.848,Y(11.90),3.60-d*1.3),.035,.09)
B((4.83,Y(11.265),0),(4.83,Y(11.265),.95),.06,.06);B((6.46,Y(11.245),1.34),(6.46,Y(11.245),2.33),.06,.06)
for y in (11.225,11.90): B((4.848,Y(y),2.645),(4.848,Y(y),3.645),.06,.06)
out['beams']=bm
# invisible barriers so the visitor cannot step off beside the railings
out['barriers']=[dict(poly=rr(rect(4.80,11.225,4.87,12.3)),z0=2.645,z1=3.645),dict(poly=rr(rect(4.80,11.235,6.48,11.285)),z0=.0,z1=2.0),dict(poly=rr(rect(4.848,11.215,6.44,11.25)),z0=2.0,z1=3.6),dict(poly=rr(rect(4.958,11.25,6.33,11.40)),z0=-2.151,z1=-.05)]
xk=xf('K');kx=lambda *a:Polygon(xk(a)).convex_hull;nx=lambda *a:Polygon(xn(a)).convex_hull
fx=[]
def F(id,room,mat,g,z0,h): fx.append(dict(id=id,room=room,mat=mat,poly=rr(g.intersection(R[room].buffer(-.004))),z0=z0,z1=round(z0+h,4)))
F('peč','P8','stove',rect(2.268,9.0,3.088,9.870),-.008,1.47)
F('kad','P4','tub',rect(4.6,16.730,6.853,17.8),.079,.56)
F('rezervoar','K2','tank',kx((148,4150),(1163,4150),(1163,4860),(148,4860)),-2.0,1.54)
F('vgradna omara N4','N4','cabinet',nx((-62,17625),(2403,17625),(2403,18290),(-62,18290)),2.640,2.28)
F('omara N3','N3','cabinet',nx((3548,11250),(4158,11250),(4158,13960),(3548,13960)),2.633,2.24)
out['fixtures']=fx
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False,indent=1)
