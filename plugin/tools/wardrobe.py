# SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the wardrobe files: hair, clothes and shoes out of pixiv's CC0 VRM samples, fitted to both base bodies, and a few accessories made here.
#   python3 wardrobe.py <folder with the .vrm files> <output folder>, then pack.py     (needs numpy, scipy and Pillow)
# All bodies share one texture layout, so a point of one body is found on another by its place in the texture; clothes follow the skin below them.
import sys,os,io,re,json,struct,base64,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.spatial import cKDTree
from prep import load,acc
SRC,OUT=sys.argv[1],sys.argv[2];FL=np.array([-1,1,-1],'f4');os.makedirs(OUT,exist_ok=True)
class Part:
    """a piece of mesh: P N UV, bone names, J W, triangles"""
    def __init__(s,**k):s.__dict__.update(k)
    def take(s,tri):
        u,inv=np.unique(tri,return_inverse=True);return Part(P=s.P[u].copy(),N=s.N[u].copy(),UV=s.UV[u].copy(),J=s.J[u].copy(),W=s.W[u].copy(),I=inv.reshape(-1,3),names=s.names)
def model(f):
    j,B=load(f'{SRC}/{f}.vrm');N=j['nodes'];par={c:i for i,n in enumerate(N) for c in n.get('children',[])};W={}
    def world(i):
        if i not in W:W[i]=np.array(N[i].get('translation',[0,0,0]),'f8')+(world(par[i]) if i in par else 0)
        return W[i]
    js=j['skins'][0]['joints'];names=[N[i]['name'] for i in js];M={'bones':{N[i]['name']:(world(i)*FL,N[par[i]]['name'] if i in par else None) for i in js},'parts':{},'tex':{}}
    for m in j['meshes']:
        for q,p in enumerate(m['primitives']):
            mt=j['materials'][p['material']];n=mt['name'];key=next((k for r,k in [('EyeIris','iris'),('EyeHighlight','shine'),('HairBack','cap'),('HAIR_02','hair2'),('HAIR_03','hair3'),('HAIR','hair'),('_Face_','face'),('Body','skin'),('Tops','top'),('Bottoms','bottom'),('Shoes','shoes'),('Neck','neck')] if r in n),None)
            if not key:continue
            A=p['attributes'];g=Part(P=(acc(j,B,A['POSITION'])*FL).astype('f4'),N=(acc(j,B,A['NORMAL'])*FL).astype('f4'),UV=acc(j,B,A['TEXCOORD_0']).astype('f4'),J=acc(j,B,A['JOINTS_0']).astype('i4'),W=acc(j,B,A['WEIGHTS_0']).astype('f4'),names=names,I=None);g=g.take(acc(j,B,p['indices']).reshape(-1,3).astype('i8'));g.q=q;M['parts'].setdefault(key,[]).append(g)
            if key not in M['tex']:
                im=j['images'][j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']];v=j['bufferViews'][im['bufferView']];M['tex'][key]=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGBA');M['tex'][key+'_k']=mt['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1,1])[:3]
    return M
def join(L):
    o=0;I=[]
    for p in L:I.append(p.I+o);o+=len(p.P)
    return Part(P=np.concatenate([p.P for p in L]),N=np.concatenate([p.N for p in L]),UV=np.concatenate([p.UV for p in L]),J=np.concatenate([p.J for p in L]),W=np.concatenate([p.W for p in L]),I=np.concatenate(I),names=L[0].names)
S={k:model(v) for k,v in dict(F='HairSample_Female',M='HairSample_Male',shibu='Sendagaya_Shibu',shino='Sendagaya_Shino',dark='Darkness_Shibu',rubin='Victoria_Rubin',vita='Vita',fumi='Sakurada_Fumiriya').items()}
SKIN={k:join(m['parts']['skin']) for k,m in S.items()};BASE={'f':'F','m':'M'}

# ---------- where a point of one body is on another ----------
def uvmap(a,b,off=False):
    """for every vertex of skin a: its place on skin b"""
    A,B=SKIN[a],SKIN[b];d,i=cKDTree(B.UV).query(A.UV);Q=B.P[i].copy();todo=np.where(d>1e-4)[0];T=B.UV[B.I];lo=T.min(1);hi=T.max(1)
    for v in todo:
        u=A.UV[v];c=np.where((lo<=u+1e-4).all(1)&(hi>=u-1e-4).all(1))[0]
        if not len(c):continue
        t=T[c];e1=t[:,1]-t[:,0];e2=t[:,2]-t[:,0];w=u-t[:,0];D=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];D[np.abs(D)<1e-12]=1e-12;x=(w[:,0]*e2[:,1]-w[:,1]*e2[:,0])/D;y=(e1[:,0]*w[:,1]-e1[:,1]*w[:,0])/D;m=np.minimum(np.minimum(x,y),1-x-y);k=m.argmax()
        if m[k]>-.05:q=B.P[B.I[c[k]]];Q[v]=q[0]*(1-x[k]-y[k])+q[1]*x[k]+q[2]*y[k]
    return Q-A.P
MAP={}
def follow(a,b,P,k=24):
    """move points of model a the way the skin next to them moves from a to b"""
    if a==b:return P.copy()
    if (a,b) not in MAP:MAP[a,b]=(cKDTree(SKIN[a].P),uvmap(a,b))
    t,D=MAP[a,b];d,i=t.query(P,k);w=np.exp(-(d-d[:,:1])/(.008+.5*d[:,:1]));w/=w.sum(1,keepdims=True);return (P+(D[i]*w[...,None]).sum(1)).astype('f4')
