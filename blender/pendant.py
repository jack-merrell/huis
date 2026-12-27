exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Dining | HAY Compass 430',furniture)
root=pivot('Compass | 700 mm above tabletop (estimated)',(0,0,1.45),bpy.data.objects['Dining | move together'])
root['Source']='https://www.hay.nl/en/compass-pendant-430-brushed-alu'
alu.metallic=.84
alu.roughness=.34
white=mat('Compass | white liner',(247,244,232))
def lathe(name,profile,m,n=64):
    verts=[(r*math.cos(i*math.tau/n),r*math.sin(i*math.tau/n),z) for r,z in profile for i in range(n)]
    faces=[]
    for j in range(len(profile)):
        a=j*n;b=(a+n)%len(verts)
        for i in range(n):
            k=(i+1)%n
            faces.append((a+i,a+k,b+k,b+i))
    o=solid(name,m,verts,faces,(0,0,0))
    for f in o.data.polygons:f.use_smooth=True
    return o
shade=lathe('Compass 430 | brushed aluminium',[(215,0),(215,2),(27,245),(20,252),(12,255),(3,255),(3,252),(12,252),(18,249),(25,243),(212,1),(212,0)],alu)
shade.data.materials.append(white)
for f in shade.data.polygons:
    if f.index>=6*64:f.material_index=1
disc('Pendant | textile cord',cloth,0,0,252,3,648,16)
lathe('Compass | ceiling canopy',[(3,900),(7,900),(54,977),(54,980),(3,980)],alu)
disc('E27 socket',white,0,0,152,22,76)
lathe('Opal bulb',[(1,78),(15,82),(26,94),(30,109),(27,125),(15,144),(14,152),(1,152)],white,32)
bpy.context.view_layer.update()
assert abs(shade.dimensions.x-.43)<1e-5
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Compass.blend',compress=True)
