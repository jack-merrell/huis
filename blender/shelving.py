exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Balcony bedroom | PS pine shelving',furniture)
root=pivot('PS 2026 | 506.168.16',(1.448,4.590,0))
root['Dimensions']='1600 x 350 x 1606 mm. Internal spacing estimated from IKEA photograph.'
pine=bpy.data.materials['PS 2026 | pine']
red=mat('PS | red end grain',(160,48,36))
for side in [-1,1]:
    x=side*400
    for y in [-162,162]:
        box('PS unit | upright',pine,x,y,0,25,26,1606)
    for j in range(9):
        box('PS unit | rail',pine,x,0,j*197.5,25,298,26)
    brace=box('PS unit | cross brace',alu,-side*399.515,-155+side*3,803-399.515,5,4,1130)
    brace.rotation_euler.y=side*math.pi/4
for j in range(4):
    board=box('PS unit | shelf',pine,0,0,223.5+j*395,1600,296,26)
    board.data.materials.append(red)
    for face in board.data.polygons:
        if abs(face.normal.x)>.99:face.material_index=1
    assert sum(p.material_index for p in board.data.polygons)==2
bpy.context.view_layer.update()
pts=[o.matrix_world@v.co for o in root.children for v in o.data.vertices]
bounds=[(round(min(c),4),round(max(c),4)) for c in zip(*pts)]
print(bounds)
assert bounds==[(.648,2.248),(4.415,4.765),(0.,1.606)]
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Shelving.blend',compress=True)
