# Informe de la práctica: trazabilidad y autorización de lotes en CacaoAndes

| Dato | Valor |
|---|---|
| Autor o integrantes | Henry Cevallos, Erick Sandoval, Carolina Vallejos  |
| Materia | Seguridad Blockchain y Smart Contracts, semana 1 |
| Fecha | 5 de diciembre de 2026 |
| Versión de Node.js | 24.23.0 (el material original se verificó con 24.22.1) |
| Identificador de la entrega | Código y scripts: commit `550d9f7`, sobre el commit inicial `68b9bb7` |
| Evidencias | `evidencias/ejecucion/` (una sola sesión; ver `manifiesto.json`) |

## 0. Resumen

- Se completaron las seis funciones de `src/actividad.mjs` sin cambiar sus nombres, parámetros ni retornos, ni las pruebas originales.
- Resultado: 29 comprobaciones del caso	 y 39 pruebas automáticas. Cada lote se reconstruye con tres eventos.
- 25 escenarios adicionales sobre los archivos de la misma ejecución produjeron el resultado esperado.
- Los sondeos mostraron que el prototipo **acepta** registros comercialmente incoherentes y depende por completo de que el registro de claves y el checkpoint sean confiables.
- Recomendación: **ajustar** el piloto antes de pensar en un despliegue empresarial (sección 11).

## 1. Modelo de registro

### 1.1 Participantes y responsabilidades

| Organización | Declara (firma eventos) | Verifica | Aprueba bloques | Responsabilidad operacional |
|---|---|---|---|---|
| Productor | `REGISTRO` (CA-001, CA-004) | Sí | Sí | Cantidad inicial del lote |
| Transportista | `DESPACHO` (CA-002, CA-005) | Sí | Sí | Cantidad despachada |
| Exportador | `RECEPCION` (CA-003, CA-006) | Sí | Sí | Cantidad recibida |
| Cooperativa | No emite eventos en el caso | Sí | Sí | Verificación y conciliación de discrepancias |

- **Declara un hecho:** la organización que figura en `emisor` y firma con su clave de actor.
- **Verifica la firma:** cualquiera que tenga el registro público autorizado. En el simulador lo hace un único programa.
- **Aprueba el bloque:** los validadores `v_productor`, `v_cooperativa`, `v_transportista` y `v_exportador`, con claves distintas de las de actor.

En el simulador los votos se generan automáticamente (`src/entorno.mjs`). En una operación real, cada validador debería ejecutar por su cuenta las comprobaciones **antes** de firmar.

### 1.2 Evento, transacción y bloque

| Elemento | Contenido | Qué aporta |
|---|---|---|
| Evento comercial | `id, lote, tipo, emisor, cantidad, fecha` | La declaración de negocio |
| Transacción | `{ evento, firma }`; firma Ed25519 sobre el evento canónico en el dominio `EVENTO:cacaoandes-aula-s1` | Autoría de la declaración |
| Bloque | `cabecera { version, red, indice, anterior, raizMerkle }`, `hash`, `transacciones`, `votos` | Agrupación, orden, encadenamiento y aprobación |

```mermaid
flowchart LR
  E[Evento] -->|firma del emisor| T[Transacción]
  T -->|hojas de Merkle| R[Raíz]
  R --> C[Cabecera con referencia anterior]
  C -->|SHA-256| H[Hash del bloque]
  H -->|3 o más votos de 3 organizaciones| A[Bloque aceptado]
  A --> K[Checkpoint: red, número de bloques, último hash]
```

### 1.3 Recorrido de los lotes

El recorrido coincide con la salida de `node scripts/trazabilidad.mjs` (`consola/06_*.txt` y `07_*.txt`); la columna de bloque proviene de `cadena.json`.

