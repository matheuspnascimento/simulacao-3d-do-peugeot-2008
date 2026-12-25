from tr import *
import bmesh,sys
from mathutils import Vector
from mathutils.kdtree import KDTree
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def crv(p,n=10,fecha=True,canto=()):
    """Catmull-Rom centrípeta; canto = índices com quina viva"""
    p=np.array(p,float);m=len(p);out=[]
    rng=range(m if fecha else m-1)
    for i in rng:
        a,b=p[i],p[(i+1)%m];pa=p[i-1] if (fecha or i>0) else 2*a-b;pb=p[(i+2)%m] if(fecha or i+2<m) else 2*b-a
        if i in canto:pa=2*a-b
        if (i+1)%m in canto:pb=2*b-a
        t=[0];
        for u,v in((pa,a),(a,b),(b,pb)):t.append(t[-1]+max(np.linalg.norm(v-u),1e-6)**.5)
        L=np.linalg.norm(b-a);k=max(1,min(n,int(np.ceil(L/2.2))))
        for s in np.arange(k)/k:
            x=t[1]+(t[2]-t[1])*s
            A1=(t[1]-x)/(t[1]-t[0])*pa+(x-t[0])/(t[1]-t[0])*a;A2=(t[2]-x)/(t[2]-t[1])*a+(x-t[1])/(t[2]-t[1])*b;A3=(t[3]-x)/(t[3]-t[2])*b+(x-t[2])/(t[3]-t[2])*pb
            B1=(t[2]-x)/(t[2]-t[0])*A1+(x-t[0])/(t[2]-t[0])*A2;B2=(t[3]-x)/(t[3]-t[1])*A2+(x-t[1])/(t[3]-t[1])*A3
            out.append((t[2]-x)/(t[2]-t[1])*B1+(x-t[1])/(t[2]-t[1])*B2)
    if not fecha:out.append(p[-1])
    return np.array(out)
# ---------- superfície ----------
V,G=sup(3);o3=tracos(V,G);keep=V[G].mean(1)[:,0]>0;G=G[keep]
u=np.unique(G);mp=-np.ones(len(V),int);mp[u]=np.arange(len(u));V=V[u];G=mp[G];V[np.abs(V[:,0])<.02,0]=0
def escultura(V,N):
    x,y,z=V.T;lat=ss(.55,.85,N[:,0]);w=ss(-92,-62,z)*ss(88,66,z);d=lat*w*(-1.5*np.exp(-((y-58)/9)**2)+.5*np.exp(-((y-43)/4)**2))
    d+=lat*.55*np.exp(-((y-(91+.03*(-z)))/3.2)**2)*ss(-150,-110,z)*ss(120,60,z)
    b=np.interp(z,[108,150,196],[47,41,31]);top=ss(.55,.85,N[:,1])*ss(108,122,z)*ss(200,186,z);d+=top*1.0*ss(b+2.2,b-2.2,x)
    return V+N*d[:,None]
N=nor(V,G);
if (N*(V-[0,70,0])).sum(1).mean()<0:N=-N;G=G[:,::-1]
N[V[:,0]==0,0]=0;V=escultura(V,N);V[np.abs(V[:,0])<.02,0]=0;N=nor(V,G);
if (N*(V-[0,70,0])).sum(1).mean()<0:N=-N
N[V[:,0]==0,0]=0;N/=np.linalg.norm(N,axis=1)[:,None]
BV=BVHTree.FromPolygons([tuple(p) for p in V],[tuple(map(int,g)) for g in G])
Gt=np.r_[G[:,[0,1,2]],G[:,[0,2,3]]]
BT=BVHTree.FromPolygons([tuple(p) for p in V],[tuple(map(int,g)) for g in Gt])
def normal(p):
    h=BT.find_nearest(Vector(p));t=Gt[h[2]];a,b,c=V[t];q=np.array(h[0]);A=np.stack([a-c,b-c],1);w=np.linalg.lstsq(A,q-c,rcond=None)[0];w=np.array([*w,1-w.sum()]);n=w@N[t];return n/np.linalg.norm(n)
