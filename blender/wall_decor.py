exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Lounge | HOVET and VARMBLIXT',furniture)
bpy.data.objects['Lobi 4S | move sofa'].location.x-=.015
root=pivot('HOVET | 780 x 1960',(10.19,6.03,0))
mirror=mat('HOVET | silver',(192,200,202),1)
mirror.roughness=.02
for y in [-384,384]:box('HOVET | upright',black,-30,y,0,60,12,1960)
for z in [0,1948]:box('HOVET | rail',black,-30,0,z,60,756,12)
box('HOVET | mirror',mirror,-52,0,12,5,756,1936)
root=pivot('VARMBLIXT | wall mount',(10.19,4.055,1.73))
orange=mat('VARMBLIXT | orange glass',(255,123,17))
orange.roughness=.2
n,k=72,32
verts=[]
for i in range(n):
 a=math.tau*i/n
 for j in range(k):
    b=math.tau*j/k
    r=88+62*math.cos(b)
    verts.append((-58-52*math.sin(b),r*math.cos(a),r*math.sin(a)))
def ix(i,j):return (i%n)*k+j%k
ring=solid('VARMBLIXT | orange ring',orange,verts,[(ix(i,j),ix(i+1,j),ix(i+1,j+1),ix(i,j+1)) for i in range(n) for j in range(k)],(0,0,0))
for p in ring.data.polygons:p.use_smooth=True
disc('VARMBLIXT | backplate',orange,0,0,0,96,13,64).rotation_euler.y=-math.pi/2
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - HOVET.blend',compress=True)
