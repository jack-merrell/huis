# Huis

This repo contains a measured apartment model, a Blender Cycles scene and a Three.js viewer for exploring the flat and trying design ideas. Keep the existing apartment distinct from optional proposals.

## Start here

- Work from the repo root. Check `git status -sb` first and preserve local edits, especially unsaved or uncommitted Blender work. Use the current checkout as the source of truth.
- Keep context small. Read the relevant modules and targeted README sections. Query selected entries in `public/model.json` via Node instead of printing the file. Keep logs and progress updates short. Earlier chat uploads and cloud temporary files may be unavailable locally.
- Use Node 22.12+ and npm. Run `npm ci` on a fresh checkout or after lockfile changes. Reuse an existing dev server or run `npm run dev`. Blender is optional for viewer-only work.
- Run `npm test` and `npm run build` after code or model changes. Use `npm run preview` for the production build. Check affected views visually, including phone layout for controls. Report what was actually verified.
- Push each commit to the current branch on origin immediately after committing, unless the user asks to keep it local.
- An authorised push to `main` triggers GitHub Actions tests and Vercel deployment independently. Check deployment status before claiming it is live. Keep `dist/` local. The old `site-build` publishing branch is retired.

## Editing the apartment

- Save permanent geometry in `blender/apartment.blend` using Blender 5.3 (CI uses Python 3.13 and bpy 5.3.1). Scene 01 is the full-height export source. Scene 06 is for Cycles. Preserve shared collections, scene exclusions, object names, material slots and hinge origins. The viewer uses names to identify layers, moving parts and lights.
- Most Blender scripts are historical, one-off edits. Inspect them before reuse. For example, `hall_cupboard.py` creates a cupboard that already exists. Edit the current model rather than rebuilding from an earlier revision.
- Blender uses metres, Z up. The exporter maps Blender (x, y, z) to Three.js (x, z, -y). Design dimensions are displayed in mm. Confirm estimated dimensions on site before fabrication.
- After saving the master or changing the exporter, run this from the repo root before starting Vite or testing.

```sh
blender -b blender/apartment.blend --python-exit-code 1 -P blender/export_model.py
```

- Commit the changed source and generated files together. The exporter writes `public/model.json`, `public/outside.json` and `blender/model-lock.json`. Vite and tests verify their hashes. Regenerate stale files instead of editing the lock by hand. The manual GitHub Blender export workflow can produce these files as an artifact.

## Viewer conventions

- `src/main.js` coordinates cameras, sections, layers and rendering. `src/twin.js` batches geometry and handles preferences. Check door movement, automatic cuts and exploded views when changing model groups. FPS and Outside share the separately loaded street geometry.
- Keep controls single-column and touch-friendly, with per-section resets. Camera contains 3D, Plan, FPS, Outside and elevations. FPS includes optional corrected verticals, lens shift and PNG capture. See `index.html`, `src/controls.js` and `src/style.css`. Test remembered settings as well as fresh defaults.
- Preserve the minimal ink-and-paper aesthetic. Default has blank picture frames and strong door handles. Linework can disable interior wall tint. Diagram uses fine dithered shadows and prints. Shaded uses Blender colours and muted time-of-day skies. See `src/linework.js`, `src/diagram.js`, `src/lighting.js` and `src/sky.js`.
- Keep fixture geometry, individual switches and emitters in sync. Cycles lights and viewer lights are configured separately. Sunlight uses Amsterdam time and a 164° bearing. `site-levels.json` records the estimated 6.16 m floor elevation.
- Walls and ceilings are RAL 9010 except the small bedroom sofa and shared walls (Macadamia) and the master headboard wall (Genade). Both accent colours are estimates from photos. Keep pine boards aligned across living room and bedrooms. For gallery updates, use `src/prints.json` and `public/prints/`, run `blender/gallery_prints.py` on the master to pack the images, then export. The square frame below Badhuis awaits the missing portrait.
- All four viewer designs are on by default. Dimensions and accessories start off. The hall cupboard fits flush right around the washer. Its 1000 mm worktop covers two left-side shoe racks. Keep the open niche, back grid, side hooks, independently opening door pairs and optional accessories. Update `src/designDimensions.js` and fit checks in `scripts/check.mjs` if dimensions change. Measurements belong in the scene.
- Design 02 is the optional bedroom desk. Its 15 mm birch top sits directly on the 862 mm sill and extends 700 mm into the room. The equal halves meet over the fixed central drawer divider at 1366.95 mm. Accessories include the Studio Display and raised shelves. Keep the radiator slots, wall supports, centred six-drawer pedestal and optional powder-pink TIPTOE PLI shelves. The Blender script creates this design once. Verify the actual sill, opening sash, radiator airflow and support capacity before fabrication.
- Design 03 is the optional dining bookshelf. Two 15 mm birch strips from the desk sheets meet on the middle concealed bracket. See blender/bedroom_desk.py and the sheet layout in README.md.
- Design 04 uses two 15 mm layers, two front TIPTOE legs and two rear BRACKET mounts. blender/kitchen_worktop.py is a one-off edit that also moves the kitchen bin.
