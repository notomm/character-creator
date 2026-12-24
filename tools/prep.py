# SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Turns pixiv's CC0 VRM samples into the plug-in's base files: one primitive per material, facing +Z, only the base-colour textures.
#   python3 prep.py HairSample_Female.vrm ../assets/anime/female.glb     (needs numpy and Pillow)
import re
import struct,json,numpy as np,io,sys
from PIL import Image,ImageDraw,ImageFilter
CT={5126:('f4',4),5123:('u2',2),5125:('u4',4),5121:('u1',1)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+n]),b[28+n:]
def acc(j,B,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t,s=CT[a['componentType']];c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(B,'<'+t,a['count']*c,o).reshape(-1,c)
KEEP=re.compile(r'Fcl_(ALL|BRW|EYE|MTH)_(?!Extra)')
SLOT=[('EyeIris','iris'),('EyeHighlight','shine'),('EyeWhite','white'),('FaceEyeline','line'),('FaceEyelash','lash'),('FaceBrow','brow'),('FaceMouth','mouth'),('_Face_','face'),('Body','skin')]
SIZE={'skin':1024,'top':1536,'face':1024}
def shorts(pic,P,UV,tri,lo,hi):
    # dark shorts painted on the skin, for clothes that open when the character sits
    S=pic.width;m=Image.new('L',(S,S));d=ImageDraw.Draw(m)
    def cut(q,y,up):
        o=[]
        for a,b in zip(q,q[1:]+q[:1]):
            ia,ib=(a[0]>=y)==up,(b[0]>=y)==up
            if ia:o.append(a)
            if ia!=ib:t=(y-a[0])/(b[0]-a[0]);o.append((y,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t))
        return o
    for t in tri:
        if np.abs(P[t,0]).max()>.24:continue
        q=[(float(P[k,1]),float(UV[k,0])*S,float(UV[k,1])*S) for k in t]
        if max(v[0] for v in q)<lo or min(v[0] for v in q)>hi:continue
        q=cut(cut(q,lo,True),hi,False)
        if len(q)>2:d.polygon([v[1:] for v in q],fill=255)
    m=m.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(.8));a=np.asarray(pic.convert('RGB')).astype('f4');k=np.asarray(pic.convert('L')).astype('f4')[...,None]/225;w=np.asarray(m).astype('f4')[...,None]/255
    return Image.fromarray((a*(1-w)+np.array([58,62,80])*np.clip(k,.55,1.1)*w).clip(0,255).astype('u1'))
def slot(n):
    return next((s for k,s in SLOT if k in n),None)
