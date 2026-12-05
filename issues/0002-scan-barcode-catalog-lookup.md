# 0002 — Scan a barcode, look it up in the catalog

Type: HITL (camera needs a real iPhone to verify)

## What to build

Add opens the camera. Scanning a barcode already in the catalog goes straight to entering grams for that **Food**. An unknown barcode opens the form from 0001 with the barcode filled in.

## Acceptance criteria

- [ ] Camera permission requested with a clear message; denied → user can still use the typed form
- [ ] EAN-13 and UPC-A barcodes scan on a real iPhone
- [ ] Known barcode → grams screen → Entry saved
- [ ] Unknown barcode → form with barcode prefilled
- [ ] One scan triggers one navigation (no duplicate screens from repeated detections)

## Blocked by

- 0001
