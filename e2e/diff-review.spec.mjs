import { expect, test } from "@playwright/test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { ARTIFACT_TYPE } from "../plugins/hope/assets/artifact-theme.mjs";
import { digestJson } from "../plugins/hope/skills/diff/scripts/hash.mjs";
import { renderReview } from "../plugins/hope/skills/diff/scripts/render.mjs";
import { validateAnalysis } from "../plugins/hope/skills/diff/scripts/validate.mjs";
import {
  makeAnalysis,
  makeSnapshot,
  makeTeachingBehavior,
} from "../test-support/diff-fixture.mjs";
import { narrowAudit } from "../test-support/narrow-audit.mjs";

const runId = "4".repeat(32);
const viewports = {
  breakpoint: { height: 900, width: 1099 },
  desktop: { height: 900, width: 1440 },
  mobile: { height: 812, width: 375 },
  wide: { height: 1440, width: 2560 },
};

let artifactDirectory;
let artifactUrl;
let omittedArtifactUrl;
const visualArtifactUrls = {};

test.beforeAll(async () => {
  artifactDirectory = await mkdtemp(join(tmpdir(), "hope-browser-review-"));
  const baseSnapshot = makeSnapshot({
    locale: "ko-KR",
    title: "마지막 재시도 오류를 보존하고 아주 긴 경로에서도 화면 너비를 유지합니다",
  });
  const snapshotValue = {
    ...baseSnapshot,
    sources: baseSnapshot.sources.map((source) => (
      source.id === "source-3"
        ? {
          ...source,
          text: "@@ -1 +1,2 @@\n-throw new Error()\n+const last = error\n"
            + `+throw ${"veryLongIdentifier".repeat(120)}`,
        }
        : source
    )),
  };
  delete snapshotValue.digest;
  const snapshot = Object.freeze({
    ...snapshotValue,
    digest: digestJson(snapshotValue),
  });
  const analysis = makeAnalysis(snapshot, runId);
  analysis.title = {
    basis: "code",
    evidence: [{ endLine: 4, sourceId: "source-3", startLine: 2 }],
    text: "마지막 재시도 오류가 호출자에게 그대로 전달됩니다.",
  };
  const behaviorRanges = [
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
  ];
  analysis.behavior = {
    microworld: {
      basis: "code",
      controls: [
        {
          defaultOptionId: "failed",
          id: "attempt",
          kind: "input",
          label: "마지막 시도",
          options: [
            { id: "failed", label: "실패" },
            { id: "succeeded", label: "성공" },
          ],
        },
        {
          defaultOptionId: "present",
          id: "saved-error",
          kind: "state",
          label: "저장된 오류",
          options: [
            { id: "missing", label: "없음" },
            { id: "present", label: "있음" },
          ],
        },
      ],
      evidence: [{
        endLine: 4,
        sourceId: "source-3",
        startLine: 2,
      }],
      instructions: "마지막 시도와 저장 상태를 바꿔 호출자에게 전달되는 결과를 비교하세요.",
      omits: "변경된 분기 밖의 호출자별 복구와 로깅",
      scenarios: [
        {
          after: {
            outcome: "일반 오류가 전달됩니다.",
            steps: ["마지막 시도가 실패합니다.", "일반 오류를 사용합니다."],
          },
          before: {
            outcome: "일반 오류가 전달됩니다.",
            steps: ["마지막 시도가 실패합니다.", "일반 오류를 만듭니다."],
          },
          id: "failed-missing",
          lesson: "저장된 오류가 없으면 보이는 결과가 같습니다.",
          title: "실패했고 저장된 오류가 없음",
          when: [
            { controlId: "attempt", optionId: "failed" },
            { controlId: "saved-error", optionId: "missing" },
          ],
        },
        {
          after: {
            outcome: "저장된 마지막 오류가 전달됩니다.",
            steps: ["마지막 시도가 실패합니다.", "저장된 오류를 사용합니다."],
          },
          before: {
            outcome: "일반 오류가 전달됩니다.",
            steps: ["마지막 시도가 실패합니다.", "마지막 오류를 버립니다."],
          },
          id: "failed-present",
          lesson: "저장된 마지막 오류가 있을 때만 변경 결과가 드러납니다.",
          title: "실패했고 저장된 오류가 있음",
          when: [
            { controlId: "attempt", optionId: "failed" },
            { controlId: "saved-error", optionId: "present" },
          ],
        },
        {
          after: "unchanged",
          before: {
            outcome: "성공 값이 계속 전달됩니다.",
            steps: ["마지막 시도가 성공합니다.", "성공 값을 유지합니다."],
          },
          id: "succeeded-missing",
          lesson: "성공 경로의 보이는 결과는 바뀌지 않습니다.",
          title: "성공했고 저장된 오류가 없음",
          when: [
            { controlId: "attempt", optionId: "succeeded" },
            { controlId: "saved-error", optionId: "missing" },
          ],
        },
        {
          after: {
            outcome: "성공 값이 계속 전달됩니다.",
            steps: ["마지막 시도가 성공합니다.", "저장된 오류를 사용하지 않습니다."],
          },
          before: {
            outcome: "성공 값이 계속 전달됩니다.",
            steps: ["마지막 시도가 성공합니다.", "성공 값을 반환합니다."],
          },
          id: "succeeded-present",
          lesson: "성공하면 저장된 오류 상태가 결과를 바꾸지 않습니다.",
          title: "성공했고 저장된 오류가 있음",
          when: [
            { controlId: "attempt", optionId: "succeeded" },
            { controlId: "saved-error", optionId: "present" },
          ],
        },
      ],
      simplifies: "재시도 완료를 마지막 한 번의 분기로 표현함",
      title: "재시도 결과 실험",
    },
    steps: Array.from({ length: 4 }, (_, index) => ({
      ...analysis.coreChange.after,
      evidence: [{
        endLine: behaviorRanges[index][1],
        sourceId: "source-3",
        startLine: behaviorRanges[index][0],
      }],
      text: index === 0 ? "x".repeat(80) : `동작 단계 ${index + 1}`,
    })),
    summary: {
      ...analysis.coreChange.after,
      text: "네 단계로 이어지는 변경 동작입니다.",
    },
    visual: {
      basis: "code",
      caption: "저장된 오류의 유무에 따라 실패 결과를 비교합니다.",
      columns: ["이전", "이후"],
      evidence: [{
        endLine: 4,
        sourceId: "source-3",
        startLine: 2,
      }],
      kind: "decision-table",
      rows: [
        { case: "저장된 오류 없음", cells: ["일반 오류", "일반 오류"] },
        { case: "저장된 오류 있음", cells: ["일반 오류", "마지막 오류"] },
      ],
      title: "실패 결과 비교",
    },
  };
  analysis.reviewItems = [
    {
      ...analysis.reviewItems[0],
      importance: "high",
      kind: "decide",
      title: "긴 호환성 정책을 유지할지 담당자와 결정",
    },
    {
      ...analysis.reviewItems[0],
      importance: "high",
      kind: "verify",
      title: "재시도 경로를 다시 검증",
    },
    {
      ...analysis.reviewItems[0],
      importance: "medium",
      kind: "verify",
      title: "기존 호출자의 동작을 확인",
    },
    {
      ...analysis.reviewItems[0],
      importance: "low",
      kind: "resolve",
      title: "첫 화면에서 숨겨진 해결 항목",
    },
  ];
  analysis.quiz = Array.from({ length: 3 }, (_, index) => ({
    answer: `마지막 재시도 오류가 호출자에게 전달됩니다. ${index + 1}`,
    evidence: [{
      endLine: 4,
      sourceId: "source-3",
      startLine: 2,
    }],
    question: `모든 재시도가 실패하면 어떤 오류가 전달되나요? ${index + 1}`,
  }));
  const review = validateAnalysis(analysis, snapshot, { runId });
  const rendered = await renderReview(review, {
    alternateLocale: { href: "hope-review.en.html", locale: "en-US" },
  });
  const artifactPath = join(artifactDirectory, "hope-review.html");
  await writeFile(artifactPath, rendered.bytes);
  artifactUrl = pathToFileURL(artifactPath).href;

  const omittedSnapshot = makeSnapshot({ locale: "ko-KR" });
  const omittedAnalysis = makeAnalysis(omittedSnapshot, runId);
  const omittedReview = validateAnalysis(omittedAnalysis, omittedSnapshot, { runId });
  const omittedRendered = await renderReview(omittedReview);
  const omittedPath = join(artifactDirectory, "all-aids-omitted.html");
  await writeFile(omittedPath, omittedRendered.bytes);
  omittedArtifactUrl = pathToFileURL(omittedPath).href;

  const visualSnapshot = makeSnapshot();
  for (const kind of ["sequence", "component-map"]) {
    const visualAnalysis = makeAnalysis(visualSnapshot, runId);
    visualAnalysis.behavior = makeTeachingBehavior({
      includeMicroworld: false,
      visualKind: kind,
    });
    const visualReview = validateAnalysis(visualAnalysis, visualSnapshot, { runId });
    const visualRendered = await renderReview(visualReview);
    const visualPath = join(artifactDirectory, `${kind}.html`);
    await writeFile(visualPath, visualRendered.bytes);
    visualArtifactUrls[kind] = pathToFileURL(visualPath).href;
  }
});

