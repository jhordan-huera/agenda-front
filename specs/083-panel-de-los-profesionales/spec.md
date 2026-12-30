# Especificación: el panel de los profesionales

**Carpeta**: `agenda-front/specs/083-panel-de-los-profesionales` (rama de trabajo: `dev`) · **Creada**: 2026-12-30

**Estado**: Aprobada por el dueño del producto (2026-12-30: «has las 3 partes ojo predeterminado que salga como tarjetas pero le damos la opcion de ver como lista»); publicada (2026-12-30, PR front #136)

**Repos**: sólo agenda-front. Sin migración ni cambios en la API.

**Cambia**: el orden de Inicio (spec 082) y que en el celular las listas del panel sean siempre tarjetas (2026-12-29).

## Pedido

El dueño pidió mejorar la interfaz para los profesionales. Vio una maqueta con seis pantallas del celular y dos del computador, y la aprobó con
un cambio: las listas salen como tarjetas y cada persona puede verlas como lista.

**De dónde sale:** en el celular hay que bajar mucho para llegar a lo importante. En la Agenda, la primera cita empieza a 580 px; en Inicio, los
primeros pasos ocupan una pantalla aunque falte uno; en la ficha salen seguidas todas las sesiones por cobrar.

## Escenarios *(obligatorio)*

### Historia 1 - Moverse en el celular (Prioridad: P1)

1. **Entonces** abajo hay una barra fija con Inicio, Agenda, «+», Clientes y Más. «Más» abre el menú completo.
2. **Cuando** toca «+», **entonces** se abre la cita nueva sin salir de la pantalla: desde la Agenda, con el día y el profesional que está viendo;
   desde la ficha de un cliente, con ese cliente.
3. **Entonces** la barra no tapa el final de la página, no sale al imprimir y se esconde mientras se escribe.

### Historia 2 - Inicio en una vista (Prioridad: P1)

1. **Entonces** lo primero es la siguiente cita. Después van lo que queda de hoy, qué atender primero, la semana, las cifras del mes y el enlace.
2. **Dado** que falta un solo primer paso, **entonces** ocupa una línea.
3. **Cuando** toca «citas por confirmar» y hay varias, **entonces** se abre la lista con «Confirmar» en cada una.
4. **Entonces** la franja «Tu día» ya no sale: repetía las mismas citas. El día por horas está en la Agenda.

### Historia 3 - La Agenda en el celular (Prioridad: P1)

1. **Entonces** en la vista Día se ve la semana arriba, con cuántas citas tiene cada día; tocar un día lo abre.
2. **Entonces** el profesional, las canceladas y «sólo sin comprobante» están en un botón de filtros, que dice cuántos hay puestos.
3. **Entonces** el día sale en tarjetas cortas, con una línea en la hora actual. Se puede cambiar a «Por horas», para mover citas arrastrándolas.
4. **Entonces** bloquear horario, la lista de espera, los controles y «Por cerrar» están en el botón «Más acciones», con sus números.

### Historia 4 - Tarjetas o lista (Prioridad: P1)

1. **Entonces** Clientes, Servicios y Profesionales salen en tarjetas, y un botón los pasa a lista, también en el celular.
2. **Entonces** cada navegador recuerda lo elegido, por separado en cada página.
3. **Entonces** las tarjetas son más cortas: no repiten lo que es igual en todas.
4. **Entonces** Clientes se ordena por próxima cita, por nombre o por lo que deben. Al empezar, por próxima cita.

### Historia 5 - La ficha del cliente (Prioridad: P2)

1. **Entonces** lo primero es su próxima cita, y WhatsApp está arriba, junto a «Nueva cita».
2. **Entonces** «Por cobrar» muestra 3 sesiones y «Ver las N»; marcar todas y recordar por WhatsApp siguen ahí.
3. **Entonces** las citas van en su pestaña: las próximas y las últimas 10, con «Ver todas».

### Historia 6 - Horarios de un vistazo (Prioridad: P2)

1. **Entonces** cada día ocupa una línea con sus horas; al tocarlo se abre para cambiarlo.
2. **Entonces** «Copiar a los demás días» sigue en cada día. Un día con error se abre solo.

## Casos límite

- Nombres muy largos: enteros, en varias líneas.
- Un negocio sin citas, sin clientes o con un solo profesional: sin huecos ni controles que no sirven.
- El rol Profesional y recepción ven lo mismo que hoy: los permisos no cambian.
- `prefers-reduced-motion`, el modo oscuro y los colores de cada negocio.

## Criterios de éxito

- De 280 a 2560 px y a 1222 × 865, nada se sale ni se corta.
- En un celular de 390 × 844, la Agenda del día muestra al menos 5 citas sin bajar.
- Ninguna función desaparece: lo que no está a la vista está a un toque.
