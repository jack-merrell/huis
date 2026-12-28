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
board('Worktop',-100,888,395,1000,24,790)
board('Upper base',0,1569,395,800,18,790)
board('Top',0,2403,395,800,18,790)
board('Ceiling scribe',0,2421,770,800,18,36)
for side,x in [('Left',-391),('Right',391)]:
    board(side+' lower',x,438,395,18,876,790)
    board(side+' upper',x,1986,395,18,816,790)
# The right lining ends at the wall x=5.150. The exposed left edge stays open.
board('Right lining',391,1230,395,18,660,790)
board('Niche back',-9,1230,9,782,660,18)
board('Upper back',0,1986,291,764,816,18)
for i,h in enumerate((1850,2122)):
    board('Shelf '+str(i+1),0,h,525,764,18,450)

for tier,y,h in [('Lower',16,857),('Upper',1581,810)]:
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
def wires(label, material, paths, locate=point):
    verts, faces = [], []
    n = 8
    for radius, path in paths:
        for a,b in zip(path,path[1:]):
            start,end = locate(*a),locate(*b)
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

board('PS birch rail',-408,1680,395,16,42,760)
wires('PS five folding hooks',sky,[(10,[(-416,1640,d),(-416,1720,d)]) for d in range(95,696,150)])
# Centre the 590 mm grid in the clear opening, with 35 mm above and below.
grid = [(3,[(-287,938,36),(287,938,36),(287,1522,36),(-287,1522,36),(-287,938,36)]),
        (4,[(-286,940,36),(-286,940,93),(286,940,93),(286,940,36)])]
for x in range(-252,253,36):
    grid.append((1.6,[(x,938,36),(x,1522,36)]))
for h in range(974,1522,36):
    grid.append((1.6,[(-287,h,39),(287,h,39)]))
for x in (-266,266):
    for h in (957,1503):
        grid.append((9,[(x,h,18),(x,h,43)]))
for x,h in [(-216,1478),(-72,1334),(72,1442),(180,1190)]:
    grid.append((3,[(x,h,39),(x,h-35,39),(x,h-35,69),(x,h-17,74)]))
wires('GREJIG wall grid and rail',blue,grid)

# Wire pocket in local millimetres from its bottom edge.
pocket = []
for x in range(-288,289,32):
    pocket.append((2,[(x,278,22),(x,2,22),(x,2,143),(x,162,186)]))
for h in range(2,163,32):
    d = 143+(h-2)*43/160
    pocket.append((2,[(-288,h,22),(-288,h,d),(288,h,d),(288,h,22),(-288,h,22)]))
for h in (194,226,258,278):
    pocket.append((2,[(-288,h,22),(288,h,22)]))

for row,base in enumerate((80,470)):
    # Turn the pocket out towards the hall, centred along the left panel.
    def side_point(x,h,d):
        return point(-400-(d-20),base+h,395+x)
    wires('GREJIG shoe pocket '+str(row+1),blue,pocket,side_point)
    # Upright trainers, toes down. Each section follows the changing width of the foot.
    for i,x in enumerate((-207,-82,82,207)):
        label = 'Shoe '+str(4*row+i+1)
        profile = [(10,20,64),(23,44,80),(80,53,101),(130,46,108),
                   (190,39,138),(248,41,134),(270,36,128)]
        for material, suffix in [(cream,' sole'),(navy if i<2 else rust,' upper')]:
            verts, faces = [], []
            for h,w,d in profile:
                back,front = (31,49) if material==cream else (49,d)
                ring = [(-w,back),(-w,front-10),(-w*.68,front),(w*.68,front),(w,front-10),(w,back)]
                k = len(verts)
                verts.extend(side_point(x+a,h,b) for a,b in ring)
                if k:
                    for j in range(6):
                        m = (j+1)%6
                        faces.append((k-6+j,k+j,k+m,k-6+m))
            faces.extend([list(range(6)),list(reversed(range(k,k+6)))])
            part(label+suffix,verts,[face[::-1] for face in faces],verts[0]).data.materials[0] = material
        wires(label+' laces',cream,[(2.5,[(x-23,h,d),(x+23,h,d)]) for h,d in [(136,112),(150,119),(164,126),(178,133)]],side_point)
        wires(label+' collar',navy,[(24,[(x,269,87),(x,271,87)])],side_point)

bpy.context.view_layer.update()
for scene in bpy.data.scenes:
    for layer in scene.view_layers:
        child=layer.layer_collection.children.get(name)
        if child:
            child.children[accessories.name].exclude=True
            child.exclude=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