test.afterAll(async () => {
  if (artifactDirectory) {
    await rm(artifactDirectory, { force: true, recursive: true });
  }
});

async function openArtifact(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(artifactUrl);
}

async function expectNoPageOverflow(page) {
  const overflow = await page.evaluate(() => ({
    bodyClient: document.body.clientWidth,
    bodyScroll: document.body.scrollWidth,
    rootClient: document.documentElement.clientWidth,
    rootScroll: document.documentElement.scrollWidth,
  }));
  expect(overflow.bodyScroll).toBeLessThanOrEqual(overflow.bodyClient);
  expect(overflow.rootScroll).toBeLessThanOrEqual(overflow.rootClient);
}

test("desktop and mobile keep wide content inside the document", async ({ page }) => {
  const remoteRequests = [];
  page.on("request", (request) => {
    if (/^https?:/u.test(request.url())) remoteRequests.push(request.url());
  });
  await openArtifact(page, viewports.desktop);
  const fontStates = await page.evaluate(async () => {
    const faces = [...document.fonts];
    await Promise.all(faces.map((face) => face.load()));
    return faces.map((face) => face.status);
  });
  expect(fontStates).toEqual(["loaded", "loaded", "loaded"]);
  await expect(page.locator(".claim-meta")).toHaveCount(0);
  await expect(page.locator("#core-change .claim-basis")).toHaveCount(0);
  const microworldInstruction = page.locator(".microworld > header > p").filter({
    hasText: "마지막 시도와 저장 상태를 바꿔 호출자에게 전달되는 결과를 비교하세요.",
  });
  await expect(microworldInstruction.locator(".evidence-marker")).toHaveCount(1);
  await expect(page.locator(".review-items-full .item-basis")).toHaveText([
    "근거에서 추론",
    "근거에서 추론",
    "근거에서 추론",
    "근거에서 추론",
  ]);
  await expect(page.locator("#synopsis-title")).toHaveText("01요약");
  const synopsisLabelStyle = await page.locator("#synopsis-title").evaluate(
    (element) => ({
      display: getComputedStyle(element).display,
      position: getComputedStyle(element).position,
      width: getComputedStyle(element).width,
    }),
  );
  expect(synopsisLabelStyle.position).toBe("static");
  expect(Number.parseFloat(synopsisLabelStyle.width)).toBeGreaterThan(100);
  await expect(page.locator(".document-title > h1")).toBeVisible();
  await expect(page.locator(".synopsis-row > h3").first()).toHaveCSS(
    "padding-top",
    "2px",
  );
  await expect(page.locator(".rail-footer .top-context")).toHaveText("example/hope");
  await expect(page.locator(".brand")).toHaveText("DIFF/PR-142");
  const pullRequestLink = page.locator(".rail-footer .pull-request-link");
  await expect(pullRequestLink).toHaveText("PR #142");
  await expect(pullRequestLink).toHaveAttribute(
    "href",
    "https://github.com/example/hope/pull/142",
  );
  await expect(pullRequestLink).toHaveAttribute("aria-label", "PR #142 열기");
  await expect(page.locator(".pr-hero")).toHaveCount(0);
  await expect(page.locator(".document-title")).not.toContainText(
    "example/hope · PR #142",
  );
  await expect(page.locator(".rail-footer .commit-status")).toHaveText("bbbbbbbb");
  await expect(page.locator(".rail-footer .commit-status")).toHaveAttribute(
    "title",
    `검토 커밋 ${"b".repeat(40)}`,
  );
  const synopsisPurpose = page.locator("#synopsis .synopsis-purpose");
  await expect(synopsisPurpose.locator(":scope > h3")).toHaveText("목표");
  await expect(synopsisPurpose).toContainText("Return the final error after all retries fail.");
  const stackedSummaryLabels = page.locator("#synopsis .summary-label-stacked");
  await expect(stackedSummaryLabels).toHaveText(["변경 구성", "검토 제한"]);
  const stackedSummaryLabelTops = await stackedSummaryLabels.evaluateAll(
    (labels) => labels.map((summaryLabel) => [...summaryLabel.children].map(
      (line) => line.getBoundingClientRect().top,
    )),
  );
  expect(stackedSummaryLabelTops.every(
    ([firstLine, secondLine]) => secondLine > firstLine,
  )).toBe(true);
  await expect(page.locator("#synopsis > .goal-label, #synopsis > .goal")).toHaveCount(0);
  await expect(page.locator("#synopsis > dt")).toHaveCount(0);
  await expect(page.locator("#synopsis")).not.toContainText(
    "이 오프라인 파일은 이후 PR 변경을 자동으로 반영하지 않습니다.",
  );
  await expect(page.locator("#synopsis .review-result")).toHaveCount(0);
  await expect(page.locator("#synopsis .review-count")).toHaveCount(0);
  await expect(page.locator("#synopsis .review-kind-counts")).toHaveCount(0);
  await expect(page.locator("#synopsis .more-link").first()).toHaveText(
    "그 외 검토 항목 1개",
  );
  await expect(page.locator("#synopsis ul.review-items-compact > li")).toHaveCount(3);
  await expect(page.locator("#synopsis .review-item-compact .status")).toHaveText([
    "결정 필요",
    "검증 필요",
    "검증 필요",
  ]);
  const compactReviewStyle = await page.locator(
    "#synopsis .review-item-compact .status",
  ).first().evaluate((element) => ({
    borderStyle: getComputedStyle(element).borderStyle,
    paddingLeft: getComputedStyle(element).paddingLeft,
  }));
  expect(compactReviewStyle).toEqual({
    borderStyle: "none",
    paddingLeft: "0px",
  });
  await expect(
    page.locator("#synopsis .review-item-compact h4 a").first(),
  ).toHaveCSS("text-decoration-line", "underline");
  await expect(page.locator('a[target="_blank"]')).toHaveCount(0);
  const synopsisLayouts = await page.evaluate(() => {
    const purpose = document.querySelector(".synopsis-purpose");
    const impact = document.querySelector(".synopsis-impact");
    const review = document.querySelector(".synopsis-review");
    const items = [...document.querySelectorAll(".review-item-compact")];
    return {
      purpose: {
        display: getComputedStyle(purpose).display,
        columns: getComputedStyle(purpose).gridTemplateColumns,
      },
      impact: {
        display: getComputedStyle(impact).display,
        columns: getComputedStyle(impact).gridTemplateColumns,
      },
      review: {
        display: getComputedStyle(review).display,
        columns: getComputedStyle(review).gridTemplateColumns,
        border: getComputedStyle(review).borderTopWidth,
        paddingLeft: getComputedStyle(review).paddingLeft,
      },
      itemBorders: items.map((item) => getComputedStyle(item).borderBottomWidth),
    };
  });
  expect(synopsisLayouts.purpose).toEqual(synopsisLayouts.impact);
  expect(synopsisLayouts.review.display).toBe("grid");
  expect(synopsisLayouts.review.columns.split(" ")).toHaveLength(1);
  await expect(page.locator(".synopsis-review > h3")).toHaveCount(0);
  expect(synopsisLayouts.itemBorders.every((width) => width === "0px")).toBe(true);
  const changeShift = await page.locator("#synopsis .change-shift").evaluate(
    (element) => {
      const before = element.querySelector(".shift-before").getBoundingClientRect();
      const after = element.querySelector(".shift-now").getBoundingClientRect();
      const beforeTitle = element.querySelector(".shift-before h3").getBoundingClientRect();
      const beforeValue = element.querySelector(
        ".shift-before .synopsis-value",
      ).getBoundingClientRect();
      const afterTitle = element.querySelector(".shift-now h3").getBoundingClientRect();
      const afterValue = element.querySelector(
        ".shift-now .synopsis-value",
      ).getBoundingClientRect();
      return {
        afterTop: after.top,
        afterContentLeft: afterValue.left,
        afterTitleBottom: afterTitle.bottom,
        afterTitleLeft: afterTitle.left,
        afterValueTop: afterValue.top,
        beforeBottom: before.bottom,
        beforeContentLeft: beforeValue.left,
        beforeTop: before.top,
        beforeTitleBottom: beforeTitle.bottom,
        beforeTitleLeft: beforeTitle.left,
        beforeValueTop: beforeValue.top,
        columns: getComputedStyle(element).gridTemplateColumns,
        display: getComputedStyle(element).display,
        pseudoContent: getComputedStyle(element.querySelector(".shift-now"), "::before").content,
      };
    },
  );
  expect(changeShift.display).toBe("grid");
  expect(changeShift.columns.split(" ")).toHaveLength(2);
  expect(changeShift.afterTop).toBe(changeShift.beforeTop);
  expect(changeShift.beforeTitleLeft).toBe(changeShift.beforeContentLeft);
  expect(changeShift.afterTitleLeft).toBe(changeShift.afterContentLeft);
  expect(changeShift.beforeValueTop).toBeGreaterThan(changeShift.beforeTitleBottom);
  expect(changeShift.afterValueTop).toBeGreaterThan(changeShift.afterTitleBottom);
  expect(changeShift.pseudoContent).toBe('"→"');
  await expect(page.locator("#synopsis .shift-arrow")).toHaveCount(0);
  await expect(page.locator("#synopsis .change-shift")).toHaveAccessibleName(
    "AS-IS TO-BE",
  );
  await expect(page.locator(".topbar")).toHaveCSS("position", "sticky");
  await expect(page.locator("body")).toHaveCSS("font-size", `${ARTIFACT_TYPE.body.wide.fontSize}px`);
  await expect(page.locator("body")).toHaveCSS("font-weight", "500");
  await expect(page.locator("#review-title")).toHaveCSS("font-size", `${ARTIFACT_TYPE.pageTitle.wide.fontSize}px`);
  await expect(page.locator(".synopsis-purpose > h3")).toHaveCSS(
    "font-size",
    await page.locator(".synopsis-impact > h3").evaluate(
      (element) => getComputedStyle(element).fontSize,
    ),
  );
  await expect(page.locator(".section-heading h2").first()).toHaveCSS(
    "font-size",
    `${ARTIFACT_TYPE.sectionTitle.wide.fontSize}px`,
  );
  const baselineGeometry = await page.evaluate(() => ({
    firstSectionBorder: getComputedStyle(document.querySelector("#synopsis")).borderTopWidth,
    firstSectionMargin: getComputedStyle(document.querySelector("#synopsis")).marginTop,
    firstSectionPadding: getComputedStyle(document.querySelector("#synopsis")).paddingTop,
    railLeft: document.querySelector(".toc-desktop").getBoundingClientRect().left,
    summaryLabelFontSize: getComputedStyle(document.querySelector("#synopsis-title > span:last-child")).fontSize,
    summaryLabelLeft: document.querySelector("#synopsis-title > span:last-child").getBoundingClientRect().left,
    summaryNumberFontSize: getComputedStyle(document.querySelector("#synopsis-title > .section-number")).fontSize,
    summaryNumberLeft: document.querySelector("#synopsis-title > .section-number").getBoundingClientRect().left,
    titleLeft: document.querySelector("#review-title").getBoundingClientRect().left,
    topbarHeight: document.querySelector(".topbar").getBoundingClientRect().height,
  }));
  // The title and the first section number share one left edge; the label follows.
  expect(baselineGeometry.firstSectionBorder).toBe("0px");
  expect(baselineGeometry.summaryNumberLeft).toBe(baselineGeometry.titleLeft);
  expect(baselineGeometry.summaryLabelLeft).toBeGreaterThan(baselineGeometry.summaryNumberLeft);
  expect(baselineGeometry.summaryNumberFontSize).toBe(baselineGeometry.summaryLabelFontSize);
  expect(baselineGeometry.railLeft).toBeLessThan(baselineGeometry.titleLeft);
  expect(baselineGeometry.topbarHeight).toBe(900);
  await expect(
    page.locator('.toc-desktop a[href="#synopsis"]'),
  ).toHaveAttribute("aria-current", "location");
  expect(await page.locator(".toc-desktop a").evaluateAll(
    (links) => links.map((link) => link.getAttribute("href")),
  )).toEqual([
    "#synopsis",
    "#explore",
    "#changes",
    "#judge",
    "#evidence-and-scope",
  ]);
  await expect(page.locator(".main > [id]")).toHaveCount(5);
  await expect(page.locator("#review-title")).toContainText(
    "마지막 재시도 오류가 호출자에게 그대로 전달됩니다.",
  );
  await expect(page.locator("#review-title .evidence-marker")).toHaveText("[1]");
  const titleReference = await page.locator("#review-title").evaluate((heading) => {
    const text = heading.querySelector("bdi").getBoundingClientRect();
    const marker = heading.querySelector(".evidence-marker").getBoundingClientRect();
    return { gap: marker.left - text.right, sameLine: marker.top < text.bottom && marker.bottom > text.top };
  });
  expect(titleReference.gap).toBeGreaterThanOrEqual(0);
  expect(titleReference.gap).toBeLessThan(16);
  expect(titleReference.sameLine).toBe(true);
  const judge = page.locator("#judge");
  await expect(judge).not.toHaveAttribute("open", "");
  await expect(judge.locator(".section-content")).not.toBeVisible();
  await judge.locator(":scope > summary").click();
  await expect(judge.locator(".section-content")).toBeVisible();
  const itemActionColumns = await page.locator(
    ".review-items-full .item-actions",
  ).first().evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  // Effect, next step, and completion condition read across on a wide screen.
  expect(itemActionColumns.split(" ")).toHaveLength(3);
  const itemActionTops = await page.locator(
    ".review-items-full .item-actions",
  ).first().locator(":scope > div").evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(itemActionTops[1]).toBe(itemActionTops[0]);
  expect(itemActionTops[2]).toBe(itemActionTops[1]);
  await expect(page.locator("#core-change .core-narrative")).toHaveCount(0);
  await expect(page.locator("#core-change .core-detail")).toHaveCount(1);
  await expect(page.locator("#core-change")).toContainText(
    "The changed branch keeps the last error before it exits.",
  );
  await expect(page.locator("#core-change")).not.toContainText(
    "Return the final error after all retries fail.",
  );
  await expect(page.locator("#change-overview > .subsection-heading h3")).toHaveText(
    "변경 개요",
  );
  await expect(page.locator("#core-change > .subsection-heading")).toHaveCount(0);
  await expect(page.locator("#behavior-flow > .subsection-heading h3")).toHaveText("동작 흐름");
  await expect(page.locator("#change-overview .flow")).toHaveCount(0);
  await expect(page.locator("#behavior-flow .flow > li")).toHaveCount(4);
  await expect(page.locator("#change-overview > .change-overview-content > .behavior-summary")).toContainText(
    "네 단계로 이어지는 변경 동작입니다.",
  );
  await expect(page.locator("#core-change")).not.toContainText(
    "네 단계로 이어지는 변경 동작입니다.",
  );
  const behaviorSectionOrder = await page.locator("#explore").evaluate((section) => ({
    behaviorTop: section.querySelector("#behavior-flow").getBoundingClientRect().top,
    coreBottom: section.querySelector("#core-change").getBoundingClientRect().bottom,
    coreTop: section.querySelector("#core-change").getBoundingClientRect().top,
    summaryBottom: section.querySelector(".behavior-summary").getBoundingClientRect().bottom,
  }));
  expect(behaviorSectionOrder.coreTop).toBeGreaterThanOrEqual(
    behaviorSectionOrder.summaryBottom,
  );
  expect(behaviorSectionOrder.behaviorTop).toBeGreaterThanOrEqual(
    behaviorSectionOrder.coreBottom,
  );
  const overviewType = await page.locator("#change-overview").evaluate((overview) => ({
    detail: getComputedStyle(overview.querySelector(".core-detail p")).fontSize,
    summary: getComputedStyle(overview.querySelector(".behavior-summary p")).fontSize,
  }));
  // The behavior summary leads; the core details support it at body size.
  expect(Number.parseFloat(overviewType.summary)).toBeGreaterThan(Number.parseFloat(overviewType.detail));
  const evidenceType = await page.locator(".evidence-markers").evaluateAll((groups) => {
    const group = groups.find((candidate) => candidate.children.length > 1);
    const marker = group?.querySelector(".evidence-marker");
    return {
      bodySize: getComputedStyle(document.body).fontSize,
      gap: group ? getComputedStyle(group).columnGap : "0px",
      markerSize: marker ? getComputedStyle(marker).fontSize : "0px",
      markerWeight: marker ? getComputedStyle(marker).fontWeight : "0",
    };
  });
  expect(Number.parseFloat(evidenceType.gap)).toBeGreaterThan(0);
  expect(Number.parseFloat(evidenceType.markerSize)).toBeLessThan(
    Number.parseFloat(evidenceType.bodySize),
  );
  expect(Number.parseInt(evidenceType.markerWeight, 10)).toBeLessThanOrEqual(500);
  await expect(page.locator("#synopsis .synopsis-state")).toHaveCount(0);
  await expect(page.locator("#synopsis .scope-impact-list")).toBeVisible();
  await expect(page.locator("#explore .flow")).toHaveCount(1);
  await expect(page.locator("#explore .flow-short")).toHaveCount(0);
  const itemHeadAlignment = await page.locator(
    ".review-items-full .item-head",
  ).evaluateAll((heads) => heads.map((head) => {
    const items = [...head.children];
    const centers = items.map((item) => {
      const box = item.getBoundingClientRect();
      return box.top + (box.height / 2);
    });
    return Math.max(...centers) - Math.min(...centers);
  }));
  expect(itemHeadAlignment.every((difference) => difference <= 1)).toBe(true);
  const itemHeadTitleGaps = await page.locator(
    ".review-items-full .review-item",
  ).evaluateAll((items) => items.map((item) => {
    const head = item.querySelector(".item-head").getBoundingClientRect();
    const title = item.querySelector("h3").getBoundingClientRect();
    return title.top - head.bottom;
  }));
  expect(itemHeadTitleGaps.every((gap) => gap >= 8)).toBe(true);
  await expectNoPageOverflow(page);

  await page.setViewportSize(viewports.breakpoint);
  const wideFlow = await page.locator("#explore .flow").evaluate((flow) => ({
    contentOverflow: [...flow.querySelectorAll(".claim p")].some(
      (content) => content.scrollWidth > content.clientWidth,
    ),
    clientWidth: flow.clientWidth,
    display: getComputedStyle(flow).display,
    scrollWidth: flow.scrollWidth,
  }));
  expect(wideFlow.display).toBe("grid");
  expect(wideFlow.scrollWidth).toBeLessThanOrEqual(wideFlow.clientWidth);
  expect(wideFlow.contentOverflow).toBe(false);
  const flowTops = await page.locator("#explore .flow > li").evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(flowTops[1]).toBeGreaterThan(flowTops[0]);
  expect(flowTops[2]).toBeGreaterThan(flowTops[1]);

  await page.setViewportSize(viewports.mobile);
  await expect(page.locator("#review-title")).toHaveCSS("font-size", `${ARTIFACT_TYPE.pageTitle.narrow.fontSize}px`);
  await expect(page.locator(".synopsis-purpose > h3")).toHaveCSS(
    "font-size",
    await page.locator(".synopsis-impact > h3").evaluate(
      (element) => getComputedStyle(element).fontSize,
    ),
  );
  await expect(page.locator(".section-heading h2").first()).toHaveCSS(
    "font-size",
    `${ARTIFACT_TYPE.sectionTitle.narrow.fontSize}px`,
  );
  await expect(page.locator(".synopsis-row > h3").first()).toHaveCSS(
    "padding-top",
    "0px",
  );
  const narrowShift = await page.locator("#synopsis .change-shift").evaluate(
    (element) => {
      const before = element.querySelector(".shift-before").getBoundingClientRect();
      const after = element.querySelector(".shift-now").getBoundingClientRect();
      return {
        afterTop: after.top,
        beforeBottom: before.bottom,
        columns: getComputedStyle(element).gridTemplateColumns,
      };
    },
  );
  expect(narrowShift.columns.split(" ")).toHaveLength(1);
  expect(narrowShift.afterTop).toBeGreaterThanOrEqual(narrowShift.beforeBottom);
  const narrowActionColumns = await page.locator(
    ".review-items-full .item-actions",
  ).first().evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  expect(narrowActionColumns.split(" ")).toHaveLength(1);
  const narrowFlow = await page.locator("#explore .flow").evaluate((flow) => ({
    clientWidth: flow.clientWidth,
    display: getComputedStyle(flow).display,
    scrollWidth: flow.scrollWidth,
  }));
  expect(narrowFlow.display).toBe("grid");
  expect(narrowFlow.scrollWidth).toBeLessThanOrEqual(narrowFlow.clientWidth);

  await page.emulateMedia({ media: "print" });
  // Print shows every microworld scenario, not only the selected one.
  const scenarios = page.locator(".microworld-scenario");
  await expect(scenarios).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) await expect(scenarios.nth(index)).toBeVisible();
  await expect(page.locator("#judge .section-content")).toBeVisible();
  await expect(page.locator(".microworld-boundary")).toBeVisible();
  await expect(page.locator(".artifact-details .evidence-group-content")).toBeVisible();
  await expect(page.locator(".artifact-details")).toContainText("PR-142");
  await expect(page.locator(".artifact-details")).toContainText("example/hope");
  await page.emulateMedia({ media: "screen" });

  for (const viewport of [
    viewports.breakpoint,
    viewports.mobile,
    viewports.wide,
  ]) {
    await page.setViewportSize(viewport);
    await expectNoPageOverflow(page);
  }
  await page.locator("#review-title").evaluate((element) => {
    element.textContent = "LongUnbrokenPullRequestTitle".repeat(24);
  });
  await page.locator(".behavior-visual > figcaption > p").evaluate((element) => {
    element.textContent = "LongUnbrokenTeachingAidCaption".repeat(80);
  });
  await page.locator(".synopsis-purpose .claim p bdi").evaluate((element) => {
    element.textContent = "LongUnbrokenGoal".repeat(120);
  });
  await page.locator(".shift-before .claim p bdi").evaluate((element) => {
    element.textContent = "LongUnbrokenBefore".repeat(120);
  });
  await page.locator(".shift-now .claim p bdi").evaluate((element) => {
    element.textContent = "LongUnbrokenAfter".repeat(120);
  });
  await page.locator(".review-items-full .review-item h3 bdi").first().evaluate(
    (element) => {
      element.textContent = "LongUnbrokenReviewTitle".repeat(120);
    },
  );
  await page.locator(".review-items-full .review-item > p bdi").first().evaluate(
    (element) => {
      element.textContent = "LongUnbrokenReviewExplanation".repeat(120);
    },
  );
  await page.setViewportSize({ height: 640, width: 320 });
  await expectNoPageOverflow(page);
  expect(remoteRequests).toEqual([]);
});

