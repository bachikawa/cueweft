# CueWeft

**A local timing diff for two subtitle files.** Catch a missing caption even when both tracks have the same number of rows. No installation, upload, media file, model, or API key. English / 日本語.

![Coverage diagram: the train bell is only in A and the door caption is only in B.](preview.svg)

## Try it

Download the ZIP, extract it, and open **index.html** in a current desktop browser. Keep the JS and CSS files beside it. The example loads immediately.

1. A sentence from 0 to 4 seconds becomes two shorter captions in the translation. Nothing is missing. Two later lines become one. Still fine.
2. At **00:04.500** the translation drops a train bell. At **00:10.000** it adds a closing-door caption not in the original. Both tracks have four cues, but the report flags both windows.
3. Pick two UTF-8 SRT or standalone WebVTT files. Check the outlined windows against the source. The list previews up to three relevant cues per window and the line number of each timestamp in the file. Export JSON to send **timing only** to another reviewer.

**日本語**　ZIPを展開し、同じフォルダ内の `index.html` を開いてください。Aに原文、Bに訳文を指定します。「Aのみ」は原文の字幕だけが表示される時間です。短い差もすべて確認する場合は「表示する最短時間」を「すべて」に変更します。JSONには字幕本文やファイル名を含めません。映像の編集点や意訳に由来する差もあります。訳漏れの断定には使えません。

## Automate a review

With Node.js 18+ and no packages:

```sh
node test.js
node test-ui.js    # mock DOM only; not a real browser test
node cli.js example.srt example.vtt 300 > gaps.json
```

Exit **0** = no reportable gaps or empty cues; **1** = gaps at or above the minimum or any empty cue; **2** = input/usage error. The example intentionally returns **1**. Omit the threshold for 300 ms; use 1 to show every difference. The JSON uses integer milliseconds. `only: "A"` means B has no visible cue in that span. `onlyMs` and `sharedMs` always include runs below the threshold. No filenames, cue IDs or text are written to the report. The timing pattern itself can still be sensitive.

## What it measures

Each track is a union of half-open intervals [start, end). Sort and merge overlaps and touching edges first, then subtract in both directions. This avoids pairing by row number and double-counting speakers. A 500 ms hole between two adjacent translated segments is one review item. Sorting costs O(n log n). The built-in tests check the result against a separate 1 ms oracle across 1,000 seeded pairs.

- This is a timing review, not a translation, full format validator, automatic time shift or accessibility certification. Matching times can conceal wrong words or a second speaker. Use the same cut and time origin; different frame rates or offsets can produce many gaps.
- Up to 4 MiB and 50,000 cues per file. Use blank-line separators, clock timestamps with three fractional digits and space around `-->`. WebVTT metadata and position settings are not rendered. Mapped HLS timestamps are rejected. A few common formatting tags are ignored to count empty cues; custom markup may require manual review.
- Inputs are read locally and displayed as plain text. No analytics, storage or external requests. The chart is a compressed overview; list and JSON times are exact. Original files are never rewritten.

## Why this small tool?

Users described difficult comparisons of differently segmented tracks in [Subtitle Edit #8792](https://github.com/SubtitleEdit/subtitleedit/issues/8792) and unwanted blank rows in [#9334](https://github.com/SubtitleEdit/subtitleedit/issues/9334). Both historical reports are closed. Use [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) for editing or [Submarine](https://github.com/lebe-dev/submarine) for a broader comparison/translation workflow. CueWeft is for a reviewer who wants a read-only second opinion without sharing dialogue or installing an editor.

References: [WebVTT](https://www.w3.org/TR/webvtt/) · [SubRip](https://www.loc.gov/preservation/digital/formats/fdd/fdd000569.shtml).

## Contribute

Reproduce a missed case with the smallest invented pair you can. Include the expected time range and threshold. Do not attach private subtitles or copyrighted dialogue. Extend `test.js` for parser and coverage changes. Use `node test.js` before submitting.

[MIT](LICENSE)
