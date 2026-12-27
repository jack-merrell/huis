"""Apply the TIDTABELL 505.618.52 finish to the existing 2 × 3 m rug."""
import bpy


def flatweave(rug):
    mat = bpy.data.materials.get('03 / TIDTABELL · beige wool')
    if not mat:
        mat = bpy.data.materials.new('03 / TIDTABELL · beige wool')
    mat.diffuse_color = (.687, .571, .418, 1)
    mat.roughness = .93
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()

    def node(kind, x, y):
        n = tree.nodes.new('ShaderNode'+kind)
        n.location = (x, y)
        return n

    uv = node('TexCoord', -1080, 0).outputs['Object']
    yarn = node('VectorMath', -850, 200)
    yarn.operation = 'MULTIPLY'
    yarn.inputs[1].default_value = (2, 55, 1)
    tree.links.new(uv, yarn.inputs[0])
    noise = node('TexNoise', -650, 200)
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 3
    tree.links.new(yarn.outputs[0], noise.inputs['Vector'])
    beige = node('ValToRGB', -410, 200)
    beige.label = 'Natural wool mélange'
    a,b = beige.color_ramp.elements
    a.position, b.position = .2, .8
    a.color, b.color = (.49,.38,.26,1), (.87,.77,.61,1)
    tree.links.new(noise.outputs['Fac'], beige.inputs['Fac'])

    # Crossed threads perturb the surface normal only. Alpha stays at one.
    weave = node('Math', -440, -170)
    weave.operation = 'MULTIPLY'
    for i,axis in enumerate(('X','Y')):
        wave = node('TexWave', -740, -200-i*420)
        wave.bands_direction = axis
        wave.inputs['Scale'].default_value = (100,70)[i]
        tree.links.new(uv, wave.inputs['Vector'])
        tree.links.new(wave.outputs['Fac'], weave.inputs[i])
    bump = node('Bump', -200, -200)
    bump.inputs['Distance'].default_value = .00055
    bump.inputs['Strength'].default_value = .36
    tree.links.new(weave.outputs[0], bump.inputs['Height'])
    bsdf = node('BsdfPrincipled', 50, 180)
    bsdf.inputs['Roughness'].default_value = mat.roughness
    bsdf.inputs['Sheen Weight'].default_value = .2
    tree.links.new(beige.outputs[0], bsdf.inputs['Base Color'])
    tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    tree.links.new(bsdf.outputs[0], node('OutputMaterial',410,180).inputs[0])
    rug.active_material = mat
    rug['Product'] = 'IKEA TIDTABELL 505.618.52 · 2000 × 3000 × 6 mm'


if __name__ == '__main__':
    flatweave(bpy.data.objects['TIDTABELL | 200 × 300'])