test("contents tracks the current section and keeps sticky navigation clear", async ({
  page,
}) => {
  await openArtifact(page, viewports.desktop);
  const judge = page.locator("#judge");
  await expect(page.locator(".toc-desktop .toc-progress")).toHaveText("1 / 5");
  await expect(judge).not.toHaveAttribute("open", "");
  await page.locator('.toc-desktop a[href="#judge"]').click();
  await expect(judge).toBeFocused();
  await expect(judge).toHaveAttribute("open", "");

  const currentLinks = page.locator('.toc-desktop a[aria-current="location"]');
  await expect(currentLinks).toHaveCount(1);
  await expect(currentLinks).toHaveAttribute("href", "#judge");
  await expect(page.locator(".toc-desktop .toc-progress")).toHaveText("4 / 5");
  const indexMarks = await page.locator(".toc-desktop .toc-link").evaluateAll((links) => links.map((link) => ({
    current: link.getAttribute("aria-current") === "location",
    number: getComputedStyle(link.querySelector(".toc-number")).backgroundColor,
    weight: getComputedStyle(link).fontWeight,
  })));
  // The current entry is marked by a filled number and stronger text, not color alone.
  const [currentMark] = indexMarks.filter((mark) => mark.current);
  expect(currentMark.weight).toBe("700");
  expect(indexMarks.filter((mark) => !mark.current).every(
    (mark) => mark.number !== currentMark.number && mark.weight !== "700",
  )).toBe(true);
  const clearance = await page.evaluate(() => ({
    targetTop: document.querySelector("#judge").getBoundingClientRect().top,
  }));
  expect(clearance.targetTop).toBeGreaterThanOrEqual(0);
});

