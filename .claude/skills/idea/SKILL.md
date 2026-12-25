---
name: idea
description: Convierte una frase en una issue de Bunker616 bien escrita, con etiquetas y sin duplicados, o busca ideas nuevas y las propone. Solo para Claude. Cárgala cuando el usuario escriba /idea, pida apuntar una idea para más adelante, pida que le busques ideas o haga falta crear la issue de una tarea. No la cargues para fallos (fallo).
argument-hint: '<la idea en una frase, o «busca ideas de…»>'
---

Escribir `/idea` autoriza a crear la issue; no a programarla.

**Si pide que las busques tú** («dame ideas», «qué mejorarías»), no crees nada todavía: mira `README.md` y las issues abiertas y cerradas, y las aplicaciones parecidas que nombre. Propón hasta diez que no estén ya apuntadas ni descartadas, por secciones, en una línea cada una, con esfuerzo (S, M o L) y tu recomendación marcada. Con las que elija, o si ya ha dicho que las crees, sigue los pasos para cada una.

1. **¿Existe?** `gh issue list --state all --search "<palabras>"`. Si hay una parecida o ya está hecha, enséñala y pregunta si se amplía.
2. **¿Se puede?** Si depende de un dato que la API de Komga no da, dilo antes de crearla.
3. **Escríbela** con las secciones de `.github/ISSUE_TEMPLATE/idea.md`: corta y con criterios comprobables. El repositorio es público: nada personal. Las dudas van a «Decisiones abiertas», con tu propuesta. No inventes detalles técnicos.
4. **Etiquetas**: `enhancement`, un `esfuerzo-*` y una `P*` (`P3` si no se sabe). Las antiguas llevan `[Fácil]`, `[Media]` o `[Compleja]` en el título; en las nuevas basta la etiqueta.
5. **Responde** con el enlace y las decisiones abiertas. Para hacerla: `/tarea <n>`.
