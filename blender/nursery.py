"""One-off small bedroom update. Estimated colour and cot dimensions from photos."""
import bpy
import bmesh
from math import pi, cos, sin
from mathutils import Matrix

def finish(name, rgb, roughness=.75):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    return mat

# Assign only the room-facing polygons, including the strip above door height.
walls = bpy.data.objects['Walls | unified shell'].data
walls.materials.append(finish('01 / Perfection Mat · Macadamia', (.734,.52,.224), .94))
painted = []
for face in walls.polygons:
    points = [walls.vertices[i].co for i in face.vertices]
    if (all(abs(p.x)<.0001 and p.y<=4.311 for p in points) or
        all(abs(p.y-4.31)<.0001 and p.x<=2.731 for p in points)):
        face.material_index = len(walls.materials)-1
        painted.append(face.index)
assert len(painted)==3

def mesh_part(name, bm, location, mat):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name,mesh)
    group.objects.link(obj)
    obj.location = location

def box(name, center, size, mat, radius=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1,matrix=Matrix.Diagonal((*size,1)))
    if radius:
        bmesh.ops.bevel(bm, geom=list(bm.edges)+list(bm.verts), offset=radius, profile=.5, segments=5)
        for face in bm.faces:
            face.smooth=True
    mesh_part(name,bm,center,mat)

group = bpy.data.collections['Bumbba | Brown Sugar']
fabric = bpy.data.objects['Bumbba | Seat'].active_material
metal = finish('Bumbba | Caramel powder coat',(.406,.15,.043),.38)
for side,edge in [(-1,.02),(1,1.92)]:
    box('Bumbba | Arm cushion',(.611,edge-side*.059,.552),(.474,.118,.244),fabric,.043)
    # Two curved legs slide between the stacked mattresses.
    curve = bpy.data.curves.new('Bent support','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=.0075
    curve.bevel_resolution=1
    y=edge+side*.008
    path=[(.409,edge-side*.28,.214)]
    for x,sign in [(.409,1),(.813,-1)]:
        arc=[(x,y-side*.042*(1-sin(a)),.256-.042*cos(a)) for a in [i*pi/12 for i in range(7)]]
        top=[(x+sign*.044*(1-cos(a)),y,.562+.044*sin(a)) for a in [i*pi/12 for i in range(7)]]
        path.extend(arc+top if sign==1 else reversed(arc+top))
    path.append((.813,edge-side*.28,.214))
    spline=curve.splines.new('POLY')
    spline.points.add(len(path)-1)
    for p,co in zip(spline.points,path):
        p.co=(*co,1)
    curve.materials.append(metal)
    group.objects.link(bpy.data.objects.new('Bumbba | Arm support',curve))

group = bpy.data.collections.new('Crib | Small bedroom')
bpy.data.collections['09  Furniture | your designs'].children.link(group)
white=finish('Crib | Satin white',(.9,.88,.83))
wood=finish('Crib | Natural beech',(.67,.47,.274))
linen=finish('Crib | Cotton',(.93,.906,.844))
# Solid ends and two open sides. The room's rug is 6 mm above the floor.
for y in (2.016,3.248):
    for x in (.058,.682):
        box('Crib | Post',(x,y,.428),(.036,.032,.844),white)
    box('Crib | End panel',(.37,y,.503),(.588,.018,.694),white)
    box('Crib | End cap',(.37,y,.86),(.66,.034,.02),white)
for x in (.058,.682):
    for z in (.184,.85):
        box('Crib | Rail',(x,2.632,z),(.031,1.2,.04),wood)
    for i in range(19):
        bm=bmesh.new()
        bmesh.ops.create_cone(bm,cap_ends=True,segments=12,radius1=.009,radius2=.009,depth=.626)
        mesh_part('Crib | Spindle',bm,(x,2.092+i*.06,.517),wood)
box('Crib | Platform',(.37,2.632,.181),(.592,1.2,.024),wood)
box('Crib | Mattress',(.37,2.632,.238),(.60,1.2,.09),linen,.025)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
