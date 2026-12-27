#!/bin/bash
# Installe l'app dans un simulateur d'iPhone, l'ouvre et vérifie ce qui s'affiche.
# Usage : tests/natif/ios.sh chemin/vers/App.app
set -euo pipefail
ici="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$ici/sortie"
appareil=$(xcrun simctl list devices available | grep -E '^ +iPhone' | tail -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$appareil" || true
xcrun simctl bootstatus "$appareil" -b
xcrun simctl install "$appareil" "$1"
processus=$(xcrun simctl launch "$appareil" fr.sonnant.app | awk '{print $2}')
for essai in $(seq 1 12); do
  sleep 5
  xcrun simctl io "$appareil" screenshot "$ici/sortie/ios.png" >/dev/null 2>&1
  texte=$(swift "$ici/lire.swift" "$ici/sortie/ios.png")
  if grep -q "Votre client" <<<"$texte"; then
    ps -p "$processus" >/dev/null
    echo "  ok  l'app s'ouvre sur iPhone. À l'écran :"
    echo "$texte"
    exit 0
  fi
done
echo "ÉCHEC : le calculateur ne s'affiche pas. À l'écran : $texte"
exit 1