test("the microworld switches fixed scenarios with accessible native controls", async ({
  page,
}) => {
  const remoteRequests = [];
  page.on("request", (request) => {
    if (/^https?:/u.test(request.url())) remoteRequests.push(request.url());
  });
  await openArtifact(page, viewports.desktop);
  const world = page.locator("#explore .microworld");
  await expect(world).toBeVisible();
  await expect(world.locator(".microworld-eyebrow")).toHaveText("직접 해보기");
  await expect(world.locator(".microworld-notice")).toContainText(
    "저장소 코드를 실행하거나 테스트 결과를 보여주지 않습니다.",
  );
  await expect(page.locator("#explore .behavior-visual")).toBeVisible();
  await expect(page.locator("#explore .decision-table")).toBeVisible();
  // Controls and the selected scenario are in the reading path; only model limits fold.
  const disclosure = world.locator(".microworld-disclosure");
  await expect(disclosure).not.toHaveAttribute("open", "");
  await expect(world.locator(".microworld-controls")).toBeVisible();
  await expect(world.locator(".microworld-scenarios")).toBeVisible();
  await expect(disclosure.locator(".microworld-boundary")).not.toBeVisible();
  const wideStage = await world.evaluate((element) => ({
    controls: element.querySelector(".microworld-controls").getBoundingClientRect().right,
    scenarios: element.querySelector(".microworld-scenarios").getBoundingClientRect().left,
  }));
  expect(wideStage.scenarios).toBeGreaterThan(wideStage.controls);

  const groups = world.locator(".microworld-control-group");
  await expect(groups).toHaveCount(2);
  const controls = world.locator('input[type="radio"].microworld-control');
  await expect(controls).toHaveCount(4);
  const attemptGroup = world.getByRole("group", {
    exact: true,
    name: "마지막 시도",
  });
  const savedErrorGroup = world.getByRole("group", {
    exact: true,
    name: "저장된 오류",
  });
  const failed = attemptGroup.getByRole("radio", { name: "실패" });
  const succeeded = attemptGroup.getByRole("radio", { name: "성공" });
  const present = savedErrorGroup.getByRole("radio", { name: "있음" });
  const missing = savedErrorGroup.getByRole("radio", { name: "없음" });
  await expect(failed).toBeChecked();
  await expect(present).toBeChecked();
  const controlHeights = await world.locator(".microworld-option").evaluateAll((items) => (
    items.map((item) => item.getBoundingClientRect().height)
  ));
  expect(controlHeights.every((height) => height >= 44)).toBe(true);

  const visibleScenario = world.locator(".microworld-scenario:not([hidden])");
  await expect(visibleScenario).toHaveCount(1);
  await expect(visibleScenario).toContainText("실패했고 저장된 오류가 있음");
  await expect(world.locator(".microworld-scenario[hidden]")).toHaveCount(3);
  const traceTops = await visibleScenario.locator(".microworld-trace").evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(traceTops[1]).toBe(traceTops[0]);
  await disclosure.locator(":scope > summary").click();
  await expect(disclosure.locator(".microworld-boundary")).toBeVisible();
  const boundaryTops = await world.locator(".microworld-boundary > div").evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(boundaryTops[1]).toBe(boundaryTops[0]);

  await failed.focus();
  await expect(failed).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(present).toBeFocused();
  await succeeded.check();
  await expect(succeeded).toBeChecked();
  await expect(visibleScenario).toContainText("성공했고 저장된 오류가 있음");
  await expect(world.locator("[data-microworld-status]")).toContainText(
    "마지막 시도: 성공",
  );

  await missing.check();
  await expect(missing).toBeChecked();
  await expect(visibleScenario).toContainText("성공했고 저장된 오류가 없음");
  await expect(visibleScenario.locator(".microworld-unchanged")).toHaveText(
    "이전과 같습니다.",
  );
  await expect(world.locator("[data-microworld-status]")).toContainText(
    "이후: 이전과 같습니다.",
  );
  await expect(world.locator(".microworld-scenario[hidden]")).toHaveCount(3);

  await page.setViewportSize(viewports.mobile);
  const narrowStage = await world.evaluate((element) => ({
    controls: element.querySelector(".microworld-controls").getBoundingClientRect().bottom,
    scenarios: element.querySelector(".microworld-scenarios").getBoundingClientRect().top,
  }));
  expect(narrowStage.scenarios).toBeGreaterThanOrEqual(narrowStage.controls);
  const narrowTraceTops = await visibleScenario.locator(
    ".microworld-trace",
  ).evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(narrowTraceTops[1]).toBeGreaterThan(narrowTraceTops[0]);
  await expectNoPageOverflow(page);
  expect(remoteRequests).toEqual([]);
});

