"""Build the optional hall design in the open master scene, dimensions in mm."""
import bpy
import math
from mathutils import Vector, Matrix

name = 'DESIGNS | 01 Hall cupboard'
assert name not in bpy.data.collections
collection = bpy.data.collections.new(name)
for scene in bpy.data.scenes:
    if scene.name.startswith(('01 ', '06 ')):
        scene.collection.children.link(collection)
ply = bpy.data.materials['08 / Bar and shelves · birch ply']
# Local coordinates increase to the right as seen from the hall, up and forward.
def point(x, height, depth):
    return Vector(((5550-x)/1000, (2268.22+depth)/1000, height/1000))

def part(label, verts, faces, origin):
    data = bpy.data.meshes.new(label)
    data.from_pydata([p-origin for p in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new('Hall ply | '+label, data)
    collection.objects.link(obj)
    obj.location = origin
    data.materials.append(ply)
    return obj

def board(label,x,h,d,w,height,depth):
    center = point(x,h,d)
    v = [point(x+i*w/2,h+j*height/2,d+k*depth/2)
         for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    return part(label,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),
                         (0,4,6,2),(1,3,7,5)],center)

# No base, centre stile or rear panel around the floor-standing washer.
board('Worktop',0,888,395,800,24,790)
board('Upper base',0,1849,395,800,18,790)
board('Top',0,2403,395,800,18,790)
board('Ceiling scribe',0,2421,770,800,18,36)
for side,x in [('Left',-391),('Right',391)]:
    board(side+' lower',x,438,395,18,876,790)
    board(side+' upper',x,2126,395,18,536,790)
# The right lining ends at the wall x=5.150. The exposed left edge stays open.
board('Right lining',391,1370,395,18,940,790)
board('Peg back',-9,1370,9,782,940,18)
board('Upper back',0,2126,291,764,536,18)
for i,h in enumerate((2034,2210)):
    board('Shelf '+str(i+1),0,h,525,764,18,450)
for i,(x,h) in enumerate(((-340,1400),(-340,1560),(336,1400),(336,1560))):
    n=24
    v=[point(x+12*math.cos(a*math.tau/n),h+12*math.sin(a*math.tau/n),d)
       for d in (18,80) for a in range(n)]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((a,(a+1)%n,(a+1)%n+n,a+n) for a in range(n))
    part('Key peg '+str(i+1),v,faces,point(x,h,18))

for tier,y,h in [('Lower',16,857),('Upper',1861,530)]:
    for side,sign in [('Left',-1),('Right',1)]:
        obj=board(tier+' door '+side,sign*190.5,y+h/2,779,377,h,18)
        cutter=board('Slot tool',sign*45.5,y+(h-136 if tier=='Lower' else 134),779,11,140,40)
        mod=obj.modifiers.new('Finger pull','BOOLEAN')
        mod.object=cutter
        mod.operation='DIFFERENCE'
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
        hinge=point(sign*379,y,788)
        obj.data.transform(Matrix.Translation(obj.location-hinge))
        obj.location=hinge
        obj['hinge_sign']=sign
        obj['tier']=tier.lower()

accessories = bpy.data.collections.new('Accessories | Hall cupboard')
collection.children.link(accessories)
collection = accessories

def finish(label, rgb):
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = (*rgb,1)
    mat.use_nodes = True
    mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = mat.diffuse_color
    return mat

blue = finish('GREJIG blue', (.046,.19,.4))
sky = finish('PS hook blue', (.21,.45,.7))
cream = finish('Trainer rubber', (.86,.8,.67))
navy = finish('Trainer canvas', (.04,.065,.12))
rust = finish('Trainer suede', (.48,.14,.055))

# Batch wire runs by material so the grid remains a single mesh.
def wires(label, material, paths):
    verts, faces = [], []
    n = 8
    for radius, path in paths:
        for a,b in zip(path,path[1:]):
            start,end = point(*a),point(*b)
            axis = (end-start).normalized()
            u = axis.orthogonal().normalized()
            v = axis.cross(u)
            k = len(verts)
            for center in (start,end):
                for i in range(n):
                    angle = i*math.tau/n
                    verts.append(center+(u*math.cos(angle)+v*math.sin(angle))*radius/1000)
            faces.extend([list(reversed(range(k,k+n))),list(range(k+n,k+2*n))])
            for i in range(n):
                j = (i+1)%n
                faces.append((k+i,k+j,k+n+j,k+n+i))
    part(label,verts,faces,verts[0]).data.materials[0] = material

board('PS birch rail',-408,1950,395,16,42,760)
wires('PS five folding hooks',sky,[(10,[(-416,1910,d),(-416,1990,d)]) for d in range(95,696,150)])
# Wall pocket and grid share a centreline, leaving space alongside for key pegs.
grid = [(3,[(-287,1223,36),(287,1223,36),(287,1807,36),(-287,1807,36),(-287,1223,36)]),
        (4,[(-286,1225,36),(-286,1225,93),(286,1225,93),(286,1225,36)])]
for x in range(-252,253,36):
    grid.append((1.6,[(x,1223,36),(x,1807,36)]))
for h in range(1259,1807,36):
    grid.append((1.6,[(-287,h,39),(287,h,39)]))
for x in (-266,266):
    for h in (1242,1788):
        grid.append((9,[(x,h,18),(x,h,43)]))
for x,h in [(-216,1763),(-72,1619),(72,1727),(180,1475)]:
    grid.append((3,[(x,h,39),(x,h-35,39),(x,h-35,69),(x,h-17,74)]))
wires('GREJIG wall grid and rail',blue,grid)

pocket = []
for x in range(-288,289,32):
    pocket.append((2,[(x,1198,22),(x,922,22),(x,922,143),(x,1082,186)]))
for h in range(922,1083,32):
    d = 143+(h-922)*43/160
    pocket.append((2,[(-288,h,22),(-288,h,d),(288,h,d),(288,h,22),(-288,h,22)]))
for h in (1114,1146,1178,1198):
    pocket.append((2,[(-288,h,22),(288,h,22)]))
wires('GREJIG shoe pocket',blue,pocket)

# Upright trainers, toes down. Each section follows the changing width of the foot.
for i,x in enumerate((-207,-82,82,207)):
    label = 'Shoe '+str(i+1)
    profile = [(930,20,64),(943,44,80),(1000,53,101),(1050,46,108),
               (1110,39,138),(1168,41,134),(1190,36,128)]
    for material, suffix in [(cream,' sole'),(navy if i<2 else rust,' upper')]:
        verts, faces = [], []
        for h,w,d in profile:
            back,front = (31,49) if material==cream else (49,d)
            ring = [(-w,back),(-w,front-10),(-w*.68,front),(w*.68,front),(w,front-10),(w,back)]
            k = len(verts)
            verts.extend(point(x+a,h,b) for a,b in ring)
            if k:
                for j in range(6):
                    m = (j+1)%6
                    faces.append((k-6+j,k+j,k+m,k-6+m))
        faces.extend([list(range(6)),list(reversed(range(k,k+6)))])
        part(label+suffix,verts,[face[::-1] for face in faces],verts[0]).data.materials[0] = material
    wires(label+' laces',cream,[(2.5,[(x-23,h,d),(x+23,h,d)]) for h,d in [(1056,112),(1070,119),(1084,126),(1098,133)]])
    wires(label+' collar',navy,[(24,[(x,1189,87),(x,1191,87)])])

bpy.context.view_layer.update()
for scene in bpy.data.scenes:
    for layer in scene.view_layers:
        child=layer.layer_collection.children.get(name)
        if child:
            child.children[accessories.name].exclude=True
            child.exclude=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
