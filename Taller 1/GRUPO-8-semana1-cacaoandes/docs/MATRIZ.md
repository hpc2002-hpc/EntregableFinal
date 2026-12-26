# Matriz de requisitos, pruebas y evidencias

Rutas relativas a `evidencias/ejecucion/`. Los casos E–R están en `resultados.json`; los S- en `escenarios.json`; los L en `limitaciones.json`.

| ID | Requisito del reto | Código | Pruebas | Evidencia | Informe | Estado |
|---|---|---|---|---|---|---|
| RQ01 | Preparar entorno (Node 24, diagnóstico, base) | — | B01–B10 | `consola/01_*`, `consola/02_*`, `../estado_inicial/` | 6 | Cumple |
| RQ02 | Modelo de registro y recorrido de lotes | `scripts/trazabilidad.mjs` | — | `consola/06_*`, `consola/07_*` | 1 | Cumple |
| RQ03 | Validar contrato de datos | `validarEvento` | E01–E05 | `resultados.json`, `consola/03_grupo_E.txt` | 3.1 | Cumple |
| RQ04 | Autoría con identidad autorizada y red | `verificarAutoria` | F01–F04, S-F1, S-F2 | `resultados.json`, `referencias/registro_publico.json` | 3.2 | Cumple |
| RQ05 | Inclusión de transacciones | `verificarInclusion` | M01–M03, S-M1–S-M4 | `inclusion.json` | 3.3 | Cumple |
| RQ06 | Quórum: 4, 3, 2, duplicado, una organización, otro bloque | `evaluarQuorum` | Q01–Q07, S-Q1–S-Q8 | `escenarios.json` | 5.2, 9 | Cumple |
| RQ07 | Integridad, modificación y truncamiento | `validarCadena` | C01–C06, S-C1–S-C6 | `cadena.json`, `referencias/checkpoint.json`, `negativos/` | 3.3 | Cumple |
| RQ08 | Copias frente a referencias confiables | `validarCadena` | S-N-* | `nodos/*.json` | 5.3 | Cumple |
| RQ09 | Recuperación de identidad y rechazos | `recuperarCapacidad` | R01–R04 | `resultados.json`, `consola/03_grupo_R.txt` | 10 | Cumple |
| RQ10 | 29 comprobaciones y 39 pruebas de una sesión | `scripts/generar_evidencias.mjs` | Todas | `consola/04_*`, `consola/05_*`, `manifiesto.json` | 0, 5 | Cumple |
| RQ11 | Decisiones, errores y correcciones | `scripts/control_mutaciones.mjs` | 9 mutaciones | `mutaciones.json` | 4, 6 | Cumple |
| RQ12 | Red permisionada frente a alternativas | — | — | — | 2 | Documentado |
| RQ13 | Integridad, inclusión, autoría y veracidad | — | L2, L8 | `limitaciones.json` | 7 | Documentado |
| RQ14 | Límites de distribución y consenso | `scripts/sondeo_limitaciones.mjs` | L1–L8 | `limitaciones.json` | 8, 11.1 | Documentado |
| RQ15 | Procedimiento de custodia empresarial | — | — | — | 10 | Propuesto (no ensayado) |
| RQ16 | Recomendación y dos mejoras | — | — | — | 11.2–11.4 | Documentado (mejoras no implementadas) |
| RQ17 | Sin claves privadas ni contraseñas | `.gitignore`, generador | Búsqueda de patrones | Paquete completo | 10.5 | Cumple |
