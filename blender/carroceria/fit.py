import sys;import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gaiola import *;from cam import *
import scipy.sparse as sp,scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
def cc(F,n):
    """um passo Catmull-Clark: matriz esparsa e novas faces"""
    E={};ef=[]
    for fi,f in enumerate(F):
        for a,b in zip(f,(*f[1:],f[0])):
            k=(min(a,b),max(a,b))
            if k not in E:E[k]=len(E);ef.append([])
            ef[E[k]].append(fi)
    nf,ne=len(F),len(E);r=[];c=[];w=[]
    def ad(i,l):
        for j,x in l:r.append(i);c.append(j);w.append(x)
    fo=n;eo=n+nf;vf=[[] for _ in range(n)];ve=[[] for _ in range(n)]
    for fi,f in enumerate(F):
        ad(fo+fi,[(v,1/len(f)) for v in f])
        for v in f:vf[v].append(fi)
    for (a,b),e in E.items():
        ve[a].append((b,e));ve[b].append((a,e))
        if len(ef[e])==2:
            l=[(a,.25),(b,.25)]
            for fi in ef[e]:l+=[(v,.25/len(F[fi])) for v in F[fi]]
            ad(eo+e,l)
        else:ad(eo+e,[(a,.5),(b,.5)])
    for v in range(n):
        bd=[b for b,e in ve[v] if len(ef[e])==1]
        if bd:ad(v,[(v,.75)]+[(b,.125) for b in bd]) if len(vf[v])>1 else ad(v,[(v,1)])
        else:
            m=len(ve[v]);l=[(v,(m-3)/m)]
            for fi in vf[v]:l+=[(q,1/m/m/len(F[fi])) for q in F[fi]]
            for b,e in ve[v]:l+=[(v,1/m/m),(b,1/m/m)]
            ad(v,l)
    G=[]
    for fi,f in enumerate(F):
        for i,v in enumerate(f):
            p=f[i-1];q=f[(i+1)%len(f)];G.append((v,eo+E[min(v,q),max(v,q)],fo+fi,eo+E[min(p,v),max(p,v)]))
    return sp.csr_matrix((w,(r,c)),(n+nf+ne,n)),G
P,F,ix=topo();n=len(P);ce=P[:,0]==0
mir=np.arange(n);mir[~ce]=n+np.arange((~ce).sum());N2=n+(~ce).sum()
FF0=[tuple(f) for f in F]+[tuple(mir[v] for v in f[::-1]) for f in F]
S1=sp.csr_matrix((np.ones(N2),(np.arange(N2),np.r_[np.arange(n),np.where(~ce)[0]])),(N2,n));sg=np.ones(N2);sg[n:]=-1
def ops(lv):
    M=sp.identity(N2,format='csr');G=FF0
    for _ in range(lv):
        m,G=cc(G,M.shape[0]);M=m@M
    return (M@sp.diags(sg)@S1).tocsr(),(M@S1).tocsr(),np.array(G)
def nor(V,G):
    q=np.cross(V[G[:,2]]-V[G[:,0]],V[G[:,3]]-V[G[:,1]]);N=np.zeros_like(V)
    for i in range(4):np.add.at(N,G[:,i],q)
    return N/np.linalg.norm(N,axis=1)[:,None]
