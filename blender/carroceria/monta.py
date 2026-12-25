import bpy,numpy as np,pickle,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
d=pickle.load(open('corte.pkl','rb'));V,N,m,o3=d['V'],d['N'],d['m'],d['o3'];F=np.array([[f[0],f[i],f[i+1]] for f in d['F'] for i in range(1,len(f)-1)]);M=np.array([x for f,x in zip(d['F'],m) for i in range(1,len(f)-1)],object)
BT=BVHTree.FromPolygons([tuple(p) for p in V],[tuple(map(int,g)) for g in F])
def hit(o,dr):h=BT.ray_cast(Vector(o),Vector(dr));return np.array(h[0]) if h[0] else None
def perto(p):
    h=BT.find_nearest(Vector(p));return np.array(h[0]),N[F[h[2]]].mean(0)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
P=dict( # cor, metal, rugosidade, alfa
 lataria=('b3b8bc',.55,.3,1),vao=('060708',0,.9,1),preto_brilho=('0a0b0d',.1,.15,1),preto_fosco=('121315',0,.8,1),vidro=('0d1115',.1,.06,.86),plastico=('1b1c1f',0,.75,1),prata=('c4c7ca',.7,.35,1),
 cromo=('e6e8ea',1,.1,1),grade=('070809',0,.85,1),refl=('c9ced2',.9,.2,1),lente=('ffffff',0,.03,.16),luz=('fff3dc',0,.2,1),vermelho=('b80c1a',.1,.12,1),verm_f=('5a0510',.3,.3,1),verm_c=('e02433',.1,.15,1),branco_t=('d9dcdf',.5,.2,1),pneu=('0d0e0f',0,.85,1),aro_polido=('dfe2e4',1,.18,1),aro_escuro=('33373b',.6,.4,1),espelho=('a9b6c0',1,.05,1),placa=('eeeeee',0,.5,1))
MT={}
def mat(n):
    if n in MT:return MT[n]
    c,me,r,a=P[n];k=bpy.data.materials.new(n);k.use_nodes=True;b=k.node_tree.nodes['Principled BSDF'];rgb=[(int(c[i:i+2],16)/255)**2.2 for i in(0,2,4)];b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Metallic'].default_value=me;b.inputs['Roughness'].default_value=r;b.inputs['Alpha'].default_value=a
    if n in('lataria','preto_brilho','vermelho'):b.inputs['Coat Weight'].default_value=1;b.inputs['Coat Roughness'].default_value=.05
    if n=='luz':b.inputs['Emission Color'].default_value=(1,.9,.7,1);b.inputs['Emission Strength'].default_value=.6
    k.use_backface_culling=False;MT[n]=k;return k
OB=[]
def obj(nome,v,f,n,mt,uv=None):
    v=np.array(v,float);f=np.array(f);n=np.array(n);w=(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])*n[f].sum(1)).sum(1)<0;f[w]=f[w][:,::-1]
    me=bpy.data.meshes.new(nome);me.from_pydata([tuple(p) for p in v],[],[tuple(map(int,q)) for q in f]);me.materials.append(mat(mt));me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if n is not None:me.normals_split_custom_set_from_vertices([tuple(q) for q in n])
    if uv is not None:
        l=me.uv_layers.new();
        for lp in me.loops:l.data[lp.index].uv=uv[lp.vertex_index]
    o=bpy.data.objects.new(nome,me);bpy.context.scene.collection.objects.link(o);OB.append(o);return o
def vn(v,f):
    q=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);n=np.zeros_like(v)
    for i in range(3):np.add.at(n,f[:,i],q)
    return n/np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]
def rel(nome,ms,h,saia,mt,recalc=False,mask=None):
    ms=[ms] if isinstance(ms,str) else ms;f=F[np.isin(M,ms) if mask is None else mask]
    if not len(f):print('vazio',nome);return
    u,f=np.unique(f,return_inverse=True);f=f.reshape(-1,3);p,n=V[u],N[u];hh=h(p,n) if callable(h) else np.full(len(p),float(h));v=p+n*hh[:,None]
    v[np.abs(p[:,0])<.01,0]=0;nn=n
    if recalc:
        nn=vn(v,f);nn*=np.sign((nn*n).sum(1))[:,None];nn[np.abs(p[:,0])<.01,0]=0;nn/=np.linalg.norm(nn,axis=1)[:,None]
    vs,fs,ns=[v],[f],[nn];k=len(v)
    if saia is not None:
        E={}
        for t in f:
            for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
                q=(min(a,b),max(a,b));E[q]=None if q in E else (a,b)
        for q in E.values():
            if q is None:continue
            a,b=q
            if abs(p[a,0])<.01 and abs(p[b,0])<.01:continue
            w=np.array([v[a],v[b],p[a]-n[a]*saia,p[b]-n[b]*saia]);c=np.cross(w[1]-w[0],w[2]-w[0]);c/=max(np.linalg.norm(c),1e-9);vs.append(w);ns.append(np.tile(c,(4,1)));fs.append(np.array([[k,k+2,k+1],[k+1,k+2,k+3]]));k+=4
    return obj(nome,np.concatenate(vs),np.concatenate(fs),np.concatenate(ns),mt)
