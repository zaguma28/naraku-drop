#!/usr/bin/env python3
"""NARAKU DROP 用フォントのサブセット作成スクリプト。

Google Fonts の3書体（Orbitron / M PLUS Rounded 1c / Zen Old Mincho）を、
index.html で実際に使う文字だけに絞った woff2 にして fonts/ へ出力する。

前提:
  pip install fonttools brotli
  src-fonts/ に元フォントを置く（google/fonts リポジトリから取得）:
    orbitron-var.ttf       Orbitron[wght].ttf（可変フォント）
    mplus-medium.ttf       MPLUSRounded1c-Medium.ttf
    mplus-extrabold.ttf    MPLUSRounded1c-ExtraBold.ttf
    zen-bold.ttf           ZenOldMincho-Bold.ttf

使い方:
  python3 tools/subset-fonts.py
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# index.html の全文字 ＋ ひらがな・カタカナ全域 ＋ ASCII・記号類を母集団にする
EXTRA_RANGES = [
    (0x3040, 0x309F),  # ひらがな
    (0x30A0, 0x30FF),  # カタカナ
    (0x0020, 0x007E),  # ASCII
    (0x00A0, 0x00FF),  # Latin-1（× など）
    (0xFF01, 0xFF5E),  # 全角英数・記号
    (0x2010, 0x2019), (0x201C, 0x201D), (0x2020, 0x2027),  # 句読点・…
    (0x2190, 0x2199),  # 矢印（↕ ↔ など）
    (0x25A0, 0x25FF),  # ▲◀▶▼ など
    (0x2600, 0x26FF),
    (0x3000, 0x303F),  # 、。など
]

JOBS = [
    ("src-fonts/orbitron-var.ttf", "fonts/orbitron-var.woff2"),
    ("src-fonts/mplus-medium.ttf", "fonts/mplus-rounded-500.woff2"),
    ("src-fonts/mplus-extrabold.ttf", "fonts/mplus-rounded-800.woff2"),
    ("src-fonts/zen-bold.ttf", "fonts/zen-old-mincho-700.woff2"),
]


def main() -> int:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    chars = set(html)
    for lo, hi in EXTRA_RANGES:
        chars.update(chr(c) for c in range(lo, hi + 1))
    chars -= set("\n\r\t")
    chars_file = ROOT / "tools" / "chars.txt"
    chars_file.write_text("".join(sorted(chars)), encoding="utf-8")
    print(f"母集団: {len(chars)} 文字 -> {chars_file}")

    for src, out in JOBS:
        src_path, out_path = ROOT / src, ROOT / out
        if not src_path.exists():
            print(f"元フォントがありません: {src_path}", file=sys.stderr)
            return 1
        out_path.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [sys.executable, "-m", "fontTools.subset", str(src_path),
             f"--text-file={chars_file}", "--flavor=woff2",
             f"--output-file={out_path}"],
            check=True,
        )
        print(f"{out}: {out_path.stat().st_size:,} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
