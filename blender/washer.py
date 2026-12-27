exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Hall | Bosch WGG244FSNL',furniture)
root=pivot('Bosch | move washer',(5.549,2.36822,0))
root.rotation_euler.z=math.pi
root['Sheet']='https://media3.bosch-home.com/Documents/specsheet/nl-NL/WGG244FSNL.pdf'
white=mat('Washer | enamel',(240,240,238))
def front(name,m,x,z,d,r,h,n=48):
    disc(name,m,x,-d,z,r,h,n).rotation_euler.x=math.pi/2
for x in (-257,257):
    for d in (65,536):disc('Levelling foot',cloth,x,-d,0,22,16,12)
box('Motor cabinet',white,0,-292,16,598,552,803)
box('Top',white,0,-285,819,598,570,26)
box('Front panel',white,0,-579,16,596,22,694)
box('Control fascia',white,0,-575,710,598,14,109)
box('i-DOS drawer',white,-195,-585,714,202,6,102)
box('Drawer recess',cloth,-195,-589,731,154,2,34)
box('Pull',alu,-195,-591,765,158,4,16)
box('Display',black,198,-584,743,172,4,65)
for x in range(126,281,29):box('Touch key',alu,x,-587,747,17,2,5)
front('Selector',alu,0,771,582,40,26)
front('Selector face',black,0,771,608,31,2)
box('Dial marker',white,0,-611,794,3,2,8)
# Revolved loading door with recessed glass
profile=[(230,590),(237,603),(237,626),(229,636),(218,636),(160,631),(151,602),(151,590)]
n=64
v=[(r*math.cos(t*math.tau/n),-d,448+r*math.sin(t*math.tau/n)) for r,d in profile for t in range(n)]
faces=[]
for i in range(len(profile)):
    a=i*n;b=(i+1)%len(profile)*n
    for j in range(n):
        k=(j+1)%n
        faces.append((a+j,a+k,b+k,b+j))
rim=solid('Closed door | dark surround',black,v,faces,(0,0,0))
rim.data.materials.append(alu)
for f in rim.data.polygons:
    if 2*n<=f.index<4*n:f.material_index=1
front('Glazing',cloth,0,448,590,151,12,64)
front('Filter hatch',white,208,106,590,66,3)
box('Hatch tab',alu,208,-594,161,17,2,5)
bpy.context.view_layer.update()
pts=[o.matrix_world@v.co for o in root.children for v in o.data.vertices]
bounds=[(round(min(a),4),round(max(a),4)) for a in zip(*pts)]
print(bounds)
assert bounds==[(5.25,5.848),(2.3682,3.0042),(0,.845)]
from mathutils.bvhtree import BVHTree
def tree(o):
    return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
walls=tree(bpy.data.objects['Walls | unified shell'])
for direction in [(-1,0,0),(0,-1,0)]:
    origin=Vector((5.25,2.6,.4) if direction[0] else (5.549,2.36822,.4))
    gap=walls.ray_cast(origin,Vector(direction))[3]
    print("Clearance",gap)
    assert abs(gap-.1)<.00001
assert all(not walls.overlap(tree(o)) for o in root.children)
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Bosch.blend',compress=True)
