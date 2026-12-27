import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { LIMITS } from "../plugins/hope/skills/diff/scripts/constants.mjs";
import { digestJson } from "../plugins/hope/skills/diff/scripts/hash.mjs";
import { renderReview } from "../plugins/hope/skills/diff/scripts/render.mjs";
import { validateAnalysis } from "../plugins/hope/skills/diff/scripts/validate.mjs";
import {
  makeAnalysis,
  makeLocalSnapshot,
  makeSnapshot,
  makeTeachingBehavior,
} from "../test-support/diff-fixture.mjs";
import {
  analysisFor as readerAnalysis,
  fixture as readerFixture,
  reasons as readerGroups,
  runId as readerRunId,
} from "../test-support/diff-reader-fixture.mjs";

const runId = "3".repeat(32);

function addTeachingBehavior(analysis, options = {}) {
  analysis.behavior = makeTeachingBehavior(options);
  return analysis.behavior;
}

function withLocaleSource(snapshot, localeSource) {
  const { digest: _digest, ...value } = snapshot;
  const updated = {
    ...value,
    settings: {
      ...value.settings,
      localeSource,
    },
  };
  return Object.freeze({
    ...updated,
    digest: digestJson(updated),
  });
}

test("rendering is byte-identical and keeps untrusted content inert", async () => {
  const snapshot = makeSnapshot({
    title: '</title><script src="https://evil.example/x.js"></script>',
  });
  const analysis = makeAnalysis(snapshot, runId);
  analysis.coreChange.why.text = "The caller sees the original failure.\nThe fallback no longer hides it.";
  analysis.coreChange.details[0].text = "<img src=x onerror=alert(1)>";
  analysis.coreChange.details.push({
    ...analysis.coreChange.details[0],
    text: "A second parallel claim stays easy to scan.",
  });
  analysis.background = [
    {
      ...analysis.coreChange.details[0],
      title: "Existing behavior",
    },
  ];
  const review = validateAnalysis(analysis, snapshot, { runId });
  const [first, second] = await Promise.all([
    renderReview(review),
    renderReview(review),
  ]);
  assert.equal(first.rendererVersion, 26);
  assert.ok(first.bytes.length < 1_000_000, "small Diff review should stay under 1 MB");
  assert.equal(first.designVersion, 29);
  assert.deepEqual(first.bytes, second.bytes);
  const html = first.bytes.toString("utf8");
  assert.doesNotMatch(html, /<script src="https:\/\/evil/u);
  assert.match(html, /&lt;script src=/u);
  assert.match(
    html,
    /<p><bdi dir="auto">The caller sees the original failure\.<\/bdi><\/p><p><bdi dir="auto">The fallback no longer hides it\.<\/bdi><sup class="evidence-markers">[\s\S]*?<\/sup><\/p>/u,
  );
  assert.match(html, /Content-Security-Policy/u);
  assert.match(html, /default-src &#39;none&#39;|default-src 'none'/u);
  assert.match(
    html,
    /<link rel="icon" type="image\/png" sizes="128x128" href="data:image\/png;base64,iVBOR/u,
  );
  assert.match(html, /<span class="brand-product">DIFF<\/span><span class="brand-separator">\/<\/span><span class="brand-record">PR-142<\/span>/u);
  assert.match(
    html,
    /<h2 class="toc-heading"><span>Document index<\/span><span class="toc-progress"><span data-toc-current>1<\/span> \/ \d+<\/span><\/h2>/u,
  );
  assert.match(html, /data:font\/woff2;base64/u);
  assert.match(html, /@font-face\{font-family:"Hope Sans"/u);
  assert.match(html, /@font-face\{font-family:"Hope Code"/u);
  assert.equal((html.match(/@font-face/gu) ?? []).length, 3);
  assert.match(html, /aria-label="Switch to dark mode"/u);
  assert.doesNotMatch(html.match(/<button class="theme-button"[^>]+>/u)[0], /aria-pressed=/u);
  assert.doesNotMatch(html, /data-copy-section/u);
  assert.doesNotMatch(html, /class="copy-link"/u);
  assert.doesNotMatch(html, />Change theme</u);
  const header = html.match(/<aside class="rail topbar">[\s\S]*?<\/aside>/u)?.[0] ?? "";
  assert.doesNotMatch(html, /class="pr-hero"/u);
  assert.match(
    html,
    /<header class="document-title">[\s\S]*?<h1 id="review-title">[\s\S]*?<\/h1>[\s\S]*?<\/header>[\s\S]*?<section class="synopsis" id="synopsis"[\s\S]*?<h2 id="synopsis-title"><span class="section-number">01<\/span><span>Summary<\/span><\/h2>/u,
  );
  assert.doesNotMatch(html, /artifact-title-line|synopsis-head/u);
  assert.doesNotMatch(html, /target="_blank"/u);
  assert.doesNotMatch(header, /<h1>/u);
  assert.match(header, /<details class="toc-mobile" data-dismiss>/u);
  assert.match(header, /class="toc-mobile-panel"/u);
  assert.match(header, /class="toc-icon"/u);
  assert.match(header, /<span>example\/hope<\/span>/u);
  assert.match(header, /<path d="M3 7\.5h6l2 2h10v9\.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"><\/path>[\s\n]*<path d="M3 9\.5v-3a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1"><\/path>/u);
  assert.match(
    header,
    /<a class="pull-request-link" href="https:\/\/github\.com\/example\/hope\/pull\/142" aria-label="Open PR #142" title="Open PR #142">/u,
  );
  assert.match(header, /<span>PR #142<\/span>/u);
  assert.match(
    header,
    /<span class="commit-status" title="Reviewed commit b{40}"><code>bbbbbbbb<\/code><\/span>/u,
  );
  assert.doesNotMatch(header, /class="locale-menu"/u);
  assert.match(header, /<div class="display-controls">[\s\S]*?<button class="theme-button"/u);
  const localizedHeader = (await renderReview(review, {
    alternateLocale: { href: "retry.ko.html", locale: "ko-KR" },
  })).bytes.toString("utf8").match(
    /<aside class="rail topbar">[\s\S]*?<\/aside>/u,
  )?.[0] ?? "";
  assert.match(
    localizedHeader,
    /<a class="locale-option" href="retry\.ko\.html" hreflang="ko-KR" lang="ko-KR">한국어<\/a>/u,
  );
  assert.match(localizedHeader, /class="pull-request-link"[\s\S]*?<div class="display-controls has-locale-menu">[\s\S]*?<details class="locale-menu"[\s\S]*?<button class="theme-button"/u);
  await assert.rejects(
    renderReview(review, {
      alternateLocale: { href: "..\/outside.html", locale: "ko-KR" },
    }),
    /alternateLocale must name a supported locale and sibling HTML file/u,
  );
  const documentTitleHtml = html.match(
    /<header class="document-title">[\s\S]*?<\/header>/u,
  )?.[0] ?? "";
  assert.doesNotMatch(documentTitleHtml, /example\/hope · PR #142/u);
  assert.doesNotMatch(documentTitleHtml, /pull-request-link|https?:\/\//u);
  assert.match(
    documentTitleHtml,
    /<h1 id="review-title"><bdi dir="auto">The final retry error now reaches the caller\.<\/bdi>&nbsp;<span class="title-evidence">[\s\S]*?<\/h1>/u,
  );
  assert.match(documentTitleHtml, /<span class="title-evidence"><sup class="evidence-markers">/u);
  assert.doesNotMatch(documentTitleHtml, /&lt;script|Goal|<dl>|<dt>|Captured|Commit/u);
  const synopsisHtml = html.match(
    /<section class="synopsis" id="synopsis"[\s\S]*?<\/section>/u,
  )?.[0] ?? "";
  assert.match(
    synopsisHtml,
    /<div class="synopsis-row synopsis-purpose">\s*<h3>Goal<\/h3>\s*<div class="synopsis-value">/u,
  );
  assert.doesNotMatch(synopsisHtml, /class="goal(?:-label)?"/u);
  assert.match(synopsisHtml, /Return the final error after all retries fail\./u);
  assert.match(
    html,
    /<h2 id="synopsis-title"><span class="section-number">01<\/span><span>Summary<\/span><\/h2>/u,
  );
  assert.doesNotMatch(html, /class="pr-freshness"/u);
  assert.doesNotMatch(
    html,
    /This offline file does not track later pull request changes\./u,
  );
  assert.doesNotMatch(
    html.match(/<main class="main"[\s\S]*?<\/main>/u)?.[0] ?? "",
    /<details class="toc-mobile" data-dismiss>/u,
  );
  assert.match(html, /<section class="synopsis" id="synopsis"/u);
  assert.match(
    html,
    /<div class="before-after change-shift" role="group" aria-labelledby="synopsis-before-title synopsis-now-title">/u,
  );
  assert.match(html, /<h3 id="synopsis-before-title">AS-IS<\/h3>/u);
  assert.match(html, /<h3 id="synopsis-now-title">TO-BE<\/h3>/u);
  assert.doesNotMatch(html, /shift-arrow/u);
  assert.match(
    html,
    /<a class="toc-link" href="#synopsis"><span class="toc-number">01<\/span><span>Summary<\/span><\/a>/u,
  );
  const main = html.match(/<main class="main"[^>]*>([\s\S]*?)<\/main>/u)?.[1] ?? "";
  assert.deepEqual(
    [...main.matchAll(/class="section-number">(\d{2})<\/span>/gu)].map((match) => match[1]),
    ["01", "02", "03", "04", "05"],
  );
  const toc = html.match(/<nav class="toc toc-desktop"[\s\S]*?<ol class="toc-list">([\s\S]*?)<\/ol>/u)?.[1] ?? "";
  assert.deepEqual(
    [...toc.matchAll(/class="toc-number">(\d{2})<\/span>/gu)].map((match) => match[1]),
    ["01", "02", "03", "04", "05"],
  );
  assert.doesNotMatch(html, /<a href="#follow-code">/u);
  assert.doesNotMatch(html, /id="implementation-details"|class="context-check"|class="beginner-primer"/u);
  const artifactDetails = html.match(
    /<details class="evidence-group artifact-details">[\s\S]*?<\/details>/u,
  )?.[0] ?? "";
  assert.match(artifactDetails, /<summary><h3>Review info<\/h3><\/summary>/u);
  assert.match(
    artifactDetails,
    /<dt>Pull request<\/dt><dd>PR-142<\/dd>/u,
  );
  assert.match(
    artifactDetails,
    /<dt>Pull request title<\/dt><dd><bdi dir="auto">&lt;\/title&gt;&lt;script/u,
  );
  assert.match(
    artifactDetails,
    /<dt>Commit<\/dt><dd><code>b{40}<\/code><\/dd>/u,
  );
  assert.match(
    artifactDetails,
    /<dt>Captured<\/dt><dd><time[^>]+>2026-07-23 00:00 UTC<\/time><\/dd>/u,
  );
  assert.doesNotMatch(html, /<details class="evidence" open>/u);
  assert.match(html, /<pre class="code-evidence"><code aria-label=/u);
  assert.doesNotMatch(html, /aria-label="[^"]*[\r\n\t][^"]*"/u);
  assert.match(html, /aria-label="[^"]*&#10;[^"]*"/u);
  assert.doesNotMatch(html, /syntax-/u);
  assert.doesNotMatch(html, /\/blob\/[^"]+\/src\/retry\.js#L/u);
  assert.doesNotMatch(html, /<span[^>]+style=/u);
  assert.match(html, /class="review-item kind-verify review-item-compact"/u);
  assert.doesNotMatch(html, />Code<\/div>|>Code<\/span>|>Code<\/p>/u);
  assert.doesNotMatch(html, /class="claim-meta"/u);
  assert.doesNotMatch(html, /class="review-result/u);
  assert.doesNotMatch(html, /class="review-count/u);
  assert.doesNotMatch(html, /class="review-kind-counts/u);
  assert.match(html, /<ul class="review-items review-items-compact" role="list"><li><article/u);
  assert.match(
    html,
    /<details class="review-section review-section-collapsible" id="judge">[\s\S]*?<ul class="review-items review-items-full" role="list"><li><article/u,
  );
  assert.match(html, /id="summary-review-item-1"/u);
  assert.match(html, /id="summary-review-item-1"[\s\S]*?<h4><a href="#review-item-1">/u);
  const compactItem = html.match(
    /<article class="review-item kind-verify review-item-compact"[\s\S]*?<\/article>/u,
  )?.[0] ?? "";
  assert.doesNotMatch(compactItem, /class="item-basis"/u);
  assert.doesNotMatch(compactItem, /The changed error reaches callers/u);
  assert.match(
    compactItem,
    /<span class="status kind-verify">Verification needed<\/span>/u,
  );
  assert.match(compactItem, /<span class="importance">Medium<\/span>/u);
  assert.match(
    html,
    /<div class="synopsis-row synopsis-review">\s*<div class="synopsis-value synopsis-review-value">/u,
  );
  const coreChange = html.match(
    /<div class="core-change" id="core-change">[\s\S]*?<\/div>\s*<\/div>/u,
  )?.[0] ?? "";
  assert.doesNotMatch(coreChange, /class="core-narrative"/u);
  assert.doesNotMatch(coreChange, />Goal<\/bdi>|>AS-IS<\/bdi>|>TO-BE<\/bdi>|>Impact<\/bdi>/u);
  assert.match(coreChange, /class="core-details"/u);
  assert.match(coreChange, /class="claim core-detail"/u);
  assert.match(html, /<ul class="claim-list core-detail-list">/u);
  assert.match(html, /class="synopsis-background-content">\s*<article/u);
  assert.match(html, /<ul class="scope-impact-list"><li><a href="#scope-limit-1">/u);
  assert.equal((html.match(/id="review-item-1"/gu) ?? []).length, 1);
  assert.match(html, /<span class="item-basis">Inferred from evidence<\/span>/u);
  assert.match(html, /class="item-next"/u);
  assert.match(html, /class="related-limits"/u);
  assert.match(html, /href="#scope-limit-1"/u);
  assert.match(html, /<details class="scope-limit" id="scope-limit-1">/u);
  assert.match(
    html,
    /<details class="review-section review-section-collapsible" id="evidence-and-scope">/u,
  );
  assert.doesNotMatch(
    html,
    /<details class="evidence-group(?: [^"]*)?" open>/u,
  );
  assert.ok((html.match(/<details class="evidence-group(?: [^"]*)?">/gu) ?? []).length >= 4);
  assert.match(html, /class="reference-marker evidence-marker" href="#evidence-[a-f0-9]{12}"/u);
  assert.match(html, /\.code-line-patch\.code-line-unlocated/u);
  assert.match(html, /id="evidence-references"/u);
  assert.match(html, /class="evidence-footnote-list"/u);
  assert.match(html, /id="reference-popover" popover="auto" role="dialog"/u);
  assert.doesNotMatch(html, /class="evidence-reference"/u);
  assert.equal((html.match(/id="evidence-[a-f0-9]{12}"/gu) ?? []).length > 0, true);
  assert.match(html, /<caption class="sr-only">/u);
  assert.match(html, /<time datetime="[^"]+" title="[^"]+">/u);
  assert.match(html, />Other captured sources</u);
  assert.match(html, />Changed files</u);
  assert.match(html, /href="#scope-limit-1"/u);
  assert.match(html, />pull request description</u);
  const otherSources = html.match(
    /<details class="evidence-group">\s*<summary><h3>Other captured sources<\/h3><\/summary>[\s\S]*?<\/details>/u,
  )?.[0] ?? "";
  assert.doesNotMatch(otherSources, /src\/retry\.js/u);
  assert.doesNotMatch(otherSources, />change excerpt</u);
  const changedFiles = html.match(
    /<details class="evidence-group">\s*<summary><h3>Changed files<\/h3><\/summary>[\s\S]*?<\/details>/u,
  )?.[0] ?? "";
  assert.match(changedFiles, /src\/retry\.js/u);
  assert.match(changedFiles, /change excerpt · 4 lines/u);
  assert.doesNotMatch(html, />source-[0-9]+</u);
  const synopsis = html.match(
    /<section class="synopsis"[\s\S]*?<\/section>\s*<section class="review-section" id="explore"/u,
  )?.[0] ?? "";
  assert.ok(synopsis.indexOf("synopsis.why") === -1);
  assert.ok(synopsis.indexOf("synopsis-review") > synopsis.indexOf("Impact"));
  assert.equal((synopsis.match(/>1 item</gu) ?? []).length, 0);
  assert.doesNotMatch(synopsis, /class="status summary-/u);
  assert.equal((synopsis.match(/Scope limited/gu) ?? []).length, 0);
  assert.equal((synopsis.match(/>Limited</gu) ?? []).length, 0);
  assert.match(html, /<\/span>\n<span class="code-line/u);
});

test("evidence marker groups follow document number order", async () => {
  const snapshot = makeSnapshot();
  const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");
  const synopsis = html.match(
    /<section class="synopsis" id="synopsis"[\s\S]*?<\/section>/u,
  )?.[0] ?? "";
  const impactStart = synopsis.indexOf('class="synopsis-row synopsis-impact"');
  const reviewStart = synopsis.indexOf('class="synopsis-row synopsis-review"');
  const impact = synopsis.slice(impactStart, reviewStart);

  assert.deepEqual(
    [...impact.matchAll(/class="reference-marker evidence-marker"[^>]*>\[([0-9]+)\]<\/a>/gu)]
      .map((match) => Number(match[1])),
    [1, 2],
  );
  assert.deepEqual(
    review.coreChange.why.evidence.map((item) => item.sourceId),
    ["source-2", "source-3"],
  );
});

test("oversized embedded assets cannot create an artifact", async () => {
  const snapshot = makeSnapshot();
  const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, {
    runId,
  });
  await assert.rejects(
    renderReview(review, {
      fonts: {
        code: Buffer.alloc(LIMITS.artifactBytes),
        sansBold: Buffer.alloc(0),
        sansLight: Buffer.alloc(0),
        sansMedium: Buffer.alloc(0),
      },
    }),
    new RegExp(`Hope review exceeds ${LIMITS.artifactBytes} bytes`, "u"),
  );
});

test("repository evidence stays inert in supported and fallback languages", async () => {
  for (const extension of ["js", "odd"]) {
    const original = makeSnapshot();
    const { digest: _digest, ...value } = original;
    const path = `src/<img onerror=alert(path)>.${extension}`;
    value.files = original.files.map((file) => ({
      ...file,
      path,
    }));
    value.sources = original.sources.map((source) => (
      source.id === "source-3"
        ? {
          ...source,
          path,
          text: "@@ -1 +1,2 @@\n"
            + "-// old\n"
            + "+// </code><a href=\"https://evil.example\">fake</a>"
            + "<img src=x onerror=alert(repo)>\u202e\n"
            + "+const safe = true",
        }
        : source
    ));
    const snapshot = Object.freeze({
      ...value,
      digest: digestJson(value),
    });
    const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
    const html = (await renderReview(review)).bytes.toString("utf8");

    assert.doesNotMatch(html, /<a href="https:\/\/evil\.example"/u);
    assert.doesNotMatch(html, /<img[^>]*onerror=alert\(repo\)/u);
    assert.doesNotMatch(html, /\u202e/u);
    assert.match(html, /\\u202E/u);
    assert.match(html, /src\/&lt;img onerror=alert\(path\)&gt;/u);
    assert.match(html, /&lt;\/code&gt;/u);
  }
});

test("Korean and dark theme are reflected without a header language badge", async () => {
  const snapshot = makeSnapshot({ locale: "ko-KR", theme: "dark" });
  const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
  const rendered = await renderReview(review);
  const html = rendered.bytes.toString("utf8");
  assert.match(html, /<html lang="ko-KR" data-theme="dark">/u);
  assert.match(html, /<h3>변경 개요<\/h3>/u);
  assert.doesNotMatch(html, /핵심 변경|변경 후 동작/u);
  assert.equal((html.match(/>요약</gu) ?? []).length, 3);
  assert.match(html, /<h2 id="synopsis-title"><span class="section-number">01<\/span><span>요약<\/span><\/h2>/u);
  assert.match(html, />목표</u);
  assert.match(html, />AS-IS</u);
  assert.match(html, />TO-BE</u);
  assert.match(html, />영향</u);
  assert.doesNotMatch(html, /한눈에 보기/u);
  assert.match(
    html,
    /<span class="commit-status" title="검토 커밋 b{40}"><code>bbbbbbbb<\/code><\/span>/u,
  );
  assert.match(
    html,
    /<div class="synopsis-row synopsis-purpose">\s*<h3>목표<\/h3>\s*<div class="synopsis-value">/u,
  );
  assert.match(html, /<div class="synopsis-row synopsis-review">/u);
  assert.match(html, /<dt>커밋<\/dt><dd><code>b{40}<\/code><\/dd>/u);
  assert.match(html, /<dt>수집 시각<\/dt><dd><time[^>]+>2026-07-23 00:00 UTC<\/time><\/dd>/u);
  assert.doesNotMatch(html, /class="review-result/u);
  assert.doesNotMatch(html, /class="review-count/u);
  assert.match(html, /2026-07-23 00:00 UTC/u);
  assert.match(html, new RegExp("a".repeat(40), "u"));
  assert.match(html, new RegExp("c".repeat(40), "u"));
  assert.match(html, /핵심 설명/u);
  assert.match(html, /그 밖의 수집 출처/u);
  assert.match(html, /변경 파일/u);
  assert.match(html, /판단에 영향을 주는 제한/u);
  assert.match(html, /수집한 맥락 밖의 기존 코드/u);
  assert.match(html, /src\/retry\.js · 변경 조각 2–4/u);
  assert.doesNotMatch(html, />코드<\/div>|>코드<\/span>|>코드<\/p>/u);
  assert.match(html, /<span class="item-basis">근거에서 추론<\/span>/u);
  assert.match(html, /aria-label="라이트 모드로 전환"/u);
  assert.doesNotMatch(html.match(/<button class="theme-button"[^>]+>/u)[0], /aria-pressed=/u);
  assert.match(html, /data-theme-icon="dark"[^>]* hidden/u);
  assert.match(html, /data-theme-icon="light"[^>]*>/u);
  assert.doesNotMatch(html, />테마 변경</u);
  assert.doesNotMatch(html, />#<\/button>/u);
  assert.doesNotMatch(html, /class="language-badge"/u);
  assert.doesNotMatch(html, />modified</u);
  assert.doesNotMatch(html, />explained</u);
});

test("the artifact renders selected aids without a decision report", async () => {
  const snapshot = makeSnapshot();
  for (const included of [false, true]) {
    const analysis = makeAnalysis(snapshot, runId);
    if (included) {
      analysis.behavior = makeTeachingBehavior();
      analysis.quiz = [{
        answer: "The saved final failure reaches the caller.",
        evidence: [{ endLine: 4, sourceId: "source-3", startLine: 2 }],
        question: "Which failure reaches the caller after the final retry?",
      }];
    }
    const review = validateAnalysis(analysis, snapshot, { runId });
    const html = (await renderReview(review)).bytes.toString("utf8");
    assert.doesNotMatch(html, /teaching-aid-record|Teaching aid choices/u);
    assert.equal(html.includes('class="behavior-visual '), included);
    assert.equal(html.includes('class="microworld"'), included);
    assert.equal(html.includes('id="quiz"'), included);
    if (included) {
      const positions = ['id="core-change"', 'class="behavior-model"', 'id="diff-reader"', 'id="quiz"']
        .map((marker) => html.indexOf(marker));
      assert.ok(positions.every((position) => position >= 0));
      assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
    }
  }
});

test("the artifact visibly warns about an English or Korean locale fallback", async () => {
  const cases = [
    {
      locale: "en-US",
      warning:
        "Hope could not resolve a supported language, so this review uses the default language.",
    },
    {
      locale: "ko-KR",
      warning:
        "Hope가 지원되는 언어를 확인하지 못해 이 리뷰를 기본 언어로 표시합니다.",
    },
  ];
  for (const { locale, warning } of cases) {
    const snapshot = withLocaleSource(makeSnapshot({ locale }), "default");
    const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
    const html = (await renderReview(review)).bytes.toString("utf8");
    assert.match(
      html,
      new RegExp(`<aside class="locale-warning" role="note">${warning}</aside>`, "u"),
    );
  }

  const explicit = makeSnapshot();
  const explicitReview = validateAnalysis(
    makeAnalysis(explicit, runId),
    explicit,
    { runId },
  );
  const explicitHtml = (await renderReview(explicitReview)).bytes.toString("utf8");
  assert.doesNotMatch(explicitHtml, /class="locale-warning"/u);
});

test("quiz responses stay visually unlabeled and separate from the answer", async () => {
  const snapshot = makeSnapshot({ locale: "ko-KR" });
  const analysis = makeAnalysis(snapshot, runId);
  analysis.quiz = Array.from({ length: 3 }, (_, index) => ({
    answer: `마지막 오류가 호출자에게 전달됩니다. ${index + 1}`,
    evidence: [{
      endLine: 4,
      sourceId: "source-3",
      startLine: 2,
    }],
    question: `모든 재시도가 실패하면 어떤 오류가 전달되나요? ${index + 1}`,
  }));
  const review = validateAnalysis(analysis, snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");

  const bodyFont = await readFile(new URL("../plugins/hope/assets/fonts/HopeSansMedium.woff2", import.meta.url));
  assert.ok(html.includes(bodyFont.toString("base64")), "free-form answers need the full body font");

  // Each question stays visible as its own card; only the answer is folded.
  assert.equal((html.match(/<article class="quiz-question"/gu) ?? []).length, 3);
  assert.equal((html.match(/<textarea\s+aria-labelledby="quiz-/gu) ?? []).length, 3);
  assert.equal((html.match(/class="quiz-answer"/gu) ?? []).length, 3);
  assert.equal((html.match(/>답과 근거 보기<\/summary>/gu) ?? []).length, 3);
  assert.match(
    html,
    /<label class="sr-only" id="quiz-1-response-label" for="quiz-1-response">이해 확인 답변<\/label>/u,
  );
  assert.match(
    html,
    /<h4 id="quiz-1-question">[\s\S]*?<\/h4>[\s\S]*?<textarea[\s\S]*?aria-labelledby="quiz-1-question quiz-1-response-label"[\s\S]*?id="quiz-1-response"/u,
  );
  assert.match(
    html,
    /placeholder="답을 먼저 적어보세요\. 입력 내용은 저장되지 않습니다\."/u,
  );
  assert.doesNotMatch(html, /<label[^>]*>[^<]*(?:내 생각|선택)/u);
  assert.equal((html.match(/class="evidence-markers"/gu) ?? []).length >= 3, true);
  assert.match(
    html,
    /aria-label="모든 재시도가 실패하면 어떤 오류가 전달되나요\? 1 · 답과 근거 보기"/u,
  );
  assert.doesNotMatch(
    html.match(/<details class="quiz-answer">[\s\S]*?<\/details>/u)?.[0] ?? "",
    /<details class="evidence">/u,
  );
  assert.doesNotMatch(html, /<details class="quiz-question"/u);
  assert.doesNotMatch(html, /<details class="quiz-answer"[^>]* open/u);
});

test("the synopsis shows top mixed-kind items without a dashboard summary", async () => {
  const snapshot = makeSnapshot();
  const analysis = makeAnalysis(snapshot, runId);
  analysis.reviewItems = [
    { ...analysis.reviewItems[0], importance: "high", kind: "decide", title: "Decide first" },
    { ...analysis.reviewItems[0], importance: "high", kind: "verify", title: "Verify first" },
    { ...analysis.reviewItems[0], importance: "medium", kind: "verify", title: "Verify second" },
    { ...analysis.reviewItems[0], importance: "low", kind: "resolve", title: "Hidden resolve" },
    { ...analysis.reviewItems[0], importance: "low", kind: "verify", title: "Hidden verify" },
  ];
  const review = validateAnalysis(analysis, snapshot, { runId });
  const extendedReview = {
    ...review,
    limits: [
      ...review.limits,
      ...Array.from({ length: 4 }, (_, index) => ({
        id: `extra-limit-${index + 1}`,
        impact: `Scope impact ${index + 1}`,
        kind: "unchanged-context",
        material: true,
        reason: "Not collected",
        subject: `Context ${index + 1}`,
      })),
    ],
  };
  const rendered = await renderReview(extendedReview);
  const html = rendered.bytes.toString("utf8");
  const synopsis = html.match(
    /<section class="synopsis"[\s\S]*?<\/section>\s*<section class="review-section" id="explore"/u,
  )?.[0] ?? "";

  assert.match(html, />2 more review items</u);
  assert.match(html, />2 more scope notes</u);
  assert.doesNotMatch(synopsis, /class="review-result/u);
  assert.doesNotMatch(synopsis, /class="review-count/u);
  assert.doesNotMatch(synopsis, /class="review-kind-counts/u);
  assert.doesNotMatch(synopsis, /Hidden resolve/u);
  assert.equal(
    (html.match(/class="review-item kind-[a-z]+"/gu) ?? []).length,
    5,
  );
  assert.equal(
    (html.match(/class="review-item kind-[a-z]+ review-item-compact"/gu) ?? []).length,
    3,
  );
});

test("a review with no items states the result once", async () => {
  const snapshot = makeSnapshot();
  const analysis = makeAnalysis(snapshot, runId);
  analysis.reviewItems = [];
  analysis.limitImpacts = analysis.limitImpacts.map((limit) => ({
    ...limit,
    material: false,
  }));
  const review = validateAnalysis(analysis, snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");
  const synopsis = html.match(
    /<section class="synopsis"[\s\S]*?<\/section>\s*<section class="review-section" id="explore"/u,
  )?.[0] ?? "";

  assert.equal(
    (synopsis.match(/No important review items in the checked scope\./gu) ?? []).length,
    1,
  );
  assert.match(synopsis, /class="review-empty"/u);
  assert.doesNotMatch(synopsis, />Scope</u);
  assert.doesNotMatch(synopsis, /review-items-compact/u);
});

test("behavior steps keep one vertical numbered flow regardless of count or length", async () => {
  const snapshot = makeSnapshot();
  const shortAnalysis = makeAnalysis(snapshot, runId);
  shortAnalysis.behavior = {
    steps: Array.from({ length: 4 }, (_, index) => ({
      ...shortAnalysis.coreChange.after,
      text: `${index + 1}. ${"x".repeat(77)}`,
    })),
    summary: shortAnalysis.coreChange.after,
  };
  const shortReview = validateAnalysis(shortAnalysis, snapshot, { runId });
  const shortHtml = (await renderReview(shortReview)).bytes.toString("utf8");
  assert.match(
    shortHtml,
    /<section class="review-subsection" id="change-overview">[\s\S]*?<h3>Change overview<\/h3>[\s\S]*?<div class="behavior-summary">/u,
  );
  assert.match(
    shortHtml,
    /<div class="behavior-summary">[\s\S]*?<div class="core-change" id="core-change">[\s\S]*?<section class="review-subsection" id="behavior-flow">[\s\S]*?<h3>Behavior flow<\/h3>/u,
  );
  assert.match(shortHtml, /<ol class="flow">/u);
  assert.doesNotMatch(shortHtml, /flow-short/u);

  const numerousAnalysis = makeAnalysis(snapshot, runId);
  numerousAnalysis.behavior = {
    steps: Array.from({ length: 5 }, (_, index) => ({
      ...numerousAnalysis.coreChange.after,
      text: `Step ${index + 1}`,
    })),
    summary: numerousAnalysis.coreChange.after,
  };
  const numerousReview = validateAnalysis(numerousAnalysis, snapshot, { runId });
  const numerousHtml = (await renderReview(numerousReview)).bytes.toString("utf8");
  assert.match(numerousHtml, /<ol class="flow">/u);
  assert.doesNotMatch(numerousHtml, /flow-short/u);

  const longAnalysis = makeAnalysis(snapshot, runId);
  longAnalysis.behavior = {
    steps: [
      { ...longAnalysis.coreChange.after, text: "Keep the final error." },
      { ...longAnalysis.coreChange.after, text: "x".repeat(81) },
    ],
    summary: longAnalysis.coreChange.after,
  };
  const longReview = validateAnalysis(longAnalysis, snapshot, { runId });
  const longHtml = (await renderReview(longReview)).bytes.toString("utf8");
  assert.match(longHtml, /<ol class="flow">/u);
  assert.doesNotMatch(longHtml, /flow-short/u);
});

test("behavior renders a grounded visual and a separate fixed microworld safely", async () => {
  const snapshot = makeSnapshot();
  const analysis = makeAnalysis(snapshot, runId);
  addTeachingBehavior(analysis);
  analysis.behavior.microworld.scenarios[0].after = "unchanged";
  analysis.behavior.visual.title = "<img src=x onerror=alert(1)>";
  analysis.behavior.microworld.instructions = "</script><script>alert(1)</script>";
  const review = validateAnalysis(analysis, snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/u)?.[1] ?? "";

  assert.match(
    html,
    /id="explore"[\s\S]*?<figure class="behavior-visual visual-decision-table">/u,
  );
  const visualFigure = html.match(
    /<figure class="behavior-visual visual-decision-table">[\s\S]*?<\/figure>/u,
  )?.[0] ?? "";
  assert.match(visualFigure, /<figcaption>\s*<strong class="visual-title">/u);
  assert.doesNotMatch(visualFigure, /<h3>/u);
  assert.match(html, /<table class="decision-table">/u);
  assert.match(html, />Case<\/th>/u);
  assert.match(html, /<th scope="row" data-label="Case">/u);
  assert.match(html, /<td data-label="Previous behavior">/u);
  assert.match(html, /<td data-label="New behavior">/u);
  assert.match(html, /class="microworld" data-microworld/u);
  assert.match(html, /class="microworld-eyebrow">Try it<\/p>/u);
  // Controls and scenarios stay in the reading path; only the model limits fold.
  const world = html.match(/<section class="microworld" data-microworld[\s\S]*?<\/details>\s*<\/section>/u)?.[0] ?? "";
  assert.match(world, /<p class="microworld-controls-title" id="microworld-controls-title">Change the model<\/p>/u);
  assert.match(world, /<details class="microworld-disclosure">\s*<summary>Model limits<\/summary>\s*<dl class="microworld-boundary">/u);
  assert.doesNotMatch(
    world.match(/<details class="microworld-disclosure">[\s\S]*?<\/details>/u)?.[0] ?? "",
    /microworld-control|microworld-scenario/u,
  );
  assert.doesNotMatch(html, /<details class="microworld-disclosure" open>/u);
  assert.match(
    html,
    /Explanation model only\. It does not run repository code or report a test result\./u,
  );
  assert.equal(
    (html.match(/class="microworld-control-group"/gu) ?? []).length,
    2,
  );
  assert.equal((html.match(/class="microworld-control"/gu) ?? []).length, 4);
  assert.equal((html.match(/type="radio"/gu) ?? []).length, 4);
  assert.equal((html.match(/checked disabled>/gu) ?? []).length, 2);
  assert.doesNotMatch(html, /<select[\s\S]*?microworld-control/u);
  assert.equal((html.match(/class="microworld-scenario"/gu) ?? []).length, 4);
  assert.doesNotMatch(html, /data-status=/u);
  assert.match(html, /class="microworld-trace microworld-trace-unchanged"/u);
  assert.match(html, /class="microworld-unchanged">Same as before\.<\/p>/u);
  assert.match(html, /<dt>This model simplifies<\/dt>/u);
  assert.match(html, /<dt>This model leaves out<\/dt>/u);
  assert.doesNotMatch(html, /class="claim-meta teaching-aid-meta"/u);
  assert.match(
    html,
    /<section class="microworld"[\s\S]*?<header>[\s\S]*?<\/bdi><sup class="evidence-markers">[\s\S]*?<\/header>/u,
  );
  assert.match(html, /src\/retry\.js · change excerpt 2–4/u);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/u);
  assert.match(
    html,
    /&lt;\/script&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/u,
  );
  assert.doesNotMatch(html, /<img src=x/u);
  assert.equal(
    (html.match(/class="microworld-control"[\s\S]*?disabled>/gu) ?? []).length,
    4,
  );
  assert.doesNotMatch(
    script,
    /\beval\s*\(|new Function|fetch\s*\(|WebSocket|import\s*\(/u,
  );
  assert.match(
    html,
    /connect-src &#39;none&#39;|connect-src 'none'/u,
  );
});

test("all visual kinds use typed, fixed renderer structures", async () => {
  const markers = {
    "component-map": /class="visual-components"/u,
    "decision-table": /<table class="decision-table">/u,
    flow: /<ol class="visual-flow">/u,
    sequence: /class="visual-participants"/u,
  };
  const snapshot = makeSnapshot();
  for (const [kind, marker] of Object.entries(markers)) {
    const analysis = makeAnalysis(snapshot, runId);
    addTeachingBehavior(analysis, {
      includeMicroworld: false,
      visualKind: kind,
    });
    const review = validateAnalysis(analysis, snapshot, { runId });
    const html = (await renderReview(review)).bytes.toString("utf8");
    assert.match(
      html,
      new RegExp(`class="behavior-visual visual-${kind}"`, "u"),
    );
    assert.match(html, marker);
    assert.match(html, /<ol class="flow">/u);
    assert.doesNotMatch(html, /flow-short/u);
    if (kind === "sequence") {
      assert.match(
        html,
        /class="visual-route">\s*<span class="sr-only">Attempt to Retry branch<\/span>/u,
      );
    }
    if (kind === "component-map") {
      assert.match(
        html,
        /class="visual-route">\s*<span class="sr-only">Retry branch to Caller<\/span>/u,
      );
    }
  }
});

test("unavailable-file reasons use the review language", async () => {
  const original = makeSnapshot({ locale: "ko-KR" });
  const { digest: _digest, ...value } = original;
  value.files = [
    ...value.files,
    {
      additions: 1,
      bodyReason: "The file name commonly contains private configuration",
      bodyReasonKind: "private-path",
      bodyState: "redacted",
      deletions: 0,
      id: "file-2",
      path: ".env",
      providerStatus: "added",
      sourceIds: [],
    },
  ];
  value.limits = [
    ...value.limits,
    {
      id: "limit-2",
      kind: "file-unavailable",
      reason: "The file name commonly contains private configuration",
      reasonKind: "private-path",
      subject: ".env",
    },
  ];
  const snapshot = { ...value, digest: digestJson(value) };
  const analysis = makeAnalysis(snapshot, runId);
  analysis.limitImpacts.push({
    impact: "실제 환경 설정 값은 판단할 수 없습니다.",
    limitId: "limit-2",
    material: true,
  });
  const review = validateAnalysis(analysis, snapshot, { runId });
  const rendered = await renderReview(review);
  const html = rendered.bytes.toString("utf8");

  assert.match(html, /파일 이름이 일반적으로 비공개 설정에 사용됩니다/u);
  assert.doesNotMatch(
    html,
    /The file name commonly contains private configuration/u,
  );
  assert.match(html, /본문 제외/u);
});

test("unavailable exact context uses a trusted localized reason", async () => {
  const original = makeSnapshot({ locale: "ko-KR" });
  const { digest: _digest, ...value } = original;
  value.limits = [
    ...value.limits,
    {
      id: "limit-2",
      kind: "context-unavailable",
      reason: "Untrusted provider reason",
      reasonKind: "safe-total-limit",
      revision: original.snapshot.head,
      subject: "src/caller.js",
    },
  ];
  const snapshot = { ...value, digest: digestJson(value) };
  const analysis = makeAnalysis(snapshot, runId);
  analysis.limitImpacts.push({
    impact: "직접 호출자의 동작은 판단할 수 없습니다.",
    limitId: "limit-2",
    material: true,
  });

  const html = (
    await renderReview(validateAnalysis(analysis, snapshot, { runId }))
  ).bytes.toString("utf8");
  assert.match(html, /요청한 맥락이 Hope의 전체 맥락 수집 한도를 넘습니다/u);
  assert.doesNotMatch(html, /Untrusted provider reason/u);
});

test("exact-revision context renders as code evidence from its fork repository", async () => {
  const original = makeSnapshot();
  const { digest: _digest, ...value } = original;
  value.repository = {
    ...value.repository,
    base: { name: "hope", owner: "example" },
    head: { name: "hope-fork", owner: "contributor" },
  };
  value.sources = [
    ...value.sources,
    {
      id: "source-4",
      kind: "context-file",
      lineCount: 2,
      path: "src/caller.js",
      revision: original.snapshot.head,
      text: "export function callRetry() {\n  return retry()",
    },
  ];
  const snapshot = { ...value, digest: digestJson(value) };
  const analysis = makeAnalysis(snapshot, runId);
  analysis.reviewItems[0].basis = "code";
  analysis.reviewItems[0].evidence = [{ endLine: 2, sourceId: "source-4", startLine: 1 }];

  const html = (
    await renderReview(validateAnalysis(analysis, snapshot, { runId }))
  ).bytes.toString("utf8");
  const contextUrl = `https://github.com/contributor/hope-fork/blob/${
    "b".repeat(40)
  }/src/caller.js#L1-L2`;
  const contextStart = html.indexOf(contextUrl);
  assert.ok(contextStart >= 0);
  const contextEvidence = html.slice(contextStart - 200, contextStart + 2_000);
  assert.match(contextEvidence, /<pre class="code-evidence">/u);
  assert.match(contextEvidence, /class="code-line"/u);
});

test("scope limits with one reason are grouped without losing member links", async () => {
  const original = makeSnapshot();
  const { digest: _digest, ...value } = original;
  value.files = [
    ...value.files,
    {
      additions: 1,
      bodyReason: "The file name commonly contains private configuration",
      bodyReasonKind: "private-path",
      bodyState: "redacted",
      deletions: 0,
      id: "file-2",
      path: ".env.production",
      providerStatus: "added",
      sourceIds: [],
    },
    {
      additions: 1,
      bodyReason: "The file name commonly contains private configuration",
      bodyReasonKind: "private-path",
      bodyState: "redacted",
      deletions: 0,
      id: "file-3",
      path: ".env.staging",
      providerStatus: "added",
      sourceIds: [],
    },
  ];
  value.limits = [
    ...value.limits,
    {
      id: "limit-2",
      kind: "file-unavailable",
      reason: "The file name commonly contains private configuration",
      reasonKind: "private-path",
      subject: ".env.production",
    },
    {
      id: "limit-3",
      kind: "file-unavailable",
      reason: "The file name commonly contains private configuration",
      reasonKind: "private-path",
      subject: ".env.staging",
    },
  ];
  const snapshot = { ...value, digest: digestJson(value) };
  const analysis = makeAnalysis(snapshot, runId);
  analysis.limitImpacts.push(
    {
      impact: "Production values were not inspected.",
      limitId: "limit-2",
      material: false,
    },
    {
      impact: "Staging values were not inspected.",
      limitId: "limit-3",
      material: false,
    },
  );
  const review = validateAnalysis(analysis, snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");

  assert.equal((html.match(/Unchecked for the same reason · 2/gu) ?? []).length, 1);
  assert.equal(
    (html.match(/The file name commonly contains private configuration\./gu) ?? []).length,
    1,
  );
  assert.match(html, /<details class="scope-limit-item" id="scope-limit-2">/u);
  assert.match(html, /<details class="scope-limit-item" id="scope-limit-3">/u);
  assert.match(html, /Other exclusions · 2/u);
});

test("equal base and merge-base revisions share one artifact row", async () => {
  const original = makeSnapshot({ locale: "ko-KR" });
  const { digest: _digest, ...value } = original;
  value.snapshot = {
    ...value.snapshot,
    mergeBase: value.snapshot.base,
  };
  const snapshot = { ...value, digest: digestJson(value) };
  const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
  const html = (await renderReview(review)).bytes.toString("utf8");

  assert.equal((html.match(/기준·공통 기준 커밋/gu) ?? []).length, 1);
  assert.doesNotMatch(html, />기준 커밋</u);
  assert.doesNotMatch(html, />공통 기준 커밋</u);
});

test("a captured file source cannot point outside the represented file map", async () => {
  const snapshot = makeSnapshot();
  const review = validateAnalysis(makeAnalysis(snapshot, runId), snapshot, { runId });
  const invalidReview = {
    ...review,
    sourceIndex: [
      ...review.sourceIndex,
      {
        fileId: "missing-file",
        kind: "patch",
        lineCount: 1,
        path: "src/missing.js",
        revision: snapshot.snapshot.head,
      },
    ],
  };

  await assert.rejects(
    () => renderReview(invalidReview),
    /Source index refers to an unknown file/u,
  );
});

test("a file whose reconstructed patch could not be verified renders as a scope limit", async () => {
  const reasons = {
    "en-US": "A complete patch could not be reconstructed and verified.",
    "ko-KR": "모든 변경 줄을 포함한 patch를 복원·검증하지 못했습니다.",
  };
  for (const [locale, reason] of Object.entries(reasons)) {
    const { digest: _digest, ...value } = makeSnapshot({ locale });
    value.files = [...value.files, {
      additions: 3,
      bodyReason: "A complete patch could not be reconstructed and verified",
      bodyReasonKind: "patch-incomplete",
      bodyState: "metadata-only",
      deletions: 1,
      id: "file-2",
      path: "vendor/big.min.js",
      providerStatus: "modified",
      sourceIds: [],
    }];
    value.limits = [...value.limits, {
      id: "limit-2",
      kind: "file-unavailable",
      reason: "A complete patch could not be reconstructed and verified",
      reasonKind: "patch-incomplete",
      subject: "vendor/big.min.js",
    }];
    const snapshot = Object.freeze({ ...value, digest: digestJson(value) });
    const analysis = makeAnalysis(snapshot, runId);
    analysis.limitImpacts.push({
      impact: "The minified bundle is generated output.",
      limitId: "limit-2",
      material: false,
    });
    const review = validateAnalysis(analysis, snapshot, { runId });
    const html = (await renderReview(review)).bytes.toString("utf8");
    const scopeLimit = html.match(/<details class="scope-limit" id="scope-limit-2">[\s\S]*?<\/details>/u);

    assert.ok(scopeLimit, `${locale} lists the unverified patch as a scope limit`);
    assert.ok(scopeLimit[0].includes(reason), `${locale} shows the patch-incomplete reason`);
  }
});

test("a local review names its base commit and links only remote-served revisions", async () => {
  const plain = makeLocalSnapshot();
  const plainHtml = (await renderReview(validateAnalysis(makeAnalysis(plain, runId), plain, { runId }))).bytes.toString("utf8");
  assert.match(plainHtml, /<span class="brand-record">LOCAL-ccccccc<\/span>/u);
  assert.doesNotMatch(plainHtml, /class="pull-request-link/u);
  assert.doesNotMatch(plainHtml, /https:\/\/github\.com/u);
  assert.match(plainHtml, /<dt>Compared with<\/dt><dd><code>origin\/main<\/code><\/dd>/u);
  assert.match(plainHtml, /Includes uncommitted changes/u);
  assert.match(plainHtml, /<dt>Provider<\/dt><dd>Local Git repository<\/dd>/u);
  assert.doesNotMatch(plainHtml, /Pull request title/u);

  const repository = { name: "hope", owner: "example", provider: "github" };
  const { digest: _digest, ...value } = makeLocalSnapshot({ repository });
  value.sources = [...value.sources, {
    id: "source-4", kind: "context-file", lineCount: 2, path: "src/caller.js",
    revision: value.snapshot.mergeBase, text: "export function callRetry() {\n  return retry()",
  }];
  const linked = { ...value, digest: digestJson(value) };
  const analysis = makeAnalysis(linked, runId);
  analysis.reviewItems[0].basis = "code";
  analysis.reviewItems[0].evidence = [
    { endLine: 2, sourceId: "source-4", startLine: 1 },
    { endLine: 4, sourceId: "source-3", startLine: 2 },
  ];
  const html = (await renderReview(validateAnalysis(analysis, linked, { runId }))).bytes.toString("utf8");
  assert.match(html, new RegExp(`https://github\\.com/example/hope/blob/${"c".repeat(40)}/src/caller\\.js`, "u"));
  assert.doesNotMatch(html, new RegExp(`blob/${"b".repeat(40)}`, "u"));
});

test("the changed-file table shows the strongest group kind for each file", async () => {
  const snapshot = makeSnapshot();
  const analysis = makeAnalysis(snapshot, runId);
  analysis.groups[0].kind = "mechanical";
  const html = (await renderReview(validateAnalysis(analysis, snapshot, { runId }))).bytes.toString("utf8");
  const changedFiles = html.match(/<summary><h3>Changed files<\/h3><\/summary>[\s\S]*?<\/table>/u)?.[0] ?? "";
  assert.match(changedFiles, /src\/retry\.js<\/bdi><\/td>\s*<td>[^<]+<\/td>\s*<td>[^<]+<\/td>/u);
  const dictionary = JSON.parse(await readFile(new URL("../plugins/hope/skills/diff/scripts/locales/en-US/diff.json", import.meta.url), "utf8"));
  assert.match(changedFiles, new RegExp(`<td>${dictionary["file.use.mechanical"]}</td>`, "u"));
});

test("the change map links one sized, labeled segment to each code-reader group", async () => {
  const snapshot = readerFixture({ locale: "en-US" });
  const analysis = readerAnalysis(snapshot);
  analysis.groups = readerGroups(snapshot).groups;
  const review = validateAnalysis(analysis, snapshot, { runId: readerRunId });
  const html = (await renderReview(review)).bytes.toString("utf8");
  const map = html.match(/<div class="synopsis-row synopsis-shape">[\s\S]*?<\/ul>/u)?.[0] ?? "";

  const segments = [...map.matchAll(
    /<a class="change-map-link" href="#([^"]+)" aria-label="([^"]+)"><title>[^<]+<\/title><rect class="change-map-hit" x="[\d.]+" y="0" width="[\d.]+" height="44"><\/rect><rect class="change-map-segment kind-(\w+)" x="([\d.]+)" y="14" width="([\d.]+)"/gu,
  )];
  assert.deepEqual(
    segments.map((match) => [match[1], match[3]]),
    review.reader.layout.groups.map((group) => [group.id, group.kind]),
  );
  assert.match(segments[0][2], /^01 .+: 4 changed lines$/u);
  for (const segment of segments) assert.match(html, new RegExp(`<section class="change-group" id="${segment[1]}"`, "u"));
  const widths = segments.map((match) => Number(match[5]));
  assert.ok(widths[0] > widths[1], "the larger group gets the wider segment");
  const end = Number(segments.at(-1)[4]) + widths.at(-1);
  assert.ok(Math.abs(end - 1000) < 0.5, "segments fill the bar");
  assert.match(map, /role="group" aria-label="Changed lines by group"/u);
  assert.match(map, /4 groups · 4 files/u);
  assert.match(map, /<li class="kind-explained"><span class="change-map-swatch" aria-hidden="true"><\/span>explained 1<\/li>/u);
  assert.doesNotMatch(map, /style=/u);
});