def tubo(nome,pts,a,b,mt,up=(0,1,0),k=10,n=None):
    pts=np.array(pts,float);t=np.gradient(pts,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];s=np.cross(t,np.array(up,float));s/=np.linalg.norm(s,axis=1)[:,None];w=np.cross(s,t);a=np.broadcast_to(a,len(pts));b=np.broadcast_to(b,len(pts));v=[];nn=[]
    for i in range(len(pts)):
        for q in np.arange(k)/k*2*np.pi:
            c,z=np.cos(q),np.sin(q);c2,z2=np.sign(c)*abs(c)**.7,np.sign(z)*abs(z)**.7;v.append(pts[i]+s[i]*a[i]*c2+w[i]*b[i]*z2);x=s[i]*c/a[i]+w[i]*z/b[i];nn.append(x/np.linalg.norm(x))
    f=[];L=len(pts)
    for i in range(L-1):
        for j in range(k):
            p,q=i*k+j,i*k+(j+1)%k;f+=[[p,q,p+k],[q,q+k,p+k]]
    for e in(0,L-1):f+=[[e*k,e*k+j,e*k+j+1] for j in range(1,k-1)]
    return obj(nome,np.array(v),np.array(f),np.array(nn),mt)
def disco(nome,c,dr,r,mt,fundo=0,k=24):
    dr=np.array(dr,float);dr/=np.linalg.norm(dr);a=np.cross([0,1,0],dr);a/=np.linalg.norm(a);b=np.cross(dr,a);v=[];n=[];f=[];R=5
    for i in range(R+1):
        q=i/R
        for j in range(k):
            t=j/k*2*np.pi;x=a*np.cos(t)+b*np.sin(t);v.append(np.array(c)+x*r*q+dr*fundo*(1-q*q));y=dr+x*2*fundo*q/r;n.append(y/np.linalg.norm(y))
    for i in range(R):
        for j in range(k):
            p,q=i*k+j,i*k+(j+1)%k;f+=[[p,p+k,q],[q,p+k,q+k]]
    return obj(nome,np.array(v),np.array(f),np.array(n),mt)
# ---- pele ----
rel('lataria','lataria',0,1,'lataria');rel('vao','vao',-.8,None,'vao')
rel('trim','preto_brilho',.05,.9,'preto_brilho');rel('vidro_lado','vidro_lado',-.4,None,'vidro');rel('vidro_frente','vidro_frente',-.1,None,'vidro');rel('vidro_teto','vidro_teto',0,.5,'vidro');rel('vidro_tras','vidro_tras',-.1,None,'vidro');rel('cowl','preto_fosco',-1,None,'preto_fosco')
rel('arco','arco',1.5,4,'plastico');rel('soleira','plastico',.6,3.6,'plastico')
bz=lambda p,n:.8+10*ss(.15,.92,-n[:,2])*(1-.55*ss(46,33,p[:,1]))
rel('pchoque_t','plastico_t',bz,.5,'plastico',True);rel('skid_t',['skid_t','refletor'],lambda p,n:bz(p,n)+.6,-1,'prata',True);rel('refletor','refletor',lambda p,n:bz(p,n)+1,-1,'verm_c',True)
rel('skid_f','skid_f',1.3,2,'prata');rel('grade_baixo','grade_b',-3,None,'grade');rel('cromo_n','cromo_n',1.1,3.6,'prata');rel('neb_fundo','neb_f',-3,None,'grade')
rel('farol_fundo','farol',-3.5,-.0,'refl');rel('farol_lente','farol',.12,None,'lente')
rel('lant_fundo','lanterna',-1.5,None,'verm_f');rel('lanterna','lanterna',.5,1.5,'vermelho')
rel('cromo_g','cromo_g',1.4,4.5,'cromo');rel('grade_f','grade_f',-4,None,'grade');rel('nicho','nicho',-1.3,0,'lataria')
fz=lambda x,y,o=0:(lambda h:None if h is None else h+np.array([0,0,o]))(hit((x,y,260),(0,0,-1)));tz=lambda x,y,o=0:(lambda h:None if h is None else h-np.array([0,0,o]))(hit((x,y,-260),(0,0,1)));lx=lambda y,z,o=0:hit((150,y,z),(-1,0,0))+np.array([o,0,0])
lin=lambda a,b,n:np.linspace(a,b,n)
for y0,y1,xe in((75.3,74.7,37.5),(70.9,70.4,33.8)):tubo('barra',[fz(x,y0+(y1-y0)*(x/xe)**2,-.6) for x in lin(0.001,xe,16)],.95,1.5,'cromo',up=(0,0,1))
for y,xe in((48.5,34.5),(45.4,34),(42.2,32.5),(39,31)):tubo('ripa',[fz(x,y,-1.6) for x in lin(.001,xe,12)],.55,.9,'plastico',up=(0,0,1),k=6)
def px(k,cr,p):
    from cam import raio
    CR={'C2':(300,90,4),'B2':(310,50,4)};a,b,s=CR[cr];c,q=raio(k,[(a+p[0]/s,b+p[1]/s)]);s_=-1 if k=='C' else 1;o=c*np.array([s_,1,1]);r=q[0]*np.array([s_,1,1]);return hit(o,r)
