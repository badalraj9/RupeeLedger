# T-091 strict traceability result

Date: 2026-12-05 IST.

The implemented check reports **33 of 38 SRS requirements mapped**, with all **15 mandatory vector files** present and correctly identified. Its nonzero exit is intentional until these real gaps are filled:

| Requirement | Missing verification | Current scope |
| --- | --- | --- |
| R-402 | Computed audit proof rendered beside headline numbers | Frontend integration remains outside the authorized engine work. |
| R-404 | Persistence, atomic import/export and corrupt-input fallback | T-071 remains separate; preset parsing alone does not satisfy persistence tests. |
| R-406 | Indian-grouped money display at the presentation boundary | T-041 remains separate. |
| R-502 | Measured 95% core line coverage, alongside complete traceability | Coverage provider/command is not configured; this checker does not measure execution coverage. |
| R-503 | Tax, harvest and salary-sweep performance limits | No mapped timing tests exist; a functional test is not a performance measurement. |

Added only legitimate missing references to existing tests for R-007, R-008 and R-102. The checker expands R-203–R-206, validates local test-file links, and rejects unknown requirement IDs, missing tests and incorrect vector sets. It reads requirement IDs from the binding SRS rather than maintaining an exclusion list.

The new `npm run test:traceability` step is required in CI. **Pushing this version will make CI fail on the five gaps above until they are resolved.** No check is skipped and no placeholder mapping is introduced. T-091 stays unchecked in BUILD.md despite its checker implementation and unit tests being complete.

Scope limitation: a valid mapping proves that a requirement row points at an existing test file; semantic completeness of the test remains a review responsibility. Existing partial mappings, such as R-403's data layer, are not proof of completed UI integration.

Correction (2026-12-05 IST): R-406 is now mapped by the T-041 formatter tests recorded in E-049. The other four gaps remain open.
