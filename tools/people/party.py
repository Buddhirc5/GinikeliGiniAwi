# People of level B14, made from the CC0 MakeHuman data: evening dresses, suits, resort clothes, racing suits.
# python3 party.py assets-folder out-folder [names]   (needs people.py next to it: body, faces, skeleton)
import os,sys
_src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'people.py')).read(); exec(_src[:_src.index("TONE={'maleyoung'")])
SKIN,HAIR,CLOTH,TRIM,LEGS,SHOE,PLAIN=1,2,3,4,5,6,0
CELL={'outfit':(0,0,640,640),'head':(640,0,384,384),'skin':(640,384,384,256),'hair':(0,640,384,384),'shoes':(384,640,224,224),'cloth':(608,640,416,384),'eye':(384,864,80,80),'brow':(464,864,144,72),'lash':(384,948,220,72)}
_tri=tri
def tri(fv,fu,sizes=None):
    # some clothes mix triangles and squares in one list
    if sizes is not None and len(fv)==int(np.sum(sizes)) and (len(fv)%4 or len(fv)//4!=len(sizes)):
        V,U=[],[]; o=0
        for n in map(int,sizes):
            for k in range(1,n-1): V.append((fv[o],fv[o+k],fv[o+k+1])); U.append((fu[o],fu[o+k],fu[o+k+1]))
            o+=n
        return np.array(V),np.array(U)
    return _tri(fv,fu,sizes)
def grey(im,k):
    im=im.convert('RGBA'); a=np.array(im,float); l=a[...,:3]@[.3,.59,.11]; a[...,:3]=a[...,:3]*(1-k)+l[...,None]*k*np.array([1.06,.98,.92]); return Image.fromarray(np.clip(a,0,255).astype('u1'))
class Doll(Man):
    def __init__(s): super().__init__(); s.part=[]
    def add2(s,X,WW,F,c,part,cloth=None):
        n=s.N; s.add(X,WW,F,c,np.ones((len(X),3)),np.zeros(len(X)) if cloth is None else cloth); s.part+=[part]*(s.N-n)
def normals(P,F):
    N=np.zeros_like(P); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for i in range(3): np.add.at(N,F[:,i],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def sew(P,N,F,f,off):
    """Cuts cloth out of the skin: everything where f > 0, moved out along the normals. Clean edges, no steps."""
    X=[];WW=[];T=[];seen={}
    def pt(a,b,t):
        k=(a,b,round(t,5)) if a!=b else (a,)
        if k not in seen: seen[k]=len(X); n=N[a]*(1-t)+N[b]*t; X.append(P[a]*(1-t)+P[b]*t+n*off); WW.append(W[a]*(1-t)+W[b]*t)
        return seen[k]
    for t in F:
        v=f[t]
        if (v<=0).all(): continue
        if (v>0).all(): T.append([pt(i,i,0) for i in t]); continue
        poly=[]
        for i in range(3):
            a,b=t[i],t[(i+1)%3]; fa,fb=f[a],f[b]
            if fa>0: poly.append(pt(a,a,0))
            if (fa>0)!=(fb>0):
                q,r=(a,b) if a<b else (b,a); poly.append(pt(q,r,f[q]/(f[q]-f[r])))
        for i in range(1,len(poly)-1): T.append([poly[0],poly[i],poly[i+1]])
    return np.array(X),np.array(WW),np.array(T)
def silk(c):
    im=Image.new('RGB',(416,384),(226,222,216)); d=ImageDraw.Draw(im,'RGBA'); g=np.random.default_rng(2)
    for y in range(18,330,34):
        for x in range(12+(y//34%2)*17,416,34): d.ellipse((x-3,y-3,x+3,y+3),fill=(255,236,180,190)); d.ellipse((x-7,y-7,x+7,y+7),outline=(255,240,200,90))
    for y,h,q in((336,5,(120,96,40,220)),(344,24,(196,150,60,235)),(371,8,(120,96,40,230))): d.rectangle((0,y,416,y+h),fill=q)
    for x in range(8,416,20): d.polygon([(x,346),(x+8,356),(x,366),(x-8,356)],fill=(250,226,150,220))
    return Image.fromarray(np.clip(np.array(im,float)+g.normal(0,5,(384,416,1)),0,255).astype('u1'))
def loose(P,F,off,turns=60):
    """The body without its small shapes: a thick padded suit hangs over it."""
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]]); cnt=np.maximum(np.bincount(E[:,0],minlength=len(P)),1)[:,None]
    def sm(Q):
        o=np.zeros_like(Q); np.add.at(o,E[:,0],Q[E[:,1]]); return Q*.4+.6*o/cnt
    Q=P.copy()
    for _ in range(turns): Q=sm(Q)
    N=normals(Q,F); g=np.maximum((((P-Q)*N).sum(1))[:,None],0)
    for _ in range(14): g=np.maximum(sm(g),g*.97)
    for _ in range(8): g=sm(g)
    return Q+N*(g+off),N
def weave(kind):
    w,h=416,384; g=np.random.default_rng(5); yy,xx=np.mgrid[0:h,0:w]
    a=np.full((h,w,3),232.); a+=((xx%4<2)^(yy%4<2))[...,None]*10-5+g.normal(0,5,(h,w,1)); im=Image.fromarray(np.clip(a,0,255).astype('u1')); d=ImageDraw.Draw(im,'RGBA')
    if kind=='palm':                                       # printed leaves and flowers
        im.paste(Image.new('RGB',(w,h),(15,84,78))); d=ImageDraw.Draw(im,'RGBA')
        for i in range(46):
            x,y,r,t=g.uniform(0,w),g.uniform(0,h),g.uniform(26,50),g.uniform(0,6.3); c=[(38,140,104),(9,56,60),(86,160,82),(24,112,96)][i%4]
            for k in np.linspace(-1.25,1.25,9): e=t+k; L=r*(1-abs(k)*.35); p=lambda q,s:(x+math.cos(e+s)*q,y+math.sin(e+s)*q); d.polygon([(x,y),p(L*.55,.13),p(L,0),p(L*.55,-.13)],fill=c+(255,))
        for i in range(11):
            x,y,r,t=g.uniform(0,w),g.uniform(0,h),g.uniform(11,17),g.uniform(0,6)
            for k in range(5): e=t+k*1.2566; d.ellipse((x+math.cos(e)*r*.7-r*.55,y+math.sin(e)*r*.7-r*.55,x+math.cos(e)*r*.7+r*.55,y+math.sin(e)*r*.7+r*.55),fill=(236,128,120,255) if i%2 else (246,206,170,255))
            d.ellipse((x-r*.25,y-r*.25,x+r*.25,y+r*.25),fill=(250,214,90,255))
    return im
def doll(name,s):
    P=body(s['g'],s['age'],s.get('mus',0),s.get('wei',0),s.get('h',0),s['eth'],{**face(s.get('seed',1),s.get('odd',.45)),**s.get('morph',{})}); J=joints(P); M=Doll()
    skin=skin_tex(s['skin']); F0,U0=tri(BA['faceVerts'],BA['faceUVs']); uv0=BA['uvs'].reshape(-1,2).astype(float); BF=F0[(F0<13380).all(1)]; N=normals(P,BF); bi=BONES.index
    arm=W[:,[bi(b+q) for b in('arm','fore','hand','fing') for q in 'LR']].sum(1); hand=W[:,[bi(b+q) for b in('hand','fing') for q in 'LR']].sum(1); dele=set()
    skinbody=np.arange(len(P))<13380
    if s.get('outfit'):
        o=cat('outfits',s['outfit']); m,X,WW,F,U,uv,d=fit(P,o['file']); dele|=d; X_out=X; n0=o['material']['diffuse']; b,e=n0.rsplit('.',1); n1=f'{b}_{s["tex"]}.{e}' if s.get('tex') else n0; im=img(n1 if os.path.exists(R+'/textures/'+n1) else n0)
        if s.get('pattern'): t=weave(s['pattern']).resize((520,480),Image.LANCZOS); im=im.convert('RGBA').resize((1600,1600)); a=im.getchannel('A'); im=Image.new('RGB',im.size); [im.paste(t,(x,y)) for x in range(0,1600,520) for y in range(0,1600,480)]; im.putalpha(a)
        al=im.mode in('RGBA','LA','P'); c=M.put('outfit',im,uv,F,U,alpha=al,tint=s.get('tint')); slack=np.clip(WW[:,[bi('hips'),bi('spine')]].sum(1)*.35*np.clip((J['spine'][1]-X[:,1])/2,0,1)+sum(WW[:,bi('shin'+q)]*.4+WW[:,bi('arm'+q)]*.2+WW[:,bi('fore'+q)]*.18 for q in 'LR'),0,1); lp=np.zeros(len(F),bool)
        if s.get('split'):                                 # trousers apart from the shirt: whole pieces of the pattern
            lw=WW[:,[bi(b+q) for b in('thigh','shin','foot') for q in 'LR']].sum(1); par=list(range(int(U.max())+1))
            def root(a):
                while par[a]!=a: par[a]=par[par[a]]; a=par[a]
                return a
            for u in U:
                for q in u[1:]: par[root(u[0])]=root(q)
            rt=np.array([root(u[0]) for u in U]); lp=np.array([lw[F[rt==q]].mean()>.45 for q in range(rt.max()+1)] if False else [0]); av={q:lw[F[rt==q]].mean() for q in set(rt.tolist())}; lp=np.array([av[q]>.45 for q in rt])
        if s.get('drop'): keepf=~lp; F,U,c=F[keepf],U[keepf],c[keepf]; lp=lp[keepf]
        if s.get('trousers'): c0=c
        for q,pt in((~lp,s.get('part',CLOTH)),(lp,LEGS)):
            if q.any(): M.add2(X,WW,F[q],c[q],pt,slack)
    paper=lambda X,F,k=8.:np.stack([(CELL['cloth'][0]+4+np.mod(X[F][...,0]/k+.5,1)*408)/ATL,(CELL['cloth'][1]+4+np.mod(-X[F][...,1]/k,1)*376)/ATL],-1)
    def cloth(f,off,part,base=None,hang=0):
        X,WW,F=sew(base[0] if base else P,base[1] if base else N,BF,f,off); u=paper(X,F,6.)
        for i in range(2):                                 # the pattern starts again: keep each triangle on one side
            sp=u[...,i].max(1)-u[...,i].min(1)>.15; q=u[sp]; mid=CELL['cloth'][i]/ATL+.2; q[...,i]=np.where(q[...,i]<mid,q[...,i],CELL['cloth'][i]/ATL+.005); u[sp]=q
        M.add2(X,WW,F,u,part,np.full(len(X),hang*1.))
    if s.get('race'):
        M.at.paste(weave('plain'),CELL['cloth'][:2]); nk=J['neck'][1]+.32+P[:,2]*-.12; ank=J['footL'][1]+.25; y=P[:,1]
        reach=np.abs(P[:,0])-(np.abs(J['handL'][0])-.12); f=np.minimum(np.minimum(nk-y,y-ank),np.where(arm>.4,-reach,9.)); f=np.minimum(f,(.45-hand)*3); f[~skinbody]=-9
        B=loose(P,BF,.2); n1=B[1]; kk=np.clip(f/1.3,0,1)[:,None]; kk=kk*kk*(3-2*kk); B=((P+N*.2)*(1-kk)+B[0]*kk,N*(1-kk)+n1*kk); tor=arm<.45; cloth(f,0,CLOTH,B); leg=W[:,[bi(b+q) for b in('thigh','shin') for q in 'LR']].sum(1)
        cloth(np.minimum(f-.05,np.where(leg>.5,np.sign(P[:,0])*n1[:,0]-.8,-1)),.03,TRIM,B); cloth(np.minimum(f,.2-np.abs(y-J['spine'][1]-.1)),.07,TRIM,B); cloth(np.where(tor,np.minimum(f,y-nk+.42),-1),.05,TRIM,B)
        cloth(np.where(tor&(n1[:,2]>0)&(y>J['spine'][1]),np.minimum(f,.08-np.abs(P[:,0])),-1),.03,LEGS,B); cloth(np.minimum(f,np.where(arm>.4,np.minimum(n1[:,1]-.45,.9-np.abs(np.abs(P[:,0])-2.1)),-1)),.03,TRIM,B); dele|={int(v) for v in np.nonzero(f>.18)[0]}
    if s.get('flats'):
        for q in 'LR':
            y=P[:,1]; ground=P[skinbody,1].min(); ft=W[:,[bi('foot'+q),bi('toe'+q)]].sum(1); tz=J['toe'+q][2]; z=P[:,2]; top=np.where(z>tz+.25,9,np.where(z<J['foot'+q][2]+.1,.62,.3)); f=np.where(ft>.5,np.minimum(ground+top-y,1),-1.); cloth(f,.05,SHOE); dele|={int(v) for v in np.nonzero(f>.25)[0]}
        if not s.get('race'): M.at.paste(weave(s.get('print','plain')),CELL['cloth'][:2])
    if s.get('shoes'): q=cat('shoes',s['shoes']); m,X,WW,F,U,uv,d=fit(P,q['file']); dele|=d; M.add2(X,WW,F,M.put('shoes',img(q['material']['diffuse']),uv,F,U,tint=s.get('shoetint')),SHOE)
    if s.get('robe'):
        y=P[:,1]; f=np.where((arm<.35)&skinbody,np.minimum(J['clavL'][1]-.75+np.abs(P[:,0])*.25-y,y-J['shinL'][1]-.4),-1); cloth(f,.0,TRIM); dele={v for v in dele if f[v]<=.15}|{int(v) for v in np.nonzero(f>.2)[0]}
    if s.get('sari') or s.get('sarong'):
        M.at.paste(plaid(s['sarong']) if s.get('sarong') else silk(s['sari']),CELL['cloth'][:2]); y=P[:,1]; x0,y0,w0,h0=CELL['cloth']; ground=P[skinbody,1].min(); legw=W[:,[bi(b+q) for b in('hand','fore','fing') for q in 'LR']].sum(1)
        keep=skinbody&(y<J['spine'][1]+.6)&(np.abs(P[:,0])<2.6)&(legw<.1); inside=[P[keep]]+([X_out[(X_out[:,1]<J['spine'][1]+.6)&(np.abs(X_out[:,0])<2.3)&(X_out[:,1]>J['hips'][1]-.3)]] if s.get('outfit') else [])
        X,WW,F,uv,K=sarong(P,J,J['spine'][1]+s.get('waist',.6 if s.get('sari') else .45),ground+s.get('hem',.35),s.get('flare',1),np.concatenate(inside)); u=uv[F]*[1,1]; tile=lambda u:np.stack([(x0+3+u[...,0]*(w0-6))/ATL,(y0+3+(1-u[...,1])*(h0-6))/ATL],-1); M.add2(X,WW,F,tile(u),TRIM if s.get('sarong') else CLOTH,K); dele|={int(v) for v in np.nonzero(skinbody&(legw<.1)&(y<J['spine'][1]+.2)&(y>ground+s.get('hem',.35)+.6))[0]}
    if s.get('sari'):                                      # blouse, cloth over the left shoulder, end hanging down the back
        y=P[:,1]; nk=J['clavL'][1]+.15-1.0*np.exp(-(P[:,0]/.75)**2)*np.where(N[:,2]>0,1,.75); f=np.where(skinbody,np.minimum(np.minimum(nk+np.abs(P[:,0])*.18-y,y-J['spine'][1]-.55),np.where(arm>.4,np.abs(J['armL'][0])+1.25-np.abs(P[:,0]),9)),-1); cloth(f,.07,LEGS); dele|={int(v) for v in np.nonzero(f>.22)[0]}
        a=np.array([J['armL'][0]*.72,J['armL'][1]+.1]); b=np.array([-J['thighL'][0]*1.7,J['spine'][1]+.1]); d=(b-a)/np.linalg.norm(b-a); q=P[:,:2]-a; perp=q[:,0]*d[1]-q[:,1]*d[0]; along=q@d; wide=.62+.5*np.clip(along/5,0,1); band=np.where(skinbody&(arm<.6),np.minimum(wide-np.abs(perp),np.minimum(along+.9,y-J['spine'][1]+.1)),-1)
        B=loose(P,BF,.16,24); cloth(np.where(N[:,2]>-.35,band,-1),0,CLOTH,B,.12)
        n1,n2=9,22; X=[];WW=[];uv=[];sh=np.array([J['armL'][0]*.72,J['armL'][1]+.42,J['armL'][2]]); bk=P[skinbody&(np.abs(P[:,0]-sh[0])<.8)&(arm<.5)]
        for i in range(n2+1):
            t=i/n2; yy=sh[1]-t*(sh[1]-(J['shinL'][1]+.2)); near=bk[np.abs(bk[:,1]-yy)<.4]; zz=min(near[:,2].min() if len(near) and yy>J['hips'][1]-.6 else 9,sh[2]+.1); last=zz if i==0 else min(last,zz)*.6+last*.4 if zz<9 else last
            for k in range(n1+1):
                e=k/n1-.5; X.append((sh[0]-.1+e*(1.15+.75*t),yy+.12*math.sin(k*1.7)*t,last-.24-.09*math.sin(k*2.1+t*3)*(.3+t)-.1*(1-abs(e)*2))); uv.append((k/n1*.6,1-t)); w=np.zeros(len(BONES)); c=np.clip((t-.25)*1.6,0,1); w[bi('chest')]=1-c; w[bi('hips')]=c; WW.append(w)
        X=np.array(X); F=[]; 
        for i in range(n2):
            for k in range(n1): p=i*(n1+1)+k; F+=[(p,p+1,p+n1+1),(p+1,p+n1+2,p+n1+1)]
        F=np.array(F); x0,y0,w0,h0=CELL['cloth']; u=np.array(uv)[F]; M.add2(X,np.array(WW),F,np.stack([(x0+3+u[...,0]*(w0-6))/ATL,(y0+3+(1-u[...,1])*(h0-6))/ATL],-1),CLOTH,np.repeat(np.linspace(0,1,n2+1),n1+1))
    if s.get('tache'):
        fc=J['head']; nose=P[:13380][np.argmax(np.where(np.abs(P[:13380,0])<.1,P[:13380,2]*(np.abs(P[:13380,1]-fc[1]-.6)<1.2),-9))]; hd=W[:,bi('head')]; yy=nose[1]-.2; z=(np.abs(P[:,1]-(yy-np.abs(P[:,0])*.13))<.075)&(np.abs(P[:,0])<.36)&(P[:,2]>nose[2]-.62)&(hd>.3); lay=Image.new('RGB',skin.size,(255,)*3); d=ImageDraw.Draw(lay)
        for t,u in zip(F0,U0):
            if z[t].sum()>=2: d.polygon([(uv0[k][0]*skin.width,(1-uv0[k][1])*skin.height) for k in u],fill=tuple(int(v*255) for v in s['tache']))
        skin=Image.fromarray((np.array(skin,float)*np.array(lay.filter(ImageFilter.GaussianBlur(5)),float)/255).astype('u1'))
    if s.get('cap'):                                       # peaked cap: a turned shape and a visor
        hd=skinbody&(W[:,bi('head')]>.6); top=P[hd,1].max(); H=P[hd&(P[:,1]>top-.75)]; c=np.array([0,(H[:,2].max()+H[:,2].min())/2]); rx=np.abs(H[:,0]).max()+.12; rz=(H[:,2].max()-H[:,2].min())/2+.14; prof=[(1,-.62),(1.02,-.6),(1.03,-.25),(1.2,.0),(1.22,.08),(1.0,.2),(.5,.24),(0,.25)]; n=28; X=[];F=[]
        for (q,h) in prof:
            for k in range(n+1): a=k/n*2*math.pi; X.append((math.sin(a)*rx*q,top+h+.1*math.cos(a)*(h>-.3),c[1]+math.cos(a)*rz*q))
        for i in range(len(prof)-1):
            for k in range(n): p=i*(n+1)+k; F+=[(p,p+1,p+n+1),(p+1,p+n+2,p+n+1)]
        F=np.array(F); X=np.array(X); w=np.zeros((len(X),len(BONES))); w[:,bi('head')]=1; band=np.repeat(np.arange(len(prof)-1),2*n); px,py=CELL['cloth'][0]+10,CELL['cloth'][1]+10; pix=Image.new('RGB',(120,40),s['cap']); ImageDraw.Draw(pix).rectangle((60,0,120,40),fill=(18,18,22)); M.at.paste(pix,(px,py)); at=lambda dark:np.array([(px+(90 if dark else 30))/ATL,(py+20)/ATL])
        u=np.array([[at(b in(0,1))]*3 for b in band]); M.add2(X,w,F,u,PLAIN); V=[];G=[]
        for i in range(2):
            for k in range(13): a=(k/12-.5)*2.1; q=1.02+i*.42*math.cos(a*1.3); V.append((math.sin(a)*rx*q,top-.6-i*.16,c[1]+math.cos(a)*rz*q))
        for k in range(12): G+=[(k,k+13,k+1),(k+1,k+13,k+14)]
        w=np.zeros((26,len(BONES))); w[:,bi('head')]=1; M.add2(np.array(V),w,np.array(G),np.array([[at(True)]*3 for _ in G]),PLAIN)
    D=np.zeros(len(P),bool); D[list(dele)]=True; k=~D[F0].all(1)&(F0<13380).all(1); F,U=F0[k],U0[k]; hd=W[:,bi('head')]+W[:,bi('neck')]; H=hd[F].mean(1)>.35
    for cell,q in(('head',H),('skin',~H)):
        if q.sum(): M.add2(P,W,F[q],M.put(cell,skin,uv0,F[q],U[q],tint=s.get('tone')),SKIN)
    m,X,WW,F,U,uv,_=fit(P,CAT['eyeMesh'].replace('high','low')); M.add2(X,WW,F,M.put('eye',img(f'eyes_{s.get("eye","darkbrown")}.png'),uv,F,U),PLAIN)
    b=cat('eyebrows',s.get('brow','eyebrow001')); m,X,WW,F,U,uv,_=fit(P,b['file']); M.add2(X,WW,F,M.put('brow',img(b['material']['diffuse']),uv,F,U,alpha=True,tint=s.get('browtint',(.55,.45,.4))),PLAIN)
    if s['g']=='female': b=cat('eyelashes',s.get('lash','eyelashes02')); m,X,WW,F,U,uv,_=fit(P,b['file']); M.add2(X,WW,F,M.put('lash',img(b['material']['diffuse']),uv,F,U,alpha=True,tint=(.15,.13,.12)),PLAIN)
    q=cat('hair',s['hair']); m,X,WW,F,U,uv,_=fit(P,q['file']); M.add2(X,WW,F,M.put('hair',grey(img(q['material']['diffuse']),s.get('grey',.85)),uv,F,U,alpha=True,tint=s.get('hairtint',(.34,.29,.27))),HAIR)
    PP=np.array(M.P); F=np.concatenate(M.F); low=PP[:,1].min(); PP=(PP-[J['hips'][0],low,J['hips'][2]])*.1; J={k:(v-[J['hips'][0],low,J['hips'][2]])*.1 for k,v in J.items()}
    _,inv=np.unique(np.round(PP,5),axis=0,return_inverse=True); inv=inv.ravel(); NN=np.zeros((inv.max()+1,3)); fn=np.cross(PP[F[:,1]]-PP[F[:,0]],PP[F[:,2]]-PP[F[:,0]])
    for i in range(3): np.add.at(NN,inv[F[:,i]],fn)
    Nn=NN[inv]; Nn/=np.maximum(np.linalg.norm(Nn,axis=1,keepdims=True),1e-12); Wm=np.array(M.W); idx=np.argsort(-Wm,1)[:,:4]; ww=np.take_along_axis(Wm,idx,1); ww/=ww.sum(1,keepdims=True)
    K=np.array(M.part)/8.; write(f'{OUT}/{name}.glb',name,PP,Nn,np.array(M.UV),np.stack([np.clip(np.array(M.K),0,1),np.ones(len(PP)),np.ones(len(PP))],1),K,idx,ww,F,J,M.at); print(name,'verts',len(PP),'tris',len(F),'height %.2f'%PP[:,1].max())
def mix(g,age,**k): return {f'{age}_{a}_{g}':w for a,w in k.items()}
SL=dict(caucasian=.35,african=.35,asian=.3); SA=lambda g='female',a='young':mix(g,a,african=.55,caucasian=.45); W1=(1.02,.93,.86)
GLAD={'mouth/mouth-angles-up':.3,'eyebrows/eyebrows-trans-up':.25,'expression/units/caucasian/mouth-corner-puller':.3,'expression/units/caucasian/eyebrows-left-inner-up':.7,'expression/units/caucasian/eyebrows-right-inner-up':.7,'head/head-oval':.55,'head/head-scale-horiz-decr':.3}
SHE={**GLAD,'eyes/l-eye-scale-incr':.3,'eyes/r-eye-scale-incr':.3,'chin/chin-width-decr':.45,'nose/nose-scale-horiz-decr':.35,'neck/neck-scale-horiz-decr':.35}
for D_ in(GLAD,SHE):
    for k in list(D_):
        if k not in TM['targets']: print('no',k,[q for q in TM['targets'] if q.split('/')[-1][:9]==k.split('/')[-1][:9]][:6]); del D_[k]
f=dict(g='female',age=0,wei=-.4,mus=-.15,h=.1,flats=1,eth=SL,skin=SA(),tone=W1,morph=SHE,brow='eyebrow004'); m=dict(g='male',age=.15,mus=.15,wei=-.05,h=-.12,eth=SL,skin=SA('male'),tone=(.98,.9,.83),shoes='shoes03',morph=GLAD); TG='toigo_'
AF=dict(african=.85,asian=.15); AS=dict(asian=.85,caucasian=.15); CA=dict(caucasian=.8,asian=.2)
DOLLS={
 'halter':dict(f,outfit=TG+'halter_dress_midi',tex='dye',hair='culturalibre_hair_01',seed=5),
 'bodice':dict(f,outfit=TG+'bodice_dress_with_lace_ruffle_skirt',tex='dye',hair=TG+'curled_under_bob',eth=AS,skin=mix('female','young',asian=1),tone=(.95,.87,.8),seed=12),
 'ruffle':dict(f,outfit=TG+'strapless_ruffle_top_dress',tex='dye',hair='elvs_reverse_french_braid_bun',h=-.05,eth=AF,skin=mix('female','young',african=1),tone=(1.02,.98,.95),seed=18),
 'gown':dict(f,outfit=TG+'halter_dress_with_fluted_skirt',tex='dye',hair='rehmanpolanski_hair_bun_brown',seed=9),
 'poolpalm':dict(f,outfit=TG+'halter_dress_midi',pattern='palm',hair='long01',eth=CA,skin=mix('female','young',caucasian=1),tone=(1,.93,.86),grey=.2,hairtint=(.62,.56,.52),seed=23),
 'poolrobe':dict(f,outfit='mindfront_kimono',pattern='palm',robe=1,hair='ponytail01',eth=AS,skin=mix('female','young',asian=1),tone=(.95,.87,.8),hairtint=(.2,.19,.2),seed=31),
 'poolsun':dict(f,outfit='wdg_mycenaean_tunic',tex='dye',hair='elvs_reverse_french_braid_bun',h=-.05,eth=AF,skin=mix('female','young',african=1),tone=(.98,.94,.92),seed=37),
 'pooltier':dict(f,outfit=TG+'dress_with_tiered_skirt',hair='elvs_french_braid_variation',seed=41),
 'racerL':dict(f,flats=0,race=1,shoes='shoes05',hair='ponytail01',seed=50),
 'racerF':dict(f,flats=0,race=1,shoes='shoes05',hair='elvs_french_braid_variation',eth=CA,skin=mix('female','young',caucasian=.7,african=.3),tone=(1,.93,.86),seed=57),
 'racerM':dict(m,race=1,shoes='shoes05',hair='short02',seed=61),
 'tux':dict(m,outfit=TG+'suit_with_dinner_jacket',hair='short02',skin=SA('male','middleage'),age=.3,seed=60),
 'guest':dict(m,outfit=TG+'male_double-breasted_suit',hair='culturalibre_hair_02',eth=AF,skin=mix('male','middleage',african=1),age=.35,wei=.2,seed=66),
 'waiter':dict(m,outfit=TG+'suit_with_jacket_and_bowtie',hair='short04',seed=71),
 'dj':dict(m,outfit='male_casualsuit05',tint=(.3,.28,.3),shoes='shoes05',hair='culturalibre_hair_02',seed=77),
 'polo':dict(m,outfit='male_casualsuit06',split=1,tex='dye',hair='short04',shoes='shoes01',eth=CA,skin=mix('male','young',caucasian=.6,african=.4),seed=83),
}
OW=dict(f,age=.75,wei=.35,h=-.35,skin=SA('female','old'),tone=(.98,.92,.86)); VM=dict(m,h=-.3,wei=-.1)
DOLLS|={
 'p_woman':dict(f,sari=1,hair='rehmanpolanski_hair_bun_brown',grey=1,seed=5),
 'p_aunty':dict(OW,sari=1,hair='rehmanpolanski_hair_bun_brown',grey=1,hairtint=(1.5,1.5,1.55),seed=8),
 'p_woman2':dict(f,outfit='female_casualsuit02',split=1,tex='solid',drop=1,sarong='batik',hem=.7,flare=1.2,hair='braid01',seed=27,wei=.05),
 'p_man':dict(VM,outfit='male_casualsuit01',split=1,tex='dye',shoes='shoes03',hair='short04',seed=6,trousers=(.2,.2,.24)),
 'p_man3':dict(VM,age=.45,wei=.3,outfit='male_casualsuit06',split=1,tex='dye',drop=1,skin=SA('male','middleage'),sarong='blue',hem=1.2,shoes=None,flats=1,hair='short02',tache=(.2,.17,.16),seed=33),
 'p_police':dict(VM,h=-.1,mus=.35,outfit='male_casualsuit01',tint=(.74,.62,.42),tex='dye',part=PLAIN,shoes='shoes03',cap=(150,124,82),hair='short02',tache=(.2,.17,.16),seed=44),
}
if __name__=='__main__' and not os.environ.get('SPEC'):
    for n in (ONLY or DOLLS): doll(n,DOLLS[n])
