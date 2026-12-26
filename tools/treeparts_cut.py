import bpy,sys,numpy as np,json
from collections import defaultdict
src,kind,out,tris=sys.argv[-4:]; tris=int(tris)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply()
me=o.data; img=[i for i in bpy.data.images if i.size[0]>0][0]; W,H=img.size; px=np.array(img.pixels[:],dtype=np.float32).reshape(H,W,-1)[...,:3]
n=len(me.vertices); P=np.empty(n*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3)[:,[0,2,1]]*[1,1,-1]
F=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',F); F=F.reshape(-1,3); uv=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,3,2)
C=np.mean([px[(np.clip(q[:,1],0,.9999)*H).astype(int),(np.clip(q[:,0],0,.9999)*W).astype(int)] for q in [uv.mean(1)]+[uv.mean(1)*.4+uv[:,i]*.6 for i in range(3)]],0)
key={};w=np.empty(n,int)
for i,p in enumerate(np.round(P,5)): w[i]=key.setdefault(tuple(p),len(key))
Q=np.zeros((len(key),3)); Q[w]=P; F=w[F]; M=Q[F].mean(1); r,g,b=C.T; print('col',np.percentile(g-r,[5,25,50,75,95]),np.percentile(M[:,1],[0,50,100]))
if kind=='bole': keep=(g<r*1.04)&(M[:,1]<.36)|(M[:,1]<.17)
else: keep=(M[:,1]>.6)&(M[:,1]<.785)&(r>g*1.12)&(np.hypot(M[:,0]-np.median(Q[(abs(Q[:,1]-.66)<.02)&(np.hypot(*(Q[:,[0,2]].T))<.12),0]),M[:,2])<.085)
F=F[keep];C=C[keep]
# connected pieces: keep the big ones
par=list(range(len(Q)))
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for a,b_,c in F: par[f(a)]=f(b_); par[f(b_)]=f(c)
lab=np.array([f(a) for a in F[:,0]]); u,c=np.unique(lab,return_counts=True); print('pieces',sorted(c)[::-1][:12]); good=u[c>=(c.max() if kind=='bole' else 25)]; k=np.isin(lab,good); F=F[k];C=C[k]
vs,F2=np.unique(F,return_inverse=True); F2=F2.reshape(-1,3); V=Q[vs]; vc=np.zeros((len(vs),3));cn=np.zeros(len(vs))
for i in range(3): np.add.at(vc,F2[:,i],C); np.add.at(cn,F2[:,i],1)
vc/=cn[:,None]
m=bpy.data.meshes.new('q'); m.from_pydata(V.tolist(),[],F2.tolist()); q=bpy.data.objects.new('q',m); bpy.context.collection.objects.link(q); bpy.context.view_layer.objects.active=q
if kind=='bole': s=q.modifiers.new('s','SMOOTH'); s.iterations=2; bpy.ops.object.modifier_apply(modifier='s')
d=q.modifiers.new('d','DECIMATE'); d.ratio=min(1,tris/len(F2)); bpy.ops.object.modifier_apply(modifier='d')
m=q.data; m.calc_loop_triangles(); p=np.array([v.co[:] for v in m.vertices]); nn=np.array([v.normal[:] for v in m.vertices]); t=np.array([x.vertices[:] for x in m.loop_triangles])
cc=np.array([vc[np.argmin(((V-x)**2).sum(1))] for x in p]); print(kind,len(p),len(t),p.min(0),p.max(0),cc.mean(0)); np.savez(out,p=p,n=nn,t=t,c=cc)
