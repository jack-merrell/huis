import bpy
D = bpy.data
col = D.collections['Lounge | Gallery wall']
root = D.objects.get('Gallery | sofa and audio')
if root is None:
    root = D.objects.new('Gallery | sofa and audio', None)
    col.objects.link(root)
    root.empty_display_size = .045
root.location = (10.19, 0, 0)
white = D.materials.get('Picture | white paper') or D.materials.new('Picture | white paper')
white.diffuse_color = (1, 1, 1, 1)
white.roughness = .9
# Wall centres and outer sizes in mm, from window towards bar.
layout=[
 ('Upper left',8680,1790,300,420),
 ('Lower left',8670,1280,340,280),
 ('Portrait',8210,1460,420,594),
 ('Landscape',7530,1800,700,500),
 ('Square',7710,1250,300,300),
 ('Small portrait',7250,1250,300,400),
 ('Beside mirror',6790,1610,500,700),
 ('Above deck',5070,1630,420,594)]

for name, y, z, w, h in layout:
    frame = col.objects['Frame | '+name]
    frame.parent = root
    frame.location = (0, y*.001, z*.001)
    # Blank paper recessed 4 mm behind the front of the 13 mm frame.
    label = 'Picture | '+name
    sheet = col.objects.get(label)
    if sheet is None:
        mesh = D.meshes.new(label)
        a, b = (w/2-13)*.001, (h/2-13)*.001
        mesh.from_pydata([(0,-a,-b),(0,-a,b),(0,a,b),(0,a,-b)],[],[(0,1,2,3)])
        mesh.materials.append(white)
        sheet = D.objects.new(label, mesh)
        col.objects.link(sheet)
    sheet.parent = frame
    sheet.location = (-.016,0,0)
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
