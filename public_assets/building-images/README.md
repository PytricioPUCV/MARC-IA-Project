# Building Images

This folder contains facade images for MARC-IA's building image feature.

## Structure

Each building image should be:
- **Format**: JPG or PNG
- **Resolution**: 500×500 px (square)
- **Naming**: lowercase, matching the building key in `BUILDING_IMAGE_RULES`

## Current images

| File | Building |
|------|----------|
| `ibc.jpg` | Sede Isabel Brown Caces (IBC) |
| `ene.jpg` | Escuela de Negocios y Economía (ENE) |
## Adding new buildings

1. Place the image in this folder (500×500, square).
2. Add a new entry to `BUILDING_IMAGE_RULES` in `backend/main.py`.