| Orden | Evento | Bloque | Lote | Tipo | Emisor | Sacos | Fecha (UTC) |
|---|---|---|---|---|---|---|---|
| 1 | CA-001 | 0 | CAC-201 | REGISTRO | productor | 150 | 2026-10-12 09:00 |
| 2 | CA-002 | 0 | CAC-201 | DESPACHO | transportista | 150 | 2026-10-12 10:00 |
| 3 | CA-003 | 1 | CAC-201 | RECEPCION | exportador | 150 | 2026-10-12 11:00 |
| 4 | CA-004 | 1 | CAC-202 | REGISTRO | productor | 90 | 2026-10-13 09:00 |
| 5 | CA-005 | 2 | CAC-202 | DESPACHO | transportista | 90 | 2026-10-13 10:00 |
| 6 | CA-006 | 2 | CAC-202 | RECEPCION | exportador | 90 | 2026-10-13 11:00 |

Consecuencia práctica: si se elimina el bloque 2, CAC-202 queda solo como "registrado" y el historial restante sigue siendo internamente válido (caso C05).

**Comparación con archivos separados.** Con hojas de cálculo enviadas por correo, cada participante tiene una porción y puede haber dos versiones del mismo lote con cantidades distintas, como ocurrió en el caso. La fecha y el responsable escritos en una celda no demuestran quién la escribió, y no existe un orden de cambios acordado. El historial compartido aporta un orden único, firmas atribuibles, detección de cambios y una referencia (checkpoint) para comparar copias. No decide cuál cantidad es la físicamente correcta.

## 2. Decisión sobre la arquitectura

| Criterio | Base central (cooperativa) | Red pública | Red privada y permisionada |
|---|---|---|---|
| Quién controla la escritura | Un administrador | Cualquiera que cumpla el protocolo | Organizaciones identificadas |
| Confianza requerida | En la autoridad central | En el protocolo y sus incentivos económicos | En el gobierno del consorcio y en que el número requerido de validadores no se coluda |
| Confidencialidad comercial | Controlada por el administrador | Baja salvo técnicas adicionales | Controlable entre miembros |
| Costo y operación | Bajos | Comisiones variables y dependencia externa | Cada organización opera infraestructura y claves |
| Alteración unilateral | Posible para el administrador (mitigable con bitácora firmada) | Muy difícil si la red es amplia | Detectable si las organizaciones conservan copias y referencias propias |

**Elección (hipótesis del piloto): red privada y permisionada.** Responde al caso porque los participantes son cuatro y conocidos, cada uno conserva registros propios, ninguno debería poder reescribir solo el historial y no se manejan pagos ni se necesita participación abierta.

| Permiso propuesto | Quién |
|---|---|
| Consultar | Las cuatro organizaciones; auditores autorizados en solo lectura |
| Registrar | Cada organización, únicamente los tipos de evento de su rol (hoy **no** se controla, ver L1) |
| Validar | Un validador por organización |
| Administrar identidades | Comité del consorcio, con aprobación de al menos tres organizaciones |

**Cuándo bastaría una base central.** Si las cuatro organizaciones aceptan a la cooperativa como autoridad única, y esta opera una base con firmas por emisor, bitácora de solo adición, auditoría externa, respaldos y acceso de consulta para todos, el problema de las dos versiones se resuelve con menos costo y complejidad. La red permisionada solo se justifica si esa autoridad no es aceptada y las organizaciones están dispuestas a operar sus propias claves y copias.

## 3. Aplicación técnica

### 3.1 Las seis funciones

| Función | Implementación y decisión relevante | Casos |
|---|---|---|
| `validarEvento` | Exactamente seis campos; textos no vacíos; emisor admitido; tipo del catálogo; entero seguro positivo; formato UTC y **fecha existente** mediante ida y vuelta con `toISOString()`. | E01–E05 |
| `verificarAutoria` | Toma la clave de `actores[emisor]` (solo propiedades propias) y verifica en el dominio `EVENTO:red`. Nunca usa una clave que venga en el mensaje. | F01–F04 |
| `verificarInclusion` | Delega en `verificarPrueba` con la raíz **recibida**; no calcula otra raíz para forzar la aceptación. | M01–M03 |
| `evaluarQuorum` | Usa `examinarVotos`; acepta solo con 3 o más votos válidos, 3 o más organizaciones y cero errores. | Q01–Q07 |
| `validarCadena` | Llama a `inspeccionarCadena` con las tres reglas y entrega el checkpoint recibido. | C01–C06 |
| `recuperarCapacidad` | Descifra, compara la huella antes de usar la clave, firma el desafío en `RECUPERACION:AULA-S1` y verifica; cualquier error devuelve `false`. | R01–R04 |

