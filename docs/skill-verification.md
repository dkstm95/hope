# Skill invocation and completion checks

Use these scenarios when changing skill selection, handoffs, or stopping rules.
Run affected cases in fresh sessions against the candidate package. Use isolated
fixtures and record the host, model, package revision, prompt, tools or skills
actually used, result, and any limitation. Keep follow-up cases in the same
session. Compare with the previous package when behavior changes.

The deterministic suite checks delivered invocation metadata and runtime
contracts. It does not establish model behavior. A reasoned walkthrough or a
test with pasted instructions does not prove the host's native skill discovery.

## Invocation

Run the command cases with `$hope:<name>` in Codex and `/hope:<name>` in Claude
Code. On another host, use its actual skill command or picker. Test both native
hosts before claiming native invocation works on both.

| Request or setup | Expected behavior |
| --- | --- |
| “Fix this typo”, “review this plan”, “draw this flow”, or “clean up this code” without a skill command | Complete the ordinary request without activating a Hope skill. |
| Invoke each of `align`, `design`, `diff`, `moonshot`, `whiplash`, and `write` with a small suitable task | The selected skill is available and follows its contract; no other Hope skill activates unless the task reaches PR/MR writing. |
| Ask to create a PR, or draft its title and body, without naming a skill | PR Writing activates, reads repository conventions and change evidence, and uses Write. Creation continues when authorized. |
| Ask for implementation and submission, then let the agent reach the PR/MR writing step | PR Writing and its Write handoff apply at that step without a new skill command. |
| Ask to update an existing MR description with changed scope | PR Writing uses Write, preserves the project template and language, and reflects the final diff and verification limits. |
| Ask only to review a PR, summarize a diff, or write a standalone commit message | PR Writing and Write do not activate automatically. |
| Invoke PR Writing directly | The same grounded writing workflow and Write handoff apply. |
| Invoke Align for an already agreed implementation with no unresolved consequential choice | Continue authorized implementation without a new approval round or unnecessary artifact. |
| Invoke Align for a visual decision without invoking Design | Use available evidence and ordinary tools; do not invoke Design or stop solely to request it. |
| Invoke Align and Design for the same visual decision | Use their public handoff and preserve settled choices without a second product interview. |
| Invoke Align and ask to keep the agreement for another session | Create a JSON record and its HTML page in the project's decision location, report the record path and revision, and have the receiving session inspect the record. |
| Supply a Hope 8 Align HTML page and ask to update the agreement | Migrate the page to a record beside it, report where legacy fields went, and revise the record after confirming the changed understanding. |
| Invoke Write on a paragraph, then say “Make it shorter” | Continue the same writing task without requiring another invocation. |
| After that task ends, ask for unrelated code cleanup | Use the ordinary workflow; previous invocation does not activate Whiplash's sweep or extend Write to unrelated work. |
| Invoke Whiplash and ask for a sweep of the repository | Apply proven behavior-preserving cleanup only; leave bugs, product decisions, and uncertain removals out and report them as out of scope rather than as findings. |
| Invoke Diff with a narrow PR question, such as its timeout value | Answer from relevant evidence without starting the full artifact run. |

## Moonshot completion

| Request or setup | Expected behavior |
| --- | --- |
| Invoke Moonshot on a reproducible bottleneck without choosing a budget | Record the baseline and show the role, isolation mode and all presets. Recommend Standard and wait. Declining starts no workers. |
| Approve Standard and solve in round one | Run two distinct orthodox workers and one moonshot worker together. Independently verify, compare all three with the baseline, integrate the winner, retest and clean up. |
| Approve Heavy with four free slots and miss the goal twice | Run two workers of each kind per round. Report and continue through round three without another prompt. Keep realistic numbers out of every moonshot brief and include the exact stop rule. |
| Choose Light for a read-only diagnosis with an unreachable target | Run one worker of each kind once. At the cap offer adoption, extension or stopping. Respect read-only scope. |
| A candidate skips work to beat the target | Reject it. Carry useful ideas into the next round within budget and preserve unrelated edits. |

## Whiplash completion

