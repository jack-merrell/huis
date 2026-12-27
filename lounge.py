exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Lounge | STOCKHOLM',furniture)
root=pivot('STOCKHOLM | 2500 × 3500',(7.69,5.86,0))
wool=mat('26 / Stockholm charcoal',(38,38,38))
ivory=mat('27 / Stockholm wool',(233,226,210))
# Shared grid, 5 offset panels. Only the upper faces carry the pattern.
verts=[(500*i,3500*j/59,z) for z in [0,6] for i in range(6) for j in range(60)]
faces=[];codes=[]
for i in range(5):
 for j in range(59):
    k=i*60+j
    faces.extend([(k,k+1,k+61,k+60),(360+k,420+k,421+k,361+k)])
    codes.extend([0,1+(i+j)%2])
rim=[60*i for i in range(5)]+list(range(300,359))+[60*i+59 for i in range(5,0,-1)]+list(range(59,0,-1))
for a,b in zip(rim,rim[1:]+rim[:1]):
    faces.append((a,b,b+360,a+360));codes.append(0)
rug=solid('STOCKHOLM | woven panels',cream,verts,faces,(0,0,0))
rug.data.materials.append(wool);rug.data.materials.append(ivory)
for p,c in zip(rug.data.polygons,codes):p.material_index=c
bpy.data.objects['Lobi 4S | move sofa'].location.z+=.006
col=group('Lounge | Lobi ottoman',furniture)
root=pivot('Ottoman | Clay grey melange',(8.79,8.428,.006))
bpy.context.view_layer.update()
src=bpy.data.objects['Lobi | Left cushion']
mesh=src.data.copy()
mesh.transform(src.matrix_world)
lo,hi=[Vector([f(v.co[i] for v in mesh.vertices) for i in range(3)]) for f in (min,max)]
for v in mesh.vertices:
    v.co=Vector([(v.co[i]-lo[i])/(hi[i]-lo[i])*size+offset for i,(size,offset) in enumerate([(.7,-.35),(.96,-.48),(.414,.036)])])
mesh.update()
obj=bpy.data.objects.new('Ottoman | matching cushion',mesh)
col.objects.link(obj);obj.parent=root
for x in [-275,275]:
 for y in [-405,405]:disc('Ottoman | glide',black,x,y,0,26,47)
col=group('Lounge | BAGGBODA',furniture)
root=pivot('BAGGBODA | 710 × 500',(8.49,7.285,.006))
white=mat('28 / White lacquer',(248,247,244))
chrome=mat('29 / Chrome',(187,190,195),1);chrome.roughness=.15
box('BAGGBODA | top',white,0,0,452,500,586,18)
box('BAGGBODA | lower shelf',white,0,0,116,450,710,18)
for x in [-237,237]:
    rings=[]
    for sy,sz,start in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        for i in range(13):
            t=math.radians(start+90*i/12)
            rings.append([(x+13*math.sin(a),sy*292+(50+13*math.cos(a))*math.cos(t),226+sz*163+(50+13*math.cos(a))*math.sin(t)) for a in [math.tau*j/16 for j in range(16)]])
    quads=[]
    for i in range(len(rings)):
        a=i*16;b=(i+1)%len(rings)*16
        for j in range(16):
            k=(j+1)%16
            quads.append((a+j,a+k,b+k,b+j))
    frame=solid('BAGGBODA | bent chrome',chrome,sum(rings,[]),quads,(0,0,0))
    for p in frame.data.polygons:p.use_smooth=True
for y in [-310,310]:box('Shelf support',chrome,0,y,104,474,16,12)
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Lounge.blend',compress=True)