for p,r in(((250,632),4),((425,672),3.1)):
    h=px('C','C2',p);n=np.array([.35,.05,.93]);c=h-n*2.6;disco('proj_aro',c-n*.4,n,r+.9,'cromo');disco('proj',c,n,r,'luz',1.6);disco('proj_l',c+n*.3,n,r,'lente',1.8)
drl=[px('C','C2',p) for p in((130,512),(210,545),(300,583),(390,622),(470,655),(545,695),(590,745))];drl=[h-perto(h)[1]*1.2 for h in drl];tubo('drl',drl,.5,.35,'luz',k=6)
h=[px('B','B2',p) for p in((500,790),(560,775),(620,772),(680,772))];tubo('re',[q+perto(q)[1]*.35 for q in h],.5,2.0,'branco_t',up=(0,1,0))
for l in(((450,600),(485,650),(490,700),(470,745)),((300,572),(400,580),(480,590),(560,610)),((660,630),(700,680),(695,720))):
    q=[px('B','B2',p) for p in l];tubo('garra',[a+perto(a)[1]*.35 for a in q],.9,.5,'verm_c',k=8)
# ---- rack, aerofólio, antena, limpadores ----
def gut(z,x):return hit((x,260,z),(0,-1,0))
u=lin(0,1,34);z=29-168*u;x=49.5-5*ss(.05,1,u);alt=lambda q:5.6*ss(0,.16,q)*ss(1,.93,q);p=[gut(a,b)+np.array([0,.6+alt(q),0]) for a,b,q in zip(z,x,u)];tubo('rack',p,1.7,1.25,'prata',k=12)
for i,j in((0,8),(26,34)):tubo('pe_rack',[q-np.array([0,1.8,0]) for q in p[i:j]],.9,[1.2]*(j-i),'preto_fosco',k=8)
X=lin(0,54,20);S=[];
for x_ in X:
    e=(x_/54)**2.4;y0=gut(-143,min(x_,52));zt=-166+7*e;yt=145.6-3.2*e;S.append([y0+[0,.1,0],np.array([x_,(y0[1]+yt)/2+.9,(y0[2]+zt)/2]),np.array([x_,yt+.2,zt]),np.array([x_,yt-1.4,zt-.3]),np.array([x_,yt-3.2,zt+3]),np.array([x_*1.02,yt-7,-152+3*e])])
S=np.array(S)
def fita(nome,A,mt):
    a,b=A.shape[:2];v=A.reshape(-1,3);f=np.array([[i*b+j,i*b+j+1,i*b+b+j] for i in range(a-1) for j in range(b-1)]+[[i*b+j+1,i*b+b+j+1,i*b+b+j] for i in range(a-1) for j in range(b-1)]);n=vn(v,f);c=v.mean(0)
    if ((v-[0,143,-150])*n).sum()<0:n=-n;f=f[:,::-1]
    n[v[:,0]<.01,0]=0;return obj(nome,v,f,n,mt)
