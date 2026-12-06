# GET THE COLOR — official chart PDF text-label inventory

## Source and scope

- Official Elgon product page: https://elgoncosmetic.com/en/products/get-the-color
- Official chart PDF: https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Cartella_Colore_Fotografica_DIGITALE_Get_The_Color_2022_low.pdf?v=1668436736
- The product page declares 74 shades.
- The 11-page manufacturer PDF text extraction yields 74 printed labels across PDF pages 2–11.
- 73 labels are unambiguous code strings; the last page yields one unresolved token: `102`.
- The PDF page image was not available for visual confirmation in this pass. The token `102` is retained exactly and is not changed to `10.2` or any other inferred code.
- PDF bytes were not persisted locally; SHA-256 remains null. Revision and market applicability remain unknown.

## Exact extracted labels by PDF page

| PDF page | Extracted labels |
|---:|---|
| 2 | `1`, `3`, `4`, `5`, `6`, `7`, `8`, `9`, `10` |
| 3 | `4.0`, `5.0`, `6.0`, `7.0`, `8.0`, `9.0`, `10.0` |
| 4 | `1.1`, `5.1`, `6.1`, `7.1`, `8.1`, `9.1`, `10.1` |
| 5 | `6.11`, `7.11`, `8.11`, `9.11`, `6.27`, `7.27`, `8.27`, `9.27`, `10.27` |
| 6 | `7.31`, `8.31`, `9.31`, `10.31`, `5.3`, `6.3`, `7.3`, `8.3` |
| 7 | `9.3`, `9.33`, `10.3`, `7.43`, `8.34`, `8.04`, `5.4`, `7.4` |
| 8 | `8.4`, `6.44`, `7.44`, `6.45`, `7.45`, `5.5`, `6.5`, `6.55` |
| 9 | `7.55`, `5.6`, `4.7`, `5.7`, `4.8`, `5.8`, `6.8` |
| 10 | `7.8`, `8.8`, `5.81`, `6.81`, `7.81`, `11.0`, `11.11`, `11.27` |
| 11 | `11.71`, `0.0`, `102` |

## Decision

The dataset stores all 74 printed/extracted labels, but classifies only 73 as unambiguous shade-code strings. The token `102` remains an unresolved printed token pending visual confirmation against the original PDF page or another exact manufacturer artifact.

No family names, depth/reflection parsing, shade-name mappings, developer compatibility, ratios, dosage, oxidant, processing time, application sequence, or formula are inferred. The list is assistant-transcribed, unreviewed, market/revision unknown, and non-executable.
