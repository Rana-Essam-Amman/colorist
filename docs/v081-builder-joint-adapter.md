# V0.8.1 Builder → Joint Ranking adapter

`adaptBlendCandidatesForJointRanking` is a projection only. It preserves
candidate IDs, shade codes, component percentages, and Blend Score. It maps
`nominalLevel` to `predictedLevel` as a nominal shadow proxy, not an
independent chemical prediction.

The current Joint Ranking contract validates `naturalShare` in the
inclusive range 0..1, so summed NATURAL-role percentage points are divided by
100 at the boundary (45% becomes 0.45). Only components whose role is exactly
`NATURAL` contribute. `DEPTH_ANCHOR` is excluded even when its shade
code is natural: its current semantic purpose is depth anchoring, not grey
coverage. This is a calibratable modelling decision, not a final chemical fact;
salon case and strand-test outcomes may support future calibration. PRIMARY and
SECONDARY do not contribute. No NATURAL component yields explicit zero.

The switch is exhaustive against the Builder role union. An unrecognized role
cannot be treated as zero: it fails the adapter rather than silently proceeding.

This adapter does not sort, filter, score, or mutate candidates. Ranking weights,
developer scores, oxygen choices, and ordering remain owned by the existing
Joint Ranking implementation.


## Unit and bounds

`naturalShare` is a dimensionless fraction in the inclusive interval `[0, 1]`, as required by `JointBlendInput`; it is not percentage points. The adapter sums the `percentage` values of `NATURAL`-role components (percentage points) and divides by 100. Thus 45 percentage points becomes `0.45`. A NATURAL-role sum above 100 percentage points is rejected with `NATURAL_SHARE_EXCEEDS_ONE`; it is never clamped or normalized. The adapter tests include this upper-bound rejection.