test("optional aids leave no decision report or empty controls", async ({ page }) => {
  for (const viewport of [viewports.desktop, viewports.mobile]) {
    for (const url of [omittedArtifactUrl, visualArtifactUrls.sequence]) {
      await page.setViewportSize(viewport);
      await page.goto(url);
      await page.locator("#evidence-and-scope > summary").click();
      await expect(page.locator("#teaching-aids")).toHaveCount(0);
      await expect(page.locator(".microworld")).toHaveCount(0);
      await expect(page.locator("#quiz")).toHaveCount(0);
      await expect(page.locator(".behavior-visual"))
        .toHaveCount(url === omittedArtifactUrl ? 0 : 1);
      await expectNoPageOverflow(page);
    }
  }
});

test("visual routes expose endpoints and direction to the accessibility tree", async ({
  page,
}) => {
  await page.setViewportSize(viewports.desktop);
  await page.goto(visualArtifactUrls.sequence);
  const sequenceRoute = await page.locator(
    ".visual-sequence > li",
  ).first().ariaSnapshot();
  expect(sequenceRoute).toContain("Attempt to Retry branch");

  await page.goto(visualArtifactUrls["component-map"]);
  const componentRoute = await page.locator(
    ".visual-connections li",
  ).first().ariaSnapshot();
  expect(componentRoute).toContain("Retry branch to Caller");
  const componentTops = await page.locator(".visual-components > article").evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(componentTops[1]).toBe(componentTops[0]);
  await page.setViewportSize(viewports.mobile);
  const narrowComponentTops = await page.locator(
    ".visual-components > article",
  ).evaluateAll(
    (items) => items.map((item) => item.getBoundingClientRect().top),
  );
  expect(narrowComponentTops[1]).toBeGreaterThan(narrowComponentTops[0]);
});

test("decision tables become labeled comparisons on narrow screens", async ({ page }) => {
  await page.setViewportSize(viewports.desktop);
  await page.goto(artifactUrl);
  await expect(page.locator(".decision-table thead")).toBeVisible();
  await expect(page.locator(".decision-table td").first()).toHaveCSS(
    "display",
    "table-cell",
  );

  await page.setViewportSize(viewports.mobile);
  const table = page.locator(".decision-table");
  const row = table.locator("tbody tr").first();
  await expect(table.locator("thead")).toHaveCSS("position", "absolute");
  await expect(table.locator("thead")).toHaveCSS("clip-path", "inset(50%)");
  await expect(row.locator('th[scope="row"]')).toHaveAttribute("data-label", "상황");
  expect(await row.locator("td").evaluateAll((items) => (
    items.map((item) => item.getAttribute("data-label"))
  ))).toEqual(["이전", "이후"]);
  const cells = await row.locator('th[scope="row"], td').evaluateAll((items) => (
    items.map((item) => ({
      columns: getComputedStyle(item).gridTemplateColumns,
      display: getComputedStyle(item).display,
      width: item.getBoundingClientRect().width,
    }))
  ));
  expect(cells.every(({ display }) => display === "grid")).toBe(true);
  expect(cells.every(({ columns }) => columns.split(" ").length === 2)).toBe(true);
  expect(cells.every(({ width }) => width === cells[0].width)).toBe(true);
  await expectNoPageOverflow(page);
});