def cola(p):
    h=BT.find_nearest(Vector(p));return np.array(h[0])
# ---------- regiões: (eixo, filtro, polígono 2D) ----------
class Reg:
    def __init__(s,nome,base,poly,filt,larg=None,fecha=True):s.n=nome;s.b=np.array(base,float);s.p=np.array(poly);s.f=filt;s.l=larg;s.c=fecha
    def uv(s,q):return np.asarray(q)@s.b[:2].T
    def dentro(s,q):
        q=np.atleast_2d(q);P=s.uv(q)
        if s.l:
            d=np.full(len(P),1e9)
            for a,b in zip(s.p[:-1],s.p[1:]) if not s.c else zip(s.p,np.roll(s.p,-1,0)):
                t=np.clip(((P-a)@(b-a))/max((b-a)@(b-a),1e-9),0,1);d=np.minimum(d,np.linalg.norm(P-a-t[:,None]*(b-a),axis=1))
            r=d<s.l
        else:
            r=np.zeros(len(P),bool);x,y=P.T
            for (x1,y1),(x2,y2) in zip(s.p,np.roll(s.p,-1,0)):
                c=(y1>y)!=(y2>y)
                with np.errstate(all='ignore'):r^=c&(x<(x2-x1)*(y-y1)/(y2-y1)+x1)
        return r&s.f(q)
LA=[[0,0,1],[0,1,0],[1,0,0]];FR=[[1,0,0],[0,1,0],[0,0,1]];TO=[[0,0,1],[1,0,0],[0,1,0]]
fl=lambda q:(q[:,0]>40);ff=lambda q:q[:,2]>158;fr=lambda q:q[:,2]<-140;ft=lambda q:q[:,1]>84
def obl(D):
    D=np.array(D,float);D/=np.linalg.norm(D);a=np.cross([0,1,0],D);a/=np.linalg.norm(a);return np.stack([a,np.cross(D,a),D])
