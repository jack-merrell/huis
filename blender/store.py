"""Rebuild the bedroom store door and empty shelving. Dimensions in metres."""
import bpy, bmesh
from math import radians
from mathutils import Matrix

data = bpy.data
frame = data.collections['3  Room partitions']
white = data.objects['D01  Entrance | closed leaf'].active_material
steel = data.objects['D01  Entrance | handle stem'].active_material
shelves = data.collections.get('Store shelving')
if shelves is None:
    shelves = data.collections.new('Store shelving')
    data.collections['09  Furniture | your designs'].children.link(shelves)

for obj in list(data.objects):
    if obj.name.startswith(('Store access |', 'D08  Store |', 'Berging |')):
        if 'threshold' in obj.name:
            obj.name = 'D08  Store | threshold'
        else:
            data.objects.remove(obj, do_unlink=True)

# Right hinge as seen from the bedroom. The viewer reverses this rotation.
hinge = Matrix.Translation((2.73, .03, 0)) @ Matrix.Rotation(radians(81), 4, 'Z')

def part(label, center, size, material=white, moving=False, shelf=False, axis=None):
    name = ('Berging | ' if shelf else 'D08  Store | ') + label
    mesh = data.meshes.new(name)
    bm = bmesh.new()
    if axis:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=size[0],
                              radius2=size[0], depth=size[1])
        bm.transform(Matrix.Rotation(radians(90), 4, axis))
    else:
        bmesh.ops.create_cube(bm, size=1)
        bm.transform(Matrix.Diagonal((*size, 1)))
    bm.to_mesh(mesh)
    bm.free()
    obj = data.objects.new(name, mesh)
    (shelves if shelf else frame).objects.link(obj)
    mesh.materials.append(material)
    obj.matrix_world = (hinge if moving else Matrix.Identity(4)) @ Matrix.Translation(center)

for y in (.0125, .8475):
    part('jamb', (2.788, y, 1.02), (.156, .025, 2.04))
part('frame head', (2.788, .43, 2.0275), (.156, .81, .025))
part('open leaf', (0, .4, 1.011), (.036, .8, 1.998), moving=True)
for side in (-1, 1):
    part('lever plate', (side*.021, .735, 1), (.006, .034, .165), steel, True)
    part('handle stem', (side*.045, .735, 1.03), (.01, .042), steel, True, axis='Y')
    part('lever', (side*.066, .687, 1.03), (.01, .116), steel, True, axis='X')
part('open leaf hook', (.042, .4, 1.72), (.048, .012, .012), steel, True)
part('open leaf hook tip', (.06, .4, 1.74), (.012, .012, .03), steel, True)

for z in (1.47, 1.77, 2.07):
    part('left shelf', (3.69, .695, z), (1.66, .33, .018), shelf=True)
    part('end shelf', (4.685, .43, z), (.33, .86, .018), shelf=True)
part('left rail', (3.69, .625, 1.39), (.012, 1.66), steel, shelf=True, axis='Y')
part('end rail', (4.52, .43, 1.39), (.012, .86), steel, shelf=True, axis='X')
for x in (2.94, 4.435):
    part('rail bracket', (x, .625, 1.43), (.014, .022, .08), steel, shelf=True)
bpy.ops.wm.save_as_mainfile(filepath=data.filepath, compress=True)
