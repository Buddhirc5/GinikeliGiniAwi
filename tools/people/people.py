# Builds rigged, clothed people from the CC0 MakeHuman data. One mesh, one texture, 25 plain bones with no rest rotation.
import gzip,json,struct,sys,io,math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R=sys.argv[1]; OUT=sys.argv[2]; ONLY=sys.argv[3:]
T={'Uint32Array':'<u4','Uint16Array':'<u2','Uint8Array':'u1','Float32Array':'<f4'}
def rd(p):
    b=open(R+'/'+p,'rb').read(); b=gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b
    n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o=(8+n+3)//4*4
    a={}
    for q in h['arrays']:
        t=np.dtype(T[q['type']]); a[q['name']]=np.frombuffer(b,t,q['length'],o+q['offset'])
    return h['meta'],a
CAT=json.load(open(R+'/catalog.json')); BM,BA=rd('base.pack'); TM,TA=rd('targets.pack')
BASE=BA['positions'].reshape(-1,3).astype(np.float64)
def target(P,name,w):
    t=TM['targets'].get(name)
    if t is None: raise KeyError(name)
    if w==0: return
    o,n,s=t; i=np.cumsum(TA['idx'][o:o+n].astype(int))      # everything is stored as running differences
    d=np.stack([np.cumsum((TA[c+'lo'][o:o+n].astype(np.uint16)|(TA[c+'hi'][o:o+n].astype(np.uint16)<<8)).astype(np.int16).astype(int)) for c in 'xyz'],1)
    np.add.at(P,i,d*s*w)
def body(gender,age,muscle,weight,height,eth,extra):
    P=BASE.copy(); ages={'young':1-age,'old':age}
    mus={'averagemuscle':1-abs(muscle),('maxmuscle' if muscle>0 else 'minmuscle'):abs(muscle)}; wei={'averageweight':1-abs(weight),('maxweight' if weight>0 else 'minweight'):abs(weight)}
    for a,wa in ages.items():
        if not wa: continue
        for e,we in eth.items(): target(P,f'macrodetails/{e}-{gender}-{a}',wa*we)
        for m,wm in mus.items():
            for g,wg in wei.items():
                target(P,f'macrodetails/universal-{gender}-{a}-{m}-{g}',wa*wm*wg)
                if height: target(P,f'macrodetails/height/{gender}-{a}-{m}-{g}-{"max" if height>0 else "min"}height',wa*wm*wg*abs(height))
    for k,w in (extra or {}).items(): target(P,k,w)
    return P
FACE=[k for k in TM['targets'] if k.split('/')[0] in('nose','cheek','chin','mouth','forehead','head','eyebrows','ears','eyes') and 'expression' not in k and not any(w in k for w in('trans','angle','inner-','septum','fat'))]
def face(seed,k):
    g=np.random.default_rng(seed); o={}
    for n in g.choice(FACE,26,replace=False):
        b=n.replace('-incr','').replace('-decr','').replace('-up','').replace('-down','').replace('/l-','/').replace('/r-','/')
        if any(b in q for q in o): continue
        for m in ({n,n.replace('/l-','/r-'),n.replace('/r-','/l-')}): 
            if m in TM['targets']: o[m]=float(g.uniform(.15,.6))*k
    return o
# ---- skeleton: MakeHuman bones folded into 25
def fold(n):
    s='L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''
    if n.startswith('finger1') : return 'hand'+s
    if n.startswith('finger'): return 'fing'+s
    for a,b in (('metacarpal','hand'),('wrist','hand'),('lowerarm','fore'),('upperarm','arm'),('shoulder','clav'),('clavicle','clav'),('upperleg','thigh'),('lowerleg','shin'),('toe','toe'),('foot','foot')):
        if n.startswith(a): return b+s
    if n.startswith('neck'): return 'neck'
    if n in('root','spine05') or n.startswith('pelvis'): return 'hips'
    if n in('spine04','spine03'): return 'spine'
    if n.startswith('spine') or n.startswith('breast'): return 'chest'
    return 'head'