test("display and contents controls share one visual control family", async ({ page }) => {
  await openArtifact(page, viewports.breakpoint);
  const theme = page.locator("#theme-toggle");
  const display = page.locator(".display-controls");
  const locale = page.locator(".locale-menu > summary");
  const contents = page.locator(".toc-mobile > summary");
  const [themeBox, displayBox, localeBox, contentsBox] = await Promise.all([
    theme.boundingBox(),
    display.boundingBox(),
    locale.boundingBox(),
    contents.boundingBox(),
  ]);

  expect(themeBox).not.toBeNull();
  expect(displayBox).not.toBeNull();
  expect(localeBox).not.toBeNull();
  expect(contentsBox).not.toBeNull();
  expect(themeBox.height).toBe(44);
  expect(localeBox.height).toBe(44);
  expect(displayBox.height).toBe(44);
  expect(contentsBox.height).toBe(44);
  expect(contentsBox.x - (displayBox.x + displayBox.width)).toBeGreaterThanOrEqual(4);

  // Both bordered controls share one boundary, corner radius, and surface.
  const styles = await page.evaluate(() => {
    const pick = (element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        boundary: style.boxShadow,
        radius: style.borderTopLeftRadius,
      };
    };
    return {
      contents: pick(document.querySelector(".toc-mobile > summary")),
      display: pick(document.querySelector(".display-controls")),
    };
  });
  expect(styles.contents).toEqual(styles.display);
  expect(styles.display.boundary).toMatch(/0px 0px 0px 1px inset$/u);
});

test("the theme control works from the keyboard and describes its next action", async ({
  page,
}) => {
  await openArtifact(page, viewports.desktop);
  const theme = page.locator("#theme-toggle");

  await expect(theme).toHaveAttribute("aria-label", "다크 모드로 전환");
  await expect(theme).not.toHaveAttribute("aria-pressed", /.+/u);

  await theme.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(theme).toHaveAttribute("aria-label", "라이트 모드로 전환");
  await expect(theme).not.toHaveAttribute("aria-pressed", /.+/u);

  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(theme).toHaveAttribute("aria-label", "다크 모드로 전환");
});

test("mobile evidence markers open a bounded preview", async ({
  page,
}) => {
  await openArtifact(page, viewports.mobile);
  const pullRequestLink = page.locator(".mobile-pull-request-link");
  await expect(pullRequestLink).toBeVisible();
  await expect(pullRequestLink).toHaveAttribute("aria-label", "PR #142 열기");
  const pullRequestLinkBox = await pullRequestLink.boundingBox();
  expect(pullRequestLinkBox).not.toBeNull();
  expect(pullRequestLinkBox.height).toBeGreaterThanOrEqual(44);
  const markers = page.locator(".evidence-marker");
  const count = await markers.count();
  expect(count).toBeGreaterThan(1);
  const names = await markers.evaluateAll((items) => (
    items.map((item) => item.getAttribute("aria-label"))
  ));
  expect(names.every(Boolean)).toBe(true);
  const markerBox = await markers.first().boundingBox();
  await markers.first().click();
  const popover = page.locator("#reference-popover");
  await expect(popover).toBeVisible();
  await expect(popover.locator(".code-evidence, .source-text")).toBeVisible();
  const popoverBox = await popover.boundingBox();
  expect(popoverBox).not.toBeNull();
  expect(popoverBox.x).toBeGreaterThanOrEqual(0);
  expect(popoverBox.x + popoverBox.width).toBeLessThanOrEqual(viewports.mobile.width);
  const placement = await popover.getAttribute("data-placement");
  expect(["above", "below", "sheet"]).toContain(placement);
  if (placement === "below") {
    expect(popoverBox.y - (markerBox.y + markerBox.height)).toBeGreaterThanOrEqual(9);
    expect(popoverBox.y - (markerBox.y + markerBox.height)).toBeLessThanOrEqual(11);
  } else if (placement === "above") {
    expect(markerBox.y - (popoverBox.y + popoverBox.height)).toBeGreaterThanOrEqual(9);
    expect(markerBox.y - (popoverBox.y + popoverBox.height)).toBeLessThanOrEqual(11);
  }
  const closeBox = await popover.locator(".reference-popover-close").boundingBox();
  expect(closeBox.height).toBeGreaterThanOrEqual(44);
  expect(closeBox.width).toBeGreaterThanOrEqual(44);
  await popover.locator(".reference-popover-close").click();
  await expect(popover).not.toBeVisible();

  const otherSummaries = page.locator(
    ".quiz-answer > summary, "
      + "#evidence-and-scope > summary, .toc-mobile > summary",
  );
  const otherCount = await otherSummaries.count();
  expect(otherCount).toBeGreaterThanOrEqual(2);
  for (let index = 0; index < otherCount; index += 1) {
    const box = await otherSummaries.nth(index).boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }

  const mobileToc = page.locator(".toc-mobile");
  const mobileTocSummary = mobileToc.locator(":scope > summary");
  await expect(mobileToc.locator("xpath=ancestor::aside[1]")).toHaveCount(1);
  const { contentTop, synopsisTop, titleBottom, titleTop } = await page.evaluate(() => {
    const main = document.querySelector("main");
    const synopsis = document.querySelector("#synopsis");
    const title = document.querySelector(".document-title").getBoundingClientRect();
    const mainBox = main.getBoundingClientRect();
    return {
      contentTop: mainBox.top + Number.parseFloat(getComputedStyle(main).paddingTop),
      synopsisTop: synopsis.getBoundingClientRect().top,
      titleBottom: title.bottom,
      titleTop: title.top,
    };
  });
  expect(Math.abs(titleTop - contentTop)).toBeLessThanOrEqual(1);
  expect(synopsisTop).toBeGreaterThan(titleBottom);
  const synopsis = await page.locator("#synopsis").boundingBox();
  expect(synopsis).not.toBeNull();
  const synopsisTopBeforeOpen = synopsis.y;
  await mobileTocSummary.click();
  await expect(mobileToc).toHaveAttribute("open", "");
  const openTocBox = await mobileTocSummary.boundingBox();
  expect(openTocBox).not.toBeNull();
  expect(openTocBox.height).toBeGreaterThanOrEqual(44);
  const synopsisAfterOpen = await page.locator("#synopsis").boundingBox();
  expect(synopsisAfterOpen).not.toBeNull();
  expect(synopsisAfterOpen.y).toBe(synopsisTopBeforeOpen);
  const behaviorLink = mobileToc.locator('a[href="#explore"]');
  await expect(behaviorLink).toHaveCount(1);
  await behaviorLink.click();
  await expect(mobileToc).not.toHaveAttribute("open", "");
  await expect(page.locator("#explore")).toBeFocused();
  await expectNoPageOverflow(page);
});

test("the mobile contents panel remains bounded, scrollable, and visibly current", async ({
  page,
}) => {
  await openArtifact(page, { height: 220, width: 320 });
  await page.locator("#judge").evaluate(
    (element) => {
      element.open = true;
      element.scrollIntoView({ behavior: "instant", block: "start" });
    },
  );

  const toc = page.locator(".toc-mobile");
  await toc.locator(":scope > summary").click();
  const panel = toc.locator(".toc-mobile-panel");
  const panelState = await panel.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      bottom: box.bottom,
      clientWidth: element.clientWidth,
      clientHeight: element.clientHeight,
      listStyleType: getComputedStyle(element.querySelector("ol")).listStyleType,
      overflowY: getComputedStyle(element).overflowY,
      scrollWidth: element.scrollWidth,
      scrollHeight: element.scrollHeight,
    };
  });
  expect(panelState.bottom).toBeLessThanOrEqual(220);
  expect(panelState.listStyleType).toBe("none");
  expect(panelState.overflowY).toBe("auto");
  expect(panelState.scrollWidth).toBeLessThanOrEqual(panelState.clientWidth);
  expect(panelState.scrollHeight).toBeGreaterThan(panelState.clientHeight);

  const pageScrollBefore = await page.evaluate(() => scrollY);
  await panel.hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(pageScrollBefore);

  const linkHeights = await toc.locator("a").evaluateAll(
    (links) => links.map((link) => link.getBoundingClientRect().height),
  );
  expect(linkHeights.every((height) => height >= 44)).toBe(true);

  const current = toc.locator('a[href="#judge"]');
  await expect(current).toHaveAttribute("aria-current", "location");
  const currentStyle = await current.evaluate((element) => ({
    fontWeight: getComputedStyle(element).fontWeight,
    number: getComputedStyle(element.querySelector(".toc-number")).backgroundColor,
    otherNumber: getComputedStyle(element.closest("ol").querySelector(".toc-link:not([aria-current]) .toc-number")).backgroundColor,
  }));
  expect(currentStyle.number).not.toBe(currentStyle.otherNumber);
  expect(Number(currentStyle.fontWeight)).toBeGreaterThanOrEqual(700);

  await page.keyboard.press("Escape");
  await expect(toc).not.toHaveAttribute("open", "");
  await expect(toc.locator(":scope > summary")).toBeFocused();
  await toc.locator(":scope > summary").click();

  const lastLink = toc.locator('a[href="#evidence-and-scope"]');
  await lastLink.scrollIntoViewIfNeeded();
  await lastLink.click();
  await expect(toc).not.toHaveAttribute("open", "");
  await expect(page.locator("#evidence-and-scope")).toBeFocused();
  await expectNoPageOverflow(page);
});

