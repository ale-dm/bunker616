#!/usr/bin/env bash
# Instala el APK, ejecuta los recorridos de Maestro en el simulador y guarda
# siempre el registro de Android. Se llama desde android-emulator-runner.
set -euo pipefail

cd "$(dirname "$0")/.."

SALIDA="pruebas/salida"
APK="android/app/build/outputs/apk/release/app-release.apk"
mkdir -p "$SALIDA/resultados"

estado=1

finalizar() {
  adb logcat -d -v time > "$SALIDA/logcat.txt" 2>&1 || true
  if [ "$estado" -eq 0 ]; then
    if grep -Eq 'Process: com\.comicreader|ANR in com\.comicreader|>>> com\.comicreader <<<' "$SALIDA/logcat.txt"; then
      echo "La app ha fallado durante la prueba (ver pruebas/salida/logcat.txt)." >&2
      estado=1
    fi
  fi
  exit "$estado"
}
trap finalizar EXIT

echo "Instalando el APK de prueba..."
adb install -r "$APK"

echo "Ejecutando Maestro..."
set +e
maestro test \
  --no-ansi \
  --format junit \
  --output "$SALIDA/junit.xml" \
  --test-output-dir "$SALIDA/resultados" \
  pruebas/flujos 2>&1 | tee "$SALIDA/maestro.txt"
estado=${PIPESTATUS[0]}
set -e

exit "$estado"
