# Local PDF fonts

These unmodified static TrueType files come from the official [Noto fonts repository](https://github.com/notofonts/noto-fonts). They are distributed under the [SIL Open Font License 1.1](OFL.txt), separately from the project's MIT licence. No agency logo or external runtime font service is used.

Upstream paths are `hinted/ttf/NotoSans/NotoSans-{Regular,Medium,SemiBold,Bold}.ttf`, `hinted/ttf/NotoSansMono/NotoSansMono-Regular.ttf`, and `LICENSE` under `https://raw.githubusercontent.com/notofonts/noto-fonts/main/`. Retrieved 2026-12-07. The repository is archived; the hashes below identify the exact bundled bytes.

| File | Verified OS/2 weight | SHA-256 |
| --- | --- | --- |
| NotoSans-Regular.ttf | 400 | `b85c38ecea8a7cfb39c24e395a4007474fa5a4fc864f6ee33309eb4948d232d5` |
| NotoSans-Medium.ttf | 500 | `7bbe267354704c6ad18bde24b1dbc756c8e4380ca1c3f3c25c45ec5c4471510b` |
| NotoSans-SemiBold.ttf | 600 | `87a8b90ece1e89746b544e4e086f85a3710e41485a8078f9be874837dfad45d5` |
| NotoSans-Bold.ttf | 700 | `c976e4b1b99edc88775377fcc21692ca4bfa46b6d6ca6522bfda505b28ff9d6a` |
| NotoSansMono-Regular.ttf | 400 | `d9e2b23d19f8230be7146f409a52b1d23117e635e28f2e2892cf91b7382f325b` |

The PDF maps these to ReportSans weights 400/500/600/700 and ReportMono 400; it embeds subsets. All five faces were confirmed embedded with Unicode mappings by `pdffonts`, with no fallback-font warnings. Typography uses the actual recorded weights, not synthesized bold. ASCII punctuation normalization and disabled automatic hyphenation remain intentional.

Vite inlines these assets only into the lazy PDF-generation chunk. Its increased transfer size is documented in the report guide. Node tests load the same TTF bytes as data URLs because Vitest's Node asset transform supplies file URLs. No report data or generated output is stored here.