fita('aerofolio',S[:,:3],'lataria');fita('aerofolio_b',S[:,2:],'preto_brilho')
fita('aleta',np.array([[S[-1,j],np.array(q)] for j,q in((0,(57,139,-146)),(2,(58,134,-151)),(5,(58.4,130.5,-154)))]),'preto_brilho')
tubo('brake',[np.array([a,144.1-.02*a,-166.4+7*(a/54)**2.4]) for a in lin(0,13,5)],.4,.8,'verm_c',k=6)
b=gut(-116,.01);tubo('antena',[b,b+[0,2,-1.5],b+[0,24,-19]],[1.6,.5,.2],[2.2,.5,.2],'preto_fosco',up=(1,0,0),k=8)
for a,e in(((44,103),(2,112)),((6,121),(-40,99))):
    q=[gut(a[1]+(e[1]-a[1])*t,a[0]+(e[0]-a[0])*t if a[0]+(e[0]-a[0])*t>=0 else -(a[0]+(e[0]-a[0])*t)) for t in lin(0,1,10)];q=[np.array([a[0]+(e[0]-a[0])*t,w[1]+1,w[2]+.6]) for t,w in zip(lin(0,1,10),q)];tubo('_u_limpador',q,.6,.8,'preto_fosco',k=6)
q=[tz(xx,yy) for xx,yy in((.01,114.5),(10,117),(20,119),(29,120.5))];tubo('_u_limp_t',[w-[0,0,1.2] for w in q],.7,1,'preto_fosco',k=6)
# ---- placas (quadro com UV) ----
def placa(n,c,s,rx):
    v=np.array([[-20*s,-6.5,0],[20*s,-6.5,0],[20*s,6.5,0],[-20*s,6.5,0]],float);v[:,2]+=v[:,1]*rx;obj(n,v+c,np.array([[0,1,2],[0,2,3]]),np.tile([0,0,float(s)],(4,1)),'placa',[(0,0),(1,0),(1,1),(0,1)])
placa('_u_placa_f',fz(.01,54.5)+[0,0,2],1,-.08);placa('_u_placa_t',tz(.01,83)-[0,0,.2],-1,0)
# ---- peças dos agentes ----
def imp(f):
    a=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f);r={}
    for o in set(bpy.data.objects)-a:
        if o.type!='MESH':continue
        me=o.data;v=np.array([o.matrix_world@q.co for q in me.vertices]);v=np.c_[v[:,0],v[:,2],-v[:,1]];me.calc_loop_triangles();f_=np.array([t.vertices[:] for t in me.loop_triangles]);r[o.name.split('.')[0]]=(v,f_)
    for o in set(bpy.data.objects)-a:bpy.data.objects.remove(o)
    return r
def solda(v,f,ang=.6):
    k,i=np.unique(v.round(3),axis=0,return_inverse=True);f=i.reshape(-1)[f];f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])];fn=np.cross(k[f[:,1]]-k[f[:,0]],k[f[:,2]]-k[f[:,0]]);fu=fn/np.maximum(np.linalg.norm(fn,axis=1),1e-9)[:,None];inc=[[] for _ in k]
    for a,t in enumerate(f):
        for c in t:inc[c].append(a)
    vv=[];nn=[]
    for a,t in enumerate(f):
        for c in t:
            g=[b for b in inc[c] if fu[b]@fu[a]>ang];q=fn[g].sum(0);vv.append(k[c]);nn.append(q/max(np.linalg.norm(q),1e-9))
    K=np.c_[np.array(vv).round(3),np.array(nn).round(2)];_,ix,iv=np.unique(K,axis=0,return_index=True,return_inverse=True);return np.array(vv)[ix],iv.reshape(-1,3),np.array(nn)[ix]
S_='../';pc=imp(S_+'pecas/pecas.glb');rd=imp(S_+'roda/roda.glb')
def bota(nome,ch,mt,f_,neg=False,src=pc):
    v,f,n=solda(*src[ch]);T,c=f_;v=v@T.T+c;n=n@T.T
    if np.linalg.det(T)<0:f=f[:,::-1]
    return obj(nome,v,f,n,mt)
Id=np.eye(3)
def base(n,frente):
    x=n/np.linalg.norm(n);z_=np.array(frente,float);z_-=x*(z_@x);z_/=np.linalg.norm(z_);y=np.cross(z_,x);return np.stack([x,y,z_],1)
for yy,zz in((87,-1),(93.3,-88)):
    c,n=perto(lx(yy,zz));T=base(n,(0,-.04,1));bota('mac','mac_barra','lataria',(T,c+n*.2));bota('mac_c','mac_concha','vao',(T,c+n*.15))