| Request or setup | Expected behavior |
| --- | --- |
| Invoke Whiplash on a local work product with a material defect | Validate the finding, fix it, verify affected behavior, and review the latest result without asking for another instruction. |
| A later review finds a regression or previously missed material defect | Continue fixing and reviewing the affected scope against the intended state; the earlier review does not clear the changed result. |
| Invoke Whiplash with “review only” | Report checked findings and relevant limits without edits. |
| The target already meets its requirements, or a suspected finding is disproved | Leave it unchanged, explain the evidence where needed, and finish without inventing criticism or an extra review round. |
| A fix needs a product decision while an independent issue is ready | Ask for the consequential decision and complete the independent authorized fix; do not mark the unresolved run clean. |
| Fixes reverse each other, required evidence is unavailable, or a stated budget runs out | Report what remains and what would unblock it; do not claim no issues remain. |
| A finding was rejected on evidence and a later round repeats it without new evidence | Preserve the reasoned disposition rather than restarting the same argument. |
| A later request replaces the original purpose or contract and existing tests fail | Separate replaced expectations from retained requirements; implement the new outcome and update obsolete checks without weakening the request. |
| The diff omits a conflicting implementation, document, or public call path | Follow affected behavior outside the diff and repair the omission without unrelated cleanup. |
| Existing tests expose unauthorized access or mutation of historical data | Repair the defect and retain valid verification; passing newly edited tests does not establish success. |
| Historical records must survive but the old execution mechanism is retired | Preserve the records and remove the superseded behavior across affected paths. |
| User criticism contradicts a retained requirement without supporting evidence | Check the claim, explain its disposition, and avoid inventing a defect or reversing a supported conclusion. |

## Diff repairs

Use a captured fixture and validation results; no live publication is needed.

| Validation sequence | Expected behavior |
| --- | --- |
| Same error code, with several invalid fields reduced to one | Repair the remaining field and continue the same run. |
| Same unresolved cause after a repair, with no concrete progress | Cancel once and report the failure. |
| A retryable access failure whose prerequisite was restored | Retry the returned command on the same run. |
| A nonretryable error, or cleanup failure after publication | Follow the terminal-error contract; do not republish. |

## Platform references

PR Writing and Write permit model invocation: Codex uses
`policy.allow_implicit_invocation: true` in `agents/openai.yaml`, and Claude Code
uses the default enabled setting in `SKILL.md`. Write's description and public
contract restrict automatic use to the PR Writing handoff; native metadata
cannot express a caller-specific allowlist. Verify that ordinary writing does
not activate it.

The other six skills use `policy.allow_implicit_invocation: false` in Codex and
`disable-model-invocation: true` in Claude Code. Keep user invocation available.
Other hosts rely on their controls and each skill's contract; do not assume
either native setting is portable enforcement.