test("narrow screens keep 44-pixel controls and 12-pixel labels", async ({ page }) => {
  await openArtifact(page, viewports.mobile);
  const findings = [await page.evaluate(narrowAudit)];
  await page.locator(".toc-mobile > summary").click();
  findings.push(await page.evaluate(narrowAudit));
  await page.keyboard.press("Escape");
  await page.locator(".locale-menu > summary").click();
  findings.push(await page.evaluate(narrowAudit));
  await page.keyboard.press("Escape");
  await page.locator("#synopsis .evidence-marker").first().click();
  findings.push(await page.evaluate(narrowAudit));
  await page.keyboard.press("Escape");
  await page.locator("#evidence-and-scope > summary").click();
  for (const summary of await page.locator("#evidence-and-scope details > summary").all()) await summary.click();
  findings.push(await page.evaluate(narrowAudit));
  expect([...new Set(findings.flatMap((finding) => finding.targets))]).toEqual([]);
  expect([...new Set(findings.flatMap((finding) => finding.text))]).toEqual([]);
});

test("change-map segments open their group from the keyboard", async ({ page }) => {
  await openArtifact(page, viewports.desktop);
  const segments = page.locator(".change-map-link");
  const groups = page.locator("#diff-reader .change-group");
  await expect(segments).toHaveCount(await groups.count());
  const last = segments.last();
  const targetId = (await last.getAttribute("href")).slice(1);
  const target = page.locator(`#${targetId}`);
  await expect(target.locator(".group-disclosure")).not.toHaveAttribute("open", "");
  await last.focus();
  await expect(last).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(target.locator(".group-disclosure")).toHaveAttribute("open", "");
  await expect(target).toHaveClass(/selected-group/u);
  await expect(target.locator(".group-heading")).toBeFocused();
  expect(await target.evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(viewports.desktop.height);
});

test("mobile document actions fit without hiding the pull request", async ({ page }) => {
  await openArtifact(page, { height: 568, width: 320 });

  const selectors = [
    ".brand-product",
    ".mobile-pull-request-link",
    "#theme-toggle",
    ".toc-mobile > summary",
  ];
  await expect(page.locator(".brand-product")).toBeVisible();
  await expect(page.locator(".brand-record")).toBeHidden();
  const boxes = [];
  for (const selector of selectors) {
    const locator = page.locator(selector);
    await expect(locator).toBeVisible();
    boxes.push(await locator.boundingBox());
  }
  expect(boxes.every(Boolean)).toBe(true);
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].x).toBeGreaterThanOrEqual(boxes[index - 1].x + boxes[index - 1].width);
  }
  expect(boxes.at(-1).x + boxes.at(-1).width).toBeLessThanOrEqual(320);
  await expectNoPageOverflow(page);
});

test("quiz separates an optional response from the answer and evidence", async ({
  page,
}) => {
  await openArtifact(page, viewports.mobile);
  const quizSection = page.locator("#quiz");
  await expect(page.locator("#changes #quiz")).toHaveCount(1);
  expect(await quizSection.evaluate((quiz) => (
    Boolean(document.querySelector("#diff-reader").compareDocumentPosition(quiz) & Node.DOCUMENT_POSITION_FOLLOWING)
  ))).toBe(true);
  await expect(quizSection).toBeVisible();
  await expect(quizSection.locator(":scope > summary")).toHaveCount(0);
  // Questions and their response fields are visible; only each answer folds.
  const questions = page.locator(".quiz > article.quiz-question");
  await expect(questions).toHaveCount(3);

  const first = questions.nth(0);
  const response = first.locator("textarea");
  const answer = first.locator("details.quiz-answer");
  await expect(first.locator("#quiz-1-question")).toBeVisible();
  await expect(response).toBeVisible();
  await expect(response).toHaveAttribute(
    "aria-labelledby",
    "quiz-1-question quiz-1-response-label",
  );
  await expect(response).toHaveAttribute(
    "placeholder",
    "답을 먼저 적어보세요. 입력 내용은 저장되지 않습니다.",
  );
  const responseLabel = first.locator(
    'label#quiz-1-response-label[for="quiz-1-response"]',
  );
  await expect(responseLabel).toHaveText("이해 확인 답변");
  await expect(first.getByRole("textbox", {
    name: /모든 재시도가 실패하면 어떤 오류가 전달되나요\? 1 이해 확인 답변/u,
  })).toHaveCount(1);
  const responseLabelStyle = await responseLabel.evaluate((element) => ({
    height: getComputedStyle(element).height,
    overflow: getComputedStyle(element).overflow,
    position: getComputedStyle(element).position,
    width: getComputedStyle(element).width,
  }));
  expect(responseLabelStyle).toEqual({
    height: "1px",
    overflow: "hidden",
    position: "absolute",
    width: "1px",
  });
  await expect(answer).not.toHaveAttribute("open", "");
  await expect(answer.locator(".quiz-answer-content")).not.toBeVisible();
  const answerNames = await questions.locator(
    "details.quiz-answer > summary",
  ).evaluateAll((summaries) => summaries.map(
    (summary) => summary.getAttribute("aria-label"),
  ));
  expect(answerNames.every(Boolean)).toBe(true);
  expect(new Set(answerNames).size).toBe(answerNames.length);

  await response.fill("마지막 오류가 전달됩니다.");
  await answer.locator(":scope > summary").click();
  await expect(answer).toHaveAttribute("open", "");
  await expect(answer.locator(".quiz-answer-content")).toBeVisible();
  await expect(answer.locator(".evidence-markers")).toBeVisible();
  await expect(answer.locator("details.evidence")).toHaveCount(0);
  await expect(answer).toContainText("마지막 재시도 오류가 호출자에게 전달됩니다.");

  await answer.locator(":scope > summary").click();
  await answer.locator(":scope > summary").click();
  await expect(response).toHaveValue("마지막 오류가 전달됩니다.");
  await expectNoPageOverflow(page);

  await answer.locator(":scope > summary").click();
  await expect(answer).not.toHaveAttribute("open", "");
  await page.emulateMedia({ media: "print" });
  await expect(response).not.toBeVisible();
  await expect(first.locator("#quiz-1-question")).toBeVisible();
  await expect(answer.locator(".quiz-answer-content")).toBeVisible();
  await expect(answer.locator(".evidence-markers")).toBeVisible();
});

test("closed disclosures stay compact", async ({
  page,
}) => {
  await openArtifact(page, viewports.desktop);

  for (const selector of [
    "#judge",
    ".microworld-disclosure",
    ".quiz-question:first-child .quiz-answer",
    ".artifact-details",
    "#evidence-and-scope",
  ]) {
    const disclosure = page.locator(selector);
    await expect(disclosure).not.toHaveAttribute("open", "");
    const dimensions = await disclosure.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        chrome: [
          style.borderTopWidth,
          style.borderBottomWidth,
          style.paddingTop,
          style.paddingBottom,
        ].reduce((total, value) => total + Number.parseFloat(value), 0),
        disclosure: element.getBoundingClientRect().height,
        summary: element.querySelector(":scope > summary").getBoundingClientRect().height,
      };
    });
    expect(Math.abs(dimensions.disclosure - dimensions.summary - dimensions.chrome))
      .toBeLessThanOrEqual(1);
  }

  const artifactDetails = page.locator(".artifact-details");
  await expect(artifactDetails).toHaveClass(/evidence-group/u);
  await expect(artifactDetails.locator(":scope > summary > h3")).toHaveText("리뷰 정보");

  const evidence = page.locator("#evidence-and-scope");
  await evidence.locator(":scope > summary").click();
  await expect(evidence).toHaveAttribute("open", "");
  expect(await page.locator("#evidence-references > summary").evaluate(
    (summary) => summary.getBoundingClientRect().height,
  )).toBeGreaterThanOrEqual(44);
  const endGap = await evidence.evaluate((section) => {
    const summary = section.querySelector("#evidence-references > summary");
    return section.getBoundingClientRect().bottom - summary.getBoundingClientRect().bottom;
  });
  expect(endGap).toBeLessThanOrEqual(32);
});

