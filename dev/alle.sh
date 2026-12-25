#!/bin/bash
# Alle Fenster gleichzeitig in Teilen fotografieren, danach Übersichtsbilder. Aufruf: bash dev/alle.sh
cd "$(dirname "$0")/.."; N=${N:-4}; rm -f dev/out/sheets/*.png
for i in $(seq 0 $((N-1))); do SHARD=$i/$N PORT=$((8801+i)) python3 dev/sheets.py 2>&1 | grep -E "FEHLER|Error:|auf der Seite" & done; wait
python3 dev/montage.py; ls dev/out/sheets/m_*.png