meia=lambda p,**k:crv(p,fecha=False,**k)
sim=lambda p:np.r_[[[-3,p[0][1]]],p,[[-3,p[-1][1]]]] # fecha pelo plano central
JAN=[(97,97),(93,102.8),(83,109.3),(68,118),(52,126.8),(37,133.2),(20,138.7),(2,142.2),(-14,143.4),(-28,144.2),(-42,147.2),(-58,149),(-75,149.4),(-97,148.4),(-111,146),(-118,141.5),(-122,133),(-126,124),(-126.8,119),(-124,115.2),(-118,112),(-106,109.2),(-90,107.2),(-60,104.6),(-30,102),(0,99.7),(30,97.7),(58,96),(80,95.2),(94,95.2)]
R={}
def reg(n,*a,**k):R[n]=Reg(n,*a,**k)
reg('janela',LA,crv(JAN,canto=(0,)),fl)
reg('jint',LA,crv([(92.5,97.8),(83,106.8),(68,115.8),(52,124.6),(37,131),(20,136.5),(2,140),(-14,141.3),(-28,141.6),(-60,142),(-97,141.2),(-114,140.2),(-117.5,137.5),(-120,132),(-123.6,124),(-124.3,119.6),(-121.6,116.6),(-117,114.2),(-106,111.4),(-90,109.4),(-60,106.8),(-30,104.2),(0,101.9),(30,99.9),(58,98.1),(80,97.2)],canto=(0,)),fl)
reg('colB',LA,[(-14.5,146),(-9.5,97),(-31.5,100),(-29.5,146)],fl)
reg('colQ',LA,[(-102.3,146),(-101.7,124),(-96.5,106),(-101,106),(-105.3,124),(-105.8,146)],fl)
reg('colM',LA,[(63,125),(69,92),(72,92),(66,125)],fl)
g=.24
reg('vpf',LA,meia([(87,95.4),(87.4,88),(86.8,70),(84.4,57),(82.2,38.5)]),fl,larg=g,fecha=False)
reg('vpm',LA,meia([(-19.5,101.2),(-14.7,92),(-15,85),(-16.4,66),(-17.4,54.5),(-16,40)]),fl,larg=g,fecha=False)
reg('vpt',LA,meia([(-105.8,109.2),(-105.2,104),(-107.3,91),(-102.5,80),(-92,69),(-84,55),(-74,42)]),fl,larg=g,fecha=False)
reg('tanque',LA,[(-127.5+9.4*np.cos(a),92.5+9.4*np.sin(a)) for a in np.linspace(0,2*np.pi,30)[:-1]],fl,larg=.14)
AT=[(-172,20),(-170.5,34),(-168.5,50),(-166.5,60),(-161.5,69.3),(-155.5,75.3),(-148,79.6),(-139,82.6),(-128,83.8),(-117,83),(-106,79.8),(-97,74),(-90.3,66.5),(-86.6,58),(-84.6,49),(-84,42),(-84,20)]
AF=[(83.5,20),(83.5,41),(85,51),(88,60.5),(92.5,68),(100,74.8),(109,78.9),(119,80.4),(131,79.7),(143.5,76),(153,69.8),(160.2,61),(166,50),(169,36.5),(170,20)]
IT=[(-163.5,20),(-162.6,40),(-160,53),(-154.5,63.5),(-146.5,71),(-137,75),(-126,76.3),(-114.5,74.2),(-105.5,69),(-98.5,61.3),(-93.8,51.5),(-91.5,41),(-91,20)]
IF=[(90,20),(90.5,40),(93.6,52.5),(99,62.8),(107.5,70),(118,73.4),(129.5,72.6),(141.5,68),(150.8,60),(156.8,50),(160.2,38),(161.5,20)]
for n,p in(('arcT',AT),('arcF',AF),('vaoT',IT),('vaoF',IF)):reg(n,LA,crv(p,canto=(0,len(p)-1)),fl)
reg('soleira',LA,[(-90,43),(-74,42.3),(-16,40),(86,37.4),(95,37),(95,15),(-95,15),(-95,43)],fl)
reg('friso',LA,[(-73.5,42.2),(-73.3,41.9),(-70,34.2),(-16,33),(80,31.6)],fl,larg=.2,fecha=False)
D=obl([.55,.4,.72]);P3=crv(np.array(o3['farC'])@D[:2].T,canto=(0,10,15));reg('farol',D,P3,lambda q:(q[:,2]>125)&(q[:,0]>35)&(q[:,1]>66))
D2=obl([.62,.12,-.78]);reg('lanterna',D2,crv(np.array(o3['lanB'])@D2[:2].T,canto=(0,)),lambda q:(q[:,2]<-135)&(q[:,1]>86)&(q[:,0]>35)&(q[:,1]<118))
reg('ghatch',D2,meia(np.array(o3['seB'])@D2[:2].T),lambda q:(q[:,2]<-135)&(q[:,1]>55)&(q[:,1]<113)&(q[:,0]>45),larg=.26,fecha=False)
reg('ghatch2',D2,meia(np.array([o3['vtB'][3],o3['lanB'][3]])@D2[:2].T),lambda q:(q[:,2]<-135)&(q[:,0]>45),larg=.26,fecha=False)
reg('grade',FR,sim(crv([(0,83.8),(14,83.5),(27,82.8),(37.5,81.7),(41.8,80),(41.2,75.3),(37.6,69.3),(33.8,65.8),(30.5,64.1),(20,63.4),(0,63)],fecha=False,canto=(4,))),ff)
reg('gradei',FR,sim(crv([(0,79.4),(14,79.2),(27,78.7),(37.6,77.8),(36.3,73.6),(32.4,68.6),(28.6,66.8),(18,66.2),(0,65.8)],fecha=False,canto=(3,))),ff)
reg('preto',FR,np.array([(-3,53.2),(20,52.6),(38,51.9),(52,53),(60,54.4),(66,53.8),(69.6,51.2),(73,45.5),(75.4,37.6),(79,35.8),(95,35),(95,10),(-3,10)]),ff)
reg('gbaixo',FR,sim(crv([(0,51.6),(20,51.1),(35.5,50.4),(34.2,44.5),(29.2,35.9),(24,35.1),(0,34.9)],fecha=False,canto=(2,4))),ff)
reg('fogc',FR,crv([(66.5,50),(55,49.2),(46,48),(42.3,45),(40.5,39.5),(41.5,35.8),(47,35),(58,35.6),(71.5,36.2),(71.6,38.2),(70,45),(68.4,48.6)],canto=(8,)),ff)
reg('fogi',FR,crv([(67,48),(55,47.3),(47.6,46.2),(45.2,43.8),(44,40),(45,38),(49,37.4),(58,37.6),(70.5,38),(69.4,44)],canto=(8,)),ff)
reg('skidf',FR,np.array([(-3,34),(24,34.2),(29.6,35.2),(33.5,31.5),(38,27.3),(24,27.5),(-3,27.2)]),ff)
CAP=[(151,71),(146,71.4),(139,72),(130,73.2),(122,74),(116,73),(111.5,69.6),(109.6,66),(112.5,52),(119,32),(125.5,12),(127.4,0),(127.4,-4)]
reg('vcapo',TO,meia(CAP),lambda q:(q[:,1]>86)&(q[:,2]>90),larg=.26,fecha=False)
reg('vcapo2',FR,meia([(41.6,80.2),(47,79.9),(51.5,79.4)]),ff,larg=.26,fecha=False)
PB=np.r_[meia([(127.1,-4),(127.1,0),(125.2,12),(118.7,32),(112.2,52),(108.6,63.6),(100,64),(84,62.8),(66,60),(45,55.6),(21.8,49.8)],canto=(5,)),[(21.8,-4)]]
reg('parabrisa',TO,PB,ft)
reg('teto',TO,np.r_[[(20.9,-4),(20.9,49.6)],meia([(5,47.6),(-30,46.6),(-70,45.6),(-79,43.5),(-84,38),(-87,24),(-88,0)]),[(-88,-4)]],lambda q:q[:,1]>120)
reg('cowl',TO,np.r_[meia([(127.1,-4),(127.1,0),(125.2,12),(118.7,32),(112.2,52),(108.6,63.6)]),[(104,63)],meia([(105.5,52),(111.5,32),(117.5,12),(119.4,0),(119.4,-4)])],lambda q:q[:,1]>98)
VT=crv([(0,112.4),(24,111.9),(38,111.9),(47,112.8),(57,115.1),(64.6,116.9),(61.5,124),(58.6,130.4),(55.2,137.2),(52.5,142),(40,144),(0,146)],fecha=False,canto=(5,))
reg('vigia',FR,sim(VT),fr)
reg('pbt',FR,np.array([(-3,57.4),(45,57.3),(58.5,56.9),(70,55.4),(76.2,53.6),(79,48.8),(80,47.4),(95,46),(95,10),(-3,10)]),fr)
reg('skidt',FR,np.array([(-3,44.3),(44,44.6),(51.5,43.2),(57.2,38.8),(63.5,33.6),(58,31.4),(34,30.6),(-3,30.2)]),fr)
reg('refl',FR,crv([(47.5,43.4),(51.5,42.6),(57,38.2),(61.8,33.8),(53,33.8),(49.6,37.5)],canto=(0,3,4)),fr)
reg('nicho',FR,sim(np.array([(0,89.5),(31,89.3),(30,79.5),(27.5,76.8),(0,76.6)])),fr)
# ---------- cortes ----------
bm=bmesh.new();vs=[bm.verts.new(p) for p in V]
for g_ in G:bm.faces.new([vs[i] for i in g_])
bm.normal_update()
def corta(r):
    P=r.p;seq=[]
    if r.l:
        t=np.gradient(P,axis=0) if not r.c else np.roll(P,-1,0)-np.roll(P,1,0);t/=np.linalg.norm(t,axis=1)[:,None];n=np.c_[-t[:,1],t[:,0]]*r.l
        seq=[(P+n,r.c),(P-n,r.c)]
    else:seq=[(P,True)]
    b=r.b
    for Q,f in seq:
        a,z=Q.min(0)-6,Q.max(0)+6;C=np.array([fc.calc_center_median() for fc in bm.faces]);U=C@b[:2].T;ok=(U>a).all(1)&(U<z).all(1)&r.f(C);bm.faces.ensure_lookup_table()
        loc=set(bm.faces[i] for i in np.where(ok)[0])
        for p,q in zip(Q,np.roll(Q,-1,0)) if f else zip(Q[:-1],Q[1:]):
            L=np.linalg.norm(q-p)
            if L<1e-4:continue
            e=.15;d=(q-p)/L;nn=np.array([-d[1],d[0]]);A=p-d*e;B_=q+d*e;lo=np.minimum(A,B_);hi=np.maximum(A,B_);sel=[]
            for fc in loc:
                if not fc.is_valid:continue
                w=np.array([v.co for v in fc.verts])@b[:2].T
                if (w.max(0)<lo).any() or (w.min(0)>hi).any():continue
                s=(w-p)@nn
                if s.max()<1e-4 or s.min()>-1e-4:continue
                sel.append(fc)
            if not sel:continue
            ge=set(sel)
            for fc in sel:ge.update(fc.edges);ge.update(fc.verts)
            co=b[0]*p[0]+b[1]*p[1];no=b[0]*nn[0]+b[1]*nn[1]
            rt=bmesh.ops.bisect_plane(bm,geom=list(ge),dist=1e-3,plane_co=co,plane_no=no);loc.update(x for x in rt['geom'] if isinstance(x,bmesh.types.BMFace))
