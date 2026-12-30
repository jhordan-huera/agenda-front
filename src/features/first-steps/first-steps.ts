import type { FirstStep, FirstSteps } from "@/types";

/** Los textos de «Primeros pasos» (spec 082): los del negocio y cómo se llaman en /admin. */
export const FIRST_STEP_TEXT: Record<FirstStep, { title: string; hint: string; admin: string }> = {
  logo: { title: "Pon tu logo", hint: "Sale en tu página de reservas y en los emails a tus pacientes.", admin: "Logo" },
  services: { title: "Ponle precio a un servicio", hint: "Tus pacientes ven qué ofreces y cuánto cuesta.", admin: "Servicio con precio" },
  link: { title: "Comparte tu enlace", hint: "Mándalo por WhatsApp: tus pacientes reservan solos.", admin: "Enlace compartido" },
  appointment: { title: "Agenda tu primera cita", hint: "Puede ser una que ya tengas. Agenda360 le avisa al paciente.", admin: "Primera cita" },
};

export const stepsDone = (steps: FirstSteps["steps"]) => steps.filter((step) => step.done).length;

/** El mensaje para un negocio que no ha empezado: lo revisa y lo envía el super admin desde su WhatsApp. */
export function stalledMessage(firstName: string, businessName: string): string {
  return `Hola${firstName && ` ${firstName}`}, ¿cómo estás? Te escribo de Agenda360. Vi que creaste la agenda de ${businessName} y todavía no tiene citas. ¿Te ayudo a dejarla lista? Es rápido: ponemos tus servicios y tu horario, y te queda el enlace para que tus pacientes reserven solos.`;
}
