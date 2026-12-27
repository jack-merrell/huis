# Huis

An interactive Three.js apartment model with orthographic, plan and first-person views, adjustable sections and measurement tools.

## Local development

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` to check the model and `npm run build` to create the static site in `dist/`. Use `npm run preview` to serve that build locally.

## Model

The editable scene is tracked as `apartment.blend` (Blender 5.3). After edits, commit the scene and its updated export together. The viewer loads `public/model.json` directly. Blender is optional. To replace the model from a compatible apartment scene, run `blender -b apartment.blend -P export_model.py` from the repository root.

The other Python files are incremental Blender edits for specific scene revisions. They require the corresponding source scenes and in some cases external assets, which are not included. Run edits on copies as they save files in the working directory. Some measurements are estimates.