def run(src,dst):
    j,B=load(src);out=bytearray();views=[];accs=[];nodes=[];flip=np.array([-1,1,-1],'f4')
    def view(b,target=None):
        while len(out)%4:out.append(0)
        views.append({'buffer':0,'byteOffset':len(out),'byteLength':len(b),**({'target':target} if target else {})});out.extend(b);return len(views)-1
    def put(a,typ,ct,target=None,mm=False):
        d={'bufferView':view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':typ}
        if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        accs.append(d);return len(accs)-1
    # world positions of the nodes (these files have no rotations)
    N=j['nodes'];par={c:i for i,n in enumerate(N) for c in n.get('children',[])};
    for n in N:assert np.allclose(n.get('rotation',[0,0,0,1]),[0,0,0,1],atol=1e-5) and np.allclose(n.get('scale',[1,1,1]),1,atol=1e-4),n['name']
    W={}
    def world(i):
        if i not in W:W[i]=np.array(N[i].get('translation',[0,0,0]),'f8')+(world(par[i]) if i in par else 0)
        return W[i]
    skin=j['skins'][0];joints=skin['joints'];assert all(s['joints']==joints for s in j['skins'])
    ibm=acc(j,B,skin['inverseBindMatrices']).reshape(-1,4,4);err=max(np.abs(ibm[k][3,:3]+world(i)).max() for k,i in enumerate(joints));assert err<2e-3,err
    # bones that move nothing here (tips) go; hair bones get short names
    order=[i for i in joints if not N[i]['name'].endswith('_end') and not re.search('HairJoint|Skirt|Sleeve|Hood',N[i]['name'])];k=0;name={}
    for i in order:
        n=N[i]['name']
        if n.startswith('HairJoint'):k+=1;n=f'Hair_{k:02d}'
        name[i]=n
    up=lambda i:order.index(i) if i in order else up(par[i])
    remap=np.array([up(i) for i in joints],'u2')
    pos={i:world(i)*flip for i in order};base=0
    for i in order:
        p=par.get(i);nodes.append({'name':name[i],'translation':(pos[i]-(pos[p] if p in pos else 0)).round(6).tolist()})
    for i in order:
        ch=[order.index(c) for c in N[i].get('children',[]) if c in pos]
        if ch:nodes[order.index(i)]['children']=ch
    roots=[order.index(i) for i in order if par.get(i) not in pos];IB=np.zeros((len(order),16),'f4');IB[:,[0,5,10,15]]=1;IB[:,12:15]=[-pos[i] for i in order]
    parts={};names=None
    for m in j['meshes']:
        for q,p in enumerate(m['primitives']):
            s=slot(j['materials'][p['material']]['name'])
            if not s:continue
            parts.setdefault(s,[]).append((m,p))
    seen={};imgs=[];mats=[];meshes=[];info={}
    for s,L in parts.items():
        m,p0=L[0];A=p0['attributes'];I=np.concatenate([acc(j,B,p['indices']).ravel() for m_,p in L]);u,inv=np.unique(I,return_inverse=True)
        P=(acc(j,B,A['POSITION'])[u]*flip).astype('f4');Nn=(acc(j,B,A['NORMAL'])[u]*flip).astype('f4');UV=acc(j,B,A['TEXCOORD_0'])[u].astype('f4');Jt=remap[acc(j,B,A['JOINTS_0'])[u]].astype('u2');Wt=acc(j,B,A['WEIGHTS_0'])[u].astype('f4');Wt=Wt/np.maximum(Wt.sum(1,keepdims=True),1e-6);Jt[Wt<=0]=0
        M=j['materials'][L[0][1]['material']];ti=M['pbrMetallicRoughness']['baseColorTexture']['index'];im=j['images'][j['textures'][ti]['source']];v=j['bufferViews'][im['bufferView']];pic=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']]))
        a=pic.convert('RGBA') if s in('iris','shine','line','lash','brow','hair','ears','earsOut','tails','top','bottom','mouth') else pic.convert('RGB')
        if a.mode=='RGBA' and np.asarray(a)[...,3].min()>250:a=a.convert('RGB')
        if s=='skin' and 'Female' in src:a=shorts(a,P,UV,inv.reshape(-1,3),.785,1.0)
        if s=='skin' and 'Male' in src:   # the man's picture has black socks painted on: bare legs from the woman's, in his skin tone
            jf,Bf=load(src.replace('_Male','_Female'));mf=next(x for x in jf['materials'] if 'Body' in x['name']);vf=jf['bufferViews'][jf['images'][jf['textures'][mf['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']];w=np.asarray(Image.open(io.BytesIO(Bf[vf.get('byteOffset',0):][:vf['byteLength']])).convert('RGB').resize(a.size)).astype('f4');q=np.asarray(a).astype('f4').copy();h=len(q);yy,xx=np.mgrid[:h,:h]/h;leg=((xx<.24)|(xx>.76));ref=leg&(yy>.70)&(yy<.85);k=q[ref].mean(0)/w[ref].mean(0);t=np.clip((yy-.80)/.06,0,1)*leg;t=np.maximum(t,((xx>.24)&(xx<.76)&(yy>.575)&(yy<.80)&(np.abs(xx-.5)<.27)))[...,None];a=Image.fromarray((q*(1-t)+w*k*t).clip(0,255).astype('u1'))
        if s in SIZE and a.width>SIZE[s]:a=a.resize((SIZE[s],SIZE[s]*a.height//a.width),Image.LANCZOS)
        if ti not in seen:
            b=io.BytesIO();a.save(b,'WEBP',quality=92,method=6,exact=True);imgs.append({'mimeType':'image/webp','bufferView':view(b.getvalue()),'name':s});seen[ti]=len(imgs)-1
        alpha='BLEND' if s in('iris','shine','line','lash','brow') else 'MASK' if a.mode=='RGBA' else 'OPAQUE'
        mats.append({'name':s,'alphaMode':alpha,'doubleSided':s in('hair','ears','earsOut','tails','top','bottom','shoes'),'pbrMetallicRoughness':{'baseColorTexture':{'index':seen[ti]},'baseColorFactor':M['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1,1]),'metallicFactor':0,'roughnessFactor':1},'extensions':{'KHR_materials_unlit':{}},**({'alphaCutoff':.5} if alpha=='MASK' else {})})
        pr={'attributes':{'POSITION':put(P,'VEC3',5126,34962,True),'NORMAL':put(Nn,'VEC3',5126,34962),'TEXCOORD_0':put(UV,'VEC2',5126,34962),'JOINTS_0':put(Jt,'VEC4',5123,34962),'WEIGHTS_0':put(Wt,'VEC4',5126,34962)},'indices':put(inv.astype('u2').ravel()[:,None],'SCALAR',5123,34963),'material':len(mats)-1};me={'name':s,'primitives':[pr]}
        if p0.get('targets'):
            tn=(p0.get('extras') or m.get('extras'))['targetNames'];use=[k for k,n in enumerate(tn) if KEEP.search(n) and 'EyeExtra' not in n];pr['targets']=[]
            for k in use:pr['targets'].append({'POSITION':put((acc(j,B,p0['targets'][k]['POSITION'])[u]*flip).astype('f4'),'VEC3',5126,34962,True)})
            me['extras']={'targetNames':[re.search(r'Fcl_\w+',tn[k]).group(0) for k in use]};names=me['extras']['targetNames']
        meshes.append(me);info[s]=(len(P),len(inv)//3,P.min(0).round(4).tolist(),P.max(0).round(4).tolist())
        if s=='face':face=P
    # landmarks for the face sliders
    mn=lambda s:np.array(info[s][2]);mx=lambda s:np.array(info[s][3]);mid=face[np.abs(face[:,0])<.006];tip=mid[mid[:,2].argmax()];fr=mid[mid[:,2]>.03];chin=fr[fr[:,1].argmin()]
    ir=next(P for P in [acc(j,B,parts['iris'][0][1]['attributes']['POSITION'])[np.unique(acc(j,B,parts['iris'][0][1]['indices']))]*flip]);ir=ir[ir[:,0]>0];ec=(ir.min(0)+ir.max(0))/2
    wh=acc(j,B,parts['white'][0][1]['attributes']['POSITION'])[np.unique(acc(j,B,parts['white'][0][1]['indices']))]*flip;wh=wh[wh[:,0]>0]
    ear=face[(np.abs(face[:,0])>.092)&(face[:,2]<.03)];land={'eye':ec.round(4).tolist(),'eyeW':round(float((wh[:,0].max()-wh[:,0].min())/2),4),'eyeH':round(float((ir[:,1].max()-ir[:,1].min())/2),4),'nose':tip.round(4).tolist(),'mouth':[0,round(float((mn('mouth')[1]+mx('mouth')[1])/2),4),round(float(mx('mouth')[2]),4)],'mouthW':round(float(mx('mouth')[0]),4),'chin':chin.round(4).tolist(),'brow':round(float((mn('brow')[1]+mx('brow')[1])/2),4),'crown':float(max(mx('skin')[1],mx('face')[1])),'ear':[round(float(np.abs(ear[:,0]).mean()),4),round(float(ear[:,1].mean()),4),round(float(ear[:,2].mean()),4)]}
    nj=len(nodes);sc=roots[:]
    for k,me in enumerate(meshes):nodes.append({'name':me['name'],'mesh':k,'skin':0});sc.append(nj+k)
    ib=put(IB,'MAT4',5126);g={'asset':{'version':'2.0','generator':'Character Creator prep.py','copyright':'CC0 1.0, original model by pixiv Inc. (VRoid Project)'},'scene':0,'scenes':[{'nodes':sc,'extras':{'landmarks':land}}],'nodes':nodes,'meshes':meshes,'materials':mats,'images':imgs,'textures':[{'extensions':{'EXT_texture_webp':{'source':k}}} for k in range(len(imgs))],'skins':[{'joints':list(range(nj)),'inverseBindMatrices':ib,'skeleton':roots[0]}],'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':0}],'extensionsUsed':['KHR_materials_unlit','EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp']}
    while len(out)%4:out.append(0)
    g['buffers'][0]['byteLength']=len(out);js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    open(dst,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(out))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(out),0x004E4942)+out);print(dst,(28+len(js)+len(out))//1024,'KB',len(order),'bones',len(names),'shapes');print(land);print({k:v[:2] for k,v in info.items()})
if __name__=='__main__':run(sys.argv[1],sys.argv[2])