La validación de fecha necesita la ida y vuelta porque JavaScript no rechaza `2026-02-30T10:00:00.000Z`: lo desplaza a `2026-03-02T10:00:00.000Z`.

### 3.2 Autoría: contenido e identidad

Verificar una firma exige dos correspondencias. La primera es con el **contenido**: al cambiar 150 por 151 conservando la firma, se rechaza (S-F2, F02). La segunda es con la **identidad admitida**: una firma matemáticamente correcta hecha con la clave del transportista sobre un evento del productor se rechaza (F03). Si se aceptara la clave que trae el propio mensaje, cualquiera podría generar un par de claves y presentarse como productor. El dominio con el nombre de la red impide además reutilizar la firma en otra red (F04).

### 3.3 Merkle y encadenamiento

- Cada transacción completa (evento y firma) es una hoja. Las hojas se combinan hasta la raíz (`arbolMerkle`).
- La raíz queda en la cabecera; el hash de la cabecera identifica el bloque; el siguiente bloque guarda ese hash en `anterior`.
- La prueba de inclusión (`inclusion.json`) permite comprobar CA-001 con la transacción, el hermano y la raíz, sin disponer de CA-002. Modificar la transacción, el hermano o la raíz produce rechazo (S-M2 a S-M4).
- La prueba solo vale tanto como la **procedencia de la raíz**: un atacante puede construir una raíz que incluya lo que quiera.

Al cambiar una cantidad y **recalcular** raíces, hashes y enlaces (`negativos/cadena_recalculada.json`), la cadena sigue rechazada (S-C3): la firma original no corresponde al nuevo contenido y los votos originales firmaron otros hashes. Recalcular hashes no requiere secretos; reconstruir firmas y votos sí requiere las claves privadas.

**Comprobación interna frente a referencia externa.** La revisión interna confirma que el archivo es coherente consigo mismo. Un prefijo de dos bloques también lo es (S-C5). El checkpoint agrega cuántos bloques debe haber y cuál es el último hash, y así detecta el truncamiento (S-C4). Esto solo funciona si el adversario no puede reemplazar el checkpoint (S-C6).

## 4. Registro de decisiones

| Decisión | Alternativa considerada | Justificación | Riesgo o limitación |
|---|---|---|---|
| Umbral de aprobación: 3 votos válidos, 3 organizaciones, ningún voto incorrecto | Mayoría simple; unanimidad; ignorar votos inválidos | Tolera un validador ausente y exige participación amplia. Es la política fijada para el piloto. | Un solo voto incorrecto incluido en la lista bloquea la propuesta aunque haya tres correctos (S-Q7, S-Q8). |
| Independencia de organizaciones: contar organizaciones además de votos | Contar solo claves | Contar claves permitiría que un operador sumara varias (Q05). | El programa cree la etiqueta `organizacion`; no la investiga (L5). |
| Origen del registro público: se entrega aparte de los datos | Clave incluida en cada mensaje | Impide la suplantación con claves propias (F03). | Quien reemplace el registro controla la verificación (L6). |
| Conservación del checkpoint: en poder de quien verifica | Confiar solo en la coherencia interna | Detecta truncamiento (C04, C05). | No está firmado; si se sustituye, no protege (S-C6). |
| Custodia: respaldo cifrado (scrypt y AES-256-GCM) y secreto separado | Copiar la clave en claro; no respaldar | Permite recuperar sin exponer la clave y detecta manipulación (R04). | La contraseña es efímera: la demostración no es una recuperación entre sesiones. |

