"""One-off photo-based refit. Dimensions in mm, keeping both existing counters."""
import bpy
import bmesh
from math import radians
from mathutils import Matrix, Vector

objects = bpy.data.objects
kitchen = objects['K01.1  Sink run | base'].users_collection[0]
upper = objects['K08  Wall unit'].users_collection[0]
graphite = objects['K08  Upper door'].active_material
metal = objects['K04  Inset circular sink'].active_material
black = objects['K05  Hob | four zones'].active_material
white = objects['Recess side | counter infill'].active_material
plinth = graphite.copy()
plinth.name = '06 / Kitchen · satin grey plinth'
plinth.diffuse_color = (.29,.28,.27,1)
if plinth.use_nodes:
    plinth.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = plinth.diffuse_color

for obj in list(objects):
    if obj.name.startswith(('K01.', 'K02.', 'K08  ')):
        bpy.data.objects.remove(obj,do_unlink=True)

def block(label,x,y,z,w,d,h,mat=graphite,transform=None):
    mesh = bpy.data.meshes.new(label)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((w/1000,d/1000,h/1000,1)))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = objects.new(label,mesh)
    (upper if label.startswith('K08') else kitchen).objects.link(obj)
    placement = Matrix.Translation(Vector((x+w/2,y+d/2,z+h/2))/1000)
    obj.matrix_world = (transform @ placement) if transform else placement

def pivot(x,y,z,axis,angle):
    t = Matrix.Translation(Vector((x,y,z))/1000)
    return t @ Matrix.Rotation(radians(angle),4,axis) @ t.inverted()

# Coordinates along each run and out towards the room.
def front(label,start,end,low,high,east=False,swing=None):
    def piece(name,u,v,z,w,d,h,mat):
        args = (9557-v-d,u,z,d,w,h) if east else (u,586+v,z,w,d,h)
        block(label+' | '+name,*args,mat,swing)
    piece('face',start+2,-18,low,end-start-4,18,high-low,graphite)
    mid = (start+end)/2
    for delta in (-81,73):
        piece('mount',mid+delta,0,high-53,8,24,12,metal)
    piece('bar',mid-92,24,high-54,184,10,14,metal)

# Recessed continuous kickboards and dark reveals behind flush fronts.
block('K01  Plinth',7686,510,0,1950,12,144,plinth)
block('K02  Plinth',9624,522,0,12,1718,144,plinth)
block('K01  Sink cabinet',8306,10,144,1884,558,756)
block('K02  Hob cabinet',9575,568,144,615,1672,756)
block('K01  End filler',7686,0,144,20,586,756)
block('K01  Corner filler',9538,568,144,19,35,756)
for i in range(2):
    front('K01  Sink door '+str(i+1),8306+i*450,8756+i*450,146,895)
for name,a,b,east in [('K01  Narrow',9206,9538,False),('K02  Corner',603,1215,True)]:
    front(name+' door',a,b,146,748,east)
    front(name+' drawer',a,b,752,895,east)
for i,(lo,hi) in enumerate([(146,440),(444,748),(752,895)]):
    front('K02  Hob drawer '+str(i+1),1215,1962,lo,hi,True)
front('K02  Side door',1962,2240,146,895,True)

# Integrated dishwasher in the right-hand bay, partly open like the photo.
def washer(label,x,y,z,w,d,h,mat=metal,pose=None):
    block('K01  Dishwasher | '+label,7706+x,y,z,w,d,h,mat,pose)

washer('back',0,30,144,600,30,750,black)
washer('base',0,60,144,600,502,55)
washer('ceiling',0,60,879,600,502,15)
for x in (0,582):
    washer('liner',x,60,199,18,502,680)
for z in (270,648):
    for x in range(42,562,43):
        washer('rack wire',x,90,z,4,452,4)
        washer('tine',x,538,z+4,4,4,89)
    for h in (4,88):
        washer('rack rail',29,542,z+h,542,5,5)
    for x in (25,571):
        washer('runner',x,90,z,4,455,16)
pose = pivot(8006,568,146,'X',-15)
front('K01  Dishwasher',7706,8306,146,878,swing=pose)
washer('inner door',4,536,152,592,32,726,metal,pose)
washer('controls',12,537,878,576,30,4,white,pose)
washer('display',400,543,882,52,16,1,black,pose)
for x in range(34,204,30):
    washer('key',x,546,882,16,10,2,graphite,pose)

# Pale interiors and thin graphite fronts either side of the extractor.
for a,b in [(140,1215),(1962,2240)]:
    block('K08  Back',10178,a,1529,12,b-a,706,white)
    for y in (a,b-18):
        block('K08  Side',9882,y,1529,296,18,706,white)
    for z in (1529,1760,1986,2217):
        block('K08  Shelf',9882,a+18,z,296,b-a-36,18,white)
for a,b in [(143,675),(681,1212),(1965,2237)]:
    swing = pivot(9882,a,0,'Z',78) if a==143 else None
    block('K08  Door',9861,a,1533,21,b-a,699,graphite,swing)
    block('K08  Pull',9829,(a+b)/2-72,1578,10,144,12,metal,swing)
    for offset in (-64,56):
        block('K08  Post',9839,(a+b)/2+offset,1578,22,8,12,metal,swing)
for z in (1610,2130):
    block('K08  Hinge',9857,143,z,80,25,24,metal)

bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
