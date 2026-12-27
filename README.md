<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-hero-en-dark.svg">
    <img src="assets/readme/hope-hero-en-light.svg" width="960" alt="Hope. See more. Understand more. Decide more.">
  </picture>
</p>

<p align="center">
  <strong>A Claude Code and Codex plugin that keeps your judgment and agency while AI does more of the work.</strong>
</p>

<p align="center"><a href="README.ko.md">한국어</a></p>

AI can now write a change faster than you can read it. You still answer for the
result. Hope brings the choices that need you into view, shows the evidence
behind them, and leaves the decision with you. That way you can take on larger
work and still understand what you shipped.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-flow-en-dark.svg">
    <img src="assets/readme/hope-flow-en-light.svg" width="960" alt="Where each skill works: Align and Design at intent, Write and Moonshot while building, Diff and Whiplash at review, PR Writing at submission.">
  </picture>
</p>

## Install

```bash
# Claude Code
claude plugin marketplace add dkstm95/hope
claude plugin install hope@hope
```

```bash
# Codex
codex plugin marketplace add dkstm95/hope
codex plugin add hope@hope
```

Hope needs Node.js 22 or newer. Diff reviews of GitHub pull requests also need
an authenticated [GitHub CLI](https://cli.github.com/).

## Skills

Start a skill with `/hope:<name>` in Claude Code or `$hope:<name>` in Codex.
Follow-ups in the same task continue without the command. PR Writing is the
one skill that also starts on its own, whenever a PR or MR needs a title and
description.

### <img src="assets/readme/mark-align.svg" width="22" height="22" alt=""> Align

Settle the choices that would change the result before any code is written.
Align researches the project, asks the open questions together, each with a
recommendation, and traces each answer to the choices it uncovers. You decide
or delegate. When the agreement must outlast the conversation, Align keeps it
as a record that marks who made each call and links it to evidence.
[Align Skill](plugins/hope/skills/align/SKILL.md) ·
[Example record](docs/alignments/rescene-fan-calendar-default-run.en.html)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-align-en-dark.svg">
  <img src="assets/readme/hope-align-en-light.svg" width="960" alt="Illustration of an Align record with a goal and problem linked to evidence, checked detailed goals, decisions selected by the person or delegated, an item outside scope, and a version history.">
</picture>

### <img src="assets/readme/mark-diff.svg" width="22" height="22" alt=""> Diff

Understand a change before you approve it. Diff reviews a GitHub pull request
or your local branch, uncommitted edits included, against its base. It produces
one offline HTML review that explains behavior before code and links each
important claim to the captured lines behind it. The complete diff comes along, grouped by purpose, with the
reason for each group beside it. When it helps, Diff adds a small microworld to
try the behavior and a quiz to check your understanding.
[Diff Skill](plugins/hope/skills/diff/SKILL.md) ·
[Example review](docs/diffs/ky-825-total-timeout.en.html)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-diff-en-dark.svg">
  <img src="assets/readme/hope-diff-en-light.svg" width="960" alt="Illustration of a Diff review of local changes, with the goal, AS-IS and TO-BE, the change shape across three code groups, and review items to verify and decide.">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-microworld-en-dark.svg">
  <img src="assets/readme/hope-microworld-en-light.svg" width="960" alt="Illustration of a Diff microworld where timeout, elapsed time, and remaining retries set a scenario, and before and after traces show whether the next retry starts.">
</picture>

### <img src="assets/readme/mark-whiplash.svg" width="22" height="22" alt=""> Whiplash

> “Not quite my tempo.”

<img src="assets/readme/whiplash-not-my-tempo.jpg" width="480" alt="Fletcher critiques Neiman in Whiplash">

*Image: [Hulu’s official “Not My Tempo” clip](https://www.youtube.com/watch?v=gfceCnMJZ3c) from* Whiplash *(2014).*

Review, fix, verify, and repeat until no material issue remains. Whiplash
judges the work against the outcome you asked for, follows it beyond the diff,
and tests each finding before editing. Ask for review only to get findings
without edits. Ask for a sweep to run cleanup only: dead code, duplication,
and needless work removed with public behavior unchanged.
[Whiplash Skill](plugins/hope/skills/whiplash/SKILL.md)

### <img src="assets/readme/mark-moonshot.svg" width="22" height="22" alt=""> Moonshot

Use Moonshot for a stubborn bug or bottleneck. If you omit the preset,
Moonshot asks you to choose one before starting. Standard (the default)
runs two conventional approaches and one radical approach in parallel for up
to two rounds. Light runs one of each for one round. Heavy runs two of each
for up to three rounds. Moonshot reports each round and stops early when a
verified result meets your goal.

**Examples** · Use these prompts in Codex. In Claude Code, replace
`$hope:moonshot` with `/hope:moonshot`.

- **Fix a bug** — `$hope:moonshot Clicking Save twice quickly creates duplicate posts. Add a test that reproduces the bug and prevent duplicates.`
- **Diagnose without edits** — `$hope:moonshot Use Light to investigate why this test fails only in CI. Give evidence for each hypothesis and explain how to check it. Leave files unchanged.`
- **Reduce runtime** — `$hope:moonshot Use Standard to count overlapping pairs among 10,000 intervals in one tenth the time. Preserve the result and input order.`
- **Reduce memory use** — `$hope:moonshot Use Heavy to halve peak memory use during large CSV imports. Preserve row order and error messages.`

[Moonshot Skill](plugins/hope/skills/moonshot/SKILL.md)

### <img src="assets/readme/mark-design.svg" width="22" height="22" alt=""> Design

Describe what the screen should do or what feels wrong, without design jargon.
Design studies the real screen, recommends a direction, and makes image or
working mockups, with a comparison when a real choice remains. It keeps what
you like through each round of feedback. Alongside Align, its mockups become
the visual evidence for a decision.
[Design Skill](plugins/hope/skills/design/SKILL.md)

### <img src="assets/readme/mark-write.svg" width="22" height="22" alt=""> Write

Draft, edit, or review text while keeping its meaning and voice. Write leads
with the point, cuts filler, keeps one term per concept, and writes each
language natively. Its writing standard, adapted from George Orwell’s six rules
in
[Politics and the English Language](https://www.orwellfoundation.com/the-orwell-foundation/orwell/essays-and-other-works/politics-and-the-english-language/)
and from
[ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/), also
shapes the language of every other Hope skill.
[Write Skill](plugins/hope/skills/write/SKILL.md)

Write itself runs only when you start it. To make every Claude Code and Codex
reply follow its standard in all your projects, give your agent this prompt:

```text
Add the Hope writing standard to my global agent instructions.
1. Fetch https://raw.githubusercontent.com/dkstm95/hope/main/plugins/hope/skills/write/references/writing-standard.md.
2. For ~/.claude/CLAUDE.md and ~/.codex/AGENTS.md: create the file if it is missing and keep its existing content. Put the standard between the lines <!-- hope-writing-standard:start --> and <!-- hope-writing-standard:end -->, replacing any earlier copy between them.
3. Inside the markers, before the standard, add: "Apply this standard to responses and written work unless the project or the person asks for another style."
4. Run `claude -p` and `codex exec` once each and confirm that both report the standard's headings.
```

Run the same prompt again to update the copy. Project instructions and explicit
requests still take precedence, and some modes skip global instructions, such
as Claude Code's `--bare`.

### <img src="assets/readme/mark-pr-writing.svg" width="22" height="22" alt=""> PR Writing

Explain a change to the people who review it. When you ask for a PR or an
authorized task reaches one, PR Writing reads the project’s template and
conventions, grounds the text in the actual diff and checks, and hands the
wording to Write. Simple changes stay short; risky ones state their
trade-offs and limits.
[PR Writing Skill](plugins/hope/skills/pr-writing/SKILL.md)

## License

[MIT](LICENSE). Design adapts MIT and Apache-2.0 guidance; its
[source index](plugins/hope/skills/design/references/sources.md) records the
upstream notices and changes. Fonts are modified OFL builds described in
[font sources](plugins/hope/assets/fonts/SOURCE.md).
