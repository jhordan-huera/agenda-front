# Plan: el panel de los profesionales

**Spec**: [spec.md](./spec.md) · **Rama**: `dev` · **Fecha**: 2026-12-30

## Constitución

- **III:** cambian dos decisiones, pedidas por el dueño: el orden de Inicio y la lista también en el celular. Se añaden. ✓
- **VII:** los colores salen de los tokens del negocio; se mide de 280 a 2560 px, en claro y en oscuro. ✓
- **VI:** sin peticiones nuevas, salvo que la vista Día del celular pide las citas de la semana en vez de las del día. ✓

## Piezas comunes

- `hooks/use-view-preference.ts` y `components/shared/view-toggle.tsx`: salen de /admin, con la vista inicial de cada página.
- `components/layout/bottom-bar.tsx` y `quick-create.tsx` (se descarga al primer toque de «+»). `app-shell.tsx` la recibe: con ella, la barra de
  arriba no lleva el botón del menú.

## Pantallas

- **Inicio:** `dashboard-page.tsx`, `next-up.tsx`, `todo-card.tsx` (antes `today-card.tsx`), `pending-sheet.tsx` (antes `pending-bookings.tsx`),
  `first-steps-card.tsx`. Se borra `day-ribbon.tsx`.
- **Agenda:** `week-strip.tsx`, `calendar-filters.tsx`, `agenda-list-view.tsx`.
- **Clientes:** `client-cards.tsx`, `clients-list.tsx` (antes `clients-table.tsx`), el orden en `client-order.ts`.
- **Ficha:** `client-detail-page.tsx`, `next-visit-card.tsx`, `pending-payments-card.tsx`.
- **Servicios y Profesionales:** sus tarjetas y sus filas.
- **Horarios:** `weekly-schedule-editor.tsx`.

## Pruebas

- `check:panel` (nuevo): el orden de los clientes, el resumen de un horario y a qué cita nueva lleva «+».
- Todas las `check:*`, tipos, lint y compilación.
- Recorrido en local de 280 a 2560 px, con nombres largos, un negocio vacío y los tres roles; comparar cada pantalla con la maqueta.
