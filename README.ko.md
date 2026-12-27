<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-hero-ko-dark.svg">
    <img src="assets/readme/hope-hero-ko-light.svg" width="960" alt="Hope. 더 보고, 더 이해하고, 더 결정합니다.">
  </picture>
</p>

<p align="center">
  <strong>AI가 일을 더 많이 맡아도 판단과 주도권은 사람에게 남기는 Claude Code·Codex 플러그인입니다.</strong>
</p>

<p align="center"><a href="README.md">English</a></p>

이제 AI는 사람이 읽는 속도보다 빠르게 변경을 만듭니다. 그래도 결과에 대한 책임은
사람에게 있습니다. Hope는 사람이 판단해야 할 선택을 드러내고, 그 근거를 보여 주고,
결정은 사람에게 맡깁니다. 그래서 더 큰 일을 맡아도 내보낸 결과를 이해할 수 있습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-flow-ko-dark.svg">
    <img src="assets/readme/hope-flow-ko-light.svg" width="960" alt="스킬별 역할: 의도 단계의 Align과 Design, 구현 중의 Write와 Moonshot, 검토 단계의 Diff와 Whiplash, 제출 단계의 PR Writing.">
  </picture>
</p>

## 설치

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

Node.js 22 이상이 필요합니다. Diff로 GitHub PR을 리뷰하려면 로그인된
[GitHub CLI](https://cli.github.com/)도 필요합니다.

## 스킬

Claude Code에서는 `/hope:<이름>`, Codex에서는 `$hope:<이름>`으로 스킬을 시작합니다.
같은 작업의 후속 요청에는 명령을 다시 입력하지 않아도 됩니다. PR Writing만은
PR이나 MR의 제목과 설명이 필요할 때 스스로 시작합니다.

### <img src="assets/readme/mark-align.svg" width="22" height="22" alt=""> Align

코드를 쓰기 전에 결과를 바꿀 선택부터 정합니다. Align은 프로젝트를 조사한 뒤 지금
답할 수 있는 열린 질문을 함께 묻고, 질문마다 추천안을 냅니다. 답이 나오면 그 답이 새로 만드는 선택까지
따라갑니다. 결정은 사람이 하거나 AI에 맡깁니다. 대화가 끝난 뒤에도 남겨야 할 합의는
누가 정했는지와 근거를 표시한 기록으로 남깁니다.
[Align 스킬](plugins/hope/skills/align/SKILL.md) ·
[기록 예시](docs/alignments/rescene-fan-calendar-default-run.ko.html)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-align-ko-dark.svg">
  <img src="assets/readme/hope-align-ko-light.svg" width="960" alt="근거가 연결된 목표와 문제, 확인 표시가 붙은 상세 목표, 사용자가 선택하거나 위임한 결정, 범위 밖 항목, 버전 이력을 보여 주는 Align 기록 일러스트.">
</picture>

### <img src="assets/readme/mark-diff.svg" width="22" height="22" alt=""> Diff

승인하기 전에 변경을 이해합니다. Diff는 GitHub PR이나, 커밋하지 않은 수정까지 포함한
로컬 브랜치를 기준 브랜치와 비교해 리뷰합니다. 결과는 오프라인 HTML 하나입니다.
코드보다 동작을 먼저 설명하고, 중요한 주장마다 근거가 된 코드 줄을 연결합니다.
전체 diff도 목적별로 묶여 함께 들어가고, 묶음마다 그렇게 바꾼 이유가 옆에 붙습니다.
도움이 될 때는 동작을 직접 조작해 보는 마이크로월드와 이해를 확인하는 퀴즈도 더합니다.
[Diff 스킬](plugins/hope/skills/diff/SKILL.md) ·
[리뷰 예시](docs/diffs/ky-825-total-timeout.ko.html)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-diff-ko-dark.svg">
  <img src="assets/readme/hope-diff-ko-light.svg" width="960" alt="로컬 변경의 목표, AS-IS와 TO-BE, 세 코드 묶음의 변경 구성, 검증하고 결정할 검토 항목을 보여 주는 Diff 리뷰 일러스트.">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hope-microworld-ko-dark.svg">
  <img src="assets/readme/hope-microworld-ko-light.svg" width="960" alt="timeout, 경과 시간, 남은 재시도로 상황을 정하고 변경 이전과 이후의 흐름으로 다음 재시도가 시작되는지 보여 주는 Diff 마이크로월드 일러스트.">
</picture>

### <img src="assets/readme/mark-whiplash.svg" width="22" height="22" alt=""> Whiplash

> “Not quite my tempo.”

<img src="assets/readme/whiplash-not-my-tempo.jpg" width="480" alt="위플래시에서 니먼을 지적하는 플레처">

*이미지 출처: 영화* 위플래시 *(2014), [Hulu 공식 “Not My Tempo” 클립](https://www.youtube.com/watch?v=gfceCnMJZ3c).*

중요한 문제가 남지 않을 때까지 리뷰, 수정, 검증을 반복합니다. Whiplash는 요청한
결과를 기준으로 작업을 판단하고, diff 밖의 관련 부분까지 따라가며, 수정 전에 지적이
맞는지 먼저 확인합니다. 수정 없이 의견만 받으려면 리뷰만 요청하세요. 정리만 원하면
sweep을 요청하세요. 공개 동작은 그대로 두고 죽은 코드, 중복, 불필요한 작업만 걷어 냅니다.
[Whiplash 스킬](plugins/hope/skills/whiplash/SKILL.md)

### <img src="assets/readme/mark-moonshot.svg" width="22" height="22" alt=""> Moonshot

좀처럼 풀리지 않는 버그나 성능 병목에 사용하세요. 프리셋을 지정하지 않으면
시작 전에 병렬로 실행할 에이전트 수와 최대 라운드 수를 한 번 확인합니다.
기본값인 Standard는 정석 2개와 문샷 1개를 최대 2라운드까지 병렬로 실행합니다.
Light는 각각 1개씩 1라운드, Heavy는 각각 2개씩 최대 3라운드입니다.
매 라운드마다 결과를 비교해 보여 주고, 검증을 통과한 해법이 목표를 달성하면 종료합니다.

**사용 예시** · Codex에서는 아래 예시를 그대로 쓰고, Claude Code에서는
`$hope:moonshot`을 `/hope:moonshot`으로 바꾸세요.

- **버그 수정** — `$hope:moonshot 저장 버튼을 연속으로 누르면 글이 두 번 올라가. 재현 테스트를 만들고 중복 등록을 막아줘.`
- **원인 진단** — `$hope:moonshot Light로 CI에서만 실패하는 테스트의 원인을 조사해줘. 파일은 수정하지 말고 가설별 근거와 확인 방법을 알려줘.`
- **속도 개선** — `$hope:moonshot Standard로 구간 1만 개에서 겹치는 쌍을 세는 시간을 10분의 1로 줄여줘. 결과와 입력 순서는 그대로 유지해줘.`
- **메모리 절감** — `$hope:moonshot Heavy로 대용량 CSV를 가져올 때 최대 메모리 사용량을 절반으로 줄여줘. 행 순서와 오류 메시지는 유지해줘.`

[Moonshot 스킬](plugins/hope/skills/moonshot/SKILL.md)

### <img src="assets/readme/mark-design.svg" width="22" height="22" alt=""> Design

디자인 용어 없이, 화면이 해야 할 일이나 거슬리는 점을 말하면 됩니다. Design은 실제
화면을 살펴 방향을 추천하고 이미지나 작동하는 시안을 만듭니다. 고를 만한 차이가
남아 있으면 비교안도 냅니다. 피드백을 거듭해도 마음에 든 부분은 지킵니다. Align과
함께 쓰면 시안이 결정의 시각적 근거가 됩니다.
[Design 스킬](plugins/hope/skills/design/SKILL.md)

### <img src="assets/readme/mark-write.svg" width="22" height="22" alt=""> Write

글의 의미와 어조를 지키면서 초안을 쓰고, 고치고, 검토합니다. 결론을 앞에 두고 군더더기를
덜어 내고, 한 개념에는 한 용어만 쓰며, 언어마다 그 언어답게 씁니다. 조지 오웰이
[Politics and the English Language](https://www.orwellfoundation.com/the-orwell-foundation/orwell/essays-and-other-works/politics-and-the-english-language/)에서
제시한 여섯 규칙과
[ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/)를 바탕으로 한
글쓰기 기준은 다른 Hope 스킬의 문장에도 적용됩니다.
[Write 스킬](plugins/hope/skills/write/SKILL.md)

Write 스킬은 직접 시작할 때만 동작합니다. 모든 프로젝트에서 Claude Code와 Codex의
응답이 이 기준을 따르게 하려면 에이전트에게 다음 프롬프트를 주세요.

```text
Hope 글쓰기 기준을 내 전역 에이전트 지침에 추가해 줘.
1. https://raw.githubusercontent.com/dkstm95/hope/main/plugins/hope/skills/write/references/writing-standard.md 를 가져와.
2. ~/.claude/CLAUDE.md와 ~/.codex/AGENTS.md 각각에 대해: 파일이 없으면 만들고 기존 내용은 유지해. 기준은 <!-- hope-writing-standard:start --> 줄과 <!-- hope-writing-standard:end --> 줄 사이에 넣고, 그 사이에 이전 사본이 있으면 교체해.
3. 표시 줄 안쪽, 기준 앞에 다음 문장을 넣어: "Apply this standard to responses and written work unless the project or the person asks for another style."
4. `claude -p`와 `codex exec`를 한 번씩 실행해서 둘 다 기준의 제목들을 보고하는지 확인해.
```

기준을 갱신하려면 같은 프롬프트를 다시 주면 됩니다. 프로젝트 지침과 명시적인 요청이
여전히 우선하며, Claude Code의 `--bare`처럼 전역 지침을 건너뛰는 모드도 있습니다.

### <img src="assets/readme/mark-pr-writing.svg" width="22" height="22" alt=""> PR Writing

변경을 리뷰할 사람에게 설명합니다. PR을 요청하거나 허가받은 작업이 PR 단계에 이르면,
PR Writing은 프로젝트의 템플릿과 관례를 읽고 실제 diff와 검증 결과에 근거해 내용을 잡은
뒤 문장은 Write에 맡깁니다. 간단한 변경은 짧게 쓰고, 위험한 변경은 트레이드오프와
한계를 밝힙니다.
[PR Writing 스킬](plugins/hope/skills/pr-writing/SKILL.md)

## 라이선스

[MIT](LICENSE). Design은 MIT와 Apache-2.0 지침을 바탕으로 하며, 원본 고지와 변경 내용은
[출처 색인](plugins/hope/skills/design/references/sources.md)에 있습니다. 서체는 OFL
글꼴을 수정해 빌드했으며 [서체 출처](plugins/hope/assets/fonts/SOURCE.md)에 정리되어 있습니다.
