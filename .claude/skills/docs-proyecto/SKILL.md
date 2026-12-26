---
name: docs-proyecto
description: Qué documento de Bunker616 hay que actualizar y cómo. Cárgala al cerrar cualquier cambio o cuando la tarea sea escribir o reorganizar documentación, planificación, decisiones o el changelog.
---

Todo en español, directo y con fecha absoluta (`AAAA-MM-DD`).

| Si el cambio…                                            | Actualiza                                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Sea cual sea                                             | `docs/CHANGELOG.md`: entrada nueva arriba, `## AAAA-MM-DD (tema)`, con viñetas y el resultado real de las comprobaciones. |
| Hay que probarlo a mano                                  | `docs/planificacion/TAREAS.md`: una fila `T-NN` por cosa que se prueba: dónde, qué hacer y qué tiene que pasar. Máximo tres comprobaciones por fila.                                    |
| Cambia el estado, las prioridades o una decisión abierta | `docs/SIGUIENTES_PASOS.md`. Se borra la fila de lo hecho y se apunta en «Lo que ya está hecho» lo que usará la siguiente. |
| Descubre o resuelve un problema                          | `docs/planificacion/ERRORES.md` (fallos) o `DEUDA_TECNICA.md` (funciona, pero está mal resuelto).                         |
| Cambia cómo se instala, se configura o se usa            | `README.md`, y `.env.example` si hay una variable nueva (nunca `.env`).                                                   |
| Cambia la estructura, la navegación o el diseño          | `docs/ARCHITECTURE.md` o `docs/DESIGN.md`.                                                                                |
| Cambia agentes, skills o el flujo de trabajo             | `AGENTS.md` y, si aplica, `CONTRIBUTING.md`.                                                                              |

1. **No inventes estado**: cifras, tests, issues y fechas se comprueban en el repositorio o en la salida real de un comando.
2. **No dupliques**: enlaza. Las reglas viven solo en `AGENTS.md`.
3. Las ideas van a issues, no a un documento nuevo.
