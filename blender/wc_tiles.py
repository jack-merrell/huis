"""Retile existing WC wall runs on a 150 mm grid with 2 mm joints."""
import bpy
from collections import defaultdict

runs = defaultdict(list)
for obj in bpy.data.objects:
    if obj.name.startswith('WC tile'):
        axis = int(obj.dimensions.y > obj.dimensions.x)
        runs[axis, round(obj.location[1-axis], 5), round(obj.location.z, 5)].append(obj)

for (axis, wall, height), row in runs.items():
    row.sort(key=lambda obj: obj.location[axis])
    start = row[0].location[axis] - row[0].dimensions[axis]/2
    end = row[-1].location[axis] + row[-1].dimensions[axis]/2
    # Keep full squares down the long wall, balance cuts on the two returns.
    span = end - start
    if span > 1:
        widths = [.148]*8
        start += (span - 1.198)/2
    elif span > .9:
        cut = (span - .752)/2
        widths = [cut] + [.148]*5 + [cut]
    else:
        widths = [.148, span - .150]
    while len(row) < len(widths):
        tile = row[0].copy()
        tile.data = row[0].data.copy()
        row[0].users_collection[0].objects.link(tile)
        row.append(tile)
    assert len(row) == len(widths)
    for tile, width in zip(row, widths):
        tile.location[axis] = start + width/2
        tile.dimensions[axis] = width
        start += width + .002

bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