def jp(P,name): return P[BM['joints'][name]].mean(0)
BONES=['hips','spine','chest','neck','head']+[b+s for s in 'LR' for b in ('clav','arm','fore','hand','fing')]+[b+s for s in 'LR' for b in ('thigh','shin','foot','toe')]
PARENT={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck'}
for s in 'LR': PARENT|={'clav'+s:'chest','arm'+s:'clav'+s,'fore'+s:'arm'+s,'hand'+s:'fore'+s,'fing'+s:'hand'+s,'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s}
BONES=sorted(BONES,key=lambda b:0)
def joints(P):
    h=lambda b:jp(P,b+'____head')
    J={'hips':(h('upperleg01.L')+h('upperleg01.R'))/2,'spine':h('spine04'),'chest':h('spine02'),'neck':h('neck01'),'head':h('head')}
    for s in 'LR':
        J|={'clav'+s:h('clavicle.'+s),'arm'+s:h('upperarm01.'+s),'fore'+s:h('lowerarm01.'+s),'hand'+s:h('wrist.'+s),'fing'+s:h('finger3-1.'+s),'thigh'+s:h('upperleg01.'+s),'shin'+s:h('lowerleg01.'+s),'foot'+s:h('foot.'+s),'toe'+s:h('toe1-1.'+s)}
    J['hips']=J['hips']+np.array([0,.35,0]); return J
bn=[fold(b['name']) for b in BM['bones']]; W=np.zeros((len(BASE),len(BONES)))
off,wb,wv=BA['wOff'],BA['wBone'],BA['wVal']
for v in range(len(BASE)):
    for k in range(off[v],off[v+1]): W[v,BONES.index(bn[wb[k]])]+=wv[k]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
# ---- parts: each is (positions, weights, tris, uv per corner, cell)
def tri(fv,fu,sizes=None):
    V,U=[],[]; fv=fv.reshape(-1,4); fu=fu.reshape(-1,4)
    for i,(a,u) in enumerate(zip(fv,fu)):
        V.append((a[0],a[1],a[2])); U.append((u[0],u[1],u[2]))
        if (sizes is None and a[3]!=a[0] and a[3]!=a[2]) or (sizes is not None and sizes[i]==4): V.append((a[0],a[2],a[3])); U.append((u[0],u[2],u[3]))
    return np.array(V),np.array(U)
def fit(P,p):
    m,a=rd(p); ref=a['refs'].reshape(-1,3).astype(int); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3)
    sc=np.array([abs(P[x][k]-P[y][k])/d for k,(x,y,d) in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
    X=(P[ref]*w[...,None]).sum(1)+o*sc; WW=np.einsum('ijk,ij->ik',W[ref],np.abs(w)); WW/=np.maximum(WW.sum(1,keepdims=True),1e-9)
    f,u=tri(a['faceVerts'],a['faceUVs'],a.get('faceSizes')); return m,X,WW,f,u,a['uvs'].reshape(-1,2).astype(float),set(a['deleteVerts'].tolist()) if 'deleteVerts' in a else set()
def img(n): return Image.open(R+'/textures/'+n)
ATL=1024
CELL={'outfit':(0,0,640,640),'head':(640,0,384,384),'skin':(640,384,384,256),'hair':(0,640,384,384),'shoes':(384,640,224,224),'cloth':(608,640,416,384),'eye':(384,864,80,80),'brow':(464,864,144,72)}
class Man:
    def __init__(s): s.P=[];s.N=0;s.W=[];s.F=[];s.UV=[];s.C=[];s.K=[];s.at=Image.new('RGBA',(ATL,ATL),(90,70,60,255))
    def add(s,X,WW,F,uvc,col,cloth):   # uvc: per-corner uv in atlas pixels /ATL
        key={}; P=[];w=[];c=[];k=[];uv=[];nf=[]
        for f,u in zip(F,uvc):
            t=[]
            for i in range(3):
                q=(int(f[i]),round(float(u[i][0]),5),round(float(u[i][1]),5))
                if q not in key: key[q]=len(P); P.append(X[f[i]]); w.append(WW[f[i]]); c.append(col[f[i]]); k.append(cloth[f[i]]); uv.append(u[i])
                t.append(key[q])
            nf.append(t)
        s.F.append(np.array(nf)+s.N); s.N+=len(P); s.P+=P; s.W+=w; s.C+=c; s.K+=k; s.UV+=uv
    def put(s,cell,im,uvs,F,U,pad=.004,alpha=False,tint=None):
        """crop the picture to what the faces use, paste it in its cell, return corner uvs"""
        x,y,w,h=CELL[cell]; q=uvs[U]; lo=np.maximum(q.reshape(-1,2).min(0)-pad,0); hi=np.minimum(q.reshape(-1,2).max(0)+pad,1)
        im=im.convert('RGBA'); Wd,Ht=im.size; box=(int(lo[0]*Wd),int((1-hi[1])*Ht),max(int(hi[0]*Wd),int(lo[0]*Wd)+2),max(int((1-lo[1])*Ht),int((1-hi[1])*Ht)+2)); im=im.crop(box)
        if alpha:                                       # bleed the colour under the transparent parts
            a=im.getchannel('A'); bg=im.convert('RGB'); m=Image.new('RGB',im.size); m.paste(bg,(0,0),a.point(lambda v:255 if v>60 else 0)); bl=np.array(m.filter(ImageFilter.GaussianBlur(14)),float); al=np.array(a.point(lambda v:255 if v>60 else 0).filter(ImageFilter.GaussianBlur(14)),float)[...,None]/255+1e-3
            r=np.clip(bl/al,0,255); aa=np.array(a,float)[...,None]/255; r=r*(1-aa)+np.array(bg,float)*aa; im=Image.merge('RGBA',(*Image.fromarray(r.astype('u1')).split(),a))
        else: im.putalpha(255)
        im=im.resize((w,h),Image.LANCZOS)
        if tint is not None: r=np.array(im,float); r[...,:3]=np.clip(r[...,:3]*np.array(tint),0,255); im=Image.fromarray(r.astype('u1'))
        s.at.paste(im,(x,y)); e=1.5
        g=(q-lo)/(hi-lo); return np.stack([(x+e+g[...,0]*(w-2*e))/ATL,(y+e+(1-g[...,1])*(h-2*e))/ATL],-1)
def cat(kind,i): return next(x for x in CAT[kind] if x['id']==i)
def skin_tex(spec):
    out=None
    for n,w in spec.items(): a=np.array(img(f'skin_{n}.jpg').convert('RGB'),float); out=a*w if out is None else out+np.array(Image.fromarray(a.astype('u1')).resize((out.shape[1],out.shape[0])),float)*w
    return Image.fromarray(np.clip(out,0,255).astype('u1'))
def plaid(kind):
    im=Image.new('RGB',(416,384),{'red':(120,28,34),'blue':(36,58,110),'green':(24,84,66),'batik':(142,40,72),'white':(214,206,190)}[kind]); d=ImageDraw.Draw(im,'RGBA')
    if kind=='batik':
        for y in range(0,384,48):
            for x in range(0,416,52):
                o=26 if (y//48)%2 else 0; c=(240,190,90,150)
                for a in range(8): t=a*math.pi/4; d.ellipse((x+o+math.cos(t)*12-5,y+22+math.sin(t)*12-5,x+o+math.cos(t)*12+5,y+22+math.sin(t)*12+5),outline=c,width=2)
                d.ellipse((x+o-5,y+17,x+o+5,y+27),fill=c)
        for y,h in((330,8),(344,30),(378,6)): d.rectangle((0,y,416,y+h),fill=(236,178,70,210))
    else:
        for x in range(0,416,52): d.rectangle((x,0,x+20,384),fill=(10,20,60,90)); d.rectangle((x+34,0,x+37,384),fill=(255,240,210,150)); d.rectangle((x+8,0,x+10,384),fill=(255,200,90,110))
        for y in range(0,384,52): d.rectangle((0,y,416,y+20),fill=(10,20,60,90)); d.rectangle((0,y+34,416,y+37),fill=(255,240,210,150))
    n=np.random.default_rng(3).normal(0,7,(384,416,1)); return Image.fromarray(np.clip(np.array(im,float)+n,0,255).astype('u1'))
def sarong(P,J,top,bottom,flare,X0):
    """A real tube of cloth around hips and legs, with folds. X0: every vertex that must stay inside."""
    n=36; rings=17; X=[];WW=[];K=[];uv=[]
    cx=J['hips'][0]; per=[]
    for r in range(rings+1):
        t=r/rings; y=top+(bottom-top)*t; band=X0[np.abs(X0[:,1]-y)<.55]; cz=(band[:,2].max()+band[:,2].min())/2 if len(band) else J['hips'][2]
        per.append((y,cz,band))
    rad=np.zeros((rings+1,n))
    for r,(y,cz,b) in enumerate(per):
        for i in range(n):
            a=i/n*2*math.pi; d=np.array([math.sin(a),math.cos(a)]); q=(b[:,[0,2]]-[cx,cz])@d if len(b) else np.array([1.]); rad[r,i]=max(q.max(),.7)+.1
    for r in range(1,rings+1): rad[r]=np.maximum(rad[r],rad[r-1]*(.985 if r<rings*.55 else .97))
    rad=(rad+np.roll(rad,1,1)+np.roll(rad,-1,1))/3; cz=np.array([p[1] for p in per]); cz=np.convolve(np.pad(cz,2,'edge'),np.ones(5)/5,'valid')
    for r in range(rings+1):
        t=r/rings; y=per[r][0]
        for i in range(n+1):
            a=i/n*2*math.pi; fold=(math.sin(a*7+1)*.10+math.sin(a*11+t*2)*.06)*min(1,t*1.6)*flare; front=math.exp(-((a-.35)/.18)**2)*.16+math.exp(-((a+.05-2*math.pi)/.14)**2)*.1
            q=rad[r,i%n]*(1+.05*t*flare)+fold+front*(1 if t<.95 else .7); x=cx+math.sin(a)*q; X.append((x,y-(.1*math.sin(a*3) if r==rings else 0),cz[r]+math.cos(a)*q)); uv.append((i/n*1.0,1-t))
            w=np.zeros(len(BONES)); hp=max(0,1-t*3.4); l=.5+.5*np.clip((x-cx)/1.1,-1,1); l=l*l*(3-2*l); kn=np.clip((t-.5)*2.6,0,1)*.62
            w[BONES.index('hips')]=hp
            for s,k in(('L',l),('R',1-l)): w[BONES.index('thigh'+s)]=(1-hp)*k*(1-kn); w[BONES.index('shin'+s)]=(1-hp)*k*kn
            WW.append(w); K.append(np.clip((t-.12)*1.1,0,1))
    F=[]
    for r in range(rings):
        for i in range(n): a=r*(n+1)+i; b=a+n+1; F+=[(a,b,a+1),(a+1,b,b+1)]
    return np.array(X),np.array(WW),np.array(F),np.array(uv),np.array(K)
def build(name,s):
    P=body(s['g'],s['age'],s['mus'],s['wei'],s['h'],s['eth'],{**face(s.get('seed',1),.75),**s.get('morph',{})}); J=joints(P); M=Man()
    floor=P[BM['joints'].get('ground',[0])].mean(0)[1] if 'ground' in BM['joints'] else P[:13380,1].min()
    G=P[:,1]; crown=P[:13380,1].max()
    skin=skin_tex(s['skin']); dele=set(); parts=[]
    out=cat('outfits',s['outfit']); m,X,WW,F,U,uv,d=fit(P,out['file']); dele|=d
    def cl(X,WW):   # how loose the cloth is: hems of shirts and trouser legs
        k=np.zeros(len(X)); hip=WW[:,[BONES.index('hips'),BONES.index('spine')]].sum(1); k+=hip*.35*np.clip((J['spine'][1]-X[:,1])/2,0,1)
        for q in 'LR': k+=WW[:,BONES.index('shin'+q)]*.4+WW[:,BONES.index('arm'+q)]*.22+WW[:,BONES.index('fore'+q)]*.18
        return np.clip(k,0,1)
    keep=np.ones(len(F),bool)
    if s.get('sarong'): keep=~(X[F][:,:,1].max(1)<J['hips'][1]-.3)
    F,U=F[keep],U[keep]
    im=img(out['material']['diffuse']).convert('RGB')
    if s.get('solid'):                                   # plain shirt in our colour, real denim below the belt
        a=np.array(img(out['material']['diffuse'].replace('.jpg','_solid.jpg')).convert('RGB').resize(im.size),float)*np.array(s['tint']); mk=Image.new('L',im.size); d=ImageDraw.Draw(mk); lw=WW[:,[BONES.index(b+q) for b in('thigh','shin','foot') for q in 'LR']].sum(1)
        par=list(range(int(np.max(np.array(U)))+1)); sw={}
        def root(a):
            while par[a]!=a: par[a]=par[par[a]]; a=par[a]
            return a
        for u in U:
            for q in u[1:]: par[root(u[0])]=root(q)
        for f,u in zip(F,U): r=root(u[0]); t=sw.setdefault(r,[0,0]); t[0]+=lw[f].mean(); t[1]+=1
        for f,u in zip(F,U):
            t=sw[root(u[0])]
            if t[0]/t[1]>.5: d.polygon([(uv[k][0]*im.width,(1-uv[k][1])*im.height) for k in u],fill=255,outline=255)
        k=(np.array(mk.filter(ImageFilter.MaxFilter(5)),float)/255)[...,None]; im=Image.fromarray(np.clip(a*(1-k)+np.array(im,float)*k*np.array(s.get('legs',(1,1,1))),0,255).astype('u1'))
    c=M.put('outfit',im,uv,F,U,tint=None if s.get('solid') else s.get('tint'))
    M.add(X,WW,F,c,np.ones((len(X),3)),cl(X,WW)); clothes=X
    if s.get('shoes'):
        q=cat('shoes',s['shoes']); m,X,WW,F,U,uv,d=fit(P,q['file']); dele|=d; c=M.put('shoes',img(q['material']['diffuse']),uv,F,U); M.add(X,WW,F,c,np.ones((len(X),3))*.9,np.zeros(len(X)))
    if s.get('sarong'): dele={v for v in dele if P[v][1]>J['shinL'][1]-.5} if not s.get('shoes') else dele
    # body
    F,U=tri(BA['faceVerts'],BA['faceUVs']); uv=BA['uvs'].reshape(-1,2).astype(float); D=np.zeros(len(P),bool); D[list(dele)]=True; k=~D[F].all(1); F,U=F[k],U[k]
    hd=W[:,BONES.index('head')]+W[:,BONES.index('neck')]; H=hd[F].mean(1)>.35; col=np.ones((len(P),3))
    fc=J['head']; nose=P[:13380][np.argmax(np.where(np.abs(P[:13380,0])<.1,P[:13380,2]*(np.abs(P[:13380,1]-fc[1]-.6)<1.2),-9))]
    if s.get('mask'):                                     # cloth over nose and mouth
        z=(P[:,1]<nose[1]+.12+.05*np.abs(P[:,0]))&(hd>.3)&(P[:,1]>J['neck'][1]+.05); col[z]=np.clip(np.array(s['mask'])/np.array([165,112,82]),0,1)
    if s.get('tache'):
        y=nose[1]-.27; d=np.abs(P[:,1]-(y-np.abs(P[:,0])*.13)); z=(d<.1)&(np.abs(P[:,0])<.36)&(P[:,2]>nose[2]-.62)&(hd>.3); col[z]=s['tache']
    if s.get('stub'):
        z=(P[:,1]<nose[1]-.15)&(P[:,2]>fc[2]+.1)&(hd>.4)&(P[:,1]>J['neck'][1]+.6); col[z]*=s['stub']
    # masks, moustaches and stubble go into the skin picture, so they stay sharp when the mesh is thinned
    ch=np.abs(col-1).max(1)>.001
    if ch.any():
        lay=Image.new('RGB',skin.size,(255,255,255)); d=ImageDraw.Draw(lay)
        for f,u in zip(F,U):
            if ch[f].sum()>=2: c3=col[f][ch[f]].mean(0); d.polygon([(uv[k][0]*skin.width,(1-uv[k][1])*skin.height) for k in u],fill=tuple(int(v*255) for v in c3),outline=tuple(int(v*255) for v in c3))
        lay=lay.filter(ImageFilter.GaussianBlur(3 if s.get('mask') else 6)); skin=Image.fromarray((np.array(skin,float)*np.array(lay,float)/255).astype('u1')); col[:]=1
    for cell,q in(('head',H),('skin',~H)):
        if q.sum(): M.add(P,W,F[q],M.put(cell,skin,uv,F[q],U[q],tint=s.get('tone')),col,np.zeros(len(P)))
    e=CAT['eyeMesh'].replace('high','low'); m,X,WW,F,U,uv,_=fit(P,e); M.add(X,WW,F,M.put('eye',img('eyes_darkbrown.png'),uv,F,U),np.ones((len(X),3)),np.zeros(len(X)))
    b=cat('eyebrows',s.get('brow','eyebrow001')); m,X,WW,F,U,uv,_=fit(P,b['file']); M.add(X,WW,F,M.put('brow',img(b['material']['diffuse']),uv,F,U,alpha=True,tint=(.3,.25,.22)),np.ones((len(X),3)),np.zeros(len(X)))
    if s.get('hair'):
        q=cat('hair',s['hair']); m,X,WW,F,U,uv,_=fit(P,q['file']); c=M.put('hair',img(q['material']['diffuse']),uv,F,U,alpha=True,tint=s.get('hairtint',(.3,.26,.25))); y=X[:,1]; loose=np.clip((J['head'][1]+.3-y)/2.5,0,.8); M.add(X,WW,F,c,np.ones((len(X),3)),loose)
    if s.get('hat'):
        q=cat('hats',s['hat']); m,X,WW,F,U,uv,_=fit(P,q['file']); c=M.put('shoes',img(q['material']['diffuse']) ,uv,F,U,tint=s.get('hattint')) if not s.get('shoes') else None
        if c is not None: M.add(X,WW,F,c,np.ones((len(X),3)),np.zeros(len(X)))
    if s.get('sarong'):
        lo=floor+s.get('hem',1.35); leg=np.concatenate([P[:13380][(P[:13380,1]<J['spine'][1])&(np.abs(P[:13380,0])<2.6)&(W[:13380][:,[BONES.index(b+q) for b in('hand','fore','fing') for q in 'LR']].sum(1)<.1)],clothes[(clothes[:,1]<J['spine'][1]+.6)&(clothes[:,1]>J['hips'][1]-.3)&(np.abs(clothes[:,0])<2.3)]])
        X,WW,F,uv,K=sarong(P,J,J['spine'][1]+s.get('waist',.35),lo,s.get('flare',1),leg); x,y,w,h=CELL['cloth']; M.at.paste(plaid(s['sarong']),(x,y)); c=np.stack([(x+2+uv[F][...,0]*(w-4))/ATL,(y+2+(1-uv[F][...,1])*(h-4))/ATL],-1)
        M.add(X,WW,F,c,np.ones((len(X),3)),K)
    # finish: metres, feet on the ground, normals, ambient shade
    PP=np.array(M.P); F=np.concatenate(M.F); low=PP[:,1].min(); PP=(PP-[J['hips'][0],low,J['hips'][2]])*.1; J={k:(v-[J['hips'][0],low,J['hips'][2]])*.1 for k,v in J.items()}
    N=np.zeros_like(PP); a,b,c=PP[F[:,0]],PP[F[:,1]],PP[F[:,2]]; fn=np.cross(b-a,c-a)
    _,inv=np.unique(np.round(PP,5),axis=0,return_inverse=True); inv=inv.ravel(); NN=np.zeros((inv.max()+1,3))
    for i in range(3): np.add.at(NN,inv[F[:,i]],fn)
    N=NN[inv]; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
    Wm=np.array(M.W); idx=np.argsort(-Wm,1)[:,:4]; ww=np.take_along_axis(Wm,idx,1); ww/=ww.sum(1,keepdims=True)
    write(f'{OUT}/{name}.glb',name,PP,N,np.array(M.UV),np.array(M.C),np.array(M.K),idx,ww,F,J,M.at); print(name,'verts',len(PP),'tris',len(F),'height %.2f'%PP[:,1].max())
def write(path,name,P,N,UV,C,K,idx,ww,F,J,at):
    B=bytearray(); V=[];A=[]
    def acc(a,ct,ty,tgt=None,mm=False):
        while len(B)%4: B.append(0)
        o=len(B); B.extend(a.tobytes()); v={'buffer':0,'byteOffset':o,'byteLength':a.nbytes}
        if tgt: v['target']=tgt
        V.append(v); q={'bufferView':len(V)-1,'componentType':ct,'count':len(a),'type':ty}
        if mm: q['min']=a.min(0).tolist();q['max']=a.max(0).tolist()
        A.append(q); return len(A)-1
    f=lambda a:np.asarray(a,'<f4')
    at_={'POSITION':acc(f(P),5126,'VEC3',34962,True),'NORMAL':acc(f(N),5126,'VEC3',34962),'TEXCOORD_0':acc(f(UV),5126,'VEC2',34962),'COLOR_0':acc(f(np.concatenate([np.clip(C,0,1),K[:,None]],1)),5126,'VEC4',34962),'JOINTS_0':acc(np.asarray(idx,'u1'),5121,'VEC4',34962),'WEIGHTS_0':acc(f(ww),5126,'VEC4',34962)}
    ind=acc(np.asarray(F.reshape(-1),'<u4'),5125,'SCALAR',34963)
    ib=np.tile(np.eye(4),(len(BONES),1,1)); 
    for i,b in enumerate(BONES): ib[i][3,:3]=-J[b]
    ibm=acc(f(ib.reshape(len(BONES),16)),5126,'MAT4')
    im=io.BytesIO(); at.save(im,'PNG'); im=im.getvalue()
    while len(B)%4: B.append(0)
    V.append({'buffer':0,'byteOffset':len(B),'byteLength':len(im)}); B.extend(im)
    nodes=[{'name':b,'translation':(J[b]-(J[PARENT[b]] if PARENT[b] else 0)).tolist(),'children':[i for i,c in enumerate(BONES) if PARENT[c]==b]} for b in BONES]
    for n in nodes:
        if not n['children']: del n['children']
    nodes.append({'name':name,'mesh':0,'skin':0})
    g={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0,len(nodes)-1]}],'nodes':nodes,'meshes':[{'primitives':[{'attributes':at_,'indices':ind,'material':0}]}],'skins':[{'joints':list(range(len(BONES))),'inverseBindMatrices':ibm,'skeleton':0}],
     'materials':[{'name':name,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.8},'alphaMode':'MASK','alphaCutoff':.45,'doubleSided':True}],'textures':[{'source':0}],'images':[{'bufferView':len(V)-1,'mimeType':'image/png'}],'accessors':A,'bufferViews':V,'buffers':[{'byteLength':len(B)}]}
    j=json.dumps(g).encode(); j+=b' '*(-len(j)%4); B.extend(b'\0'*(-len(B)%4))
    open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+bytes(B))