## 5. Resultados y evidencias

Los identificadores `S-` están en `escenarios.json` y `consola/08_escenarios.txt`. Los identificadores E, F, M, Q, C y R están en `resultados.json` y `consola/04_ejecucion_completa.txt`.

| Caso | Esperado | Obtenido | Archivo o comando | Interpretación |
|---|---|---|---|---|
| Evento y firma válidos | Aceptar | Aceptado | E01, F01, S-F1 | Cumple el contrato y la firma corresponde al emisor autorizado. |
| Dato modificado | Rechazar | Rechazado | F02, S-F2, C02 | La firma cubre el contenido. |
| Firma de otra identidad | Rechazar | Rechazado | F03 | Una firma válida de otra clave no acredita al emisor. |
| Inclusión válida y prueba alterada | Aceptar y rechazar | Aceptada y rechazada | M01–M03, S-M1–S-M4, `inclusion.json` | Pertenencia respecto de una raíz concreta. |
| Tres votos independientes | Aceptar | Aceptado | Q02, S-Q2 | Alcanza ambos umbrales. |
| Solo dos votos | Rechazar | Rechazado | Q03, S-Q3 | No alcanza el umbral. |
| Voto repetido | Rechazar | Rechazado | Q04, S-Q4, S-Q5 | La repetición no suma y además es un error. |
| Tres claves de una organización | Rechazar | Rechazado | Q05, S-Q6 | Hay 3 votos pero 1 organización. |
| Cadena truncada con checkpoint | Rechazar | Rechazado | C04, S-C4 | Difiere de la referencia confiable. |
| Prefijo válido sin checkpoint | Aceptar internamente y explicar | Aceptado | C05, S-C5 | Limitación: la coherencia interna no revela lo que falta. |
| Restauración de la identidad autorizada | Aceptar | Aceptada | R01 | Huella igual a la autorizada y desafío verificado. |
| Contraseña incorrecta o huella diferente | Rechazar | Rechazadas | R02, R03 | No se acredita capacidad de firma de la identidad esperada. |
| Respaldo manipulado | Rechazar | Rechazado | R04 | El cifrado autenticado detecta la alteración. |

### 5.1 Casos positivos y negativos por requisito

| Requisito | Positivos (se acepta lo correcto) | Negativos (se rechaza lo incorrecto) |
|---|---|---|
| Datos | E01 | E02–E05 |
| Autoría | F01, S-F1 | F02–F04, S-F2 |
| Inclusión | M01, S-M1 | M02, M03, S-M2–S-M4 |
| Quórum | Q01, Q02, S-Q1, S-Q2 | Q03–Q07, S-Q3–S-Q8 |
| Historial | C01, S-C1 | C02–C04, C06, S-C2–S-C4 |
| Recuperación | R01 | R02–R04 |
| Copias | S-N (cuatro nodos) | S-N-divergente |

C05, S-C5 y S-C6 tienen "aceptar" como resultado esperado, pero documentan **limitaciones**, no garantías.

### 5.2 Quórum

| Situación | Votos válidos | Organizaciones | Errores | Decisión | Regla que lo produce |
|---|---|---|---|---|---|
| 4 validadores | 4 | 4 | Ninguno | Acepta | Supera ambos umbrales |
| 3 validadores | 3 | 3 | Ninguno | Acepta | Alcanza el mínimo |
| 2 validadores | 2 | 2 | Ninguno | Rechaza | Menos de 3 |
| Voto repetido (A, A, B) | 2 | 2 | Duplicado | Rechaza | Error y umbral |
| 3 correctos y 1 repetido | 3 | 3 | Duplicado | Rechaza | No se permite ningún error |
| 3 claves, 1 organización | 3 | 1 | Ninguno | Rechaza | Menos de 3 organizaciones |
| 3 correctos y 1 voto válido para otro bloque | 3 | 3 | Contenido inválido | Rechaza | El voto no corresponde a este hash |
| 3 correctos y 1 desconocido | 3 | 3 | Desconocido | Rechaza | Identidad no registrada |

