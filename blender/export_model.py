"""From the repo root run blender -b blender/apartment.blend -P blender/export_model.py."""
from pathlib import Path
from collections import defaultdict
import json
from hashlib import sha256
import bpy
from mathutils import Vector, geometry
from mathutils.bvhtree import BVHTree

scene = bpy.data.scenes['01  Apartment | full height']
bpy.context.window.scene = scene
layer = scene.view_layers[0]
layer.layer_collection.children['00  Ceiling | toggle'].exclude = False
layer.layer_collection.children['DESIGNS | 01 Hall cupboard'].exclude = False
layer.layer_collection.children['DESIGNS | 01 Hall cupboard'].children['Accessories | Hall cupboard'].exclude = False
desk = layer.layer_collection.children['DESIGNS | 02 Bedroom desk']
desk.exclude = False
layer.layer_collection.children['DESIGNS | 03 Dining bookshelf'].exclude = False
layer.layer_collection.children['DESIGNS | 04 Kitchen worktop'].exclude = False
desk.children['Accessories | Bedroom desk'].exclude = False
layer.update()
graph = bpy.context.evaluated_depsgraph_get()
walls = bpy.data.collections['02  Walls & openings'].all_objects
glass = bpy.data.collections['08  Glass panes'].all_objects
roof = bpy.data.collections['00  Ceiling | toggle'].all_objects
groups = defaultdict(list)
stools = []
sofa = []
posts = {'positions': [], 'indices': [], 'centers': [[0,0,0]]}
lounge = {'positions': [], 'indices': [], 'centers': [[0,0,0]]}
bed = {'positions': [], 'indices': [], 'centers': [[0,0,0]]}
perforated = dict(positions=[], indices=[], centers=[[0,0,0]], cornerUV=[])
dining = {'positions': [], 'indices': [], 'centers': [[0,0,0]]}
def web_point(p):
    return [round(value, 6) for value in (p.x, p.z, -p.y)]


# Only carry noise graphs that need a viewer equivalent. Lobi, TIDTABELL
# and the laminated designs already have dedicated shaders.
def surface_detail(mat):
    if not mat or not mat.node_tree or mat.name.startswith(('14 / Lobi', '03 / TIDTABELL')):
        return None
    nodes = mat.node_tree.nodes
    noise = next((n for n in nodes if n.type == 'TEX_NOISE'), None)
    bump = next((n for n in nodes if n.type == 'BUMP'), None)
    if not noise or not bump or not noise.inputs['Vector'].is_linked:
        return None
    mapping = noise.inputs['Vector'].links[0].from_node
    if mapping.type != 'VECT_MATH' or mapping.operation != 'MULTIPLY':
        return None
    scale = [round(c * noise.inputs['Scale'].default_value, 4) for c in mapping.inputs[1].default_value]
    height = round(bump.inputs['Strength'].default_value * bump.inputs['Distance'].default_value, 8)
    return dict(scale=scale, height=height)

details = {m: surface_detail(m) for m in bpy.data.materials}
def surface_colour(mat):
    if not mat:
        return (1,1,1)
    if mat.name in ('HAY | feet', 'HAY | perforated steel blue'):
        # The painted part of each source image is uniform. Ignore the
        # transparent white texels that would bleed into the mip levels.
        shader = mat.node_tree.nodes.get('Principled BSDF')
        image = shader.inputs['Base Color'].links[0].from_node.image
        return [((v+.055)/1.055)**2.4 for v in image.pixels[:3]]
    return mat.diffuse_color[:3]

