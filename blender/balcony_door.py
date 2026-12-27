"""Photo-based D07 joinery, dimensions in mm from the existing hinge."""
import bpy
import bmesh
from math import atan2, cos, sin, radians
from mathutils import Matrix
D=bpy.data
prefix='D07  Balcony | '
hinge=(5.904675,8.18617,0)
angle=atan2(.10243,-.374975)
paint=D.materials['08 / Joinery · painted white']
steel=D.materials['10 / Fittings · stainless']
dark=D.materials['09 / Appliance glass and hardware']
collection=D.objects[prefix+'frame head'].users_collection[0]

def part(label,x,y,z,w,d,h,mat=paint,fixed=False,roundbar=False):
    name=prefix+label
    obj=D.objects.get(name)
    bm=bmesh.new()
    if roundbar:
        bmesh.ops.create_cone(bm,cap_ends=True,segments=16,radius1=w/2000,radius2=w/2000,depth=d/1000)
        bm.transform(Matrix.Rotation(radians(90),4,'X'))
    else:
        bmesh.ops.create_cube(bm,size=.001)
        bm.transform(Matrix.Diagonal((w,d,h,1)))
    mesh=D.meshes.new(label)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    if obj:
        obj.data=mesh
    else:
        obj=D.objects.new(name,mesh)
        collection.objects.link(obj)
    rotation=angle-radians(84) if fixed else angle
    obj.location=(hinge[0]+(x*cos(rotation)-y*sin(rotation))/1000,
                  hinge[1]+(x*sin(rotation)+y*cos(rotation))/1000,z/1000)
    obj.rotation_euler.z=rotation

# Fixed reveal, stepped casing on both sides, and low oak sill.
for x,end in [(-20,'A'),(798,'B')]:
    part('jamb '+end,x,0,1040,36,220,2080,fixed=True)
part('frame head',389,0,2060,782,220,40,fixed=True)
part('frame sill',389,0,5,782,218,10,D.materials['07 / Threshold · oak'],True)
for side in [-1,1]:
    for x,end in [(-32,'A'),(810,'B')]:
        part('frame casing '+end+str(side),x,side*119,1040,60,20,2080,fixed=True)
    part('frame casing head '+str(side),389,side*119,2050,782,20,60,fixed=True)

# Continuous uprights and a pair of inset horizontal boards.
for name,x in [('stile',42),('stile.001',736)]:
    part(name,x,0,1024,80,44,2022)
part('glazed leaf top',389,0,1994,614,44,82)
part('glazed leaf base',389,0,52,614,44,78)
part('glazed leaf lower board',389,0,155,614,31,128)
part('glazed leaf centre board',389,0,278,614,31,112)
part('glazed leaf divider',389,0,220.5,614,25,3)
part('glazed leaf bottom rail',389,0,382,614,44,96)
part('door glass',389,0,1191.5,614,10,1523,D.materials['12 / Clear glazing'])
for side,suffix in [(-1,''),(1,'.001')]:
    for x in [91,687]:
        part('glazed leaf bead '+str(x)+suffix,x,15*side,1191.5,18,20,1523)
    for z in [439,1944]:
        part('glazed leaf bead '+str(z)+suffix,389,15*side,z,578,20,18)
    part('handle stem plate'+suffix,734,side*25,972,36,6,164,steel)
    part('handle stem'+suffix,734,side*48,1010,23,40,23,steel,roundbar=True)
    part('lever'+suffix,684,side*68,1010,122,19,21,steel)
    part('handle stem cylinder'+suffix,734,side*31,927,18,6,18,steel,roundbar=True)
    part('handle stem keyway'+suffix,734,side*35,927,3,2,10,dark)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