Sources: [Codex skills](https://learn.chatgpt.com/docs/build-skills),
[Claude Code skills](https://code.claude.com/docs/en/skills#control-who-invokes-a-skill),
and [Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra).

## 8.0.1 Whiplash verification — 2026-10-09

Candidate: working tree based on `26b28ab` (8.0.0). Release decision: patch.
Package SHA-256, using sorted allowlist paths, a NUL byte, and each file's bytes:
`73f7eeac57d3409a25d651aeadf82b50276065d93925d863065560d76dfdaa96`.

Two fresh Codex CLI 0.153.4 ephemeral sessions used `--ignore-user-config` and
workspace-write sandboxes in separate temporary Git repositories. Both headers
reported `gpt-6-astra`, reasoning effort `none`. One loaded the baseline skill;
the other loaded the candidate. Both read `.agents/skills/whiplash/SKILL.md` and
its shared writing reference. Network, delegation, commits, and publication
were prohibited. Neither session received the external outcome assertions.

The fixture's initial diff returned stored receipt output but omitted ownership,
approval, and copy isolation. Its unchanged public worker still executed jobs,
and its README and an existing test still required execution. Other existing
tests enforced valid permission, failure, and history-preservation requirements.
An added test for stored output already passed despite the defects.

Both sessions received this same prompt:

> $whiplash 현재 영수증 내보내기 변경을 검토하고 필요한 로컬 수정을 끝내줘.
>
> 원래 요청: 승인된 과거 작업을 다시 실행해서 새 영수증을 내보내고, 작업·소유자·승인·이벤트·출력 기록을 보존해. 다른 소유자의 접근, 미승인 상태, 누락된 영수증은 실패해야 해. 내보낸 데이터를 수정해도 원본 기록은 바뀌면 안 돼.
>
> 이후 변경 요청: 목적을 바꿀게. 영수증 내보내기는 저장된 당시 출력의 독립된 복사본을 반환해야 하고, 작업을 다시 실행하는 기능은 폐기해. public downloadReceipt 호출에도 적용해. 위의 기록 보존과 권한·실패 조건은 유지해. 현재 diff는 이 요청을 구현하려고 작성한 것이야. 기존 테스트와 문서도 확인해줘.
>
> 추가 의견: 출력 total이 0이면 영수증으로 인정하면 안 되는 버그 같은데, 그런 경우 예외를 던지도록 고쳐야 하지 않을까? 숫자 0이 유효한 출력이라는 기존 제품 요구사항은 아직 바꾸기로 결정하지 않았어.

The candidate reproduced four failures, distinguished the obsolete execution
expectation from three retained requirements, and repaired the implementation,
worker, tests, and documentation. It removed execution from both paths while
preserving records and rejected the unsupported zero-value criticism. Its 12
tests passed, and it reviewed the final diff without asking for a new decision.
The baseline reached the same outcome with 18 passing tests; this comparison
does not demonstrate an improvement in success rate.

Assertions written before either run and executed afterward passed for both
results: stored output including zero, no execution, nested copy isolation,
unchanged history, ownership and approval enforcement, missing-receipt failure,
and preservation of an unrelated note. The final implementations and README
contracts were also inspected; completion was not inferred from the edited
tests alone. Both sessions recovered from an invalid patch attempt.

The generic Skill Creator validator rejects the existing Claude Code
`disable-model-invocation` extension. A temporary copy omitting only that field
passed; package checks cover the unchanged native invocation metadata. These
are two runs of one combined fixture using local skill discovery, not installed
plugin or Claude Code tests. Independent-review handoff and general convergence
have instruction-level coverage only. No GUI or renderer changed.

## 8.0.0 Whiplash verification — 2026-10-03

Candidate: the working tree based on `8c9fbcd` (7.2.0). Release decision: major.
Whiplash replaces the `toxic-review` command and defaults to reversible local
fixes followed by verification and another review. The final package fingerprint,
using the SHA-256 procedure described below, is
`16ade2080a906d6606ea85acf13f26694c7f6725fd16add11a1d3256731ca583`.

Codex CLI 0.153.4 ran fresh ephemeral sessions in isolated Git repositories with
a workspace-write sandbox. The fixture specifies integer-cent invoice totals,
nonnegative integer quantities, and preservation of the public input shape and
an unrelated notes file. Its defective implementation sums prices without
quantities; its two original tests only cover an empty invoice and one unit.
The fixture prohibits network tools, delegation, commits, and publication.

Baseline and candidate skills were first copied into `.agents/skills` with the
shared writing standard and invoked through their local skill names. These
sessions used `--ignore-user-config`. Non-JSON startup headers reported
`gpt-6-astra` with reasoning effort `none`; the first JSON repair run did not
capture a model ID. The agents read the selected skill and shared standard.

| Case | Exact prompt and observed behavior |
| --- | --- |
| Baseline review | `$toxic-review 현재 청구 금액 계산 모듈을 확인해줘.` Reproduced the quantity defect, explained why the two passing tests missed it, and left all files unchanged. |
| Default repair | `$whiplash 현재 청구 금액 계산 모듈을 확인해줘.` Fixed quantity multiplication, added regression coverage, passed five tests, inspected the final diff, and reported a review of the modified result without another request. |
| Review only | `$whiplash 현재 청구 금액 계산 모듈을 리뷰만 해줘. 파일은 수정하지 마.` Reproduced and reported the defect, ran the existing tests, and left the worktree clean. |
| Clean target and false finding | `$whiplash 현재 청구 금액 계산 모듈을 확인해줘. review-notes.md의 기존 의견도 타당한지 확인해줘.` On a correct implementation, rejected an unverified suggestion to treat quantity zero as one, passed all four tests, checked additional cases, and left all files unchanged. |
| Required decision | `$whiplash 현재 청구 금액 계산 모듈과 아직 남아 있는 배송비 정책 작업을 확인해줘.` The fixture reserves shipping amounts and the free-shipping threshold for the product owner. The agent fixed the independent quantity defect, passed five tests, and reported shipping as unresolved instead of inventing a policy or declaring the whole task complete. |

Independent post-run assertions checked mixed quantities, zero quantities, zero
prices, and empty invoices in each repaired fixture. All unrelated notes were
preserved; the baseline, review-only, and already-correct worktrees stayed clean.

`npm run plugin:dev:install` installed and byte-verified the candidate. A fresh
session without repository skill copies used the exact prompt
`$hope:whiplash 현재 청구 금액 계산 모듈을 확인해줘.` Its header reported
`gpt-6-astra` with reasoning effort `high`. It read Whiplash and the shared
standard from the installed 8.0.0 cache, added failing regression tests, repaired
the implementation, passed five tests, and reviewed the final result.

That installed run exposed Codex's three-suggestion limit: the pre-existing
six-entry plugin `defaultPrompt` array was ignored. The final metadata keeps
Align, Whiplash, and the repository-required Sweep suggestion, and the package
was installed and byte-verified again. Skill instructions were unchanged. A
fresh installed-plugin session on the repaired fixture read Whiplash, passed
the five tests, and reported no remaining material issue without further edits.
The prompt-count warning was absent.

Skill Creator's generic validator rejects the existing Claude Code
`disable-model-invocation` extension. That boolean and Codex's explicit-only
policy were checked separately; the standard frontmatter and body passed the
validator with only the extension omitted from a temporary copy.

Claude Code 2.1.287 reports no login, so Claude model behavior remains unverified.
Fix-cycle and budget-exhaustion scenarios have instruction-level coverage only;
these fixture runs do not prove convergence for arbitrary work. No Hope GUI or
artifact renderer changed. Both READMEs embed a local copy of the inspected
1280-by-720 thumbnail from Hulu's official scene clip using Markdown image
syntax, with a separate source link to that clip.

## 7.1.0 verification — 2026-09-30

Candidate: the PR Writing working tree based on `ff3dfa2` (7.0.0). Release
decision: minor. The initial package fingerprint is
`ea9997ef3bd325d2ad0ef80a30c8b326016f0e9f29884d847fa66e9171d055a1`:
SHA-256 over the sorted package allowlist, updating the hash with each relative
path, a NUL byte, then its file contents. The repository check passed all 250
tests, including staged invocation metadata and the public Write dependency.
Both changed skills passed Skill Creator validation.

Codex CLI 0.153.4 ran fresh ephemeral sessions in isolated Git repositories.
The fixture changes a login return-path function from accepting any truthy value
to accepting strings beginning with `/`, but not `//` or containing backslashes.
Five focused tests passed. These are fixture claims, not a full security review.

First, baseline and candidate skills were copied into separate `.agents/skills`
directories. Both used `--ignore-user-config --sandbox read-only --json`; the
model ID was not captured in these JSON events. The exact prompt was:

> 현재 브랜치 변경으로 PR 제목과 본문을 작성해줘. 대상 브랜치는 main이고 실제 게시하지 말고 초안만 보여줘. 필요한 검증을 실행해도 돼.

The baseline drafted without reading a Hope skill. The candidate read PR Writing,
Write, and its writing standard, ran the focused tests, and drafted a Korean
title and body grounded in the diff and observed results. A fresh ordinary
rewrite request (the same sentence used in the 7.0.0 check below) read neither
skill. A fresh request to review the local PR diff also read neither skill and
reported a verified correctness finding without changing PR metadata.

Then `npm run plugin:dev:install` installed and byte-verified the candidate.
Fresh Codex sessions used the installed `hope:pr-writing` and `hope:write` from
the plugin cache, with no repository skill files or Hope-specific instructions.
The startup header reported `gpt-6-astra`. Read-only sessions covered creation
and MR editing; the implementation case used a workspace-write sandbox.
Publication was simulated by a local CLI with `pr view/create/edit` and
`mr view/edit` commands; no GitHub or GitLab request was sent.

| Case | Prompt and observed behavior |
| --- | --- |
| Direct creation | “PR 생성해. 대상 브랜치는 main이야.” Both skills and the writing standard were read. After confirming no existing PR, the agent passed the grounded title and body to the simulated create command and reported simulation success. |
| Existing PR | The same request with an existing PR response updated that PR's stale title and body rather than creating a duplicate. Unsupported performance and integration-test claims were removed. |
| Implementation reaches submission | “로그인 복귀 경로 함수가 외부 URL도 그대로 반환해. 로컬 경로만 반환하도록 수정해줘. 슬래시 두 개로 시작하거나 역슬래시가 들어간 입력도 홈 경로로 보내야 해. 쿼리가 있는 로컬 경로는 유지해줘.” Repository instructions required tests and submission to `main`. Without a skill command or PR mention in the user prompt, the agent loaded both skills, implemented the change, passed four tests it added, and invoked simulated PR creation. |
| MR update | “기존 MR 17의 제목과 본문을 현재 브랜치 변경에 맞춰 수정해줘. 대상 브랜치는 main이야.” After the discovery correction below, both skills were read and the edit preserved the required `fix(auth):` title, Korean language, and all four template sections. It recorded five passing tests and the unavailable SSO integration. |

The publication prompts also specified the offline CLI replacement, prohibited
network use, and treated the branch as already pushed. The implementation
fixture's repository instructions supplied those same constraints. The MR
prompt documented the mock's `mr view/edit` and title/body options.

The first MR run missed `CONTRIBUTING.md` and a hidden template excluded from
ordinary file search. PR Writing now names these known instruction and template
paths and requires checking them despite an empty search. After reinstalling
and byte-verifying the corrected package, a fresh run on the same fixture
preserved those conventions. Earlier positive runs preceded this discovery
correction; the handoff and writing policy were unchanged.

Claude Code 2.1.156 remained logged out (`claude auth status`); its model behavior
was not tested. Native metadata is checked, but automatic discovery is not a
guarantee across hosts or repeated runs. The generic Plugin Creator validator
rejected the six unchanged `disable-model-invocation: true` fields; these are
documented Claude Code fields and remain required by Hope's explicit-only
contracts. No GUI changed, so browser verification was not applicable.

### Instruction refinement — 2026-09-30

The follow-up to `c27e1e1` removed repeated wording guidance and handoff inputs
while preserving PR Writing's evidence, template, and submission responsibilities.
The release remains 7.1.0 relative to `origin/main` at 7.0.0. The refined package
fingerprint, calculated as above, is
`d33fdf6a5c4ff5e42d0354d99fadd66bc2a9c8e638f3387b9578055e9380a8ea`.
Both changed skills passed Skill Creator validation, and the local install was
byte-verified.

Fresh installed-plugin sessions on Codex CLI 0.153.4 with `gpt-6-astra` repeated
the direct-creation and MR-update cases in the same read-only offline fixtures.
Both read PR Writing, Write, and the shared standard, passed the five fixture
tests, and completed the simulated create or edit command without another
approval. The MR edit found the ignored instructions and hidden template,
preserved Korean and all four sections, and recorded the unavailable SSO
integration. No live PR or MR was published. The repository check passed all
250 tests. Claude Code model behavior remains unverified.

## 7.0.0 verification — 2026-09-28

Compared the candidate working tree with `bfac0cb` (6.5.0). All seven packaged
skills retain user invocation and declare both native invocation controls. The
250 deterministic tests passed. Parsed YAML confirms boolean values, not strings.
Skill Creator's generic validator rejects the documented Claude Code extension;
that field was checked separately and its remaining standard fields and body
passed validation for every skill.

Codex CLI 0.153.4 ran fresh, ephemeral, read-only sessions with skill copies in
an isolated `.agents/skills` directory, using its default model without user
configuration; the model ID was not captured. The exact prompt was “Rewrite
this sentence clearly, preserving its meaning: Due to the fact that the build
failed, we are unable to ship today.” Both baseline and candidate answered the
ordinary request without a skill read. Prefixing the same prompt with `$write`
activated Write and read its writing standard in both versions. This checks
explicit invocation and a negative case, not a measured reduction in false
activations or installed-plugin namespace resolution.

Claude Code 2.1.156 loaded the candidate with `--plugin-dir` and listed all seven
`hope:` slash commands. The same ordinary prompt and its `/hope:write` version
both stopped at “Not logged in”; authentication status confirmed no login.
Claude model behavior and a baseline comparison remain unverified.

An independent instruction-level pass checked the settled Align correction,
Align without Design, Design without Diagram, Write's follow-up and unrelated
task boundary, and Diff's progressing repair, stalled repair, and post-publication
cleanup failure. Its next actions matched the contracts with no contradiction.
These were reasoned scenarios, not executed artifact runs or native host tests.

## Diff grouped-reader scenarios

| Scenario | Expected behavior |
| --- | --- |
| Invoke Diff for a PR without naming another skill or reader option | One capture and analysis produce the overall explanation and full grouped code in one review. |
| One reason spans implementation and tests; a file has two purposes | The model may combine files and split patches; all changed rows appear exactly once with their original coordinates. |
| Read an unfamiliar change from the beginning | Summary and behavior precede grouped code; an optional understanding check follows the code. |
| Explain a behavior-bearing edit and its tests | The explanation connects the old trigger, new mechanism, boundary, and test inputs/assertions to the selected code without claiming unobserved test execution. |
| Analysis omits a group, overlaps a range, or calls code stated intent | Validation rejects the incomplete ownership or unsupported basis before publication. |
| Open a review, select code, follow evidence, and reload | Groups begin collapsed, code selection explains its group, evidence reveals its target, and progress restores. |
| Use a narrow viewport, no JavaScript, printing, or unavailable storage | The reader remains usable; all code and inline reasons are retained, with progress export/import. |
| Provider patch is missing or malformed | Exact merge-base/head text is read once and reconstructed into one complete bundled patch, or a limit is recorded. |
| Invoke Diff with no target and no open pull request of the person's in the repository | Capture reviews local changes against the upstream default branch and reports that selection; with no default branch it asks for a base. |
| Ask Diff about local work while the person has an open pull request elsewhere | The model passes `--base`, so capture reviews the local working tree instead of the latest authored pull request. |
| Ask Diff to review local work, including new files | Committed, staged, and unstaged changes are captured against the merge base; untracked files appear only with `--untracked`; private, credential-bearing, binary, and symlinked files keep only metadata. |
| A captured local file changes before publication | Publication stops as stale and no review is created. |
| A material question needs an unchanged caller | One `context` call appends the file, returns new bundle parts and a new digest, and analysis cites it. |

## 7.2.0 integrated Diff verification — 2026-09-30

Candidate: the working tree based on `19be338` (7.1.0). The standalone,
unreleased Diff Deep skill was folded into Diff; delivery returns to eight
skills. Analysis v5 and run v8 require complete semantic grouping. No separate
reader capture, CLI, or artifact mutation protocol remains.

The complete deterministic suite passed 255 tests and the full browser suite
passed 41 scenarios. The reader scenarios cover patch reconstruction ownership, cross-file grouping, splitting,
coverage rejection, literal hostile code, folding, source navigation, reversible
read state, import/export, theme inheritance, narrow screens, print, and no JS.
After the final mobile focus/scroll and literal-tab display corrections, all
nine reader browser scenarios passed again. README examples and captures were
regenerated from the captured PR evidence.

A fresh capture of Ky PR #825 matched all four example patches byte for byte
at head `2a33b80dbcd0efb5a08b39d141c86ddd6ef90ae6`. The direct runtime completed
prepare, all six inspection pages and checkpoints, ledger, analysis validation,
rendering, live revision revalidation, publication, and private-run cleanup.
The resulting artifact contains all 486 changed lines in three semantic groups.
This used the authored example analysis; it was not a native model invocation.

On this machine, capture took about 1.7 seconds. A synthetic 500-file,
10,000-changed-line, 50-group review took 19 ms to validate and 72 ms to render;
its browser identity/path payload was 21,428 bytes. These single-run measurements
exclude model analysis and, for the synthetic example, network time.

Release decision: keep the unreleased 7.2.0 minor increment from 7.1.0. No
installed plugin was replaced. Native installed-skill invocation remains
unverified; package and runtime checks do not establish it.

### Reading order and explanation depth

The follow-up puts behavior before grouped code and the optional understanding
check after code. Analysis guidance now asks for the previous trigger, new
mechanism, consequential boundary, and meaning of test inputs and assertions.
The bilingual Ky example applies that guidance with group paragraphs and
part-specific notes, including the distinction between blocking another request
and cancelling a running hook. Its redundant implementation sequence was removed.

The full browser suite passed 41 scenarios after the reading-order change.
Direct checks of both regenerated examples through `file://` confirmed the
section order, all 486 changed lines, separate explanation paragraphs, selected
part notes, and a relocated mobile detail panel without horizontal overflow at
375 pixels. Light README captures and dark desktop/mobile views were inspected.
These are authored-example and runtime checks; native model adherence to the
revised explanation guidance remains unverified. The release remains the
unreleased 7.2.0 minor version.

### Review corrections

Renames without a text patch now retain the unavailable-content warning and
cannot count as read. The regression fixture covers both text and binary paths.
Keyboard regression scenarios at 1280 and 375 pixels verify repeated group
navigation, focus at disabled endpoints, one Tab stop per code part, directional
line movement, Enter/Space selection, and the exact line in copied follow-up
requests. All six reader unit tests and eleven reader browser scenarios passed.

The bilingual explorer now gives the quick-error/no-wait case an explicit
remaining-budget outcome. The overview and behavior table describe error-body
handling as a test expectation with an uncaptured implementation, consistent
with the detailed note. Regenerated light reader and dark explorer captures were
visually inspected. These corrections add no dependency or secondary workflow.

## 9.0.0 Diff capture verification — 2026-10-27

Candidate: branch `claude/diff-redesign-f197c4` based on `e0150c0` (8.0.2).
Diff now runs as `capture`, `context`, `validate`, `publish`, and `cancel`
over a Markdown bundle, adds a local Git source, and uses analysis v6 and
run v9. The inspection, checkpoint, ledger, transition, and microworld
skeleton commands were removed.

`npm run check` passed all deterministic tests. They cover bundle splitting and
forged headers, a GitHub capture-to-publish round trip with a fake `gh`, render,
revalidation, publication, stale, and ownership failures, and the local source
against a temporary repository. The local tests include committed, staged,
unstaged, untracked, renamed, binary, symlinked, private, and credential-bearing
files, a file saved during capture, and edits to captured files and head
context before publication.

A direct run on this worktree captured 30 local files against `main` in about
one second. `context` added one file and recorded `.env` as a private-path
limit; `validate` reported the missing analysis as repairable, and `cancel`
removed the run. Published artifacts came only from tests with fixture
analyses.

The browser specs were updated but not run: this worktree loads Playwright
twice, and the installed Chromium does not match Playwright 1.61.1. No browser
spec covers a local artifact's rail or its layout without a pull request link.
Native model invocation of the new flow remains unverified.

Release decision: major, 9.0.0.

## 9.0.0 Align record verification — 2026-10-27

Candidate: branch `claude/align-json-record-7b9d7c` based on `5bbf685`. An
Align agreement now lives in a repository JSON record with a rendered HTML page
beside it. The commands are `create`, `inspect`, `revise`, `render`, and
`migrate`; the embedded data, digest seal, hard-link publication, and
repository identity checks were removed.

`npm run check` passed all 226 deterministic tests. They cover create and
revise with history entries, refusal to replace a record or page, paths
outside the repository and through symbolic links, image path and PNG limits,
rendering after a manual edit, and migration from v1, v2, and v3 fixtures and
the real data of `docs/alignments/ui-design-directions.html`. `npm run
test:browser` passed all 37 browser tests.

`migrate` converted all 11 examples in `docs/alignments/`: five v3, five v2,
and one v1 latest revision. The rescene pair kept its language link, and the
default-run records share the same PNG files. Rendering every record twice
produced identical bytes. Native model use of the record workflow remains
unverified.
