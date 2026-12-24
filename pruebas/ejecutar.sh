#!/usr/bin/env bash
# Instala el APK, ejecuta en el simulador los recorridos que tocan a esta parte
# de la matrix y guarda siempre el registro de Android. Se llama desde
# android-emulator-runner.
set -euo pipefail

cd "$(dirname "$0")/.."

SALIDA="pruebas/salida"
APK="android/app/build/outputs/apk/release/app-release.apk"
PARTE="${1:-${PARTE:-1}}"
TOTAL="${2:-${TOTAL_PARTES:-1}}"
mkdir -p "$SALIDA/resultados" "$SALIDA/junit"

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
estado=0

# Reparto automático: los YAML de primer nivel de pruebas/flujos/ se ordenan y
# cada parte se queda los que le tocan por módulo. Los subflujos (como
# comun/entrar.yaml) quedan fuera de la lista y se llaman con `runFlow`.
mapfile -t todos < <(find pruebas/flujos -maxdepth 1 -type f -name '*.yaml' | LC_ALL=C sort)
flujos=()
for ((i = 0; i < ${#todos[@]}; i += 1)); do
  if ((i % TOTAL == PARTE - 1)); then
    flujos+=("${todos[$i]}")
  fi
done

if [ "${#flujos[@]}" -eq 0 ]; then
  echo "La parte $PARTE de $TOTAL no tiene recorridos." >&2
  estado=1
  exit 1
fi

: > "$SALIDA/maestro.txt"

for flujo in "${flujos[@]}"; do
  nombre="$(basename "$flujo" .yaml)"
  echo "== $nombre ==" | tee -a "$SALIDA/maestro.txt"
  echo "Restableciendo el progreso antes de $nombre..."
  if ! node pruebas/datos/restablecer.js; then
    echo "No se pudo restablecer el progreso de Komga antes de $nombre." >&2
    estado=1
  fi
  set +e
  maestro test \
    --no-ansi \
    --format junit \
    --output "$SALIDA/junit/$nombre.xml" \
    --test-output-dir "$SALIDA/resultados" \
    "$flujo" 2>&1 | tee -a "$SALIDA/maestro.txt"
  resultado=${PIPESTATUS[0]}
  set -e
  if [ "$resultado" -ne 0 ]; then
    estado=1
    echo "El recorrido $nombre ha fallado (código $resultado); se siguen los demás." >&2
  fi
done

exit "$estado"
