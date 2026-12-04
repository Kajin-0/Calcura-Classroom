# Advanced assigned-work metric dictionary

All observations come from existing terminal `assignment_problem_results`, plus
optional result-attached diagnostic evidence v1. They are client-reported, not
cryptographically verified academic performance. No personal practice is queried.
Active workspace staff and `advanced_analytics` are required at the read RPC.
`result_export` independently protects export; `advanced_assignment_editing`
independently protects advanced follow-up draft creation.

## Population and filters

Active enrolled students in authorized active classes, with published or explicitly
included archived assignments. The read is scoped to workspace, optional class and
assignment, and result `created_at` in [start,end), UTC, at most 366 days (default 90).
Filters never reinterpret missing results as wrong answers. Removed enrollments and
archived classes are excluded. Overlapping enrollment does not duplicate a result.
Scopes over 20,000 results, 1,000 enrollments, 100 assignments or 8 MiB fail explicitly.
The matrix renders 25 students and six observed columns per page.

## Matrix

| Metric               | Numerator / denominator                            | Empty and interpretation                                     |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Recorded results     | Unique accepted terminal result IDs                | No evidence, not 0%                                          |
| Correct              | Terminal outcome correct                           | Count, not first-attempt accuracy                            |
| Surrendered          | Terminal outcome surrendered                       | Completes its assigned slot                                  |
| Terminal correctness | Correct / recorded terminal results                | Null if denominator zero                                     |
| Counted submissions  | Sum attempts, within one mode only                 | Guided steps vs Free Play whole answers                      |
| Active time          | Sum existing recorded time_seconds                 | Client timer evidence, not elapsed calendar time             |
| Evidence coverage    | Observed known-taxonomy results / results in scope | Unmapped taxonomy explicitly excluded from skill aggregation |

Buckets identify student + mode + selected technique/family/skill. Trusted metadata
must match the Calcura-owned catalog. A bucket with fewer than five results is
visible as limited evidence. A descriptive review signal requires at least five,
not fully correct, and correctness below 80% or at least two surrendered results.
These are transparent product heuristics, not validated mastery thresholds.
Skill composition of uncompleted randomized slots is unknown; no skill-completion
denominator is inferred from observed results. Known assignment completion is
available through existing basic results and the gradebook export.

## Matched modes

The Calcura-owned correspondence inventory describes three proven overlaps:

- Polynomial substitution: Intermediate Guided and native Intermediate Free Play
  call the same generateUSub constructor; taxonomy identifies a broad family.
- Integration by parts: Advanced Guided and native Advanced Free Play call the
  same generateByParts constructor; family comparison, not variant/exact matching.
- Distinct-linear partial fractions: only the Intermediate distinctLinear skill
  enters each side. Two distinct monic linear factors and a linear numerator;
  the Free Play draft generator also has other variants, so drafts are labeled
  comparable-family practice rather than exact matched assessment.

Power rule and basic trig have no matching independent assignment constructor.
Other PF variants and Guided-only families are excluded. Full metadata and exclusion
reasons are in the synchronized `instructionalAnalyticsCatalog.json` projection.

Eligible observations must match the declared activity, source profile and taxonomy. Legacy V1 contexts are not silently treated as proven modern correspondences. Only the same students with at least five eligible observations in **each** mode
enter the qualified cohort. A student with no counterpart observations is unmatched;
one with both modes but fewer than five in either is insufficient. Counts and
correct/surrendered totals are pooled _within the qualified cohort_ for context.
Displayed mode correctness is the arithmetic mean of each matched student's own
mode rate. Thus students have equal weight even when sample counts differ.
The difference is 100 × (Free Play mean − Guided mean), in percentage points.
No qualified students means null rates/difference, never zero. A review signal
requires a Guided advantage of at least 20 points and non-perfect Free Play.
Search/student scope narrows the eligible cohort. No cross-unit attempt comparison,
causal inference, learning-transfer claim or assistance-free-work claim is made.

## Guided step outcomes

Alignment requires a validated family, variant, generator, variation, flow revision,
ordinal, authored role and answer-contract tuple. Initially 154 revision-2 improper
positions are aligned over the existing 869 tuples. Other steps remain specific to
their accepted result and ordinal; they are not aggregated into shared roles.

| Metric                      | Numerator / denominator                                        |
| --------------------------- | -------------------------------------------------------------- |
| Observed steps              | Complete accepted step occurrences in this role                |
| First submission correct    | Correct disposition with exactly one counted submission        |
| Multiple-submission correct | Correct disposition with more than one counted submission      |
| Surrendered                 | Surrendered disposition (three counted submissions)            |
| Mean submissions            | Counted submissions / observed steps in the same role          |
| Review fraction             | (Multiple-submission correct + surrendered) / observed steps   |
| Diagnostic coverage         | Complete Guided result payloads vs all Guided results in scope |

Each occurrence enters the review numerator once. At least five aligned occurrences
and review fraction ≥40% are required for a role signal. Empty/legacy/unavailable
evidence is reported separately and never inferred from aggregate attempts.
Multiple submissions do not establish a misconception. No raw student input is
collected; see `ASSIGNMENT_STEP_EVIDENCE_M4.md` for retention and compatibility.

## Remediation

Signals suggest an existing supported family; unknown targeting is unavailable.
The instructor reviews the class, title, one/two mode-specific blocks, source
difficulties, counts and due date. The server atomically creates a **draft** using
the existing catalog, generator and publication workflow. Existing editor controls
remain available afterward. Individual evidence still yields a class-wide draft,
explicitly labeled. No automatic publication or private subgroup distribution.

## CSV schema

One row per active enrollee × selected published/archived assignment in an authorized
active class. All-time existing results are included; analytics date filters do not
apply. Select 1–20 assignments, at most 10,000 rows and 2 MiB. Oversize fails, never
silently truncates. No email, private practice, raw answers or fabricated grades.

Columns, in order:

1. student_name (existing display-name policy)
2. student_reference (stable authenticated UUID, distinguishes duplicate names)
3. class_name
4. assignment_title
5. required_problems (sum immutable block counts)
6. completed_problems (unique correct + surrendered terminal slots)
7. correct
8. surrendered
9. completion_percent (100 × completed / required, two decimal places)
10. terminal_correctness_percent (100 × correct / completed, two decimals)
11. due_at (existing stored timestamp with timezone)
12. result_status (no_recorded_results / partial / completed)
13. guided_step_submissions
14. freeplay_answer_submissions

`NULL` explicitly represents an absent value or undefined ratio. Known zero
completion can be 0.00%; no recorded correctness is NULL, never a zero grade.
All fields are quoted, quotes doubled, row separators CRLF, Unicode preserved.
User-controlled formula prefixes (=,+,-,@ after whitespace, or leading tab/CR/LF)
are prefixed with an apostrophe by the server before CSV escaping.