### 5.3 Copias de los participantes

Los cuatro archivos `nodos/*.json` tienen el mismo SHA-256 que `cadena.json` y cada uno valida contra el registro público y el checkpoint (`escenarios.json`, campo `copias`). Una copia truncada se rechaza al compararla con el checkpoint.

## 6. Errores revisados y correcciones

Estado inicial (`evidencias/estado_inicial/`): diagnóstico correcto, 10/10 pruebas base, 0/29 comprobaciones del caso (29 pendientes) y 10 de 39 pruebas aprobadas.

| Requisito | Inconsistencia inicial | Corrección | Cómo se comprobó |
|---|---|---|---|
| Datos | `PENDIENTE` en E01–E05 | `validarEvento` | Grupo E 5/5; los defectos de fecha y de campos los detectan E04 y E05 |
| Autoría | `PENDIENTE` en F01–F04 | `verificarAutoria` | Grupo F 4/4; aceptar cualquier clave lo detecta F03; ignorar la red, F04 |
| Inclusión | `PENDIENTE` en M01–M03 | `verificarInclusion` | Grupo M 3/3; aceptar cualquier prueba lo detectan M02 y M03 |
| Quórum | `PENDIENTE` en Q01–Q07 | `evaluarQuorum` | Grupo Q 7/7; ignorar errores lo detecta Q06; no exigir organizaciones, Q05 |
| Historial | `PENDIENTE` en C01–C06 | `validarCadena` | Grupo C 6/6; omitir el checkpoint lo detecta C04 |
| Recuperación | `PENDIENTE` en R01–R04 | `recuperarCapacidad` | Grupo R 4/4; no comparar la huella lo detecta R03 |

Cada grupo aprobó en su primera ejecución tras implementarlo; no se presentan fallos intermedios que no ocurrieron. Para comprobar que las pruebas detectan errores, `scripts/control_mutaciones.mjs` debilita una regla en memoria cada vez y confirma que algún caso original falla (`mutaciones.json`, 9 de 9 detectadas).

**Cambios adicionales a lo solicitado** (no modifican contratos, datos ni pruebas):

| Cambio | Necesidad |
|---|---|
| `scripts/generar_evidencias.mjs` | Obtener las evidencias de una misma sesión con una sola orden y un manifiesto de hashes. |
| `scripts/escenarios.mjs` | Documentar los casos que pide el reto sobre los archivos de esa ejecución. |
| `scripts/control_mutaciones.mjs` | Demostrar que las comprobaciones detectan defectos. |
| `scripts/sondeo_limitaciones.mjs` | Respaldar las limitaciones con resultados observables. |
| `README.md`, `CHANGELOG.md`, `docs/MATRIZ.md`, `evidencias/` | Reproducibilidad y trazabilidad. |

## 7. Integridad, inclusión, autoría y veracidad física

| Propiedad | Pregunta que responde | Mecanismo | Evidencia | Qué no demuestra |
|---|---|---|---|---|
| Integridad | ¿Cambió el registro respecto de lo aceptado? | Hashes, enlaces, firmas, checkpoint | C02–C04 | Que el dato original fuera correcto |
| Inclusión | ¿Esta transacción pertenece al conjunto de esta raíz? | Prueba de Merkle | M01–M03 | Autoría, validez ni confiabilidad de la raíz (L8) |
| Autoría | ¿Qué clave autorizada firmó este contenido? | Ed25519 y registro público | F01–F04 | Identidad civil, intención, o que la clave no haya sido robada |
| Veracidad física | ¿Existieron 150 sacos y se entregaron? | **Ninguno del software** | L2 | Requiere conteo, pesaje, inspección, precintos, documentos y firma de entrega y recepción |

