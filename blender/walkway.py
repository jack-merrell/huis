"""Access gallery, in metres. Extents from the shell, details estimated from photos."""
import bpy, bmesh
from math import pi
from mathutils import Matrix

D = bpy.data
walls = D.collections['02  Walls & openings']
roof = D.collections['00  Ceiling | toggle']
deck = D.collections['01  Floors & balcony']
white = D.objects['D01  Entrance | jamb A'].active_material

for obj in list(D.objects):
    if obj.name.startswith('Gallery | ') and any(c in (deck, roof, walls) for c in obj.users_collection):
        D.objects.remove(obj,do_unlink=True)

def finish(name, rgb, rough=.65):
    m = D.materials.get('07 / Gallery · '+name) or D.materials.new('07 / Gallery · '+name)
    m.diffuse_color = (*rgb,1)
    m.roughness = rough
    return m

concrete = finish('concrete',(.37,.345,.31))
steel = finish('galvanised steel',(.39,.43,.45),.36)
timber = [finish('weathered timber '+str(i),(t,t*.79,t*.59)) for i,t in enumerate((.215,.173,.195))]
panel = finish('blue grey',(.34,.397,.41))
enamel = finish('fuse cupboard',(.51,.455,.43),.23)
dark = finish('hardware',(.025,.03,.038),.24)

def part(name,mat,pos,size,collection=walls,round_face=False):
    mesh = D.meshes.new(name)
    bm = bmesh.new()
    if round_face:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=size[0],
                              radius2=size[0], depth=size[1])
        bm.transform(Matrix.Rotation(pi/2,4,'X'))
    else:
        bmesh.ops.create_cube(bm,size=1)
        bm.transform(Matrix.Diagonal((*size,1)))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    o = D.objects.new('Gallery | '+name,mesh)
    collection.objects.link(o)
    o.location = pos

# Two concrete panels span four guard bays.
left, right = -.25, 10.44
span = right-left
mid = (left+right)/2
part('soffit',concrete,(mid,-.975,2.51),(span,1.45,.16),roof)
part('kerb',concrete,(mid,-1.639,.018),(span,.122,.096),deck)
for i in range(2):
    x = left+(i+.5)*span/2
    part('deck',concrete,(x,-.975,-.105),(span/2-.003,1.45,.15),deck)
for i in range(4):
    x = left+(i+.5)*span/4
    for row in range(6):
        part('guard board',timber[(row+i)%3],(x,-1.668,.17+.159*row),
             (span/4-.006,.036,.149),walls)
for i in range(5):
    x = left+.035+i*(span-.07)/4
    part('post',steel,(x,-1.62,1.248),(.055,.055,2.364))
    part('cross beam',concrete,(max(left+.085,min(right-.085,x)),-.975,2.315),
             (.17,1.45,.23),roof)
part('rail cap',steel,(mid,-1.647,1.053),(span,.096,.027),walls)
# Closed service door to the left of the entrance, seen from the gallery.
part('fuse surround',white,(5.55,-.275,1.055),(.76,.05,2.11))
part('fuse door',enamel,(5.55,-.31,1.036),(.691,.02,2.028))
for z in (.23,1.04,1.853):
    part('hinge',dark,(5.202,-.321,z),(.014,.014,.086))
part('latch',steel,(5.848,-.327,1.045),(.012,.014),round_face=True)
part('bell panel',panel,(6.114,-.268,1.055),(.368,.036,2.11))
part('jamb',white,(6.281,-.292,1.055),(.036,.048,2.11))
part('doorbell',dark,(6.207,-.302,1.265),(.045,.032,.089))
part('push button',white,(6.207,-.324,1.268),(.013,.012),round_face=True)
part('number plate',white,(6.084,-.29,1.508),(.118,.008,.102))
font = D.curves.new('65B','FONT')
font.body = '65B'
font.align_x = font.align_y = 'CENTER'
font.size = .053
font.extrude = .001
font.resolution_u = 4
label = D.objects.new('Gallery | 65B',font)
walls.objects.link(label)
font.materials.append(dark)
label.location = (6.084,-.296,1.508)
label.rotation_euler.x = pi/2
bpy.context.view_layer.update()
mesh = D.meshes.new_from_object(label.evaluated_get(bpy.context.evaluated_depsgraph_get()))
letters = D.objects.new('Gallery | lettering 65B',mesh)
walls.objects.link(letters)
letters.matrix_world = label.matrix_world.copy()
D.objects.remove(label,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
