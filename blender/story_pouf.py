"""One-time addition of the 49 × 49 × 40 cm HAY Story Blue pouf."""
import bpy
from math import sin, cos, tau
from mathutils import Vector

D = bpy.data
name = 'HAY | Story Blue pouf'
assert not D.objects.get(name)
seat = D.objects['Lobi | Left cushion']
centre = sum((seat.matrix_world @ Vector(p) for p in seat.bound_box), Vector()) / 8
D.objects['Ottoman | Clay grey melange'].location.y = centre.y

# Loft the fabric through the bottom roll, belly, pinched welt and soft crown.
rings = [
    (.172,.000),(.211,.004),(.229,.013),(.238,.032),
    (.242,.075),(.244,.15),(.243,.24),(.240,.313),(.237,.347),
    (.236,.358),(.238,.362),(.236,.365),(.229,.368),
    (.214,.373),(.184,.380),(.142,.388),(.092,.396),(.045,.399)]
N = 64
verts, faces = [], []
for r,h in rings:
    for i in range(N):
        a = tau*i/N
        x,y = cos(a),sin(a)
        s = (x**10+y**10)**(-.1)
        corner = (2*x*y)**6
        seam = min(1,h/.34)*(r/.238)**5
        ripple = .0017*sin(7*a+12*h)+.001*cos(13*a-18*h)
        radius = r*s + ripple*r/.245 + .006*corner*seam
        z = h + seam*(.019*corner+.003*sin(5*a))
        verts.append((radius*x,radius*y,z))
for j in range(len(rings)-1):
    for i in range(N):
        a,b=j*N+i,j*N+(i+1)%N
        faces.append((a,b,b+N,a+N))
for z in (0,.4):
    c=len(verts)
    verts.append((0,0,z))
    for i in range(N):
        a,b=i,(i+1)%N
        start=(len(rings)-1)*N
        faces.append((start+a,start+b,c) if z else (b,a,c))
# Fit the outer envelope exactly, including seam variation.
verts=list(map(list,verts))
for axis,size in enumerate((.49,.49,.4)):
    lo,hi=min(p[axis] for p in verts),max(p[axis] for p in verts)
    for p in verts:
        p[axis]=(p[axis]-lo)*size/(hi-lo)-(size/2 if axis<2 else 0)
mesh=D.meshes.new(name)
mesh.from_pydata(verts,[],faces)
mesh.update()
for face in mesh.polygons:
    face.use_smooth=True
obj=D.objects.new(name,mesh)
D.objects['Forti | 180 × 200 mattress'].users_collection[0].objects.link(obj)
obj.location=(2.412,6.535,.006)
mat=D.materials['Forti | linen'].copy()
mat.name='Story Blue | cotton blend'
mat.diffuse_color=(.34,.425,.56,1)
for node in mat.node_tree.nodes:
    if node.type=='BSDF_PRINCIPLED':
        node.inputs['Base Color'].default_value=mat.diffuse_color
        node.inputs['Roughness'].default_value=.92
    if node.type=='MIX_RGB':
        node.inputs[1].default_value=(.024,.052,.12,1)
        node.inputs[2].default_value=(.78,.85,.96,1)
    if node.type=='VALTORGB':
        node.color_ramp.elements[0].position=.39
        node.color_ramp.elements[1].position=.61
mesh.materials.append(mat)
bpy.context.view_layer.update()
assert (obj.dimensions-Vector((.49,.49,.4))).length<1e-5
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