c=lx(98.5,74);[bota('retro',a,b_,(Id,c)) for a,b_ in(('retro_capa','preto_brilho'),('retro_base','plastico'),('retro_friso','cromo'),('retro_vidro','espelho'))]
c,n=perto(fz(66,42.5));T=base(np.array([.97,0,-.25]),(.25,0,.97));[bota('neb',a,b_,(T,c-T[:,2]*.8)) for a,b_ in(('neb_refletor','refl'),('neb_lente','lente'),('neb_aro','cromo'))]
h=fz(.01,88.5);c,n=perto(h);n=np.array([0,n[1],n[2]]);n/=np.linalg.norm(n);bota('_u_leao','emblema','cromo',(np.stack([[1,0,0],np.cross(n,[1,0,0]),n],1),c+n*.1))
Tt=np.diag([-1.,1,-1]);bota('_u_leao_t','emblema','cromo',(Tt*.95,tz(.01,105)-[0,0,.1]))
h=tz(47,83.5);_,n=perto(h);n=np.array([n[0],0,n[2]]);n/=np.linalg.norm(n);Tn=np.stack([np.cross([0,1,0],n),[0,1,0],n],1);c=h*np.array([-1,1,1]);n2=n*[-1,1,1];bota('_u_2008','texto2008','cromo',(np.stack([np.cross([0,1,0],n2),[0,1,0],n2],1),c+n2*.1))
for a,b_ in(('pneu','pneu'),('aro_polido','aro_polido'),('aro_escuro','aro_escuro'),('calota','aro_polido')):bota('_r_'+b_,a,b_,(Id,np.zeros(3)),src=rd)
# ---- junta por material: metade espelhável / única / roda ----
gr={}
AC=('rack','pe_rack','retro','aerofolio','aerofolio_b','aleta','brake')
for o in OB:gr.setdefault(('a_' if o.name.split('.')[0] in AC else 'x_' if o.name.split('.')[0]=='antena' else 'u_' if o.name.startswith('_u') else 'r_' if o.name.startswith('_r') else 'm_')+o.data.materials[0].name,[]).append(o)
fin=[]
for k,l in gr.items():
    with bpy.context.temp_override(active_object=l[0],selected_editable_objects=l,object=l[0],selected_objects=l):bpy.ops.object.join()
    l[0].name=k;fin.append(l[0])
print({o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in fin})
import base64
J=[];T_=0
for o in fin:
    me=o.data;me.calc_loop_triangles();L=len(me.loops);v=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);li=np.zeros(L,int);me.loops.foreach_get('vertex_index',li);n=np.zeros(L*3);me.corner_normals.foreach_get('vector',n);n=n.reshape(-1,3)
    K=np.c_[(v[li]*100).round(),(n*127).round()].astype(np.int16)
    uv=None
    if me.uv_layers and 'placa' in o.name:uv=np.zeros(L*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);K=np.c_[K,uv.astype(np.int16)]
    _,ix,iv=np.unique(K,axis=0,return_index=True,return_inverse=True);t=np.zeros(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',t);iv=iv.reshape(-1)[t].astype(np.uint16);assert len(ix)<65536
    b=lambda a:base64.b64encode(a.tobytes()).decode();T_+=len(iv)//3
    J.append(f"'{o.name.split('.')[0]}':['{b(K[ix,:3].astype('<i2'))}','{b(K[ix,3:6].astype(np.int8))}','{b(iv.astype('<u2'))}'"+(f",{uv[ix].astype(int).ravel().tolist()}" if uv is not None else '')+']')
open('../../corpo.js','w').write('/* Carroceria e rodas modeladas no Blender a partir de fotos do carro. Por malha: posição (int16, 0,01 cm), normal (int8) e índice (uint16), em base64 */\nexport default {\n'+',\n'.join(J)+'\n};\n');print('tri',T_,[x[:14] for x in J])
bpy.ops.export_scene.gltf(filepath='carro.glb',export_yup=False,export_materials='EXPORT',export_apply=False)
import os;print('glb KB',os.path.getsize('carro.glb')//1000)
# ---- cena de conferência ----
for o in fin:
    if o.name[:2] in('m_','a_'):q=o.copy();q.scale.x=-1;bpy.context.scene.collection.objects.link(q)
    if o.name.startswith('r_'):
        for sx in(1,-1):
            for zz in(127,-127):q=o.copy();q.scale=(sx,1,1);q.location=(sx*70.5,32.6,zz);bpy.context.scene.collection.objects.link(q)
        bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('cena.blend'))
