# AWR-060–AWR-063 — Elgon Safety Boundaries

**Scope:** Elgon-only safety screening barriers. No chemical execution, formula approval, dosage, or processing-time authority is granted.

## AWR-060 — Oxidant / fibre condition
- Reject 40 Vol on hair diagnosed as WEAK, BURNED, or PREVIOUSLY_LIGHTENED.
- For compromised hair, accept a maximum developer strength only when the exact applicable Elgon protocol is in the repository with DUAL_SOURCE_VERIFIED status and a source identifier.
- If the applicable Elgon maximum is absent, return BLOCKED / UNKNOWN. The existing in_review technical chart is not an executable authority.
- AWR-017/AWR-018 calculations are not modified; this is a separate safety barrier.

## AWR-061 — Colour interval
- A valid last-colour date and assessment date are required.
- If the last-colour date is missing/invalid, return BLOCKED / UNKNOWN.
- If the official Elgon minimum interval is absent from the repository, return BLOCKED / UNKNOWN, even when elapsed days are calculable.
- Compare elapsed days only with a DUAL_SOURCE_VERIFIED Elgon interval and source identifier.
- No default or invented number of days is permitted.

## AWR-062 — Moisture prerequisite
- Moisture is mandatory: DRY, NORMAL, or HEALTHY.
- Missing Moisture blocks the formula assessment.
- DRY blocks colour service planning and requires a recorded care/treatment step plus reassessment. No treatment product or duration is inferred.

## AWR-063 — Corrector complement
Use the supplied AWR-023 rule only:
| Unwanted hue | Required complementary corrector |
|---|---|
| ORANGE | BLUE |
| YELLOW | VIOLET |
| RED | GREEN |
| GREEN | RED |
| YELLOW_ORANGE | BLUE |

Reject a mismatched selected corrector and return the exact complementary hue. This mapping does not establish an Elgon SKU, shade code, dose, compatibility, or application procedure.

## Runtime and evidence boundary
The engine appends runtime trace events for AWR-060 through AWR-063. Each step contains exactly `step`, `rule`, and `detail`. The repository does not currently contain a DUAL_SOURCE_VERIFIED Elgon re-colour interval or compromised-hair maximum developer protocol; those branches remain BLOCKED / UNKNOWN. `APPROVED_FOR_FORMULA_EXECUTION = false` is preserved.
