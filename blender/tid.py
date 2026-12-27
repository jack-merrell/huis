exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
bpy.data.objects['STOCKHOLM | 2500 × 3500'].location=(7.59,5.66,0)
col=group('Balcony bedroom | TIDTABELL',furniture)
root=pivot('TIDTABELL | 505.618.52',(2.88,6.29,0))
rug=box('TIDTABELL | 200 × 300',bpy.data.materials['03 / Floor · warm olive'],0,0,0,2000,3000,6)
bpy.context.view_layer.update()
assert (rug.dimensions-Vector((2,3,.006))).length<.00001
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Tidtabell.blend',compress=True)
