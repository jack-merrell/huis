"""One-off addition of Bumbba 53802574348627 in the small bedroom.
The folded envelope is 1900 x 900 x 890 mm. Cushion profiles are estimates.
"""
import bpy
import bmesh
from mathutils import Matrix

for obj in list(bpy.data.objects):
    if obj.name.split('.')[0] in {'B03  Towel', 'B03  Towel fold', 'B03  Towel back', 'B03  Fringe'}:
        bpy.data.objects.remove(obj, do_unlink=True)

group = bpy.data.collections.new('Bumbba | Brown Sugar')
bpy.data.collections['09  Furniture | your designs'].children.link(group)


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Roughness'].default_value = .81
    return mat


fabric = material('Brown Sugar | corduroy', (.48,.233,.083))
beige = material('Beige | L support', (.78,.664,.497))
nodes = fabric.node_tree.nodes
link = fabric.node_tree.links.new
wave = nodes.new('ShaderNodeTexWave')
wave.bands_direction = 'DIAGONAL'
wave.inputs['Scale'].default_value = 52
link(nodes.new('ShaderNodeTexCoord').outputs['Object'], wave.inputs['Vector'])
bump = nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value = .001
bump.inputs['Strength'].default_value = .32
link(wave.outputs['Fac'], bump.inputs['Height'])
link(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])


def block(name, center, size, radius, mat=fabric, lean=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size,1)))
    bmesh.ops.bevel(bm, geom=list(bm.edges)+list(bm.verts), offset=radius, profile=.5, segments=6 if mat==fabric else 3)
    for vert in bm.verts:
        vert.co.x -= vert.co.z*lean
    for face in bm.faces:
        face.smooth = mat==fabric
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new('Bumbba | '+name,mesh)
    group.objects.link(obj)
    obj.location = center


# Long edge along the right wall when facing the gallery. Leave the sill clear.
block('Base', (.47,.97,.104), (.90,1.90,.208), .037)
block('Seat', (.47,.97,.325), (.90,1.90,.210), .042)
for y in (.499,1.441):
    block('Back cushion', (.202,y,.66), (.275,.935,.46), .092, lean=.125)
    block('Beige foot', (.293,y,.214), (.546,.50,.012), .004, beige)
    block('Beige upright', (.026,y,.507), (.012,.50,.588), .004, beige)

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
