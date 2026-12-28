"""Run in apartment.blend to pack the same seven prints used by Three.js."""
from pathlib import Path
import json
import bpy

root = Path(bpy.data.filepath).parent.parent
prints = json.loads((root / 'src/prints.json').read_text())
for frame, name in prints.items():
    sheet = bpy.data.objects['Picture | ' + frame]
    mesh = sheet.data
    path = root / 'public/prints' / (name + '.jpg')
    image = bpy.data.images.load(str(path), check_existing=True)
    image.colorspace_settings.name = 'sRGB'
    image.pack()
    image.filepath = bpy.path.relpath(str(path))

    # The wall faces -X, so right on the print is -Y. Fit without cropping.
    uv = mesh.uv_layers.get('Print') or mesh.uv_layers.new(name='Print')
    width, height = sheet.dimensions.yz
    scale = min(width / image.size[0], height / image.size[1])
    for loop in mesh.loops:
        _, y, z = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (.5-y/(image.size[0]*scale), .5+z/(image.size[1]*scale))

    label = 'Gallery print | ' + name
    mat = bpy.data.materials.get(label) or bpy.data.materials.new(label)
    mat.diffuse_color = (1, 1, 1, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    def node(kind, x):
        n = nodes.new(kind)
        n.location = (x, 0)
        return n

    coords = node('ShaderNodeUVMap', -1000)
    coords.uv_map = uv.name
    tex = node('ShaderNodeTexImage', -790)
    tex.image = image
    tex.extension = 'CLIP'
    links.new(coords.outputs['UV'], tex.inputs['Vector'])
    # White paper shows through in the unprinted margins.
    mix = node('ShaderNodeMixRGB', -450)
    mix.inputs[1].default_value = (1, 1, 1, 1)
    links.new(tex.outputs['Alpha'], mix.inputs[0])
    links.new(tex.outputs['Color'], mix.inputs[2])
    paper = node('ShaderNodeBsdfPrincipled', -200)
    paper.inputs['Roughness'].default_value = .9
    links.new(mix.outputs[0], paper.inputs['Base Color'])
    links.new(paper.outputs[0], node('ShaderNodeOutputMaterial', 150).inputs['Surface'])
    sheet.active_material = mat

bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
