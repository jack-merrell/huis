# Huis

An interactive Three.js apartment model with orthographic, plan and first-person views, adjustable sections and measurement tools.

## Local development

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` to check the model and `npm run build` to create the static site in `dist/`. Use `npm run preview` to serve that build locally.

## Project layout

- [src/main.js](src/main.js) sets up the Three.js scene, camera, controls and rendering loop.
- [src/linework.js](src/linework.js) draws outlines. [src/twin.js](src/twin.js) handles model batches, collisions and preferences.
- [src/style.css](src/style.css) styles the controls defined in [index.html](index.html).
- [public/model.json](public/model.json) contains the geometry loaded by the viewer.
- [blender/](blender/) contains the editable scene, exporter and modelling scripts.
- [scripts/](scripts/) contains Node.js checks and diagnostics. Run them from the repository root.

## Updating the model

Open [blender/apartment.blend](blender/apartment.blend) in Blender 5.3. After saving edits, run these commands from the repository root.

```sh
blender -b blender/apartment.blend -P blender/export_model.py
npm test
npm run build
```

Commit the scene and updated export together. Blender is optional for web development.

## Finishes

The Blender wall colour approximates RAL 9010 Pure white in sRGB (#F1F0EA). Use Blender Material Preview for the procedural pine grain, mottled tiles and wool weave. Solid mode uses matching base colours.

- [floors.py](blender/floors.py) rebuilds the three pine floors and tiled entrance from the stored room footprints. Boards run towards the windows. The 158–161 mm board widths, staggered joints and 300 mm tile grid are estimates from photos. Finished floor height remains zero.
- [tid.py](blender/tid.py) applies an opaque beige flatweave to the [IKEA TIDTABELL](https://www.ikea.com/nl/en/p/tidtabell-rug-flatwoven-beige-50561852/) at its existing 2000 × 3000 × 6 mm size.
- In the viewer, **Layers → Floor joints** toggles the seams. Enable sunlight or lamps and select **Lighting → Shaded** for the floor and rug colours. Diagram uses the same geometry in ink and paper.

The remaining Python scripts are historical edits for specific scene revisions. Run them from inside the blender directory on copies of the corresponding scenes. Some require external assets or earlier revisions that are not included. Some measurements are estimates.

## Lighting

**Diagram** is the default lighting style. Fine ink dots mark shadows and contours show approximate lamp coverage. Choose **Shaded** for continuous lighting. The drawing stays flat while both light switches are off.

[Lighting controls](src/lighting.js) use Amsterdam local time, including daylight saving, and a 164° plan bearing. Now follows the clock. Editing the date or time pauses live updates and enables sunlight. Turn off sunlight and interior lamps to restore the drawing view. The ceiling continues casting shadows in section views. The four fixture lights are approximate, with no photometric calibration or indirect light simulation.