import time;t0=time.time()
for r in R.values():corta(r)
bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]);bmesh.ops.dissolve_degenerate(bm,dist=.004,edges=bm.edges[:])
print('cortes',round(time.time()-t0,1),'s',len(bm.faces))
C=np.array([f.calc_center_median() for f in bm.faces]);I={k:r.dentro(C) for k,r in R.items()}
m=np.full(len(C),'lataria',object)
def poe(n,c):m[c]=n
poe('vidro_teto',I['teto']);poe('vidro_frente',I['parabrisa']);poe('preto_fosco',I['cowl'])
poe('vidro_tras',I['vigia']);poe('nicho',I['nicho'])
poe('preto_brilho',I['janela']);poe('vidro_lado',I['jint']&~I['colB']&~I['colQ']&~I['colM'])
for k in('vpf','vpm','vpt','tanque','ghatch','ghatch2','vcapo','vcapo2'):poe('vao',I[k]&(m=='lataria'))
poe('plastico',I['soleira']|I['preto']);poe('plastico_t',I['pbt']&(C[:,2]<-140));poe('vao',I['friso'])
poe('skid_f',I['skidf']);poe('skid_t',I['skidt']);poe('refletor',I['refl'])
poe('arco',I['arcT']|I['arcF']);poe('grade_b',I['gbaixo']);poe('cromo_n',I['fogc']);poe('neb_f',I['fogi'])
poe('farol',I['farol']);poe('lanterna',I['lanterna']);poe('cromo_g',I['grade']);poe('grade_f',I['gradei']);poe('nada',I['vaoT']|I['vaoF'])
VV=np.array([v.co for v in bm.verts]);bm.verts.index_update();FA=[[v.index for v in f.verts] for f in bm.faces];NN=np.array([normal(p) for p in VV]);NN[np.abs(VV[:,0])<.01,0]=0;NN/=np.linalg.norm(NN,axis=1)[:,None]
import pickle;pickle.dump(dict(V=VV,F=FA,N=NN,m=m,o3={k:np.array(v) for k,v in o3.items()}),open('corte.pkl','wb'))
import collections;print(collections.Counter(m))