catalog={}
def record(obj,key,start,count,slots=None):
    if not count: return
    collection=obj.users_collection[0].name
    category='architecture'
    if collection.startswith(('Shower | fittings','Services |','Audio','Hall | Bosch','Fridge','Upper units','Breakfast bar | living room side')) or 'heating' in collection or 'radiators' in collection:
        category='equipment'
    elif collection.startswith('Room lights |') or 'HAY Compass' in collection or obj.name.startswith(('GULLSUDARE','VARMBLIXT','Corner | Signe','Corner | light','Corner | lamp','Corner | gradient','Corner | base trim')):
        category='lighting'
    elif obj.name in bpy.data.collections['09  Furniture | your designs'].all_objects or collection.startswith(('Dining','Lounge','Balcony bedroom |','KALLAX','Lobi','Doon')):
        category='furniture'
    if key.startswith(('roof','wall')): category='architecture'
    if collection=='DESIGNS | 01 Hall cupboard': category='hallCabinet'
    if collection=='Accessories | Hall cupboard': category='hallAccessories'
    if collection=='DESIGNS | 02 Bedroom desk': category='deskDrawers' if obj.name.startswith('Desk | Drawer ') and not obj.name.startswith('Desk | Drawer deck') else 'bedroomDesk'
    if collection=='Accessories | Bedroom desk': category='deskAccessories'
    if collection=='DESIGNS | 03 Dining bookshelf': category='bookshelf'
    if collection=='DESIGNS | 04 Kitchen worktop': category='kitchenWorktop'
    entry=catalog.setdefault(obj.name,dict(layer=category,source=collection,accuracy='estimated',ranges=[]))
    if category=='hallCabinet' and 'tier' in obj:
        entry['hinge']=dict(origin=web_point(obj.matrix_world.translation),sign=obj['hinge_sign'],tier=obj['tier'])
    entry['ranges'].append([key,start,count])
    # Preserve linear Blender colours in triangle order, including object overrides.
    if key!='floor' and obj.material_slots:
        from itertools import groupby
        runs=[]
        finishes=[]
        for slot, triangles in groupby(slots if slots is not None else [0]*(count//3)):
            mat=obj.material_slots[slot].material
            rgb=surface_colour(mat)
            finishes.append(details.get(mat))
            runs.append([3*sum(1 for _ in triangles),*[round(c,5) for c in rgb]])
        if any(finishes):
            entry.setdefault('detail',{})[key]=finishes
        entry.setdefault('tints',{})[key]=runs
    if key=='lobi' and obj.active_material.name.startswith('14 / Lobi'):
        entry['upholstery']='clay-grey-melange.png'
    if obj.name.startswith('TESAMMANS |'):
        entry['textile'] = 'tesammans.png'
        ink=obj.data.attributes['ink'].data
        entry['ink']=[round(ink[t.polygon_index].value,3) for t in obj.data.loop_triangles]
    if obj.name.startswith('TIDTABELL |'):
        entry['wool'] = [round(c,5) for c in obj.active_material.diffuse_color[:3]]

def export_floor(obj):
    # The unmodified top faces define the finished surface. Ignore underside,
    # side walls and narrow bevels so each joint gets a single line.
    mesh = obj.data
    points = [web_point(obj.matrix_world @ v.co) for v in mesh.vertices]
    start = len(groups['floor']) // 3
    colors = []
    uv = mesh.uv_layers.active.data
    coords = []
    joints = []
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        if tri.normal.z < .99:
            continue
        groups['floor'].extend(c for i in tri.vertices for c in points[i])
        colors.append(tri.material_index)
        coords.extend(round(c,5) for i in tri.loops for c in uv[i].uv)
    # Use only shared, axis-aligned runs. Split T joints at the endpoints
    # of each board or tile and intersect the spans on opposing sides.
    runs = defaultdict(lambda: ([], []))
    for face in mesh.polygons:
        if face.normal.z < .99:
            continue
        loop = [points[i] for i in face.vertices]
        for a,b in zip(loop[-1:] + loop[:-1],loop):
            for axis in (0,2):
                if a[axis] == b[axis]:
                    lo,hi = a[2-axis],b[2-axis]
                    runs[axis,a[axis]][lo>hi].append(sorted((lo,hi)))
    for (axis,k),(forward,back) in runs.items():
        for a,b in forward:
            for c,d in back:
                lo,hi = max(a,c),min(b,d)
                if hi > lo:
                    joints.extend([k,0,lo,k,0,hi] if axis==0 else [lo,0,k,hi,0,k])
    record(obj,'floor',start,len(colors)*3)
    catalog[obj.name]['finish'] = dict(
        joints=joints, tones=colors, uv=coords, detail=details[mesh.materials[0]],
        palette=[[round(c,5) for c in m.diffuse_color[:3]] for m in mesh.materials])


for obj in layer.objects:
    # Embedded fixings would show through the wall in technical linework.
    if obj.name.startswith(("Bookshelf | Arm ", "Bookshelf | Wall ")):
        assert obj.dimensions.z <= .0051 if "Arm " in obj.name else obj.location.x + obj.dimensions.x/2 <= 5.25001
        continue
    if 'finish_outline' in obj:
        export_floor(obj)
        continue
    if obj.name.startswith("PERFCAB_MF_SCREW"): continue  # omit tiny fasteners in web linework
    if obj.type not in {'MESH', 'CURVE'}:
        continue
    if obj.name.startswith('Lobi | ') or obj.name=='Ottoman | matching cushion':
        sofa.append(obj)
        continue
    if obj.name.startswith('Doon 65 | stool'):
        stools.append(obj)
        continue
    group = 'fixed'
    if obj.name in walls or obj.name in glass:
        group = 'wall'
    elif obj.name in roof:
        group = 'roof'
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    vertices = []
    for vertex in mesh.vertices:
        p = evaluated.matrix_world @ vertex.co
        vertices.append(tuple(round(value, 5) for value in (p.x, p.z, -p.y)))
    # The WC and boiler need indexed silhouettes in the technical drawing.
    if any(c.name.startswith('Services |') for c in obj.users_collection):
        target = groups.setdefault('services',dict(positions=[],indices=[],centers=[[0,0,0]]))
        offset = len(target['positions']) // 3
        target['positions'].extend(x for v in vertices for x in v)
        record(obj,'services',len(target['indices']),3*len(mesh.loop_triangles))
        target['indices'].extend(offset+i for t in mesh.loop_triangles for i in t.vertices)
        evaluated.to_mesh_clear()
        continue
    # Keep shared indices so the viewer can trace both sides of each round post.
    col_dining = obj.name.startswith('Desk LYCKAN |') or any(c.name.startswith('Dining |') for c in obj.users_collection)
    shower_fitting = obj.name != 'B03  Screen glazing' and any(c.name == 'Shower | fittings' for c in obj.users_collection)
    seating = obj.name.startswith(('FRÖSVI ','PS table |','Bruce |','Kitchen bin |','GULLSUDARE |','Frame |','VARMBLIXT |','HOVET |','BAGGBODA |','Ottoman |','Shelf support','Corner |')) and any(c.name.startswith('Lounge |') for c in obj.users_collection)
    if obj.name.startswith(('Dvu |','VÄRSNÄS |','Morrison |')) or obj.name == 'K12  Stainless splashback' or shower_fitting or any(c.name.startswith(('Room lights |','Washroom | fittings','Bumbba |','Crib |')) for c in obj.users_collection): seating=True
    if obj.name.startswith(('Forti |','HAY | Story Blue pouf')) or seating or col_dining or obj.name.split('.')[0] in {'Column','Lock collar','Riser'} and any(
            'monitor and stand' in c.name for c in obj.users_collection):
        target = bed if obj.name.startswith(('Forti |','HAY | Story Blue pouf')) else lounge if seating else dining if col_dining else posts
        if col_dining and obj.active_material and obj.active_material.name == 'HAY | perforated steel blue':
            target = perforated
            uv = mesh.uv_layers.active.data
            target['cornerUV'].extend(round(c, 6) for t in mesh.loop_triangles for i in t.loops for c in uv[i].uv)
            if 'mask' not in target:
                shader = obj.active_material.node_tree.nodes.get('Principled BSDF')
                image = shader.inputs['Alpha'].links[0].from_node.image
                target['mask'] = dict(size=list(image.size), alpha=[round(a*255) for a in image.pixels[3::4]])
        start = len(target['positions']) // 3
        target['positions'].extend(x for v in vertices for x in v)
        name=next(k for k,v in [('bed',bed),('dining',dining),('perforated',perforated),('lounge',lounge),('posts',posts)] if v is target)
        record(obj,name,len(target['indices']),3*len(mesh.loop_triangles), (t.material_index for t in mesh.loop_triangles))
        target['indices'].extend(start+i for t in mesh.loop_triangles for i in t.vertices)
        evaluated.to_mesh_clear()
        continue
    starts={}
    slots=defaultdict(list)
    for triangle in mesh.loop_triangles:
        material = mesh.materials[triangle.material_index] if mesh.materials else None
        code = material.name[:2] if material else ''
        if code not in {f'{i:02}' for i in range(1,28)} or obj.name.startswith(('Structural','Ceiling')):
            code = '01'
        slots[group+code].append(triangle.material_index)
        starts.setdefault(group+code,len(groups[group+code])//3)
        groups[group + code].extend(x for index in triangle.vertices for x in vertices[index])
    for key,start in starts.items():record(obj,key,start,len(groups[key])//3-start,slots[key])
    evaluated.to_mesh_clear()

if bed['indices']: groups['bed'] = bed
if lounge["indices"]: groups["lounge"] = lounge
if perforated['indices']: groups['perforated'] = perforated
if dining['indices']: groups['dining'] = dining
if posts['indices']:
    groups['posts'] = posts

# Both stools share one indexed mesh. Simplify only the web copy.
if stools:
    first = stools[0]
    modifier = first.modifiers.new('Browser detail', 'DECIMATE')
    modifier.ratio = .08
    layer.update()
    evaluated = first.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    groups['doon'] = {
        'positions': [x for v in mesh.vertices for x in web_point(v.co)],
        'indices': [i for tri in mesh.loop_triangles for i in tri.vertices],
        'centers': [web_point(o.matrix_world.translation) for o in stools]
    }
    evaluated.to_mesh_clear()
    first.modifiers.remove(modifier)


def upholstery_seams(parts):
    # The cushion and backrest interpenetrate slightly. Intersect the same
    # low-poly surfaces that the browser draws to avoid a second, offset seam.
    segments=[]
    for side in ('Left','Centre','Right'):
        seat,seat_faces=parts[side+' cushion']
        back,back_faces=parts[side+' back']
        seats=BVHTree.FromPolygons(seat,seat_faces,all_triangles=True)
        backs=BVHTree.FromPolygons(back,back_faces,all_triangles=True)
        for i,j in seats.overlap(backs):
            a=[seat[k] for k in seat_faces[i]]
            b=[back[k] for k in back_faces[j]]
            points=[]
            for source,target in [(a,b),(b,a)]:
                for start,end in zip(source,source[1:]+source[:1]):
                    hit=geometry.intersect_ray_tri(*target,end-start,start)
                    if hit is not None and (hit-start).dot(hit-end)<=1e-9:
                        points.append(hit)
            if len(points)<2: continue
            p=points[0]
            q=max(points,key=lambda pt:(pt-p).length_squared)
            if (p-q).length<.000001: continue
            segments.extend([p,q])
    return segments


# Keep the detailed upholstery in Blender. Use a lighter indexed browser mesh
# with the same per-part extents, so snapping still follows the supplied sizes.
if sofa:
    upholstery={}
    positions=[]
    indices=[]
    for obj in sofa:
        original=[obj.matrix_world @ Vector(p) for p in obj.bound_box]
        modifier=None
        if len(obj.data.polygons)>1024:
            modifier=obj.modifiers.new('Web upholstery','DECIMATE')
            modifier.ratio=1024 / len(obj.data.polygons)
            layer.update()
        evaluated=obj.evaluated_get(graph)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        offset=len(positions)//3
        verts=[obj.matrix_world @ v.co for v in mesh.vertices]
        for axis in range(3):
            low=min(p[axis] for p in original)
            size=max(p[axis] for p in original)-low
            minimum=min(p[axis] for p in verts)
            span=max(p[axis] for p in verts)-minimum
            if span>0:
                for point in verts:
                    point[axis]=low+(point[axis]-minimum)*size/span
        if obj.name.startswith('Lobi | ') and obj.name.endswith((' cushion',' back')):
            upholstery[obj.name.removeprefix('Lobi | ')]=(verts,[tuple(t.vertices) for t in mesh.loop_triangles])
        positions.extend(x for p in verts for x in web_point(p))
        record(obj,'lobi',len(indices),len(mesh.loop_triangles)*3)
        indices.extend(offset+i for t in mesh.loop_triangles for i in t.vertices)
        evaluated.to_mesh_clear()
        if modifier:obj.modifiers.remove(modifier)
    groups['lobi']={'positions':positions,'indices':indices,'centers':[[0,0,0]]}

    seams=upholstery_seams(upholstery)
    groups['lobi']['seams']=[x for p in seams for x in web_point(p)]

for i,o in enumerate(stools):
    record(o,'doon',0,len(groups['doon']['indices']))
    catalog[o.name]['instance']=i
groups['catalog']=catalog
output = Path(__file__).resolve().parents[1] / 'public' / 'model.json'
root = output.parents[1]
source = root / 'blender/apartment.blend'
if Path(bpy.data.filepath).resolve() != source.resolve():
    raise RuntimeError('Open the tracked blender/apartment.blend before exporting')
output.write_text(json.dumps(groups, separators=(',', ':')))
# Pair the saved scene, exporter and output so stale builds fail before deployment.
# Keep the street mesh out of the initial apartment download.
street = {}
for obj in bpy.data.collections['Street elevation'].objects:
    mesh = obj.data
    street[obj.name.split(' | ')[1]] = dict(
        tint=[round(c,5) for c in obj.active_material.diffuse_color[:3]],
        positions=[x for v in mesh.vertices for x in web_point(obj.matrix_world @ v.co)],
        indices=[i for tri in mesh.loop_triangles for i in tri.vertices])
outside = output.with_name('outside.json')
outside.write_text(json.dumps(street, separators=(',', ':')))
paths = [source, Path(__file__).resolve(), output, outside]
lock = {p.relative_to(root).as_posix():sha256(p.read_bytes()).hexdigest() for p in paths}
(root / 'blender/model-lock.json').write_text(json.dumps(lock, indent=2) + chr(10))