def rigid(a,b,P,bone,other=None):
    """shoes: placed at the ankle, sized by the foot"""
    o=S[a]['bones'];t=S[b]['bones'];Q=P.copy()
    for s in 'LR':
        A,B=o[f'J_Bip_{s}_Foot'][0],t[f'J_Bip_{s}_Foot'][0];fa,fb=[np.ptp(SKIN[x].P[(SKIN[x].P[:,1]<.07)&(SKIN[x].P[:,0]*(1 if A[0]>0 else -1)>0)][:,2]) for x in (a,b)];m=P[:,0]*A[0]>0;k=fb/fa if a[0]!=b[0] and (a in 'M fumi')!=(b in 'M fumi') else 1;Q[m]=(P[m]-A)*k+B
    return Q.astype('f4')
# ---------- cutting ----------
def cut(p,f,keep=1):
    """keep the side of a part where f(vertices) > 0; triangles on the line are cut"""
    v=f(p)*keep;P,N,UV,J,W=[list(x) for x in (p.P,p.N,p.UV,p.J,p.W)];new={};T=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new:
            t=v[a]/(v[a]-v[b]);new[k]=len(P);P.append(p.P[a]*(1-t)+p.P[b]*t);n=p.N[a]*(1-t)+p.N[b]*t;N.append(n/np.linalg.norm(n));UV.append(p.UV[a]*(1-t)+p.UV[b]*t);w={}
            for q,s in ((a,1-t),(b,t)):
                for jj,ww in zip(p.J[q],p.W[q]):w[jj]=w.get(jj,0)+ww*s
            w=sorted(w.items(),key=lambda x:-x[1])[:4]+[(0,0)]*4;w=w[:4];s=sum(x[1] for x in w);J.append(np.array([x[0] for x in w]));W.append(np.array([x[1]/s for x in w]))
        return new[k]
    for t in p.I:
        o=[]
        for a,b in zip(t,np.roll(t,-1)):
            if v[a]>=0:o.append(a)
            if (v[a]>=0)!=(v[b]>=0):o.append(mid(a,b))
        for k in range(1,len(o)-1):T.append((o[0],o[k],o[k+1]))
    return Part(P=np.array(P,'f4'),N=np.array(N,'f4'),UV=np.array(UV,'f4'),J=np.array(J),W=np.array(W,'f4'),I=None,names=p.names).take(np.array(T))
def arm(p,b,t):
    """> 0 up to a share t of the upper arm (1 = elbow, 2 = wrist)"""
    B=S[b]['bones'];a,e,h=[B[f'J_Bip_L_{n}'][0][0] for n in('UpperArm','LowerArm','Hand')];x=a+(e-a)*t if t<=1 else e+(h-e)*(t-1);return x-np.abs(p.P[:,0])
def leg(p,b,t):
    """> 0 down to a share t of the thigh (1 = knee, 2 = ankle)"""
    B=S[b]['bones'];a,e,h=[B[f'J_Bip_L_{n}'][0][1] for n in('UpperLeg','LowerLeg','Foot')];return p.P[:,1]-(a+(e-a)*t if t<=1 else e+(h-e)*(t-1))
def bones(p,a):
    """names of the bones a part uses"""
    return {p.names[j] for j in np.unique(p.J[p.W>0])}
# ---------- files ----------
def glb(path,parts,bone,extras=None):
    """parts: {name: Part}; bone: {name: (position, parent)} for the bones the bodies do not have"""
    out=bytearray();V=[];A=[];nodes=[];names=[];meshes=[]
    def put(a,typ,ct,norm=False):
        while len(out)%4:out.append(0)
        V.append({'buffer':0,'byteOffset':len(out),'byteLength':a.nbytes});out.extend(a.tobytes());A.append({'bufferView':len(V)-1,'componentType':ct,'count':len(a),'type':typ,**({'normalized':True} if norm else {}),**({'min':a.min(0).tolist(),'max':a.max(0).tolist()} if typ=='VEC3' and ct==5126 else {})});return len(A)-1
    used=set()
    for p in parts.values():used|=bones(p,None)
    ext=[]
    def need(n):
        if n in bone and n not in ext:
            if bone[n][1]:need(bone[n][1])
            ext.append(n)
    for n in sorted(used):need(n)
    names=ext+sorted(n for n in used if n not in bone)   # own bones first (with place and parent), then the names of body bones
    for n in names:nodes.append({'name':n,**({'translation':[round(float(x),5) for x in bone[n][0]],'extras':{'up':bone[n][1]}} if n in bone else {})})
    for n,p in parts.items():
        ix=np.array([names.index(x) if x in names else 0 for x in p.names]);J=ix[p.J];W=p.W.copy();J[W<=0]=0;w8=np.floor(W*255+.5).astype('i4');w8[np.arange(len(W)),W.argmax(1)]+=255-w8.sum(1);nn=np.zeros((len(p.P),4),'i1');nn[:,:3]=np.round(p.N/np.maximum(np.linalg.norm(p.N,axis=1,keepdims=True),1e-6)*127)
        assert len(names)<256 and len(p.P)<65536;meshes.append({'name':n,'primitives':[{'attributes':{'POSITION':put(p.P.astype('<f4'),'VEC3',5126),'NORMAL':put(nn,'VEC4',5120,True),'TEXCOORD_0':put(p.UV.astype('<f4'),'VEC2',5126),'JOINTS_0':put(J.astype('u1'),'VEC4',5121),'WEIGHTS_0':put(w8.astype('u1'),'VEC4',5121,True)},'indices':put(p.I.astype('<u2').reshape(-1,1),'SCALAR',5123)}]})
    g={'asset':{'version':'2.0','generator':'Character Creator wardrobe.py'},'nodes':nodes,'meshes':meshes,'accessors':A,'bufferViews':V,'buffers':[{'byteLength':len(out)}],'extras':extras or {}}
    while len(out)%4:out.append(0)
    js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(out))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(out),0x004E4942)+out)
