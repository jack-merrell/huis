"""One-time setup. Run in the apartment file before scene 06 exists."""
import bpy
from math import radians, sin, cos
from mathutils import Vector

D = bpy.data
name = '06  Photorealistic | Cycles'
assert name not in D.scenes
source = D.scenes['01  Apartment | full height']
scene = D.scenes.new(name)
for collection in source.collection.children:
    if collection.name[:2] in {'00','01','02','03','08','09'}:
        scene.collection.children.link(collection)
assert D.objects['Ceiling | underside 2430 mm'].active_material == D.objects['Walls | unified shell'].active_material
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'MILLIMETERS'
r = scene.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y, r.resolution_percentage = 3840,2160,100
r.image_settings.file_format = 'PNG'
r.image_settings.color_depth = '16'
r.filepath = '//renders/Huis-'
c = scene.cycles
c.samples, c.preview_samples = 512,48
c.use_adaptive_sampling, c.adaptive_threshold = True,.008
c.use_denoising, c.denoiser = True,'OPENIMAGEDENOISE'
c.use_preview_denoising = True
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 14,7,6
c.transparent_max_bounces, c.transmission_bounces = 20,12
c.sample_clamp_indirect = 10
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -1

def group(label,parent):
    col=D.collections.new(label)
    parent.children.link(col)
    return col

rig=group('Render only | Cycles',scene.collection)
cameras=group('06 | Architectural cameras',rig)
day=group('06 | Sun',rig)
lamps=group('06 | Practical lights',rig)

def add(col,label,data):
    obj=D.objects.new(label,data)
    col.objects.link(obj)
    return obj

def camera(label,xy,target,height,lens):
    cam=D.cameras.new(label)
    cam.lens,cam.clip_start,cam.clip_end=lens,.025,100
    cam.shift_y=-.066
    obj=add(cameras,label,cam)
    obj.location=(*xy,height)
    obj.rotation_euler=Vector((target[0]-xy[0],target[1]-xy[1],0)).to_track_quat('-Z','Y').to_euler()
    return obj

scene.camera=camera('01 | Living towards windows',(7.35,4.88),(8.37,8.46),1.42,23)
camera('02 | Dining from sofa',(9.49,8.48),(6.24,6.56),1.36,26)
camera('03 | Kitchen and bar',(8.13,6.11),(8.92,2.65),1.48,25)
camera('04 | Balcony bedroom',(4.01,4.86),(1.14,6.94),1.38,24)
camera('05 | Small bedroom',(1.89,4.04),(1.22,1.42),1.39,23)

# SunCalc, Amsterdam, 15 April 2026 11:00 CEST. Local +Y points at 164 degrees.
az,alt=radians(127.8123-164),radians(36.3577)
scene.world=D.worlds.new('Amsterdam | April morning')
scene.world.use_nodes=True
tree=scene.world.node_tree
sky=tree.nodes.new('ShaderNodeTexSky')
sky.location=(-570,240)
sky.sky_type='MULTIPLE_SCATTERING'
sky.sun_elevation=alt
sky.sun_rotation=-az
sky.sun_disc=False
bg=tree.nodes.get('Background')
bg.inputs['Strength'].default_value=.25
tree.links.new(sky.outputs[0],bg.inputs[0])
sun=add(day,'April 15 | 11.00 CEST',D.lights.new('Daylight','SUN'))
sun.location=(5,5,5)
sun.rotation_euler=(-Vector((sin(az)*cos(alt),cos(az)*cos(alt),sin(alt)))).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4.0
sun.data.angle=radians(.65)
sun.data.color=(1,.878,.732)

def practical(host,label,pos,watts,radius,color=(1,.61,.34)):
    obj=add(lamps,label,D.lights.new(label,'POINT'))
    obj.parent=D.objects[host]
    obj.matrix_parent_inverse=obj.parent.matrix_world.inverted()
    obj.location=pos
    obj.data.energy=watts
    obj.data.shadow_soft_size=radius
    obj.data.color=color

