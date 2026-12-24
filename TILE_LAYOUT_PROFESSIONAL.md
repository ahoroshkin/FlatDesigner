# Tile Layout Professional — integration notes

This branch adds a standalone, offline tile-layout workspace:
- `tile-layout.html`: load a native Obmerka JSON export, select a room, calculate wall elevations, print to PDF, export a CSV cutting list.
- `modules/tile-layout-professional.mjs`: deterministic geometry, wall opening subtraction, GKL box contact projection, grid alignment, connected L/U-shaped pieces, micro-fragment warnings and guillotine cutting-map heuristic.
- `tests/tile-layout-professional.test.mjs`: Node built-in test suite.

## Use
Open `https://ahoroshkin.github.io/FlatDesigner/tile-layout.html`, import a project JSON exported from Обмерка, choose a room and tile parameters, then calculate. The original JSON is read-only and never overwritten.

## Important limits of this first working slice
This is a separate working workspace, not yet wired into the main editor toolbar. Existing saved tile zones are used to identify walls, but the standalone workspace currently applies one selected tile format across the selected room. Material-specific per-zone overrides, full floor polygon support, niche/shelf face decomposition, stock sheet grouping by manufacturer/collection/vein direction, and a production-grade global offcut ledger are follow-up work. Cutting optimization is a deterministic guillotine heuristic and must be visually checked by the tiler before fabrication.

## Design rules carried forward from the Gemini research package
- One geometry model should drive editor preview, elevations, 3D, cutting maps and procurement.
- Keep aesthetic seam placement and user offsets; optimization must not silently change approved layout.
- For large-format tiles avoid automatic 50% stagger; surface warnings instead of silently rewriting.
- L-shaped pieces must render their true outer contour, not artificial seams along boolean-subtraction helper rectangles.
- Exclude sub-10 mm phantom slivers from cutting/purchase, but report them as geometry diagnostics.
- Keep a visible seam/joint alignment offset and use a revision history when integrating into the editor.
- Keep project JSON immutable until the user explicitly applies a proposed layout.
