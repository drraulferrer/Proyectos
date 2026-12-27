# Detector de posturas del modo activo

Copia de [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.5.0, de Google, con licencia Apache-2.0 (`LICENSE` y `NOTICE`). Descargada el 27-dic-2026 del registro de npm, con la huella comprobada. `pose_landmarker_lite.task` es el modelo de Google (float16, versión 1).

- Solo están los ficheros que carga la app. Del paquete original se han dejado fuera las otras variantes de WebAssembly, los mapas y los tipos.
- **Cambio propio en `vision_bundle.mjs`:** el original manda a Google métricas de uso (sistema operativo, tarea, número de imágenes y tiempos), sin opción para apagarlo. Aquí se han vaciado `flush` y su temporizador. El vídeo no salía del dispositivo tampoco en el original.
- Los dos ficheros grandes los baja `activo-red.js`: primero de la propia web y, si la descarga se corta, de la copia de GitHub Pages. Quedan guardados en el dispositivo.
- Al actualizar la versión hay que repetir ese cambio: `servidor/detector.test.mjs` falla si vuelve.
