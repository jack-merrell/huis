"""One-time fitting update, in metres. IKEA 904.049.83, 260 mm shade, 280 mm total."""
import bpy
from math import pi, sin, cos, tau
from mathutils import Vector

D = bpy.data

def finish(name, color, glow=0):
    mat = D.materials.new(name)
    mat.diffuse_color = (*color,1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .34
    shader.inputs['Emission Color'].default_value = mat.diffuse_color
    shader.inputs['Emission Strength'].default_value = glow
    return mat

def turned(collection, name, origin, profile, mat):
    n = 40
    vertices = [(r*cos(i*tau/n),r*sin(i*tau/n),z) for r,z in profile for i in range(n)]
    faces = [(j+i,j+(i+1)%n,j+n+(i+1)%n,j+n+i)
             for j in range(0,len(vertices)-n,n) for i in range(n)]
    faces += [tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
    mesh = D.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(mat)
    for face in mesh.polygons[:-2]:
        face.use_smooth = True
    obj = D.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.location = origin
    return obj

# Round the two mattress returns and the two shoulder bends of each back rail.
group = D.collections['Bumbba | Brown Sugar']
arm = D.objects['Bumbba | Arm support']
for obj in list(group.objects):
    if obj.name.startswith('Bumbba | Beige'):
        D.objects.remove(obj,do_unlink=True)
for y in (.499,1.441):
    path = [(.55,y-.25,.214)]
    angles = [i*pi/12 for i in range(7)]
    for sign in (-1,1):
        side = y+sign*.25
        bottom = [(.06-.044*sin(a),side,.258-.044*cos(a)) for a in angles]
        top = [(.016,side-sign*.044*(1-cos(a)),.746+.044*sin(a)) for a in angles]
        path.extend(bottom+top if sign<0 else reversed(bottom+top))
    path.append((.55,y+.25,.214))
    curve = arm.data.copy()
    curve.use_fill_caps = True
    spline = curve.splines[0]
    assert len(spline.points)==len(path)
    for point,co in zip(spline.points,path):
        point.co=(*co,1)
    group.objects.link(D.objects.new('Bumbba | Back rail',curve))

# Keep the dark spray plate inside a continuous chrome lip, with one shared rim.
old = D.objects['B03  Shower head']
plate = D.objects['B03  Spray face']
group, chrome, rubber = old.users_collection[0], old.active_material, plate.active_material
D.objects.remove(old,do_unlink=True)
D.objects.remove(plate,do_unlink=True)
head = turned(group,'B03  Shower head',(3.164,1.39,1.884),
              [(.051,0),(.052,-.002),(.056,-.002),(.06,.002),(.06,.012),
               (.057,.018),(.046,.024),(.022,.029),(.009,.03)],chrome)
head.rotation_euler = Vector((-.46,0,1)).to_track_quat('Z','Y').to_euler()
head.data.materials.append(rubber)
head.data.polygons[-2].material_index=1

# Only the inward face at the headboard. Preserve the master side of the partition.
wall = D.objects['Walls | unified shell']
paint = wall.data.materials[0].copy()
paint.name = '01 / Perfection Mat · Genade'
paint.diffuse_color = (.871,.79,.695,1)
paint.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = paint.diffuse_color
wall.data.materials.append(paint)
faces = [f for f in wall.data.polygons if all(abs(wall.data.vertices[i].co.x)<.0001
         and wall.data.vertices[i].co.y>4.4 for i in f.vertices)]
assert len(faces)==1
faces[0].material_index=len(wall.data.materials)-1

# Keep the PS diffuser and parented Cycles light together.
ps = D.objects['PS 806.085.32']
ps.location = (.22,4.1,0)
ps.rotation_euler.z = pi
D.objects['PS | bedside glow'].name='PS | small bedroom glow'

group = D.collections.new('Room lights | DEJSA')
parent = next(c for c in D.collections if 'Room lights | PS yellow' in c.children)
parent.children.link(group)
origin = (.175,5.398,.5)
turned(group,'DEJSA | Beige base',origin,
       [(.055,0),(.06,.002),(.062,.006),(.063,.143),(.06,.149)],
       finish('DEJSA | Beige glass',(.76,.583,.45)))
shade = turned(group,'DEJSA | Opal shade',origin,
       [(.058,.148),(.09,.15),(.109,.157),(.121,.168),(.128,.183),(.13,.2),
        (.128,.22),(.122,.236),(.112,.25),(.097,.262),(.078,.271),(.052,.277),(.022,.28)],
       finish('DEJSA | Opal white',(.98,.93,.845),1.4))
data = D.lights.new('DEJSA glow','POINT')
data.energy, data.shadow_soft_size, data.color = 5,.115,(1,.68,.39)
glow = D.objects.new('DEJSA glow',data)
D.collections['06 | Practical lights'].objects.link(glow)
glow.parent=shade
glow.location.z=.31
bpy.context.view_layer.update()
assert all(shade.name in s.objects for s in D.scenes)
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
