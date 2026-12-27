"""Rebuild the pine floors and tiled entrance in the open apartment scene, without saving.

Pitch and end joints are estimates from photographs. Keep the traced room
outlines, floor datum and 20 mm build-up. All distances are metres.
"""
import json
import random

import bpy
from mathutils import Vector

ROOMS = ('Balcony bedroom | Werkkamer', 'Living room | Woonkamer', 'Front bedroom | Slaapkamer')
PITCH = .16
TONES = ('D2A16E', 'E3BC8F', 'DAAF80', 'ECCDA5', 'C28D60')


TILES = ('694638','594D47','494342','855C41','74655A','857D74')


def finish(tint,tiled):
    name = ('Hall tile / ' if tiled else 'Pine / ') + tint
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*[((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(tint)], 1)
    mat.roughness = .56 if tiled else .43
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = mat.roughness

    def node(kind, x, y):
        n = tree.nodes.new('ShaderNode'+kind)
        n.location = (x, y)
        return n

    # UVs are in metres, with a different origin on every piece.
    uv = node('TexCoord', -1330, 100)
    scale = node('VectorMath', -1110, 100)
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (6, 18, 1) if tiled else (64, 2.8, 1)
    tree.links.new(uv.outputs['UV'], scale.inputs[0])
    noise = node('TexNoise', -890, 100)
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 7 if tiled else 4
    noise.inputs['Distortion'].default_value = .29
    tree.links.new(scale.outputs[0], noise.inputs['Vector'])
    ramp = node('ValToRGB', -650, 140)
    ramp.label = 'Mineral variation' if tiled else 'Latewood and sapwood'
    tree.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    colors = ramp.color_ramp.elements
    colors[0].position, colors[1].position = .26, .72
    for stop, factor in [(colors[0], .59), (colors[1], 1.14),
                         (colors.new(.45), .99), (colors.new(.56), .88)]:
        stop.color = (*[min(c*factor, 1) for c in mat.diffuse_color[:3]], 1)
    if tiled:
        # A broken, lighter mineral streak like the worn highlights in the hall.
        colors[3].color = (*[min(c*1.72+.05,1) for c in mat.diffuse_color[:3]],1)
    tree.links.new(ramp.outputs[0], bsdf.inputs['Base Color'])
    bump = node('Bump', -340, -230)
    bump.inputs['Strength'].default_value = .17
    bump.inputs['Distance'].default_value = .00045
    tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def clip(points, axis, bound, sign):
    result = []
    for a, b in zip(points[-1:] + points[:-1], points):
        da, db = (a[axis]-bound)*sign, (b[axis]-bound)*sign
        if da*db < 0:
            t = da/(da-db)
            result.append(tuple(x+t*(y-x) for x, y in zip(a, b)))
        if db >= 0:
            result.append(b)
    return result


def build(obj, seed, tiled=False):
    rng = random.Random(seed)
    old = obj.data
    if 'finish_outline' not in obj:
        top = max(old.polygons, key=lambda p:p.normal.z)
        outline = [(obj.matrix_world @ old.vertices[i].co).xy[:] for i in top.vertices]
        obj['finish_outline'] = json.dumps(outline)
    outline = json.loads(obj['finish_outline'])
    left, right = min(x for x,y in outline), max(x for x,y in outline)
    count = round((right-left)/PITCH)
    pitch = (right-left)/count
    if tiled:
        # Centre the pattern across the narrow part of the hall.
        pitch = .30
        left = 2.816
        count = 16
    inv = obj.matrix_world.inverted()
    vertices, faces, tones, uvs = [], [], [], []
    for row in range(count):
        strip = clip(outline, 0, left+row*pitch, 1)
        strip = clip(strip, 0, left+(row+1)*pitch, -1)
        start = min(y for x,y in strip)
        end = max(y for x,y in strip)
        if tiled:
            stops = [start]+[.245+i*pitch for i in range(14) if start < .245+i*pitch < end]+[end]
        else:
            # Alternate joint positions, leaving full-length boards near the returns.
            cut = start + (.76 if row%2 else 1.93) + rng.uniform(-.27,.46)
            stops = [start, cut]
            if end-cut > 2.98:
                stops.append(cut+rng.uniform(1.86,2.32))
            stops.append(end)
        for low, high in zip(stops, stops[1:]):
            poly = clip(clip(strip, 1, low, 1), 1, high, -1)
            n, idx = len(poly), len(vertices)
            assert n >= 3 and high-low > (.01 if tiled else .4)
            u, v = rng.random()*5, rng.random()*5
            for z in (-.02, 0):
                for x,y in poly:
                    vertices.append(inv @ Vector((x,y,z)))
                    uvs.append((x-left-row*pitch+u, y-low+v))
            faces.append(tuple(reversed(range(idx,idx+n))))
            faces.append(tuple(range(idx+n,idx+2*n)))
            for i in range(n):
                a, b = idx+i, idx+(i+1)%n
                faces.append((a,b,b+n,a+n))
            if tiled:
                tone = rng.choices(range(len(TILES)), weights=(22,19,21,18,14,6))[0]
            else:
                tone = rng.choices(range(len(TONES)), weights=(20,28,30,16,6))[0]
            tones.extend([tone]*(n+2))

    mesh = bpy.data.meshes.new(obj.name+(' | tiles' if tiled else ' | pine'))
    mesh.from_pydata(vertices, [], faces)
    for tint in (TILES if tiled else TONES):
        mesh.materials.append(finish(tint,tiled))
    for face, tone in zip(mesh.polygons, tones):
        face.material_index = tone
    uv = mesh.uv_layers.new(name='Floor finish')
    for loop in mesh.loops:
        uv.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.update()
    assert not mesh.validate()
    obj.data = mesh
    if not old.users:
        bpy.data.meshes.remove(old)
    bevel = obj.modifiers.get('Eased joints') or obj.modifiers.new('Eased joints','BEVEL')
    bevel.width, bevel.segments = .00065, 2
    if tiled:
        grout = bpy.data.materials.get('Hall / warm grey grout')
        if not grout:
            grout = bpy.data.materials.new('Hall / warm grey grout')
            grout.diffuse_color = (.56,.49,.42,1)
            grout.use_nodes = True
            grout.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = grout.diffuse_color
        mesh.materials.append(grout)
        bevel.width, bevel.material = .0016, len(TILES)
    obj['Estimated pitch (mm)'] = round(pitch*1000, 2)
    print(obj.name,count,'courses',sum(p.normal.z > .99 for p in mesh.polygons),'tiles' if tiled else 'planks')


if __name__ == '__main__':
    for i, name in enumerate(ROOMS):
        build(bpy.data.objects[name], 2026+i)
    build(bpy.data.objects['Entrance | Entree'], 2028, tiled=True)
