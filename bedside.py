exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Balcony bedroom | IKEA PS 2026',furniture)
root=pivot('PS 2026 | 606.199.42',(.025,5.748,0))
pine=mat('PS 2026 | pine',(230,201,167))
box('PS | top',pine,150,0,478,300,300,22)
for s in (-1,1):
    box('PS | side',pine,150,134*s,0,296,24,478)
box('PS | base',pine,137,0,222,264,244,18)
box('PS | back',pine,12,0,240,14,244,238)
door=box('PS | flip-down door',pine,285,0,220,22,238,255)
hole=disc('Finger pull cutter',pine,250,0,418,25,80,48)
hole.rotation_euler.y=math.pi/2
bpy.context.view_layer.update()
mod=door.modifiers.new('Finger hole','BOOLEAN')
mod.operation='DIFFERENCE'
mod.object=hole
bpy.context.view_layer.objects.active=door
bpy.ops.object.modifier_apply(modifier=mod.name)
assert len(door.data.vertices)>90
bpy.data.objects.remove(hole,do_unlink=True)
bpy.context.view_layer.update()
pts=[o.matrix_world@v.co for o in root.children for v in o.data.vertices]
assert [(round(min(a),3),round(max(a),3)) for a in zip(*pts)]==[(.025,.325),(5.598,5.898),(0,.5)]
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Bedside.blend',compress=True)
