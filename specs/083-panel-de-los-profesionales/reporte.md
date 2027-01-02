# Reporte: el panel de los profesionales

**Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-30 · **Estado**: Terminada y publicada (2026-12-30, PR front #136)

**Repos**: sólo agenda-front; en agenda-backend, la constitución 1.85.0. Sin migración ni cambios en la API.

## Qué se entregó

- **Barra de abajo** (menos de 1024 px): Inicio, Agenda, «+», Clientes y Más. «+» abre la cita nueva con el día, el profesional o el cliente que
  se está viendo.
- **Inicio** en una vista, con la lista «Por confirmar» y los primeros pasos en una línea cuando falta uno.
- **Agenda del celular:** la semana con sus citas, los filtros en un botón, tarjetas cortas con la hora actual y «Por horas» como opción.
- **Tarjetas o lista** en Clientes, Servicios y Profesionales; Clientes, además, con su orden.
- **Ficha del cliente:** la próxima cita primero, 3 sesiones por cobrar y las citas en su pestaña.
- **Horarios:** la semana en siete líneas.

## Cómo se comprobó

- `check:panel` (nueva), todas las `check:*`, tipos, lint y compilación.
- 330 medidas en local: 30 páginas y vistas en 11 anchos (280 a 2560 px), con propietario, profesional, recepción, una cuenta de una sola agenda y
  un negocio vacío; ninguna se sale ni corta textos. Nombres largos y modo oscuro.
- Con clics: «+» en cada pantalla, los filtros, las listas y su memoria, confirmar desde la lista, copiar y guardar un horario, y un día con error.
- En 390 × 844, la Agenda del día muestra 5 citas sin bajar (antes, 2).

## Cambios respecto a la maqueta

- Las listas empiezan en tarjetas (pedido del dueño), también en Servicios y Profesionales.
- La ficha lleva cuatro cifras: se sumó «Total gastado», que ya estaba.
- Inicio conserva «Ingresos del mes», «Clientes activos» y el enlace de reservas, debajo de lo del día.
- La franja «Tu día» se quitó de Inicio. El día por horas está en la Agenda.

## Cómo publicarla

PR `dev` → `main` de agenda-front. No depende del backend.
