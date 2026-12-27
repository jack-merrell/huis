exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
from mathutils import Vector
bed=bpy.data.objects['Forti | move bed']
center=bed.matrix_world@Vector((1.1,0,0))
col=group('Lounge | GULLSUDARE',furniture)
root=pivot('GULLSUDARE | bed centre',(center.x,center.y,1.946))
print(root.location)
exec('def lathe'+open('pendant.py').read().split('def lathe')[1].split('shade=lathe')[0])
paper=mat('GULLSUDARE | rice paper',(248,247,237))
angles=[math.radians(i) for i in range(-76,77,4)]
outer=[(350*math.cos(a),328*math.sin(a)) for a in angles]
lathe('GULLSUDARE | paper',outer+[(r-2,z) for r,z in reversed(outer)],paper)
for r,z in outer[::19]:
 lathe('GULLSUDARE | binding',[(r-2,z-2),(r+1,z-2),(r+1,z+2),(r-2,z+2)],paper)
disc('GULLSUDARE | cord',cloth,0,0,210,2.5,234)
disc('GULLSUDARE | socket',paper,0,0,160,18,50)
lathe('GULLSUDARE | canopy',[(2,442),(23,442),(52,480),(52,484),(2,484)],paper)
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - GULLSUDARE.blend',compress=True)
