import { isPaymentConfirmed } from "@/lib/constants/payment";
import { TO_CLOSE_PARAM } from "@/lib/constants/notices";
import { capitalize, formatCurrency, formatShortDate, plural } from "@/lib/format";
import { addDaysISO, isPast, type ZonedNow } from "@/lib/time";
import type { Appointment, PendingPaymentsSummary } from "@/types";

/** Lo que pide atención en la tarjeta «Hoy» (spec 082). Sin React, para comprobarlo con `npm run check:today`. */
export interface TodayTodo {
  key: "close" | "receipts" | "pending" | "missing" | "payments";
  title: string;
  /** De quién es, o qué hacer. */
  detail: string;
  /** Abre esta cita (la primera que toca)… */
  appointment?: Appointment;
  /** …o lleva a esta página, con su filtro. */
  to?: string;
  state?: { filter: string };
}

interface TodoInput {
  /** Las del mes o la semana en curso, en adelante. */
  appointments: Appointment[];
  now: ZonedNow;
  /** Las de hoy que ya terminaron y siguen sin cerrar (las de días anteriores tienen su propia franja). */
  toCloseToday: number;
  isMissingReceipt: (appointment: Appointment) => boolean;
  payments: PendingPaymentsSummary | undefined;
  currency: string | undefined;
  clientName: (appointment: Appointment) => string;
}

const byStart = (a: Appointment, b: Appointment) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);

/** Lo más urgente primero. Las citas que ya se cancelaron o a las que no asistieron no cuentan. */
export function todayTodo({ appointments, now, toCloseToday, isMissingReceipt, payments, currency, clientName }: TodoInput): TodayTodo[] {
  const items: TodayTodo[] = [];
  const tomorrow = addDaysISO(now.date, 1);
  const when = ({ date, startTime }: Appointment) => `${date === now.date ? "hoy" : date === tomorrow ? "mañana" : formatShortDate(date)} a las ${startTime}`;
  const add = (key: TodayTodo["key"], found: Appointment[], one: string, many: string) => {
    if (found.length === 0) return;
    const [first] = found;
    items.push({
      key,
      title: `${found.length} ${found.length === 1 ? one : many}`,
      detail: found.length === 1 ? `${clientName(first)}, ${when(first)}` : `Primero, ${clientName(first)}: ${when(first)}`,
      appointment: first,
    });
  };

  if (toCloseToday > 0) {
    items.push({ key: "close", title: plural(toCloseToday, "cita de hoy por cerrar", "citas de hoy por cerrar"), detail: "Marca si asistió o no", to: `?${TO_CLOSE_PARAM}=1` });
  }
  const sorted = [...appointments].sort(byStart);
  add(
    "receipts",
    sorted.filter((a) => a.receiptAt && !isPaymentConfirmed(a) && a.status !== "cancelled" && a.status !== "no_show"),
    "comprobante por revisar",
    "comprobantes por revisar",
  );
  add(
    "pending",
    sorted.filter((a) => a.status === "pending" && !isPast(a.date, a.startTime, now)),
    "cita por confirmar",
    "citas por confirmar",
  );
  add(
    "missing",
    sorted.filter((a) => (a.date === now.date || a.date === tomorrow) && isMissingReceipt(a)),
    "cita cercana sin comprobante",
    "citas cercanas sin comprobante",
  );
  if (payments && payments.amount > 0) {
    items.push({
      key: "payments",
      title: `${formatCurrency(payments.amount, currency)} por cobrar`,
      detail: capitalize(`de ${plural(payments.clients, "paciente", "pacientes")}, ${plural(payments.sessions, "sesión", "sesiones")}`),
      to: "/dashboard/clients",
      state: { filter: "pending" },
    });
  }
  return items;
}