## 8. Reflexión crítica

**1. ¿Qué demuestra que cuatro archivos coincidan y qué no se ha comprobado de la distribución?** Que en ese momento los cuatro contenidos son iguales. No demuestra distribución: los escribe un solo proceso, en una máquina y secuencialmente. No se comprobó comunicación entre nodos, administración independiente, propuesta y ordenamiento de bloques, elección de líder, recuperación ante particiones, tolerancia a nodos maliciosos ni finalidad. La política 3 de 4 no es Raft, PBFT ni tolerancia bizantina: es una regla de conteo. Cuatro copias igualmente falsas también coincidirían.

**2. ¿Por qué una cadena con hashes recalculados sigue rechazada?** Porque el hash no usa secretos, pero las firmas sí. El evento modificado no coincide con la firma del emisor y los votos firmaron los hashes anteriores (S-C3). Quien tuviera la clave del emisor y las de tres validadores sí podría producir un historial alternativo internamente válido; en ese caso solo una referencia anterior que no controle, como el checkpoint, lo revelaría.

**3. ¿Qué diferencia hay entre integridad, autoría, inclusión y veracidad física?** Ver la sección 7. Son independientes: un dato falso puede estar íntegro, bien firmado e incluido.

**4. ¿Qué pasa si una persona controla las claves de tres organizaciones?** Puede aprobar cualquier bloque y el programa lo aceptará, porque ve tres organizaciones distintas. El simulador es de hecho ese caso: un proceso genera todas las claves. Más aún, si el registro asigna **la misma clave** a tres organizaciones, una sola firma repetida con tres identificadores alcanza el quórum (L5), porque la firma del voto no incluye el identificador del validador y no se comprueba que las claves sean distintas.

**5. ¿Qué cambia si un adversario reemplaza también el registro público o el checkpoint?** Se pierde la raíz de confianza. Con registro, claves y checkpoint sustituidos, un historial completamente falso se valida (L6). El mismo historial se rechaza contra las referencias originales (L6-control). Sustituir solo el checkpoint basta para ocultar un truncamiento (S-C6).

**6. ¿Por qué cambiar la contraseña del keystore no revoca una clave expuesta?** La contraseña protege **una copia** cifrada. Quien ya extrajo la clave privada, o conserva una copia anterior del respaldo y su contraseña, puede seguir firmando, y esas firmas verificarán mientras la clave pública siga en el registro. Se requiere revocarla, generar otra y actualizar el registro. El registro actual guarda una sola clave por actor y sin periodos de vigencia: si se reemplaza sin más, los eventos históricos dejan de verificar.

## 9. Quórum, independencia y gobierno

- **Altas, bajas y cambios de validadores:** los decide el comité del consorcio (el caso le reserva la incorporación de organizaciones) y los aplica un responsable técnico distinto de quien solicita. Se propone exigir aprobación documentada de tres organizaciones, versión del registro, fecha o altura de bloque desde la que rige y bitácora de cambios.
- **Evidencias externas de independencia:** registro legal y tributario de cada entidad; declaración de propietarios y beneficiarios finales; administradores y custodios de claves distintos; infraestructura, cuentas de nube y accesos administrativos separados; ausencia de un proveedor que custodie varias claves; contratos y auditorías periódicas.
- **Disponibilidad:** con un validador ausente se aprueba; con dos, la propuesta se detiene. Se prefiere no avanzar antes que avanzar con poco respaldo.
- **Riesgo de bloqueo:** la regla de "ningún voto incorrecto" tolera una ausencia, pero no que alguien inserte un voto inválido. En producción habría que definir quién recopila los votos, cómo se registran los inválidos como incidente y si deben bloquear.

## 10. Procedimiento de custodia

Propuesta para las claves de cada organización. Las claves de **eventos** y de **votos** se custodian por separado.

### 10.1 Responsables y separación de funciones

