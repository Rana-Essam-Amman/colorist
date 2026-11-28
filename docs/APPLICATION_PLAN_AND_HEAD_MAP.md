# Application plan and deterministic head map

## Purpose
Represent a stylist-authored application plan and its head-section map as structured, reviewable data. The map renderer must use the saved normalized coordinates and ordering; it must never ask an image model to invent foil placement, section boundaries, or chemical zones.

## Contract
- A plan links to a client diagnosis and declares the exact zones being treated.
- Every section has a stable ID, sequence, anatomical head region, treatment zone, technique, isolation type/density, and normalized integer geometry (0..1000).
- Ordered steps reference existing section IDs and explicitly cover every declared treatment zone.
- Formula slot IDs are labels only. They are not shade recipes, gram weights, developer ratios, or permission to apply a product.
- The map projection sorts the authored sections deterministically and preserves geometry exactly.
- A reviewed plan requires reviewer identity, timestamp, and source rule IDs.

## Safety boundary
The assessment always returns `executionAllowed: false`. A plan can be structurally valid and ready for professional review, but this does not establish chemical compatibility or authorize a service. No formula, oxidant, lift, processing time, or foil pattern is generated automatically. The stylist must author the map; technical protocols must be independently sourced and reviewed for the applicable market before later formula-engine work.

## Visual generation boundary
A custom illustrative hair image may depict the diagnosed hair appearance. The technical map is a separate deterministic layer based only on this plan's coordinates, IDs, and instructions. Never infer map geometry from generated imagery.
