exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
from math import sin,cos,pi
col=group('Lounge | Bruce balcony bench',furniture)
root=pivot('Bruce | two seat bench',(3.353,9.25,0))
root.rotation_euler.z=pi/2
sand=mat('Bruce | sand',(185,166,149))
root['Dimensions']='Loods 5 6740323, 1310 x 720 x 730 mm. Seat 370 mm.'
def loft(name,rings,closed=False):
 n=len(rings[0]);K=len(rings)
 faces=[(j*n+i,j*n+(i+1)%n,(j+1)%K*n+(i+1)%n,(j+1)%K*n+i) for j in range(K if closed else K-1) for i in range(n)]
 if not closed:faces.extend([tuple(range(n)),tuple(range(n*(K-1),n*K))])
 return solid('Bruce | '+name,sand,sum(rings,[]),faces,(0,0,0))
def tube(name,path,r,closed=False):
 ps=list(map(Vector,path));rings=[]
 axis=Vector((0,0,1)) if closed else Vector((1,0,0))
 for j,p in enumerate(ps):
  d=(ps[(j+1)%len(ps) if closed else min(j+1,len(ps)-1)]-ps[j-1 if closed else max(0,j-1)]).normalized()
  a=d.cross(axis).normalized();b=a.cross(d)
  rings.append([tuple(p+r*(cos(i*pi/6)*a+sin(i*pi/6)*b)) for i in range(12)])
 loft(name,rings,closed)
def rim(x,s):
 t=x/644
 u=max(0,1-abs(t)**3.6)**(1/3.6)
 return (x,s*349*u,544+175*s*u-36*(abs(t)**6))
path=[]
for i in range(128):
 t=2*pi*i/128
 path.append(rim(644*math.copysign(abs(cos(t))**(2/3.6),cos(t)),1 if sin(t)>0 else -1))
tube('continuous rim',path,11,True)
for i in range(-12,13):
 x=i*44
 _,front,h=rim(x,-1);_,back,H=rim(x,1)
 line=[(front,h),(front*.86,h-4),(-170,364),(-50,357),(95,353),(140,357),(164,368),(181,390),(194,425),(back*.75,570),(back*.88,H-42),(back,H)]
 rings=[]
 for j,(y,z) in enumerate(line):
  dy,dz=(Vector(line[min(j+1,len(line)-1)])-Vector(line[max(0,j-1)])).normalized()
  rings.append([(x+a,y-b*dz,z+b*dy) for a,b in [(-14,-4),(14,-4),(14,4),(-14,4)]])
 loft('curved slat',rings)
for s in [-1,1]:
 tube('leg frame',[(s*595,-318,3.8),(s*531,-258,303),(s*526,-244,327),(s*520,-224,340),(s*517,-200,342),(s*517,150,342),(s*521,174,337),(s*530,192,318),(s*595,303,3.8)],10)
 tube('arm brace',[(s*520,125,343),(s*577,94,378),(s*627,47,460),(s*644,0,508)],9)
for y,z in [(-190,350),(110,340)]:
 disc("Bruce | cross tube",sand,-530,y,z,9,1060,16).rotation_euler.y=pi/2
bpy.context.view_layer.update()
bench=root
col=group('Lounge | SONGMICS kitchen bin',furniture)
root=pivot('Kitchen bin | SONGMICS 50 L',(7.756,2.355,0))
root.rotation_euler.z=pi/2
root['Dimensions']='425 wide, 318 deep including pedal, 657 high (mm)'
steel=mat('Bin | brushed stainless steel',(190,190,190),.88)
def rounded(label,m,w,d,r,y,z,h):
 path=[]
 for i,(a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
  for j in range(9):
   t=(i+j/8)*pi/2
   path.append((a*(w/2-r)+r*cos(t),b*(d/2-r)+r*sin(t)))
 return prism('Kitchen bin | '+label,m,path,h,(0,y,z))
rounded('plinth',black,422,269,64,0,0,19)
rounded('body',steel,425,272,65,0,19,615)
rounded('lid gasket',black,419,267,64,0,634,4)
rounded('lid',steel,425,272,65,0,638,19)
rounded('pedal mount',black,156,50,18,-147,3,28)
rounded('pedal',steel,208,50,18,-157,31,15)
rounded('pedal tread',alu,192,39,13,-157,46,2)
bpy.context.view_layer.update()
for parent,expected in [(bench,[1310,720,730]),(root,[425,318,657])]:
 pts=[o.matrix_local@v.co for o in parent.children for v in o.data.vertices]
 sizes=[round(1000*(max(a)-min(a)),1) for a in zip(*pts)]
 print(parent.name,sizes)
 assert all(abs(a-b)<1 for a,b in zip(expected,sizes))
 pts=[o.matrix_world@v.co for o in parent.children for v in o.data.vertices]
 print([(min(a),max(a)) for a in zip(*pts)])
 if parent==bench:
  assert min(p.x for p in pts)>2.973 and max(p.x for p in pts)<3.72
  assert all(8.58-.157*(p.x-2.97)<p.y<10.04-.151*(p.x-2.97) for p in pts)
 else:assert min(p.x for p in pts)>7.6 and min(p.y for p in pts)>2.1
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Bruce and SONGMICS.blend',compress=True)