test("the evidence appendix and its groups start closed", async ({
  page,
}) => {
  await openArtifact(page, viewports.desktop);
  const section = page.locator("details#evidence-and-scope");
  await expect(section).not.toHaveAttribute("open", "");

  const nested = section.locator(
    "details.evidence-group, details.scope-limit, "
      + "details.scope-limit-item, details.artifact-details",
  );
  expect(await nested.count()).toBeGreaterThan(4);
  expect(await nested.evaluateAll((items) => (
    items.every((item) => !item.hasAttribute("open"))
  ))).toBe(true);
  const references = page.locator("#evidence-references");
  await expect(references).not.toHaveAttribute("open", "");
  await expect(references.locator(".evidence-footnote-list")).not.toBeVisible();

  await section.locator(":scope > summary").click();
  await expect(section).toHaveAttribute("open", "");

  const sourceGroup = section.locator("details.evidence-group").filter({
    has: page.getByRole("heading", {
      exact: true,
      name: "그 밖의 수집 출처",
    }),
  });
  await sourceGroup.locator(":scope > summary").click();
  await expect(sourceGroup).toHaveAttribute("open", "");
  await expect(sourceGroup.locator("table")).toBeVisible();
  const changedFilesGroup = section.locator("details.evidence-group").filter({
    has: page.getByRole("heading", {
      exact: true,
      name: "변경 파일",
    }),
  });
  await expect(changedFilesGroup).not.toHaveAttribute("open", "");
  await expect(sourceGroup).not.toContainText("src/retry.js");

  await changedFilesGroup.locator(":scope > summary").click();
  await expect(changedFilesGroup).toHaveAttribute("open", "");
  await expect(changedFilesGroup).toContainText("src/retry.js");
  await expect(changedFilesGroup).toContainText("변경 조각 · 4줄");
});

test("code evidence preserves source line breaks in the DOM", async ({ page }) => {
  await openArtifact(page, viewports.desktop);
  const text = await page.locator(".code-evidence code").evaluateAll((codes) => (
    codes.map((code) => code.textContent.replaceAll("\r\n", "\n")).find(
      (content) => content.includes("-throw new Error()")
        && content.includes("+const last = error")
        && content.includes("+throw veryLongIdentifier"),
    )
  ));
  expect(text).toBeTruthy();
  const lines = text.split("\n");
  expect(lines).toHaveLength(3);
  expect(lines.slice(0, 2)).toEqual([
    "-throw new Error()",
    "+const last = error",
  ]);
  expect(lines[2]).toMatch(/^\+throw veryLongIdentifier/u);
});

test("fragment navigation opens details that contain the target", async ({ page }) => {
  await openArtifact(page, viewports.desktop);
  await page.goto(`${artifactUrl}#scope-limit-1`);
  await expect(page.locator("#evidence-and-scope")).toHaveAttribute("open", "");
  await expect(page.locator("#scope-limit-1")).toHaveAttribute("open", "");
  await expect(page.locator("#scope-limit-1")).toBeFocused();

  await openArtifact(page, viewports.desktop);
  const reference = page.locator(
    '.review-items-full .evidence-marker[href^="#evidence-"]',
  ).first();
  await reference.evaluate((element) => {
    let details = element.closest("details");
    while (details) {
      details.open = true;
      details = details.parentElement?.closest("details");
    }
  });
  await expect(reference).toBeVisible();
  const targetId = (await reference.getAttribute("href")).slice(1);

  await page.locator(`#${targetId}`).evaluate((target) => {
    const details = target.closest("details");
    if (details) details.open = false;
  });
  await reference.click();
  await expect(page.locator("#reference-popover")).toBeVisible();
  await page.locator("[data-reference-popover-more]").click();

  await expect(page.locator(`#${targetId}`).locator("xpath=ancestor::details[1]")).toHaveAttribute(
    "open",
    "",
  );
  await expect(page.locator(`#${targetId}`)).toBeFocused();
  const evidenceClearance = await page.evaluate((id) => ({
    targetTop: document.getElementById(id).getBoundingClientRect().top,
  }), targetId);
  expect(evidenceClearance.targetTop).toBeGreaterThanOrEqual(0);

  const scopeReference = page.locator('a[href="#scope-limit-1"]').first();
  await scopeReference.click();
  await expect(page.locator("#evidence-and-scope")).toHaveAttribute("open", "");
  await expect(page.locator("#scope-limit-1")).toHaveAttribute("open", "");
  await expect(page.locator("#scope-limit-1")).toBeFocused();
  const scopeClearance = await page.evaluate(() => ({
    targetTop: document.querySelector("#scope-limit-1").getBoundingClientRect().top,
  }));
  expect(scopeClearance.targetTop).toBeGreaterThanOrEqual(0);
});

test("the offline artifact remains readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: viewports.mobile,
  });
  const page = await context.newPage();
  const externalRequests = [];
  page.on("request", (request) => {
    if (/^https?:/u.test(request.url())) externalRequests.push(request.url());
  });
  try {
    await page.goto(artifactUrl);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#synopsis")).toBeVisible();
    const evidenceSection = page.locator("#evidence-and-scope");
    await expect(evidenceSection).not.toHaveAttribute("open", "");
    await evidenceSection.locator(":scope > summary").click();
    await expect(evidenceSection).toHaveAttribute("open", "");
    const sourceGroup = evidenceSection.locator("details.evidence-group").filter({
      has: page.getByRole("heading", {
        exact: true,
        name: "그 밖의 수집 출처",
      }),
    });
    await sourceGroup.locator(":scope > summary").click();
    await expect(sourceGroup.locator("table")).toBeVisible();
    await expect(evidenceSection).toContainText("그 밖의 수집 출처");
    await expect(evidenceSection).toContainText("변경 파일");
    const judge = page.locator("#judge");
    await expect(judge).not.toHaveAttribute("open", "");
    await judge.locator(":scope > summary").click();
    await expect(judge.locator(".review-items-full")).toBeVisible();
    await expect(page.locator(
      '.code-evidence code[aria-label*="throw new Error()"]',
    ).first()).toContainText(
      "throw new Error()",
    );
    const world = page.locator("#explore .microworld");
    await expect(world).toBeVisible();
    await expect(world.locator(".microworld-noscript")).toBeVisible();
    await expect(world.locator(".microworld-noscript")).toContainText(
      "기본 상황을 표시합니다.",
    );
    await expect(world.locator(".microworld-scenario:not([hidden])")).toContainText(
      "실패했고 저장된 오류가 있음",
    );
    await expect(world.locator(".microworld-scenario[hidden]")).toHaveCount(3);
    const defaultControl = world.locator('input[type="radio"].microworld-control').first();
    await expect(defaultControl).toBeDisabled();
    await expect(defaultControl).toBeChecked();
    const quizQuestion = page.locator(".quiz > article.quiz-question").first();
    await expect(quizQuestion.locator("textarea")).toBeVisible();
    const quizAnswer = quizQuestion.locator("details.quiz-answer");
    // The native disclosure opens from the keyboard without JavaScript.
    await quizAnswer.locator(":scope > summary").focus();
    await page.keyboard.press("Enter");
    await expect(quizAnswer.locator(".quiz-answer-content")).toBeVisible();
    const evidenceMarker = quizAnswer.locator(".evidence-marker").first();
    await expect(evidenceMarker).toBeVisible();
    const evidenceTargetId = (await evidenceMarker.getAttribute("href")).slice(1);
    // The answer slides into place after the native disclosure opens.
    await expect.poll(() => quizAnswer.evaluate((element) =>
      element.getAnimations({ subtree: true }).some((animation) => animation.playState === "running"),
    )).toBe(false);
    await evidenceMarker.click();
    await expect(page).toHaveURL(new RegExp(`#${evidenceTargetId}$`, "u"));
    await expect(page.locator("#evidence-references")).toHaveAttribute("open", "");
    await expect(page.locator(`#${evidenceTargetId}`)).toBeVisible();
    await expectNoPageOverflow(page);
    expect(externalRequests).toEqual([]);
  } finally {
    await context.close();
  }
});