def pic(im,name,size,q=90):
    if im.mode=='RGBA' and np.asarray(im)[...,3].min()>250:im=im.convert('RGB')
    if im.width>size:im=im.resize((size,size*im.height//im.width),Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp',quality=q,method=6,exact=True)
# ---------- skin that a garment hides ----------
def hide(p,b,far,tex=None):
    """bits: the skin triangles of body b that lie under a part, except next to its openings"""
    K=SKIN[BASE[b]];T=p.P[p.I].astype('f8')
    if tex is not None:   # see-through cloth hides nothing
        al=np.asarray(tex)[...,3];c=p.UV[p.I].mean(1)%1;T=T[al[(c[:,1]*(al.shape[0]-1)).astype(int),(c[:,0]*(al.shape[1]-1)).astype(int)]>200]
    a=T[:,0];e1=T[:,1]-a;e2=T[:,2]-a;cov=np.zeros(len(K.P),bool);mn=T.min((0,1))-far;mx=T.max((0,1))+far
    for v in np.where((K.P>=mn).all(1)&(K.P<=mx).all(1))[0]:
        o=K.P[v].astype('f8');d=K.N[v].astype('f8');near=np.abs(T.mean(1)-o).max(1)<far+.08;E1,E2,A0=e1[near],e2[near],a[near];h=np.cross(d,E2);det=(E1*h).sum(1);ok=np.abs(det)>1e-12;f=1/np.where(ok,det,1);s=o-A0;u=f*(s*h).sum(1);q=np.cross(s,E1);w=f*(q@d);t=f*(E2*q).sum(1);cov[v]=(ok&(u>=-.001)&(w>=-.001)&(u+w<=1.001)&(t>-.012)&(t<far)).any()
    _,weld=np.unique(np.round(K.P,4),axis=0,return_inverse=True);weld=weld.ravel();bad=np.zeros(weld.max()+1,bool);bad[weld[~cov]]=True
    for _ in range(1):   # one ring of skin stays along the edges
        t=bad[weld[K.I]].any(1);bad[weld[K.I[t]].ravel()]=True
    H=~bad[weld[K.I]].any(1);return base64.b64encode(np.packbits(H,bitorder='little').tobytes()).decode(),int(H.sum())
# ---------- hair ----------
def hairfit(a,b):
    """size and place of head a on head b: per axis, from the upper half of the face mesh"""
    A,B=join(S[a]['parts']['face']),join(S[b]['parts']['face']);d,i=cKDTree(B.UV).query(A.UV);m=(d<1e-4)&(A.P[:,1]>np.median(A.P[:,1]));r=[]
    for k in range(3):
        x,y=A.P[m,k],B.P[i[m],k]
        if k==0:s=(x*y).sum()/(x*x).sum();o=0
        else:s,o=np.polyfit(x,y,1)
        r.append((float(s),float(o)))
    return r
def fit(P,r):return np.stack([P[:,k]*r[k][0]+r[k][1] for k in range(3)],1).astype('f4')
HEAD='J_Bip_C_Head';CAT={}
def hair(id,src,roles,skip=()):
    m=S[src];h0=m['bones'][HEAD][0];fr={};bk={}
    for key,role in roles.items():
        for p in m['parts'].get(key,[]):
            if (key,p.q) in skip:continue
            c=p.P-h0;low=c[c[:,1]<np.percentile(c[:,1],60)];a=np.degrees(np.arctan2(np.abs(low[:,0]).mean(),low[:,2].mean()));front=a<78 and key!='cap'
            (fr if front else bk).setdefault(role,[]).append(p)
    return fr,bk
def rename(p,id,m):
    """hair bones get short names of their own"""
    p=Part(**p.__dict__);p.names=[re.sub('^HairJoint.*',lambda x:HN[id].setdefault(x.group(0),f'Hair_{id}_{len(HN[id])+1:02d}'),n) for n in p.names];return p
HN={}
def write_hair(id,src,half,parts):
    m=S[src];key=id+('F' if half=='front' else 'B');HN.setdefault(key,{});P={k:rename(join(L),key,m) for k,L in parts.items()}
    if not P:return False
    r={b:[[round(x,5) for x in v] for v in hairfit(src,B)] if src!=B else [[1,0]]*3 for b,B in BASE.items()};bone={}   # one file: the size and place for each head are in its extras
    for o,n in HN[key].items():
        pos,up=m['bones'][o];bone[n]=(pos,HN[key].get(up,up))
    glb(f'{OUT}/{id}-{half}.glb',P,bone,{'fit':r})
    return True
def lin(k):return '#'+''.join('%02x'%round(255*(12.92*x if x<.0031308 else 1.055*x**(1/2.4)-.055)) for x in k)
def level(im):
    # even out the light from root to tip, so that a colour looks the same along the hair; a soft shine near the top
    a=np.asarray(im.convert('RGB')).astype('f4');g=a.mean(2);r=np.convolve(np.pad(g.mean(1),20,'edge'),np.ones(41)/41,'valid');g=g/np.maximum(r,20)[:,None]**.9*200**.9/200*215;y=np.linspace(0,1,len(g));g=(g-g.mean())*1.25+g.mean();g*=(1+.16*np.exp(-((y-.30)/.07)**2)-.12*np.clip((y-.6)/.4,0,1)-.10*np.clip((.12-y)/.12,0,1))[:,None];return Image.fromarray(np.repeat(g.clip(0,255).astype('u1')[...,None],3,2))
HAIRS={'bob':('F',{'hair':'hair'},{('hair',q) for q in list(range(6))+list(range(50,66))}),'shibu':('shibu',{'hair':'hair','cap':'cap','hair2':'hairAcc'},()),'shino':('shino',{'hair':'hair','cap':'cap','hair2':'hairAcc'},()),'rubin':('rubin',{'hair':'hair','hair2':'hairB','cap':'cap','hair3':'hairAcc'},()),'vita':('vita',{'hair':'hair','hair2':'hair2','cap':'cap','hair3':'hairAcc'},()),'messy':('M',{'hair':'hair'},()),'fumi':('fumi',{'hair':'hair','hair2':'hair2','cap':'cap'},())}
for id,(src,roles,skip) in HAIRS.items():
    fr,bk=hair(id,src,roles,skip);a=write_hair(id,src,'front',fr);b=write_hair(id,src,'back',bk);T={}
    for key,role in roles.items():
        nm=f'{id}-{role}' if role!='cap' else 'cap-fumi' if id=='fumi' else 'cap';pic(level(S[src]['tex'][key]) if id not in('bob','messy') and role in('hair','hairB','hair2') else S[src]['tex'][key],nm,512);T[role]=[nm,lin(S[src]['tex'][key+'_k'])]
    CAT[id]={'tex':T,'front':sorted(fr),'back':sorted(bk)}
HN['x']={}
for id,rng,key in (('twin',range(50,66),'hair'),('cat',range(6),'hair')):
    parts={'hair':[p for p in S['F']['parts']['hair'] if p.q in rng]}
    if id=='cat':parts={'earsOut':parts['hair'],'ears':S['F']['parts']['hair2']}
    write_hair(id,'F','back',parts)
pic(S['F']['tex']['hair2'],'cat-ears',256)
# ---------- eyes ----------
for k in ('shibu','shino','dark','rubin','vita','fumi','M','F'):pic(S[k]['tex']['iris'],'iris-'+k,512,92)
# ---------- clothes ----------
def garment(id,src,parts,far=.05,tex=None,shoe=False,own=None):
    """parts: {name: Part} on model src. Writes one file per body"""
    for b,B in BASE.items():
        s=src[b] if isinstance(src,dict) else src;ps=parts[b] if isinstance(src,dict) else parts;mv=(lambda P:rigid(s,B,P,None)) if shoe else (lambda P:follow(s,B,P));Q={};H=0;hs=None
        for n,p in ps.items():Q[n]=Part(**{**p.__dict__,'P':mv(p.P)})
        bone={n:(mv(np.array([v[0]],'f4'))[0],v[1]) for n,v in S[s]['bones'].items() if n not in S['F']['bones'] or re.search('Skirt|Sleeve|Hood',n)}
        hs,H=hide(join(list(Q.values())),b,far,tex)
        if shoe and tex is None:   # closed shoes: the whole foot below their edge goes
            K=SKIN[B];p=join(list(Q.values()));lim=[p.P[(p.P[:,0]*s_>0)&(p.P[:,2]<np.median(p.P[:,2]))][:,1].max()-.012 for s_ in(1,-1)];y=np.minimum(*lim) if id!='loafers' else .045;t=(K.P[K.I][:,:,1]<y).all(1);bits=np.unpackbits(np.frombuffer(base64.b64decode(hs),'u1'),bitorder='little')[:len(t)]|t;hs=base64.b64encode(np.packbits(bits,bitorder='little').tobytes()).decode();H=int(bits.sum())
        glb(f'{OUT}/{id}.{b}.glb',Q,bone,{'hide':hs});print(id,b,{n:len(q.P) for n,q in Q.items()},'hides',H)
one=lambda m,k:join(S[m]['parts'][k])
D=one('F','top');up=lambda p:p.UV[:,1]<.5;half=lambda p,top:p.take(p.I[((p.UV[p.I][:,:,1].mean(1)<.505)|(np.abs(p.P[p.I][:,:,0]).min(1)>.3))==top])
BL,SK=half(D,True),half(D,False)
garment('blouse','F',{'top':BL},.06,S['F']['tex']['top']);garment('skirt','F',{'bottom':SK},.03,None)
short=cut(BL,lambda p:arm(p,'F',.55));garment('blouse-short','F',{'top':short},.06)
garment('blouse-rubin','F',{'top':BL},.02,S['rubin']['tex']['top']);garment('skirt-vita','F',{'bottom':SK},.0,S['vita']['tex']['top']);garment('blouse-vita','F',{'top':BL},.0,S['vita']['tex']['top'])
garment('uniform',{'f':'shibu','m':'fumi'},{'f':{'top':one('shibu','top')},'m':{'top':one('fumi','top')}},.05)
garment('pleated','shibu',{'bottom':one('shibu','bottom')},.02)
HD=one('M','top');garment('hoodie','M',{'top':HD},.08)
hood=np.array([n.startswith('J_Sec_C_Hood') or 'HoodString' in n for n in HD.names]);hw=(HD.W*hood[HD.J]).sum(1)
TR=one('M','bottom');garment('trousers','M',{'bottom':TR},.05)
garment('shorts','M',{'bottom':cut(TR,lambda p:leg(p,'M',.62))},.05);garment('capri','M',{'bottom':cut(TR,lambda p:leg(p,'M',1.35))},.05)
garment('boots','F',{'shoes':one('F','shoes')},.03,shoe=True);garment('sandals','dark',{'shoes':one('dark','shoes')},.0,S['dark']['tex']['shoes'],shoe=True)
garment('loafers',{'f':'shibu','m':'M'},{'f':{'shoes':one('shibu','shoes')},'m':{'shoes':one('M','shoes')}},.03,shoe=True)
garment('ribbon','shibu',{'neck':one('shibu','neck')},.0);garment('tie','fumi',{'neck':one('fumi','neck')},.0)
for n,m,k,z in [('dress','F','top',1536),('dress-dark','dark','top',1536),('dress-rubin','rubin','top',1536),('dress-vita','vita','top',1024),('uniform','shibu','top',1024),('hoodie','M','top',1024),('pleated','shibu','bottom',1024),('trousers','M','bottom',1024),('boots','F','shoes',512),('boots-rubin','rubin','shoes',512),('boots-vita','vita','shoes',512),('sandals','dark','shoes',512),('loafers','shibu','shoes',512),('ribbon','shibu','neck',256),('tie','fumi','neck',256)]:pic(S[m]['tex'][k],n,z)

# ---------- painted on the skin: socks, tights, gloves, fitted tops ----------
def seg_mask(b,f,size=2048):
    """where f(skin) > 0, drawn in the texture"""
    q=cut(SKIN[BASE[b]],f);m=Image.new('L',(size,size));d=ImageDraw.Draw(m)
    for t in q.UV[q.I]*size:d.polygon([tuple(x) for x in t],fill=255)
    return m
from scipy.ndimage import distance_transform_edt
COVER={}
def bleed(a,b):
    # outside the skin's own area every pixel repeats the nearest one inside, so that no seam shows
    if (b,len(a)) not in COVER:
        c=np.asarray(seg_mask(b,lambda p:np.ones(len(p.P)),len(a)).filter(ImageFilter.MinFilter(3)))>0;COVER[b,len(a)]=distance_transform_edt(~c,return_distances=False,return_indices=True)
    i=COVER[b,len(a)];return a[i[0],i[1]]
def layer(name,b,f,hem=.007,trim=True):
    """a cloth layer: light grey with the skin's own shading, its hem in the second colour"""
    m=seg_mask(b,f).filter(ImageFilter.MaxFilter(7));K=S['F']['tex']['skin'].convert('L').resize((2048,2048)).filter(ImageFilter.GaussianBlur(5));g=np.asarray(K).astype('f4');M0=np.asarray(m)>0
    g=np.clip((g/np.median(g[M0]))**1.25,.62,1.12)*222;rgb=np.stack([g,g,g*1.02],-1)
    if trim:h=np.asarray(seg_mask(b,lambda p:f(p)-hem).filter(ImageFilter.MaxFilter(3)))==0;h&=M0;rgb[h]=(g[h][:,None]/222)*np.array([70,120,210])
    im=bleed(np.dstack([rgb.clip(0,255).astype('u1'),np.asarray(m)]),b);Image.fromarray(im,'RGBA').resize((1024,1024),Image.LANCZOS).save(f'{OUT}/s-{name}.{b}.webp',quality=88,method=6,exact=True)
only=lambda *a:np.minimum.reduce(a);far=lambda p:.24-np.abs(p.P[:,0])   # the trunk and the legs, without the arms
for b,B in BASE.items():
    bo=S[B]['bones'];y=lambda n,d=0:bo[n][0][1]+d;knee,ank,hip,neck=y('J_Bip_L_LowerLeg'),y('J_Bip_L_Foot'),y('J_Bip_L_UpperLeg'),y('J_Bip_C_Neck');ax=bo['J_Bip_L_UpperArm'][0][0];wx=bo['J_Bip_L_Hand'][0][0];ex=bo['J_Bip_L_LowerArm'][0][0];waist=y('J_Bip_C_Spine');top=y('J_Bip_L_UpperArm')
    low=lambda t:(lambda p:only(t-p.P[:,1],far(p)))
    layer('ankle',b,low(ank+.05));layer('knee',b,low(knee-.05),.022);layer('thigh',b,low(hip-.17),.03);layer('tights',b,low(waist+.02))
    # skin-tight pieces: one plain cloth, no hem line, so that they join into a bodysuit
    layer('leggings',b,lambda p:only(waist+.03-p.P[:,1],p.P[:,1]-(ank+.035),far(p)),0,False);layer('suit',b,lambda p:only(p.P[:,1]-(hip-.03),(wx-.012)-np.abs(p.P[:,0]),neck+.045-p.P[:,1]),0,False)
    layer('comp',b,lambda p:only(p.P[:,1]-(hip-.01),(ax+(ex-ax)*.62)-np.abs(p.P[:,0]),neck+.022-p.P[:,1]),.006)
    layer('gloves',b,lambda p:np.abs(p.P[:,0])-(wx-.03));layer('longgloves',b,lambda p:np.abs(p.P[:,0])-(ex-.09),.012)
    layer('choker',b,lambda p:only(.0095-np.abs(p.P[:,1]-(neck+.028)+(p.P[:,2]-bo['J_Bip_C_Neck'][0][2])*.35),.1-np.abs(p.P[:,0])),0,False)
    layer('brief',b,lambda p:only(p.P[:,1]-(hip-.085),waist+.02-p.P[:,1],far(p)),0,False);layer('tuck',b,lambda p:only(p.P[:,1]-(hip-.01),waist+.10-p.P[:,1],far(p)),0,False);ey=bo[HEAD][0];layer('scalp',b,lambda p:only(p.P[:,1]-(ey[1]+.002-np.clip(-(p.P[:,2]-ey[2]),0,.05)*.55),ey[2]+.022-p.P[:,2],.11-np.abs(p.P[:,0])),0,False)
    scoop=lambda p,d:np.hypot(np.abs(p.P[:,0])/.085,(p.P[:,1]-(neck+.02))/d)-1   # a round neckline, deeper in front
    neckl=lambda p:np.where(p.P[:,2]>.0,scoop(p,.105),scoop(p,.075))
    layer('tank',b,lambda p:only(p.P[:,1]-(hip+.02),np.maximum((ax-.005)-np.abs(p.P[:,0])-np.clip(p.P[:,1]-(top-.02),0,.05)*.75,top-.062-p.P[:,1]),neckl(p)*.06,neck+.03-p.P[:,1]),.006)
    layer('roll',b,lambda p:only(p.P[:,1]-(hip+.02),(wx-.025)-np.abs(p.P[:,0]),neck+.045-p.P[:,1]),.008)
    layer('crop',b,lambda p:only(p.P[:,1]-(top-.185),np.maximum((ax-.012)-np.abs(p.P[:,0])-np.clip(p.P[:,1]-(top-.03),0,.05)*.9,top-.068-p.P[:,1]),neckl(p)*.06,neck+.03-p.P[:,1]),.008)
def diff(name,src,box,thr):
    """what a sample has painted over its skin, as a layer"""
    a=np.asarray(S[src]['tex']['skin'].convert('RGB')).astype('f4');n=np.asarray(S['F']['tex']['skin'].convert('RGB')).astype('f4');h=a.shape[0];yy,xx=np.mgrid[:h,:h]/h;r=a[...,0]-a[...,2];m=(thr(a)&box(xx,yy))
    m=Image.fromarray((m*255).astype('u1')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.2));Image.fromarray(bleed(np.dstack([a.astype('u1'),np.asarray(m)]),'f'),'RGBA').resize((1024,1024),Image.LANCZOS).save(f'{OUT}/s-{name}.webp',quality=88,method=6,exact=True)
legs=lambda x,y:((x<.24)|(x>.76))&(y>.49);feet=lambda x,y:(x>.24)&(x<.76)&(y>.585)&(y<.80)&~((np.abs(x-.5)>.18)&(y>.72))
diff('vita-legs','vita',lambda x,y:legs(x,y)|feet(x,y),lambda a:a[...,0]<a[...,2]*1.02);diff('vita','vita',lambda x,y:~(legs(x,y)|feet(x,y))&(y<.68),lambda a:a[...,0]<a[...,2]*1.02)
diff('lace','rubin',lambda x,y:(((x<.24)|(x>.76))&(y>.60))|feet(x,y),lambda a:(a[...,0]-a[...,2]<26))

# ---------- accessories made here: simple shapes on the head, shaded by a small ramp texture (left half: first colour, right half: second) ----------
def shape(rows,closed_u,closed_v,zone,cap=False):
    """a grid of points [v][u] as a smooth surface"""
    G=np.array(rows,'f8');nv,nu=G.shape[:2];du=(np.roll(G,-1,1)-np.roll(G,1,1)) if closed_u else np.gradient(G,axis=1);dv=(np.roll(G,-1,0)-np.roll(G,1,0)) if closed_v else np.gradient(G,axis=0);N=np.cross(du,dv);L=np.linalg.norm(N,axis=2,keepdims=True);c=G.mean((0,1));N=np.where(L>1e-12,N/np.maximum(L,1e-12),(G-c)/np.maximum(np.linalg.norm(G-c,axis=2,keepdims=True),1e-9));I=[]
    for v in range(nv if closed_v else nv-1):
        for u in range(nu if closed_u else nu-1):a,b_,c_,d=v*nu+u,v*nu+(u+1)%nu,((v+1)%nv)*nu+(u+1)%nu,((v+1)%nv)*nu+u;I+=[(a,b_,c_),(a,c_,d)]
    P=G.reshape(-1,3);N=N.reshape(-1,3);P0=P[np.array(I)];gn=np.cross(P0[:,1]-P0[:,0],P0[:,2]-P0[:,0]);I=np.array(I)
    return P,N,I,zone
def fin(L):
    """shapes -> one part on the head bone; triangles face the way their normals point"""
    P,N,U,I,o=[],[],[],[],0
    for p,n,i,z in L:
        g=np.cross(p[i[:,1]]-p[i[:,0]],p[i[:,2]]-p[i[:,0]]);s=(g*n[i].mean(1)).sum(1);i=np.where((s<0)[:,None],i[:,::-1],i);P.append(p);N.append(n);U.append(np.stack([np.full(len(p),.25+.5*z),.5-.46*n[:,1]-0*n[:,0]],1));I.append(i+o);o+=len(p)
    n=o;return Part(P=np.concatenate(P).astype('f4'),N=np.concatenate(N).astype('f4'),UV=np.concatenate(U).astype('f4'),J=np.zeros((n,4),'i4'),W=np.tile(np.array([1,0,0,0],'f4'),(n,1)),I=np.concatenate(I),names=[HEAD])
def tube(path,r,zone=0,closed=False,n=8):
    Q=np.array(path,'f8');r=np.broadcast_to(r,(len(Q),)) if not np.ndim(r) else np.array(r);T=(np.roll(Q,-1,0)-np.roll(Q,1,0)) if closed else np.gradient(Q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);up=np.array([0,1.,0]) if abs(T[:,1]).max()<.95 else np.array([0,0,1.]);
    if abs((T@up)).max()>.95:up=np.array([.3,.2,1.]);up/=np.linalg.norm(up)
    a=np.cross(T,up);a/=np.linalg.norm(a,axis=1,keepdims=True);b=np.cross(a,T);t=np.linspace(0,2*np.pi,n,False);G=[[Q[k]+r[k]*(np.cos(x)*a[k]+np.sin(x)*b[k]) for x in t] for k in range(len(Q))];p,nn,i,z=shape(G,True,closed,zone)
    k=np.repeat(np.arange(len(Q)),n);nn=p-Q[k];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
    if not closed:   # round ends
        for e,s in ((0,-1),(len(Q)-1,1)):
            c=len(p);p=np.vstack([p,Q[e]+T[e]*s*r[e]*.6]);nn=np.vstack([nn,T[e]*s]);i=np.vstack([i,[(e*n+x,e*n+(x+1)%n,c) for x in range(n)]])
    return p,nn,i,z
def ball(c,r,zone=0,nu=20,nv=12,f=None,t0=0,t1=np.pi):
    G=[[(np.array(c)+np.array(r)*np.array([np.sin(t)*np.cos(u),np.cos(t),np.sin(t)*np.sin(u)])) for u in np.linspace(0,2*np.pi,nu,False)] for t in np.linspace(t0+1e-3,t1-1e-3,nv)]
    if f:G=[[f(q) for q in w] for w in G]
    return shape(G,True,False,zone)
face=join(S['F']['parts']['face']).P;iris=join(S['F']['parts']['iris']).P;ey=iris[iris[:,0]>0];EX,EY=[(ey[:,k].min()+ey[:,k].max())/2 for k in(0,1)];ear=face[(np.abs(face[:,0])>.088)&(face[:,2]<.03)];EAR=np.abs(ear).mean(0);hairP=join([p for p in S['F']['parts']['hair'] if 6<=p.q<50 or p.q>65]).P;CR=hairP[:,1].max();H0=S['F']['bones'][HEAD][0];ALL=[hairP]
for q in ('shibu','shino','fumi','M'):
    r=hairfit(q,'F');ALL.append(fit(join(S[q]['parts']['hair']).P,r))
ALL=np.concatenate([p[p[:,1]>EAR[1]-.05] for p in ALL]);nose=face[np.abs(face[:,0])<.006][:,2].max()
print('head',EX,EY,EAR,CR,H0,nose,'hair at ears',np.abs(hairP[np.abs(hairP[:,1]-EAR[1])<.02,0]).max(),'hair z',hairP[hairP[:,1]>EAR[1]][:,2].min(),hairP[:,2].max())
def surfz(x,y):
    d=np.hypot(face[:,0]-x,face[:,1]-y);m=(face[:,2]>0);return face[m][np.argsort(d[m])[:4]][:,2].max()
def acc_item(id,L,lens=None):
    parts={'acc':fin(L)}
    if lens:parts['lens']=fin(lens)
    glb(f'{OUT}/{id}.glb',parts,{},{'fit':{b:[[round(x,5) for x in v] for v in hairfit('F',B)] if B!='F' else [[1,0]]*3 for b,B in BASE.items()}});print(id,len(parts['acc'].P))
def rim(kind,w,h,z,th):
    L=[];G=[];t=np.linspace(0,2*np.pi,40,False)
    for s in(1,-1):
        k=2.0 if kind=='round' else 4.2;x=np.sign(np.cos(t))*np.abs(np.cos(t))**(2/k)*w;yy=np.sign(np.sin(t))*np.abs(np.sin(t))**(2/k)*h
        if kind=='cat':k=2.6;x=np.sign(np.cos(t))*np.abs(np.cos(t))**(2/k)*w;yy=np.sign(np.sin(t))*np.abs(np.sin(t))**(2/k)*h;yy+=np.clip(x/w,-.2,1)*h*.38*(np.sin(t)>-.2)
        q=[(s*(EX+a),EY-.006+c,z-.30*max(0,EX+a-.03)-.0) for a,c in zip(x,yy)];L.append(tube(q,th,0,True));c=np.array(q).mean(0);G.append(shape([[c+(np.array(p)-c)*f for p in q] for f in(.02,.5,1)],True,False,0))
    b=EX-w;L.append(tube([(b*x_,EY+.0015+.0065*(1-x_*x_),z+.009*(1-x_*x_)**.6) for x_ in np.linspace(1,-1,15)],th*.95));return L,G
gz=max(surfz(.03,EY),surfz(.012,EY-.01),surfz(.05,EY-.02))+.010
for id,k,w,h,th in(('g-round','round',.0275,.0255,.0011),('g-square','square',.0285,.0205,.0017),('g-cat','cat',.029,.021,.0016),('g-sun','square',.0315,.0235,.0019)):acc_item(id,*rim(k,w,h,gz,th))
arc=lambda rx,ry,y0,z,a0,a1,n=30:[(rx*np.cos(t),y0+ry*np.sin(t),z) for t in np.linspace(a0,a1,n)]
hx=max(np.abs(hairP[np.abs(hairP[:,1]-EAR[1])<.03,0]).max(),.1)
hp=[tube(arc(hx+.012,CR-EAR[1]+.010,EAR[1],EAR[2]+.004,.05,np.pi-.05,36),.0062,0)]
for s in(1,-1):
    G=[[(s*(hx-.012+dx),EAR[1]+r*np.sin(t)*1.12,EAR[2]+.004+r*np.cos(t)) for t in np.linspace(0,2*np.pi,28,False)] for dx,r in((0,.001),(0,.026),(.002,.033),(.010,.035),(.016,.033),(.018,.028))];hp.append(shape(G,True,False,1))
    G=[[(s*(hx-.012+dx),EAR[1]+r*np.sin(t)*1.12,EAR[2]+.004+r*np.cos(t)) for t in np.linspace(0,2*np.pi,28,False)] for dx,r in((.014,.030),(.024,.029),(.029,.025),(.030,.012),(.030,.0005))];hp.append(shape(G,True,False,0))
acc_item('headphones',hp)
def bow(c,w,h,tilt):
    L=[];ca,sa=np.cos(tilt),np.sin(tilt)
    def put(q):x,y,z=q;return (c[0]+x*ca-y*sa,c[1]+x*sa+y*ca,c[2]+z)
    for s in(1,-1):
        G=[]
        for u in np.linspace(0,1,14):
            o=np.sin(np.pi*min(1,u*.62+.0))**.8;hh=h*(.16+.84*o);d=.016*np.sin(np.pi*u)**.7+.002;G.append([put((s*u*w,hh*np.cos(t)*(1+.12*u)+.004*np.sin(6*t)*u,d*np.sin(t)+.004)) for t in np.linspace(0,2*np.pi,20,False)])
        G.append([put((s*w*.985,0,.004))]*20);L.append(shape(G,True,False,0))
        T=[]
        for u in np.linspace(0,1,10):T.append([put((s*(.006+u*w*.62+k*(.35+.65*u)*.5),-u*h*2.1-abs(0)*.0+(-.010*(1-abs(k)/.014) if u==1 else 0),.004-.010*u+.003*np.sin(5*u+k*90))) for k in np.linspace(-.014,.014,7)])
        L.append(shape(T,False,False,0))
    L.append(ball(put((0,0,.007)),(.0105,.0135,.0105),1,16,10));return L
acc_item('bow',bow((.055,CR-.022,.012),.052,.026,-.45));acc_item('bow-back',bow((0,EAR[1]+.055,np.percentile(ALL[(np.abs(ALL[:,0])<.03)&(np.abs(ALL[:,1]-EAR[1]-.055)<.02)][:,2],3)-.004),.070,.034,0))
def beret(q):
    q=np.array(q);t=-.30;c=np.array([0,CR-.012,H0[2]]);d=q-c;return c+np.array([d[0]*np.cos(t)-d[1]*np.sin(t),d[0]*np.sin(t)+d[1]*np.cos(t),d[2]])+np.array([.018,.004,-.006])
R=[(0.001,.040),(.03,.039),(.07,.034),(.105,.022),(.122,.006),(.124,-.008),(.114,-.019),(.100,-.022)]
G=[[beret((r*np.cos(u)*(1+.02*np.sin(3*u+1)),CR-.012+h,H0[2]+.004+r*np.sin(u))) for u in np.linspace(0,2*np.pi,36,False)] for r,h in R];G2=[[beret((r*np.cos(u),CR-.012+h,H0[2]+.004+r*np.sin(u))) for u in np.linspace(0,2*np.pi,36,False)] for r,h in((.101,-.020),(.103,-.026),(.101,-.034),(.097,-.034))]
acc_item('beret',[shape(G,True,False,0),shape(G2,True,False,1),tube([beret((0,CR+.026,H0[2]+.004)),beret((.002,CR+.040,H0[2]+.003))],.0032,0)])
acc_item('halo',[tube([(.075*np.cos(t),CR+.055+.012*np.sin(t)*0,H0[2]+.075*np.sin(t)-.004) for t in np.linspace(0,2*np.pi,48,False)],.0052,0,True,12)])
def horn(s):
    P=[];r=[]
    for u in np.linspace(0,1,18):a=u*1.9;P.append((s*(.052+.040*np.sin(a)*.9),CR-.030+.078*u+.004,.022-.030*np.sin(a*.8)+.012*u));r.append(.0135*(1-u)**.75+.0007+.0008*np.sin(u*40))
    return tube(P,r,0,False,14)
acc_item('horns',[horn(1),horn(-1)])
def bunny(s):
    L=[]
    for k,(w,d,z,zo) in enumerate([(.0225,.010,0,0),(.0135,.0075,.0055,1)]):
        G=[]
        for u in np.linspace(0,1,22):
            q=u if k==0 else .1+.8*u;W=max(1e-4,np.sin(np.pi*min(.995,max(.012,u))**.8)**.72)*(1 if k else 1);c=np.array([s*(.034+.030*q+.018*q*q),CR-.030+.177*q,.004-.02*q*q]);G.append([c+np.array([w*W*np.cos(t),0,d*W*np.sin(t)+z]) for t in np.linspace(0,2*np.pi,18,False)])
        L.append(shape(G,True,False,zo))
    return L
acc_item('bunny',bunny(1)+bunny(-1))
def out(d,q=94,w=.09,both=True):
    # how far any hairstyle reaches from the middle of the head in a direction
    o=np.array([0,EAR[1],H0[2]+.012]);v=ALL-o;L=np.linalg.norm(v,axis=1);d=np.array(d)/np.linalg.norm(d);m=(v@d)/np.maximum(L,1e-9)>1-w**2/2;L=np.percentile(L[m],q);return o,d,min(L,out((-d[0],d[1],d[2]),q,w,False)[2]) if both else L
bp=[]
for t in np.linspace(.10,np.pi-.10,40):o,d,L=out((np.cos(t),np.sin(t),.12+.12*np.sin(t)));bp.append(o+d*(L+.001+.003*np.sin(t)))
bp=np.array(bp);bp=np.array([bp[max(0,k-3):k+4].mean(0) for k in range(len(bp))]);band=[tube(bp,.0056,0)];acc_item('hairband',band)
def ring(a):o,d,L=out((np.sin(a)*.80,.95,np.cos(a)*.80),96,.12);return o+d*(L+.002)
st=[]
for k in range(-4,5):a=k*.19;h=.030*(1-abs(k)/6.5) if k%2==0 else .014;b=ring(a);u=np.array([b[0]*.12,1,b[2]*.10]);st.append(tube([b,b+u*h*.55,b+u*h],[.0044,.0036,.0006],0,False,8));st.append(ball(b+u*(h+.002),(.0036,)*3,1,10,7))
st.append(tube([ring(a) for a in np.linspace(-1.45,1.45,40)],.0036,0));acc_item('tiara',st)
g=np.linspace(0,1,64)[:,None];ramp=1.12-.34*g**1.3-.10*np.clip((g-.55)/.45,0,1);A=np.zeros((64,64,3));A[:,:32]=np.array([215,215,218])*np.minimum(ramp,1.18)[...,None];A[:,32:]=np.array([80,130,215])*np.minimum(ramp,1.18)[...,None];Image.fromarray(A.clip(0,255).astype('u1')).save(f'{OUT}/acc.webp',quality=95)
for n,al in(('lens',46),('lens-sun',225)):
    A=np.full((32,32,4),(225,232,240,al) if n=='lens' else (38,36,50,al),'u1');Image.fromarray(A,'RGBA').save(f'{OUT}/{n}.webp',lossless=True)
json.dump(CAT,open('/tmp/cat.json','w'),indent=1);print(json.dumps(CAT))
print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024,'KB',len(os.listdir(OUT)))