practical('Opal bulb','Compass | 2700 K',(6.29,6.64,1.52),7,.036)
practical('GULLSUDARE | paper','Paper | 2700 K',(1.1,6.535,1.91),14,.10)
practical('GULLSUDARE | paper small','Small paper | 2700 K',(1.365,2.155,2.03),10,.075)
practical('VARMBLIXT | orange ring','Amber wall light',(10.008,4.055,1.73),2,.105,(1,.28,.045))
practical('Corner | gradient diffuser','Signe | warm white',(10.01,9.14,1.31),4,.05)
strip=lamps.objects[-1]
strip.data.type='AREA'
strip.data.shape='RECTANGLE'
strip.data.size,strip.data.size_y=.023,1.12
strip.rotation_euler=Vector((.55,1,0)).to_track_quat('-Z','Y').to_euler()

# Renderer-specific outputs keep the existing material IDs and preview shaders.
def surface(mat):
    tree=mat.node_tree
    out=tree.nodes.new('ShaderNodeOutputMaterial')
    out.target='CYCLES'
    out.label='Cycles only'
    out.location=(380,-720)
    return tree,out.inputs[0]

def shader(t,kind,x,y):
    node=t.nodes.new('ShaderNode'+kind)
    node.location=x,y
    return node

for m in D.materials:
    textile=m.name.startswith(('14 /','Forti | linen','Forti | stone','25 /','26 /','27 /'))
    paint=m.name.startswith(('01 / Walls','02 / Section'))
    wood=m.name.startswith(('Forti | Oak','23 / Birch','07 / Worktop','08 / Bar','PS 2026 | pine'))
    if not (textile or paint or wood):continue
    tree,out=surface(m)
    p=shader(tree,'BsdfPrincipled',0,-720)
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=.86 if textile else .81 if paint else .41
    if textile:p.inputs['Sheen Weight'].default_value=.24
    coords=shader(tree,'TexCoord',-1100,-720)
    scale=shader(tree,'VectorMath',-890,-720)
    scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(4,74,50) if wood else (540,)*3 if textile else (245,)*3
    tree.links.new(coords.outputs['Object'],scale.inputs[0])
    grain=shader(tree,'TexNoise',-680,-720)
    grain.inputs['Scale'].default_value=1
    grain.inputs['Detail'].default_value=3
    tree.links.new(scale.outputs[0],grain.inputs[0])
    bump=shader(tree,'Bump',-280,-940)
    bump.inputs['Distance'].default_value=.00055 if textile else .00023
    bump.inputs['Strength'].default_value=.24 if textile else .13
    tree.links.new(grain.outputs[0],bump.inputs['Height'])
    tree.links.new(bump.outputs[0],p.inputs['Normal'])
    if not paint:
        mix=shader(tree,'MixRGB',-360,-680)
        mix.inputs[1].default_value=tuple(x*(.6 if wood else .72) for x in m.diffuse_color[:3])+(1,)
        mix.inputs[2].default_value=tuple(min(x*1.24,1) for x in m.diffuse_color[:3])+(1,)
        tree.links.new(grain.outputs[0],mix.inputs[0])
        tree.links.new(mix.outputs[0],p.inputs[0])
    tree.links.new(p.outputs[0],out)

tree,out=surface(D.materials['12 / Clear glazing'])
mix=shader(tree,'MixShader',90,-720)
glass=shader(tree,'BsdfGlass',-230,-720)
glass.inputs['IOR'].default_value=1.5
glass.inputs['Roughness'].default_value=.012
clear=shader(tree,'BsdfTransparent',-230,-950)
path=shader(tree,'LightPath',-470,-560)
tree.links.new(path.outputs['Is Shadow Ray'],mix.inputs[0])
tree.links.new(glass.outputs[0],mix.inputs[1])
tree.links.new(clear.outputs[0],mix.inputs[2])
tree.links.new(mix.outputs[0],out)

tree,out=surface(D.materials['GULLSUDARE | rice paper'])
mix=shader(tree,'MixShader',100,-720)
mix.inputs[0].default_value=.65
for i,kind in enumerate(('BsdfDiffuse','BsdfTranslucent')):
    node=shader(tree,kind,-170,-720-i*210)
    node.inputs[0].default_value=(.95,.91,.84,1)
    tree.links.new(node.outputs[0],mix.inputs[i+1])
tree.links.new(mix.outputs[0],out)
