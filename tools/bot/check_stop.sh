#!/usr/bin/env bash
# Devuelve 0 (seguir) o 1 (PARAR). Para si existe el archivo STOP en la rama automatizacion/herramientas del remoto,
# si existe STOP local, o si se alcanzó el máximo de ciclos (ciclos/MAX).
set -u
BR="automatizacion/herramientas"
git fetch -q --depth=1 origin "$BR" 2>/dev/null || { echo "No se pudo leer $BR: se PARA por seguridad"; exit 1; }
if git ls-tree --name-only FETCH_HEAD | grep -qx "STOP"; then echo "STOP remoto encontrado: PARAR"; exit 1; fi
[ -f STOP ] && { echo "STOP local encontrado: PARAR"; exit 1; }
MAX=$(git show FETCH_HEAD:ciclos/MAX 2>/dev/null || echo 0)
DONE=$(git ls-remote --heads origin 'ciclo/[0-9][0-9][0-9]-*' | wc -l)
if [ "$DONE" -ge "$MAX" ]; then echo "Máximo de ciclos alcanzado ($DONE/$MAX): PARAR"; exit 1; fi
echo "Sin STOP; ciclos hechos $DONE de $MAX: seguir"; exit 0
