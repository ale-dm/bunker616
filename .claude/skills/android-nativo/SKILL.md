---
name: android-nativo
description: Parte nativa de Bunker616 — módulo Kotlin AppNative, MainActivity, AndroidManifest, permisos, Gradle, R8 y dependencias con código nativo, además de actualizar React Native. Cárgala siempre que la tarea toque android/, ios/, un permiso, package.json con una librería nativa o src/shared/native/, o revise un cambio ahí.
---

**En este servidor no se puede compilar**: no hay JDK ni SDK de Android. El CI de las PR tampoco compila Android; solo lo hace `release.yml`. Un cambio aquí no está comprobado hasta generar un APK de prueba y abrirlo: dilo en la PR.

## Módulo propio (`AppNative`)

- Kotlin en `android/app/src/main/java/com/comicreader/`, y su única puerta en JavaScript, `src/shared/native/appNative.ts`. Un método nuevo se añade en los dos sitios.
- En iOS o si el módulo no está, las llamadas no hacen nada (`native?.`): mantenlo así.
- Lo que toca la ventana va dentro de `runOnUiThread`, y `currentActivity` puede ser nula.
- Todo lo que se activa se puede desactivar, y la pantalla lo desactiva al salir.

## Android

- `minSdk` 24: por encima de esa versión, comprueba `Build.VERSION.SDK_INT`.
- Un permiso nuevo se pregunta antes, y la app tiene que seguir funcionando si se deniega.
- Las versiones publicadas pasan por R8 (`minifyEnabled`): una librería que use reflexión puede fallar solo ahí. Sus reglas, en `proguard-rules.pro`.
- `MainActivity` puede recrearse si Android cierra la app en segundo plano: no guardes estado solo ahí.

## Dependencias

- Antes de añadir una, mira si ya se resuelve con lo que hay. Si lleva código nativo, tiene que admitir la nueva arquitectura (`newArchEnabled=true`).
- `react`, `react-native`, `@react-native/*` y `react-test-renderer` suben juntos, con la guía de React Native. `reanimated` y `worklets` también van emparejados.
- `react-native-reanimated/plugin` es siempre el último en `babel.config.js`.
- Si cambian las versiones del SDK o NDK en `android/build.gradle`, cambia también `release.yml` (paquetes y clave de la caché).