| Función | Responsable | Suplente | Restricción |
|---|---|---|---|
| Uso de la clave de firma | Operador de registro | Operador suplente | No custodia el respaldo |
| Custodia del respaldo cifrado | Responsable de TI | Segundo técnico de TI | No conoce la contraseña |
| Custodia de la contraseña | Responsable de seguridad o cumplimiento | Directivo designado | No accede al respaldo |
| Aprobación de cambios en el registro | Comité del consorcio | Delegado del comité | No ejecuta el cambio técnico |

Ninguna persona, titular o suplente, ocupa a la vez la custodia del respaldo y la del secreto.

### 10.2 Generación, respaldo e inventario

1. Generar la clave en un equipo controlado o, preferiblemente, en un HSM o servicio de gestión de claves.
2. Cifrar el respaldo con un secreto aleatorio largo y guardar dos copias del respaldo en ubicaciones distintas.
3. Guardar el secreto en una bóveda separada (gestor de secretos o sobre sellado), con acceso registrado.
4. Mantener un inventario **público**: organización, propósito, huella SHA-256, fecha de alta, estado y fecha de baja. Nunca claves privadas ni contraseñas.

### 10.3 Prueba periódica de recuperación

Trimestral, y después de cualquier cambio de personal, equipo o respaldo:

1. El titular o el suplente solicita la prueba y se registra la autorización.
2. Los dos custodios participan en un equipo aislado; ninguno entrega su elemento al otro.
3. Restaurar, comparar la huella con el inventario y firmar un **desafío nuevo**.
4. Verificar la firma con la clave pública del registro.
5. Borrar la clave restaurada y conservar solo huella, fecha, participantes, desafío y resultado.

La prueba debe alternar titular y suplente para confirmar que el suplente puede actuar.

### 10.4 Respuesta ante compromiso

| Paso | Acción | Responsable | Plazo propuesto |
|---|---|---|---|
| 1 | Reportar la sospecha | Quien la detecte | Inmediato |
| 2 | Suspender la identidad (actor y, si aplica, validador) | Seguridad, con ratificación del comité | Hasta 4 horas |
| 3 | Determinar la ventana de exposición y revisar eventos y votos firmados en ella | Seguridad y cooperativa | 48 horas |
| 4 | Generar nueva clave y respaldo con **nuevo** secreto | TI y custodios | 24 horas |
| 5 | Registrar baja y alta con vigencias, conservando la clave pública anterior para verificar el historial | Administrador del registro | Tras aprobación del comité |
| 6 | Corregir declaraciones falsas con nuevos eventos; no editar el historial | Organización emisora | Según revisión |
| 7 | Informar a las organizaciones y documentar lecciones | Comité | 5 días |

Los pasos 5 y 6 requieren capacidades que el prototipo **no** tiene: vigencias en el registro y un tipo de evento de corrección. La **pérdida** sin indicios de exposición se resuelve restaurando desde el respaldo; si hay duda, se trata como compromiso.

### 10.5 Alcance de la demostración

La contraseña es aleatoria, vive solo en memoria y la restauración se comprueba dentro de la misma ejecución. Por eso el respaldo cifrado **no se incluye** en las evidencias: sin la contraseña no se puede recuperar y no aporta una garantía verificable por terceros. La evidencia son los resultados públicos R01–R04. Este procedimiento es una propuesta y no se ha ensayado con personas.

## 11. Limitaciones, recomendación y mejoras

### 11.1 Limitaciones observadas

Resultados de `limitaciones.json` (entorno efímero independiente de la ejecución principal):

| Sondeo | Situación aceptada por el prototipo | Riesgo |
|---|---|---|
| L1 | El exportador firma un `REGISTRO` | Sin autorización por rol |
| L2 | Se declaran 15 000 sacos | Sin vínculo con la realidad física |
| L3 | Recepción de 170 tras despacho de 150 | Sin conciliación |
| L4 | Recepción antes que registro | Sin control de secuencia ni fechas |
| L5 | Una clave para tres organizaciones logra quórum | Concentración no detectada |
| L6 | Historial falso con referencias sustituidas | Dependencia total de las referencias |
| L7 | Prueba de una posición inexistente en árbol impar | La raíz no fija el número de hojas |
| L8 | Transacción con firma inválida es "incluida" | Inclusión no es validez |

