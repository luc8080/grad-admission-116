#!/usr/bin/env bash
# Extract layout-preserving text from every PDF in raw/ into text/.
# Requires poppler (pdftotext).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p text
for f in raw/*.pdf; do
  b=$(basename "$f" .pdf)
  pdftotext -layout "$f" "text/$b.txt" 2>/dev/null
done
echo "extracted $(ls text/*.txt | wc -l | tr -d ' ') files"
