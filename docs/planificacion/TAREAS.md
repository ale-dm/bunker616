# Tareas

Lo que hay que **hacer o probar a mano**. No son cambios de código: esos van en issues.

| ID   | Tarea                                                                                         | Resultado esperado                                   | Estado    |
| ---- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------- |
| T-01 | Instalar el APK de prueba de `developer` encima de la v0.4.1, abrir la app y leer un capítulo | No se cierra y conserva sesión, descargas y progreso | Pendiente |
| T-02 | En Inicio, terminar un número de una serie con más tomos y volver; después repetir con el servidor caído y sin conexión | Aparece el siguiente en el raíl «A continuación» y se abre en el lector; si falla la petición o no hay pendientes, el raíl no se muestra y el resto de Inicio sigue igual | Pendiente |
| T-03 | Activar «Descargar solos los siguientes números» en una serie con más de 4 tomos y leer un capítulo; repetir empezando por un tomo avanzado, con solo wifi y datos móviles, desactivar la serie y cortar la conexión a mitad de una descarga | Se descargan los N sin leer posteriores al último leído o en curso, solo se borran los automáticos ya leídos cuando el siguiente está terminado conservando el último leído, no se borra nada sin leer ni lo abierto en el lector, con solo wifi no descarga en datos móviles (tampoco si se pasa a datos a mitad), al desactivar deja de descargar sin borrar nada y una descarga fallida conserva las anteriores para el siguiente intento | Pendiente |
