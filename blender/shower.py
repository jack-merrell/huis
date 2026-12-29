"""One-off bathroom refit from the entry photo. Dimensions estimated in mm.
Looking towards decreasing Y, the vanity and shower rail are on the low-X side.
"""
import bpy
import bmesh
from mathutils import Matrix, Vector

objects = bpy.data.objects
wall = objects['B03  Shower head'].users_collection[0]
fittings = bpy.data.collections.new('Shower | fittings')
bpy.data.collections['Bathroom | Badkamer'].children.link(fittings)
floor = objects['Bath | Badkamer']
steel = objects['B03  Shower head'].active_material
for obj in list(objects):
    if obj.name.startswith('B03  ') and obj.name != 'B03  Screen glazing':
        objects.remove(obj, do_unlink=True)


def finish(name, rgb, roughness=.4, metal=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    return mat


chrome = finish('10 / Shower chrome', (.57,.59,.61), .17, .92)
stone = finish('04 / Shower charcoal', (.048,.039,.036), .23)
ivory = finish('04 / Shower porcelain', (.83,.78,.69), .3)
joint = finish('04 / Smoke grout', (.125,.111,.102))
cotton = finish('07 / Ecru towel', (.79,.71,.59), .92)
rubber = finish('06 / Spray face', (.065,.064,.06))
floor.data.materials[0] = stone


def part(name, bm, center, mat, on_floor=False):
    label = ('Bath | Badkamer | ' if on_floor else 'B03  ') + name
    mesh = bpy.data.meshes.new(label)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = objects.new(label, mesh)
    tiled = name in {'Charcoal wall', 'Porcelain return', 'Vertical joint', 'Horizontal joint', 'Return joint'}
    collection = floor.users_collection[0] if on_floor else wall if tiled else fittings
    collection.objects.link(obj)
    obj.location = Vector(center)/1000
    return obj


def box(name, center, size, mat=chrome, on_floor=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=.001, matrix=Matrix.Diagonal((*size,1)))
    return part(name, bm, center, mat, on_floor)


def rod(name, start, end, radius, mat=chrome, sides=16):
    a,b = Vector(start),Vector(end)
    rot = (b-a).to_track_quat('Z','Y').to_matrix().to_4x4()
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius/1000,
                          radius2=radius/1000, depth=(b-a).length/1000, matrix=rot)
    return part(name, bm, (a+b)/2, mat)


# Keep the finished floor at zero, with hairline joints just above the surface.
box('Charcoal wall', (3855,955,1215), (1990,10,2430), stone)
box('Porcelain return', (2865,1425,1215), (10,930,2430), ivory)
for i in range(1,4):
    x = 2860+i*497.5
    box('Vertical joint', (x,960.4,1215), (2,.8,2430), joint)
    box('Floor joint', (x,2005,.45), (2,2110,.9), joint, True)
for i in range(1,5):
    z = 486*i
    box('Horizontal joint', (3855,960.4,z), (1990,.8,2), joint)
    box('Return joint', (2870.4,1425,z), (.8,930,2), cotton)
    box('Floor joint', (3855,950+z,.5), (1990,2,1), joint, True)
box('Drain', (3320,1040,1), (600,55,2), steel, True)
box('Drain slot', (3320,1040,2.5), (578,9,1), rubber, True)

# Clear walk-in panel with a free leading edge and a short stabiliser.
glass = objects['B03  Screen glazing']
glass.users_collection[0].objects.unlink(glass)
fittings.objects.link(glass)
glass.location = (3.318,1.83755,1.03)
glass.dimensions = (.896,.008,2.04)
box('Screen wall channel', (2877,1837.55,1025), (14,17,2050))
box('Screen sill', (3318,1837.55,5), (896,15,10))
rod('Screen brace', (2870,1837,2060), (3720,1837,2060), 8)
for x in (2890,3710):
    box('Screen clamp', (x,1837,2043), (35,22,56))

# Slide rail, mixer, hose and removable handset.
for z in (1140,2110):
    rod('Rail foot', (2870,1390,z), (2930,1390,z), 18)
rod('Slide rail', (2930,1390,1110), (2930,1390,2140), 11)
for y in (1315,1465):
    rod('Mixer flange', (2870,y,985), (2890,y,985), 34)
    rod('Mixer inlet', (2890,y,985), (2970,y,985), 15)
rod('Mixer', (2970,1240,985), (2970,1540,985), 24)
for y in (1290,1490):
    rod('Control ring', (2970,y,985), (2970,y+5,985), 25,rubber)
rod('Slider', (2930,1390,1800), (3000,1390,1800), 25)
rod('Handset', (2976,1390,1740), (3140,1390,1910), 15)
rod('Shower head', (3150,1390,1915), (3162,1390,1889), 58,chrome,32)
rod('Spray face', (3162,1390,1889), (3164,1390,1885), 50,rubber,32)
curve = bpy.data.curves.new('Hose','CURVE')
curve.dimensions='3D'
curve.bevel_depth=.008
curve.bevel_resolution=1
curve.resolution_u=6
spline=curve.splines.new('BEZIER')
points=[(2970,1350,970),(2980,1310,625),(3025,1440,513),
        (3020,1580,642),(2960,1570,1420),(2950,1440,1670),(2976,1390,1740)]
spline.bezier_points.add(len(points)-1)
for point,co in zip(spline.bezier_points,points):
    point.co=Vector(co)/1000
    point.handle_left_type=point.handle_right_type='AUTO'
hose=objects.new('B03  Hose',curve)
fittings.objects.link(hose)
curve.materials.append(chrome)

box('Soap shelf',(3050,1035,1060),(340,150,12))
rod('Bottle',(3115,1032,1066),(3115,1032,1190),25,cotton)
rod('Cap',(3115,1032,1190),(3115,1032,1210),14,chrome)
box('Soap',(3008,1030,1108),(87,45,84),ivory)
for x in (4110,4650):
    rod('Towel bracket',(x,960,990),(x,1035,990),13)
rod('Towel bar',(4095,1035,990),(4665,1035,990),10)
box('Towel',(4380,1051,749),(446,12,504),cotton)
box('Towel fold',(4380,1035,1000),(446,44,9),cotton)
box('Towel back',(4380,1019,815),(446,12,370),cotton)
for i in range(20):
    x=4171+22*i
    rod('Fringe',(x,1051,500),(x+3,1051,454+4*(i%3)),3,cotton,6)

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