TONE={'maleyoung':(.92,.84,.76),'malemiddleage':(.9,.82,.74),'maleold':(.95,.9,.84),'femaleyoung':(1,.9,.8),'femalemiddleage':(.96,.88,.8)}
LK={'caucasian':.35,'african':.35,'asian':.3}
def sk(g,a,k): return {f'{a}_african_{g}':k,f'{a}_caucasian_{g}':1-k}
CAST={
 'thug1':dict(g='male',age=0,mus=.3,wei=-.1,h=0,eth=LK,skin=sk('male','young',.8),tone=TONE['maleyoung'],outfit='male_casualsuit02',shoes='shoes02',hair='short02',mask=(34,36,40),solid=1,tint=(.36,.37,.42),legs=(.55,.55,.6),seed=11),
 'thug2':dict(g='male',age=.1,mus=.75,wei=.25,h=.25,eth=LK,skin=sk('male','young',.8),tone=TONE['maleyoung'],outfit='male_casualsuit05',shoes='shoes04',hair='short02',stub=.72,brow='eyebrow006',seed=22),
 'thug3':dict(g='male',age=.3,mus=.4,wei=.1,h=-.1,eth=LK,skin=sk('male','middleage',.8),tone=TONE['malemiddleage'],outfit='male_worksuit01',shoes='shoes05',hair='short03',mask=(122,24,28),tint=(.5,.52,.42),seed=3),
 'boss':dict(g='male',age=.4,mus=.55,wei=.75,h=.35,eth=LK,skin=sk('male','middleage',.8),tone=TONE['malemiddleage'],outfit='male_casualsuit06',hair='short01',sarong='red',tache=(.16,.13,.12),brow='eyebrow009',solid=1,tint=(.98,.95,.86),seed=44),
 'uncle':dict(g='male',age=.7,mus=-.1,wei=.2,h=-.2,eth=LK,skin=sk('male','old',.8),tone=TONE['maleold'],outfit='male_casualsuit04',hair='short01',hairtint=(.95,.95,.98),sarong='blue',tache=(.75,.75,.75),solid=1,tint=(.95,.93,.88),seed=5),
 'man':dict(g='male',age=.15,mus=0,wei=0,h=0,eth=LK,skin=sk('male','middleage',.8),tone=TONE['malemiddleage'],outfit='male_casualsuit03',shoes='shoes01',hair='short04',stub=.85,seed=6),
 'woman':dict(g='female',age=0,mus=0,wei=-.1,h=0,eth=LK,skin=sk('female','young',.8),tone=TONE['femaleyoung'],outfit='female_casualsuit01',shoes='shoes02',hair='ponytail01',solid=1,tint=(.98,.66,.2),seed=7),
 'man2':dict(g='male',age=-.1,mus=.1,wei=-.2,h=.1,eth=LK,skin=sk('male','young',.8),tone=TONE['maleyoung'],outfit='male_casualsuit04',shoes='shoes05',hair='short03',solid=1,tint=(.30,.52,.42),legs=(.8,.75,.68),seed=21),
 'man3':dict(g='male',age=.35,mus=.1,wei=.45,h=0,eth=LK,skin=sk('male','middleage',.8),tone=TONE['malemiddleage'],outfit='male_casualsuit06',hair='short02',sarong='blue',tache=(.2,.17,.16),solid=1,tint=(.55,.66,.86),seed=33),
 'woman2':dict(g='female',age=.1,mus=0,wei=.1,h=.1,eth=LK,skin=sk('female','young',.8),tone=TONE['femaleyoung'],outfit='female_casualsuit02',hair='braid01',sarong='batik',hem=.7,flare=1.2,solid=1,tint=(.25,.58,.62),seed=27),
 'aunty':dict(g='female',age=.5,mus=0,wei=.5,h=-.2,eth=LK,skin=sk('female','middleage',.8),tone=TONE['femalemiddleage'],outfit='female_casualsuit02',hair='braid01',sarong='batik',hem=.7,flare=1.2,solid=1,tint=(.97,.93,.86),seed=8),
}
for n in (ONLY or CAST): build(n,CAST[n])
