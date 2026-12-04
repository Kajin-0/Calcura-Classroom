# Dashboard metric dictionary (Milestone 3)

Milestone 4 adds the separately scoped [advanced assigned-work metric dictionary](INSTRUCTIONAL_ANALYTICS_METRICS_M4.md).
The basic metrics below retain their established meanings.

Shared definitions for student and teacher dashboards. No new telemetry or stored metrics.

## Classroom

Source: `get_workspace_dashboard_v2` and `get_class_coursework`, aggregating existing classes, active enrollments, assignments/items and idempotent terminal results. Active workspace staff authorization is checked inside each RPC. No personal-practice table is queried. All teacher metrics are available to Teacher Free; expired Pro affects only existing Pro operations.

| Metric                                    | Population / numerator                                                                                    | Denominator / empty behavior                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Active classes                            | Active classes in selected workspace/class                                                                | Count, zero when empty                                                                                              |
| Unique students                           | Distinct active enrollee UUIDs across selected active classes                                             | Count; overlapping enrollments deduplicated                                                                         |
| Active enrollments                        | Active student/class memberships in selected classes                                                      | Count; a student can contribute to multiple classes                                                                 |
| Published assignments                     | Published assignments in selected active classes                                                          | Count; drafts/archived excluded                                                                                     |
| Student assignments                       | Active enrollee × published assignment in their class                                                     | Opportunities, not unique students                                                                                  |
| Completed student assignments             | Opportunities with every required slot terminal and at least one required problem                         | All opportunities; null rate when none                                                                              |
| Outstanding problems                      | Required slots × active enrollees minus terminal results                                                  | Count; surrender completes a slot                                                                                   |
| Correct / surrendered / total results     | First retained terminal record for an eligible slot                                                       | Total = correct + surrendered; missing record is neither wrong nor evidence of no work                              |
| Terminal correctness                      | Correct terminal results                                                                                  | All terminal results; null when no observations; not first-attempt accuracy or mastery                              |
| Mode submission average                   | Sum of recorded attempts within a mode                                                                    | Terminal results in that mode; Guided sums step submissions, Free Play counts whole-answer checks; never blended    |
| No recorded results / partial / completed | Zero / between zero and total / all required results                                                      | Current published work; no result does not prove work has not begun                                                 |
| Overdue incomplete                        | Incomplete with due instant strictly before device current time                                           | Equality is not overdue; due instants stored UTC and displayed in device timezone                                   |
| Upcoming incomplete                       | Incomplete with due instant at/after now                                                                  | No due date is a separate explicit state                                                                            |
| Drafts                                    | Draft assignments in selected active classes                                                              | No expected student work or completion denominator                                                                  |
| Learner coursework                        | One active enrolled learner in an authorized class, published and archived assignments explicitly labeled | Roster totals use current published work; archived details remain readable; no drafts/foreign students/private work |
| Last recorded activity                    | Latest existing terminal result timestamp                                                                 | None when no results; no inferred login/start timestamp                                                             |

Workspace metrics and attention/class/assignment lists share the URL `class` filter. No percentage-of-percentages aggregation. Removed enrollments and archived classes excluded from current dashboard metrics. Cross-class enrolled students are counted once only for unique-student count. Existing result uniqueness and terminal recording rules remain authoritative.

## My Calcura

Source: account-scoped `loadPerformanceReport` / `summarizePerformance`, merged local/remote/outbox history with existing collision/ID deduplication. Existing recording semantics are retained, including a learner's own assigned episodes when the established recorder records them. Teacher reports do not gain access to that history.

| Metric                    | Numerator / population                                                          | Denominator, range, empty state                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Ended episodes (Total)    | Correct, surrendered or abandoned problem episodes; not individual Guided steps | Retained account-scoped history in chosen 7/30/90-day or all-time window                                                       |
| Correct solutions         | Correct episodes                                                                | Total; no data shown as no observations, not poor performance                                                                  |
| Without answer reveal     | Correct episodes with zero recorded reveals                                     | Total within same mode/context and selected range; not evidence of outside-help independence                                   |
| Single-submission correct | Correct episode with one recorded submission                                    | Total within its context only; Guided step totals and independent answers are distinct                                         |
| Average submissions       | Sum of existing attempt counts                                                  | Episodes in same mode/context; weighted by episode count, never average unequal percentages                                    |
| Study days                | Existing distinct device-calendar dates with an episode                         | Chosen range; not elapsed days or inferred streak                                                                              |
| Active time               | Existing recorded active-study seconds                                          | No inferred calendar-time measurement; historical available data only                                                          |
| Trends                    | Existing comparison service, equal-length prior window                          | No comparison if prior observations absent; all-time has no fabricated prior window                                            |
| Review recommendations    | At least 3 episodes in same skill/context, and completion or reveal gap         | Observed completion/reveal fractions plus sample count; fully successful buckets excluded; insufficient evidence != deficiency |
| Practice targets          | Existing production family constructor + supported source profile               | Family-level target only; individual variants not promised; native Free Play variation retained                                |
| Coursework progress       | Own-coursework invoker RPC + deduplicated remote/pending terminal slots         | Required slots, with pending-sync inclusion stated; only learner's authorized coursework                                       |

Progress availability is separate from performance. Local availability does not assert cloud durability. Pending count comes from the existing outbox/history. Offline comes from connectivity evidence. Confirmed synchronization is shown only after a completed pull/drain/pull with no pending outbox in the same account generation; new pending work supersedes confirmation. Failure is recoverable and never deletes local progress. No invented last-sync timestamp. Account changes invalidate observations. Coursework loading failures do not block free personal practice.