SIL={'C':[(475,144),(525,155),(562.5,176),(582.5,200),(590,217.5),(600,237.5),(604,255),(603,280),(601,300),None,(74,62.5),(57.5,92),(40,112.5),(34,125),(32,145)],
'D':[(166,199),(110,224),(94,237.5),(84,252.5),(71,279),(69,297.5),(69.5,325),(74,342.5),(92.5,360),(132.5,387.5),(160,399),(200,404),None,(556,122),(576,151),(584,155),(595,175),(597.5,190),(599,215),(595,235)],
'B':[(540,107.5),(570,142.5),(581,161),(592.5,175),(595,190),(594,205),(599,222),(596,250),None,(22.5,190),(27.5,175),(35,164),(62.5,151)],
'A':[(130,600),(137.5,555),(162.5,502.5),(197.5,477),None,(1280,525),(1345,600)]}
CEN={'A':(700,650),'B':(300,220),'C':(320,220),'D':(330,240)}
SURF='jqC jB pdf pdm pdt jF capoT bico farT farI farB farS graS graB embF pcB lanS lanB lanC lanD lanI tamB tamM vidT aeB embT ant pbA macF macT tanq'.split()
if __name__=='__main__':
    X,Y,G=ops(2);P0=P.copy();Q=P.copy()
    M1=ops(1);
    for _ in range(40): # interpola os nós iniciais (limite ~ nível 2)
        d=P0-np.c_[(X@Q[:,0]),(Y@Q[:,1]),(Y@Q[:,2])][:n];d[ce,0]=0;Q+=.8*d
    A=sp.lil_matrix((n,n))
    for f in F:
        for a,b in zip(f,(*f[1:],f[0])):A[a,b]=A[b,a]=1
    dg=np.asarray(A.sum(1)).ravel();L=sp.identity(n)-sp.diags(1/dg)@A.tocsr()
    big=lambda X_,Y_,Z_:sp.hstack([X_,Y_,Z_]).tocsr()
    Qi=Q.copy()
    for it in range(25):
        V=np.c_[X@Q[:,0],Y@Q[:,1],Y@Q[:,2]];N=nor(V,G)
        if ((V-[0,70,0])*N).sum(1).mean()<0:N=-N
        rows=[];rhs=[];log=[];lp=[]
        for k,s in SIL.items():
            r,c,f,wh=cam(k);q,z=proj(k,V);seg=[[]]
            for p in s:
                if p is None:seg.append([])
                else:seg[-1].append(p)
            for g in seg:
                g=np.array(g,float)
                for i,p in enumerate(g):
                    t=g[min(i+1,len(g)-1)]-g[max(i-1,0)];t/=np.linalg.norm(t);no=np.array([t[1],-t[0]]);
                    if no@(p-CEN[k])<0:no=-no
                    w=18 if k=='A' else 9
                    nr=np.abs((q-p)@t)<w;nr&=np.abs((q-p)@no)<w*8
                    if not nr.any():continue
                    j=np.where(nr)[0];j=j[np.argmax((q[j]-p)@no)];e=(q[j]-p)@no*z[j]/f
                    # derivada em cm: direção no espaço
                    d=(r[0]*no[0]+r[1]*no[1]);rows.append(sp.hstack([X[j]*d[0],Y[j]*d[1],Y[j]*d[2]])*2);rhs.append(-e*2);log.append((k,tuple(p),round(e,1)))
        T=cKDTree(V)
        for nm in SURF:
            p=np.array(B['X'][nm]);_,j=T.query(p);e=(p-V[j])@N[j];d=N[j];w=.8;rows.append(sp.hstack([X[j]*d[0],Y[j]*d[1],Y[j]*d[2]])*w);rhs.append(e*w);lp.append((nm,round(e,1)))
        J=sp.vstack(rows);b=np.array(rhs)
        fix=sp.diags(np.r_[np.where(ce,100,.12),np.full(2*n,.12)]);La=sp.block_diag([L]*3)*1.1
        off=(Q-Qi).T.ravel()
        Am=sp.vstack([J,fix,La]).tocsr();bb=np.r_[b,-fix@off,-La@off]
        d=sl.spsolve((Am.T@Am).tocsc(),Am.T@bb).reshape(3,n).T
        Q=Q+.7*d;Q[ce,0]=0
    print('contornos cm',[l for l in log if abs(l[2])>1]);print('rms',np.sqrt(np.mean([l[2]**2 for l in log])));print('pontos',[l for l in lp if abs(l[1])>1.2])
    np.savez('fit.npz',Q=Q)
    X,Y,G=ops(2);V=np.c_[X@Q[:,0],Y@Q[:,1],Y@Q[:,2]];print('min/max',V.min(0).round(1),V.max(0).round(1))
    from PIL import Image,ImageDraw
    from grid import U,F as FT
    N=nor(V,G);cen=V[G].mean(1);n_=np.cross(V[G[:,2]]-V[G[:,0]],V[G[:,3]]-V[G[:,1]]);n_*=np.sign((n_*(cen-[0,70,0])).sum(1).mean())
    im0=Image.new('RGB',(2880,2160))
    for i,k in enumerate('ABCD'):
        im=Image.open(U+FT[k]).convert('RGB');z=1 if k=='A' else 2.2;im=im.resize((int(im.width*z),int(im.height*z)));d=ImageDraw.Draw(im);q,_=proj(k,V);q=q*z;c=cam(k)[1];vis=(n_*(c-cen)).sum(1)>0
        for f,v in zip(G,vis):
            if v:d.line([tuple(q[i]) for i in (*f,f[0])],fill=(255,40,120),width=1)
        im0.paste(im.resize((1440,1080)),((i%2)*1440,(i//2)*1080))
    im0.save('O.png')