Los bloques del caso tienen dos transacciones, por lo que L7 no los afecta hoy; habría que resolverlo si cambia el tamaño de bloque.

Además, no se demostró: distribución, consenso, comunicación en red, finalidad, rendimiento, control de acceso a consultas, confidencialidad, revocación, sellado de tiempo confiable ni protección de las claves en un equipo comprometido.

### 11.2 Recomendación: **ajustar** el piloto

**No detener**, porque las propiedades buscadas se comprobaron: atribución por firma, detección de modificaciones, detección de truncamiento con referencia confiable, quórum y recuperación. **No continuar sin cambios**, porque L1–L4 permiten certificar discrepancias como las que originaron el proyecto, y L5–L6 muestran que la confianza depende de un gobierno que aún no existe.

Condiciones para pasar a un piloto distribuido:

1. El comité aprueba el gobierno del registro de validadores y la custodia.
2. Al menos tres organizaciones aceptan operar sus propias claves, copias y nodo, con independencia verificada.
3. Se implementan y prueban las dos mejoras.
4. Se define el control físico de entregas (pesaje, precintos, acta firmada por ambas partes).
5. Se selecciona y prueba una plataforma con consenso real, incluyendo caída de nodos y partición de red.

Se debería **optar por la base central** si las organizaciones aceptan a la cooperativa como autoridad o si no quieren asumir la operación; y **detener** la propuesta permisionada si una sola entidad va a controlar tres o más claves de validador.

### 11.3 Mejora 1: reglas de negocio antes de votar

- **Cambio:** autorizar tipos de evento por rol; exigir la secuencia `REGISTRO → DESPACHO → RECEPCION` con fechas coherentes; conciliar cantidades; permitir diferencias solo mediante un evento de merma o corrección justificado y firmado.
- **Riesgo que reduce:** L1, L3, L4 y errores de transcripción como el del caso.
- **Criterio de aceptación:** esos tres sondeos pasan a ser rechazados y los seis eventos originales siguen aceptados.
- **Límite:** no demuestra la existencia física del cacao (L2). Requiere ampliar el contrato, por lo que no se implementó en esta actividad.

### 11.4 Mejora 2: registro gobernado y checkpoint firmado

- **Cambio:** registro versionado con claves distintas obligatorias, vigencias y revocación, modificado solo con aprobación de tres organizaciones; voto que firme también el identificador del validador; checkpoint firmado por al menos tres validadores, conservado por cada organización y publicado en un medio externo de solo adición.
- **Riesgo que reduce:** L5, L6, S-C6 y el uso de claves comprometidas.
- **Criterio de aceptación:** se rechazan claves repetidas, checkpoints sin firmas suficientes y eventos nuevos de claves revocadas, y los eventos históricos siguen verificables.
- **Límite:** no protege si tres organizaciones se coluden. No se implementó en esta actividad.

## 12. Cómo reproducir

```sh
node --version                        # 24 o superior
node scripts/generar_evidencias.mjs   # ejecuta todos los pasos y rehace evidencias/ejecucion/
```

Cada ejecución crea claves nuevas: los hashes y firmas cambian, los resultados deben mantenerse. Los comandos individuales están en el `README.md` y la relación requisito–prueba–evidencia en `docs/MATRIZ.md`.

## Referencias

- Documentación del repositorio: `docs/CONTRATO.md` (Iván Reyes).
- Node.js contributors. *Crypto*. https://nodejs.org/docs/latest-v24.x/api/crypto.html
- Node.js contributors. *Test runner*. https://nodejs.org/docs/latest-v24.x/api/test.html
