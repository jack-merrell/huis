exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Lounge | PS 2026 and Signe',furniture)
sofa=bpy.data.objects['Lobi 4S | move sofa']
sofa.location.y-=.165
sofa['Placement']='165 mm toward kitchen to clear stool'
root=pivot('Corner | PS 2026 | 450 mm setting',(10.016,9.187,.006))
root.rotation_euler.z=-math.pi/3
wood=mat('PS stool | birch',(229,198,158))
blue=mat('PS stool | blue',(15,78,186),.3)
disc('Corner | foot',wood,0,0,0,160,32,64)
disc('Corner | seat',wood,0,0,418,160,32,64)
# Interlocking notched uprights
path=[(4*math.cos(i*math.pi/2),116+10*i) for i in range(25)]
for side,z,t in [(-1,32,356),(1,116,418)]:
    loop=[(side*56,z),(side*56,t)]+([(4,t)] if t>356 else [])+path[::-1]+([(4,z)] if z<116 else [])
    n=len(loop)
    solid('Corner | upright',wood,[(x,y,h) for y in (-32,32) for x,h in loop],[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],(0,0,0))
for y in [-35,35]:
    box('Corner | blue strap',blue,0,y,250,116,6,46)
    disc('Corner | latch end',blue,58,y+3,273,23,6).rotation_euler.x=math.pi/2
box('Corner | strap return',blue,-61,0,250,6,76,46)
disc('Corner | pivot',alu,62,42,273,7,84).rotation_euler.x=math.pi/2
lever=box('Corner | lever',wood,78,0,152,24,54,135)
lever.rotation_euler.y=-.12
root=pivot('Signe | floor lamp estimate',(0,0,.45),root)
disc('Corner | Signe cylinder',black,0,0,0,55.5,247,48)
disc('Corner | base trim',cloth,0,0,0,56,5,48)
box('Corner | light bar',black,0,36,247,24,26,1211)
box('Corner | gradient diffuser',cream,0,50,247,20,4,1209)
bpy.context.view_layer.update()
for c in [col,bpy.data.collections['Lobi | four-seater']]:
 pts=[o.matrix_world@Vector(v) for o in c.all_objects if o.type=='MESH' for v in o.bound_box]
 print(c.name,[(round(min(a),4),round(max(a),4)) for a in zip(*pts)])
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Signe.blend',compress=True)
