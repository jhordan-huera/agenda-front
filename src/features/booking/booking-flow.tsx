import { ArrowLeft } from "@/components/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPlace } from "@/features/appointments/appointment-utils";
import { useCreateBooking, usePublicWaitlist } from "@/hooks/queries/use-public-booking";
import { getMinNoticeHours, offersService } from "@/lib/availability";
import { DataError, getErrorMessage } from "@/lib/data";
import { capitalize, formatDate, formatDuration, formatLongDate, formatPrice, isPriceVisible, plural } from "@/lib/format";
import { addMinutesToTime, getDayOfWeek } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { PublicBookingInput } from "@/lib/validations/booking";
import type { BookingConfirmation, BusySlot, ISODate, PublicBusinessProfile, PublicService, ServiceMode } from "@/types";
import { BookingCalendar } from "./booking-calendar";
import { BookingDock } from "./booking-dock";
import { BookingSteps, type BookingStep } from "./booking-steps";
import { BookingSuccess } from "./booking-success";
import { BookingSummary } from "./booking-summary";
import { BusinessLocationCard } from "./business-location-card";
import { ConfirmStep } from "./confirm-step";
import { initialContact, otherPeopleOf, type ContactValues } from "./contact";
import { describeNextFreeSlot, findNextFreeSlot, type FreeSlot } from "./next-free-slot";
import { expectsPayment } from "./payment-expectation";
import { PaymentStep, type BookingReceipt } from "./payment-step";
import { ANY_PROFESSIONAL, ProfessionalStep } from "./professional-step";
import { DetailsStep } from "./details-step";
import { forgetSavedContact, saveContact } from "./saved-contact";
import { readServiceLink } from "./service-link";
import { ServiceStep } from "./service-step";
import { TimeSlots } from "./time-slots";
import { TimezoneNote } from "./timezone-note";
import { useBookingAvailability } from "./use-booking-availability";
import { useCaptcha } from "./use-captcha";
import { WaitlistForm } from "./waitlist-form";
import { readWaitlistOffer } from "./waitlist-offer";
import { WhatsAppHelp } from "./whatsapp-help";

/**
 * Errores que el paciente no arregla eligiendo otra hora: los datos no coinciden con su ficha, el
 * negocio llegó a su tope de reservas online del día, no se pudo pasar el CAPTCHA… Se muestran junto
 * al botón de reservar, con el WhatsApp del negocio.
 */
const BLOCKING_ERRORS = new Set(["forbidden", "rate_limited", "plan_limit", "unavailable"]);

/** Aviso de "se perdió la respuesta": se cierra si el reintento confirma la reserva. */
const LOST_RESPONSE_TOAST = "booking-lost-response";

/** El orden de todos los pasos, para saber si se avanza o se vuelve (el paso nuevo entra por un lado o por el otro). */
const STEP_ORDER: BookingStep[] = ["service", "professional", "datetime", "details", "confirm", "payment"];

/** Lo que espera el paso siguiente tras elegir un servicio o un profesional: se ve el check y el resaltador (spec 055). */
const ADVANCE_DELAY_MS = 400;

/** La sombra de la tarjeta, teñida del color del negocio (spec 055). */
const CARD_SHADOW =
  "shadow-[0_1px_2px_rgb(28_25_23/0.06),0_30px_60px_-30px_color-mix(in_oklch,var(--primary)_45%,transparent)]";

const STEP_COPY: Record<BookingStep, { title: string; description: string }> = {
  service: { title: "¿Qué servicio necesitas?", description: "Elige el servicio que quieres reservar." },
  professional: { title: "¿Con quién quieres atenderte?", description: "Elige un profesional o el primero disponible." },
  datetime: { title: "Elige fecha y hora", description: "Sólo se muestran los horarios disponibles." },
  details: { title: "Tus datos", description: "Los necesitamos para confirmar tu cita." },
  confirm: { title: "Confirma tu reserva", description: "Revisa que todo esté correcto antes de reservar." },
  payment: { title: "Pago por transferencia", description: "Tu cita quedó reservada. Si ya transferiste, envía el comprobante." },
};

export function BookingFlow({ slug, profile }: { slug: string; profile: PublicBusinessProfile }) {
  const { containerRef: captchaRef, getToken: getCaptchaToken } = useCaptcha(profile.captchaSiteKey);
  const createBooking = useCreateBooking(slug, getCaptchaToken);
  // «Reservar esta hora» desde el email de la lista de espera (spec 047): el servicio, el profesional, la fecha y
  // la hora ya elegidos (si el servicio sigue en la página), y los datos de quien espera.
  const [searchParams] = useSearchParams();
  const [offer] = useState(() => {
    const read = readWaitlistOffer(searchParams);
    return read && profile.services.some((candidate) => candidate.id === read.serviceId) ? read : null;
  });
  const waitlistEntry = usePublicWaitlist(offer?.token ?? null);
  // «Reservar mi control» desde el email o el WhatsApp (spec 051): el servicio, si sigue en la página, y el
  // profesional, si lo atiende. Sin la fecha ni la hora: el paciente las elige.
  const [serviceLink] = useState(() => {
    const read = offer ? null : readServiceLink(searchParams);
    const target = read && profile.services.find((candidate) => candidate.id === read.serviceId);
    if (!read || !target) return null;
    const attends = profile.professionals.some((professional) => professional.id === read.professionalId && offersService(professional, target.id));
    return { serviceId: target.id, professionalId: attends ? read.professionalId : null };
  });
  const [step, setStep] = useState<BookingStep>(offer || serviceLink ? "datetime" : "service");
  const [serviceId, setServiceId] = useState<string | null>(offer?.serviceId ?? serviceLink?.serviceId ?? null);
  /** Id del profesional, ANY_PROFESSIONAL ("el primero disponible") o null si aún no se eligió. */
  const [professionalChoice, setProfessionalChoice] = useState<string | null>(offer?.professionalId ?? serviceLink?.professionalId ?? null);
  const [requestedDate, setRequestedDate] = useState<ISODate | null>(offer?.date ?? null);
  const [requestedTime, setRequestedTime] = useState<string | null>(offer?.time ?? null);
  const [contact, setContact] = useState<ContactValues>(initialContact);
  const [pendingInput, setPendingInput] = useState<PublicBookingInput | null>(null);
  /** Por qué no se pudo reservar, si el paciente tiene que revisar sus datos o escribir al negocio. */
  const [bookingError, setBookingError] = useState<string | null>(null);
  /**
   * Reserva enviada cuya respuesta se perdió (se cortó la conexión): pudo quedar hecha. Se deja
   * confirmarla otra vez aunque su hora ya figure ocupada; la API devuelve la cita que ya existe.
   */
  const [unconfirmedInput, setUnconfirmedInput] = useState<PublicBookingInput | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  /**
   * Después de reservar con pago por transferencia (spec 056): "payment" mientras se ve el paso «Pago» y, al
   * terminarlo, cómo quedó el comprobante (lo dice la pantalla final). null: sin paso «Pago».
   */
  const [paymentStage, setPaymentStage] = useState<"payment" | BookingReceipt | null>(null);
  /**
   * Horas que este navegador ya sabe ocupadas aunque la página aún no lo refleje (la página de
   * reservas se guarda unos segundos en la CDN): la que se acaba de reservar y la que se ocupó.
   */
  const [takenSlots, setTakenSlots] = useState<BusySlot[]>([]);
  const markTaken = (slot: BusySlot) => setTakenSlots((current) => [...current, slot]);
  const effectiveProfile = useMemo(
    () => (takenSlots.length ? { ...profile, busySlots: [...profile.busySlots, ...takenSlots] } : profile),
    [profile, takenSlots],
  );

  const { business, services } = profile;
  const service = services.find((s) => s.id === serviceId);
  // Quiénes atienden el servicio y si se le pregunta al paciente con quién (el negocio puede no hacerlo).
  const eligibleFor = (target: PublicService | undefined) =>
    target ? profile.professionals.filter((professional) => offersService(professional, target.id)) : [];
  const asksProfessionalFor = (target: PublicService | undefined) =>
    business.bookingSettings.chooseProfessional !== false && eligibleFor(target).length > 1;
  const eligible = eligibleFor(service);
  const asksProfessional = asksProfessionalFor(service);
  const chosen = asksProfessional ? eligible.find((professional) => professional.id === professionalChoice) : undefined;
  // La agenda que se muestra: la elegida, la única que atiende el servicio o ninguna ("el primero disponible").
  const shownProfessional = chosen ?? (eligible.length === 1 ? eligible[0] : profile.professionals.length === 1 ? profile.professionals[0] : null);
  const agendaIds = chosen ? [chosen.id] : eligible.map((professional) => professional.id);
  const { today, lastDate, availableDates, slotCounts, date, slots, time, context } = useBookingAvailability(
    effectiveProfile,
    service,
    agendaIds,
    requestedDate,
    requestedTime,
  );
  // La próxima hora libre de cada servicio y la más próxima del negocio (spec 055), con las mismas reglas que el paso
  // «Fecha y hora» y las agendas que atienden cada servicio (la unión, como «el primero disponible»).
  const nextFree = useMemo(() => {
    const byService = new Map<string, string | null>();
    let first: FreeSlot | null = null;
    for (const candidate of services) {
      const ids = profile.professionals.filter((professional) => offersService(professional, candidate.id)).map((professional) => professional.id);
      const slot = findNextFreeSlot(context, candidate.durationMinutes, ids);
      byService.set(candidate.id, slot && describeNextFreeSlot(slot, context.now.date));
      if (slot && (!first || `${slot.date} ${slot.time}` < `${first.date} ${first.time}`)) first = slot;
    }
    return { byService, first: first && describeNextFreeSlot(first, context.now.date, true) };
  }, [services, profile.professionals, context]);
  // Si el servicio deja de estar disponible, se vuelve al primer paso; sin elegir profesional, a ese paso. Ya
  // reservada, sólo queda el paso «Pago» (spec 056).
  const currentStep: BookingStep = confirmation
    ? "payment"
    : !service
      ? "service"
      : step === "professional" && !asksProfessional
        ? "datetime"
        : asksProfessional && !professionalChoice && step !== "service"
          ? "professional"
          : step;
  // Mientras se reserva, o para reintentar tras perder la respuesta, se sigue mostrando la hora
  // enviada aunque al recargar la disponibilidad ya figure ocupada (por esta misma reserva).
  const holdsPendingTime =
    currentStep === "confirm" && pendingInput !== null && (createBooking.isPending || unconfirmedInput === pendingInput);
  const shownTime = time ?? (holdsPendingTime ? pendingInput.startTime : null);

  // El paso nuevo entra desde la derecha al avanzar y desde la izquierda al volver; el primero, sin moverse (ya sube
  // la tarjeta entera).
  const [stepMotion, setStepMotion] = useState({ step: currentStep, className: "" });
  if (stepMotion.step !== currentStep) {
    const forward = STEP_ORDER.indexOf(currentStep) > STEP_ORDER.indexOf(stepMotion.step);
    setStepMotion({ step: currentStep, className: forward ? "booking-step-in" : "booking-step-back" });
  }

  // Al elegir un servicio o un profesional, el paso siguiente llega a los 400 ms (al instante con menos movimiento).
  // Tocar otra opción o salir cancela el que estaba pendiente.
  const advanceTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);
  const goTo = (next: BookingStep, delayed = false) => {
    window.clearTimeout(advanceTimer.current);
    if (!delayed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStep(next);
    else advanceTimer.current = window.setTimeout(() => setStep(next), ADVANCE_DELAY_MS);
  };

  // «Reservar esta hora» (spec 047): con la hora libre, directo a los datos; si ya se tomó, el paso de la fecha y la
  // hora lo dice y muestra las otras horas. Se decide una sola vez, al pintar por primera vez con el servicio.
  const [offerPending, setOfferPending] = useState(offer !== null);
  const [offerTaken, setOfferTaken] = useState(false);
  if (offerPending && offer && service) {
    setOfferPending(false);
    if (date === offer.date && time === offer.time) setStep("details");
    else setOfferTaken(true);
  }
  // Los datos de quien espera, en los campos vacíos (la cédula la escribe al reservar). Una espera cerrada ya no los trae.
  const waitlistData = waitlistEntry.data;
  const [prefilled, setPrefilled] = useState(false);
  if (!prefilled && waitlistData && !waitlistData.closed) {
    setPrefilled(true);
    setContact((current) => ({
      ...current,
      name: current.name || waitlistData.name,
      email: current.email || (waitlistData.email ?? ""),
      phone: current.phone || waitlistData.phone,
    }));
  }

  // Al cambiar de paso, se sube al inicio del paso nuevo si quedó por encima de la pantalla (en el
  // móvil, los botones para avanzar quedan abajo).
  const stepRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(currentStep);
  useEffect(() => {
    if (shownStep.current === currentStep) return;
    shownStep.current = currentStep;
    const element = stepRef.current;
    if (!element || element.getBoundingClientRect().top >= 0) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [currentStep]);

  // Dónde será la cita: la única modalidad del servicio o, al confirmar, la que eligió el cliente.
  const place: ServiceMode | null = !service
    ? null
    : (currentStep === "confirm" || currentStep === "payment") && pendingInput
      ? getPlace(pendingInput)
      : service.modes.length === 1
        ? service.modes[0]
        : null;
  // El local sólo interesa si el cliente va a ir: no en citas a domicilio o virtuales, ni si nada se atiende en el local.
  const showLocation = (place === null || place === "business") && services.some((s) => s.modes.includes("business"));

  // «Profesional» se suma con un servicio de varias agendas. Antes de elegir, si algún servicio lo pregunta: así los
  // círculos no cambian de 4 a 5 al tocar el primero (spec 055).
  const baseSteps: BookingStep[] = (service ? asksProfessional : services.some(asksProfessionalFor))
    ? ["service", "professional", "datetime", "details", "confirm"]
    : ["service", "datetime", "details", "confirm"];
  // «Pago» al final si la cita se pagará por transferencia (spec 056), desde el inicio para que los círculos no cambien
  // de número al confirmar: con la agenda elegida o las que hacen el servicio; sin servicio, si alguno se paga así. Ya
  // reservada, manda la respuesta.
  const paysByTransfer = confirmation
    ? Boolean(confirmation.payment)
    : service
      ? expectsPayment(service, chosen ? [chosen] : eligible, place)
      : services.some((candidate) => expectsPayment(candidate, eligibleFor(candidate), null));
  const steps: BookingStep[] = paysByTransfer ? [...baseSteps, "payment"] : baseSteps;

  const reset = () => {
    setConfirmation(null);
    setPaymentStage(null);
    setServiceId(null);
    setProfessionalChoice(null);
    setRequestedDate(null);
    setRequestedTime(null);
    setPendingInput(null);
    setUnconfirmedInput(null);
    setBookingError(null);
    setStep("service");
  };

  const submit = async (input: PublicBookingInput) => {
    setBookingError(null);
    try {
      const booked = await createBooking.mutateAsync({ ...input, professionalId: chosen?.id ?? null });
      markTaken({ date: booked.date, startTime: booked.startTime, endTime: booked.endTime, professionalId: booked.professionalId });
      // Sus datos quedan en este navegador para la próxima vez (sólo si lo pidió).
      if (contact.remember) saveContact(input);
      else forgetSavedContact();
      setContact((current) => ({ ...current, fromSaved: current.remember }));
      // Si antes se perdió la respuesta, el aviso ya no hace falta: aquí está la confirmación.
      toast.dismiss(LOST_RESPONSE_TOAST);
      setConfirmation(booked);
      // Con pago por transferencia, primero el paso «Pago» (spec 056); si no, la pantalla final.
      setPaymentStage(booked.payment ? "payment" : null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      const lostResponse = error instanceof DataError && error.code === "network";
      setUnconfirmedInput(lostResponse ? input : null);
      if (lostResponse) {
        // La reserva pudo llegar aunque no llegara la respuesta: al reintentar, si ya quedó hecha,
        // la API devuelve esa misma cita (no la duplica) y se muestra como reservada.
        toast.error("No pudimos confirmar tu reserva", {
          id: LOST_RESPONSE_TOAST,
          description: "Revisa tu conexión y vuelve a pulsar «Confirmar reserva». Si ya quedó hecha, verás la confirmación.",
          duration: 15_000,
        });
      } else if (error instanceof DataError && error.code === "conflict" && service) {
        // Alguien la reservó antes: se oculta al momento (en las agendas que se ofrecían) para no volver a elegirla.
        for (const professionalId of agendaIds) {
          markTaken({
            date: input.date,
            startTime: input.startTime,
            endTime: addMinutesToTime(input.startTime, service.durationMinutes),
            professionalId,
          });
        }
        toast.error(getErrorMessage(error));
        setRequestedTime(null);
        setStep("datetime");
      } else if (error instanceof DataError && error.code === "daily_limit") {
        // Ya tiene el máximo de citas ese día: puede elegir otro día.
        toast.error(getErrorMessage(error), { duration: 10_000 });
        setRequestedTime(null);
        setStep("datetime");
      } else if (error instanceof DataError && BLOCKING_ERRORS.has(error.code)) {
        setBookingError(getErrorMessage(error));
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  };

  if (confirmation && paymentStage !== "payment") {
    return (
      <BookingSuccess
        confirmation={confirmation}
        business={business}
        clientName={contact.name}
        otherNames={pendingInput?.extraPatients.map((person) => person.name) ?? []}
        receipt={paymentStage}
        onShowPayment={() => setPaymentStage("payment")}
        onBookAnother={reset}
      />
    );
  }
  // En el paso «Pago», «Tu reserva» muestra la cita reservada: la agenda que quedó (también con «el primero
  // disponible»), su día y su hora.
  const bookedProfessional = confirmation
    ? (profile.professionals.find((professional) => professional.id === confirmation.professionalId) ?? shownProfessional)
    : shownProfessional;

  // La barra del celular (spec 055): en Servicio y Profesional con algo elegido, y en Fecha y hora.
  const dock: { title: string; detail: string | null; actionLabel: string; disabled?: boolean; target: BookingStep } | null = !service
    ? null
    : currentStep === "service"
      ? {
          title: service.name,
          detail: isPriceVisible(service) ? formatPrice(service.price, business.currency) : formatDuration(service.durationMinutes),
          actionLabel: asksProfessional ? "Continuar" : "Elegir hora",
          target: asksProfessional ? "professional" : "datetime",
        }
      : currentStep === "professional" && professionalChoice
        ? {
            title: service.name,
            detail: professionalChoice === ANY_PROFESSIONAL ? "El primero disponible" : (chosen?.displayName ?? null),
            actionLabel: "Elegir hora",
            target: "datetime",
          }
        : currentStep === "datetime"
          ? {
              title: service.name,
              detail: date && time ? `${capitalize(formatDate(date, "EEEE d"))}, ${time}` : "Elige una hora",
              actionLabel: "Continuar",
              disabled: !date || !time,
              target: "details",
            }
          : null;

  const minNotice = getMinNoticeHours(business.bookingSettings);
  const copy =
    currentStep === "datetime"
      ? {
          ...STEP_COPY.datetime,
          description:
            minNotice > 0
              ? `Sólo se muestran los horarios disponibles. Reserva con al menos ${plural(minNotice, "hora", "horas")} de anticipación.`
              : "Sólo se muestran los horarios disponibles.",
        }
      : currentStep === "details" && service && otherPeopleOf(service) > 0
        ? {
            title: "Los datos de cada persona",
            description: `La sesión es para ${otherPeopleOf(service) + 1} personas: cada una recibe sus avisos.`,
          }
        : STEP_COPY[currentStep];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div ref={stepRef} className={cn("booking-rise min-w-0 scroll-mt-4 rounded-3xl bg-background p-5 sm:p-8", CARD_SHADOW)}>
        <nav aria-label="Pasos de la reserva" className="mb-7 sm:mb-8">
          <BookingSteps steps={steps} current={currentStep} locked={Boolean(confirmation)} onStepClick={(target) => goTo(target)} />
        </nav>
        <section key={currentStep} className={cn("space-y-6", stepMotion.className)} aria-labelledby="booking-step-title">
          <div className="space-y-1">
            <h2 id="booking-step-title" className="text-2xl font-extrabold tracking-[-0.02em]">
              {copy.title}
            </h2>
            <p className="text-muted-foreground">{copy.description}</p>
          </div>

          {currentStep === "service" && (
            <ServiceStep
              services={services}
              currency={business.currency}
              selectedId={serviceId}
              nextFree={nextFree.byService}
              onSelect={(selected) => {
                setServiceId(selected.id);
                // Si el profesional elegido no atiende el nuevo servicio, se vuelve a preguntar.
                if (!eligibleFor(selected).some((professional) => professional.id === professionalChoice)) {
                  setProfessionalChoice(null);
                }
                setRequestedDate(null);
                setRequestedTime(null);
                goTo(asksProfessionalFor(selected) ? "professional" : "datetime", true);
              }}
            />
          )}

          {currentStep === "professional" && service && (
            <>
              <ProfessionalStep
                professionals={eligible}
                selectedId={professionalChoice}
                onSelect={(choice) => {
                  setProfessionalChoice(choice);
                  setRequestedDate(null);
                  setRequestedTime(null);
                  goTo("datetime", true);
                }}
              />
              <Button variant="ghost" onClick={() => goTo("service")}>
                <ArrowLeft /> Cambiar servicio
              </Button>
            </>
          )}

          {currentStep === "datetime" && service && (
            <>
              {offerTaken && (
                <p role="status" className="rounded-xl bg-accent p-3 text-sm font-medium text-ink">
                  Esa hora ya se tomó: la reservó otra persona de la lista de espera. Elige otra de las horas libres.
                </p>
              )}
              {availableDates.size === 0 ? (
                <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
                  No hay horarios disponibles en los próximos {business.bookingSettings.maxAdvanceDays} días. Prueba con
                  otro servicio o vuelve más tarde.
                </p>
              ) : (
                // El mes a la izquierda y las horas del día a la derecha (debajo en el celular), pedido del dueño
                // del 2026-12-03.
                <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,19rem)_1fr]">
                  <BookingCalendar
                    key={service.id}
                    today={today}
                    lastDate={lastDate}
                    slotCounts={slotCounts}
                    selected={date}
                    onSelect={(day) => {
                      setRequestedDate(day);
                      setRequestedTime(null);
                    }}
                  />
                  <div className="min-w-0">
                    {date && <p className="mb-3 font-semibold">{capitalize(formatLongDate(date))}</p>}
                    <TimezoneNote timezone={business.timezone} date={date} className="mb-3" />
                    <TimeSlots
                      key={date ?? "sin-dia"}
                      slots={slots}
                      selected={time}
                      onSelect={(slot) => {
                        // La hora se guarda con su día: si ese día se queda sin huecos, la hora deja de
                        // valer en vez de pasar a otro día sin avisar.
                        setRequestedDate(date);
                        setRequestedTime(slot);
                      }}
                    />
                  </div>
                </div>
              )}
              {business.bookingSettings.waitlist && (
                <WaitlistForm
                  key={`${service.id}:${professionalChoice ?? ""}`}
                  slug={slug}
                  captchaSiteKey={profile.captchaSiteKey}
                  service={service}
                  professionals={eligible}
                  askProfessional={asksProfessional}
                  defaultProfessionalId={chosen?.id ?? null}
                  defaultDay={date ? getDayOfWeek(date) : null}
                  today={today}
                  maxAdvanceDays={business.bookingSettings.maxAdvanceDays}
                  contact={contact}
                />
              )}
              <div className="flex justify-between gap-3 border-t pt-4">
                <Button variant="ghost" onClick={() => setStep(asksProfessional ? "professional" : "service")}>
                  <ArrowLeft /> {asksProfessional ? "Cambiar profesional" : "Cambiar servicio"}
                </Button>
                {/* En el celular, «Continuar» está en la barra de abajo. */}
                <Button size="lg" className="max-lg:hidden" disabled={!date || !time} onClick={() => setStep("details")}>
                  Continuar
                </Button>
              </div>
            </>
          )}

          {currentStep === "payment" && confirmation?.payment && (
            <PaymentStep
              confirmation={confirmation}
              payment={confirmation.payment}
              business={business}
              clientName={contact.name}
              onFinish={(receipt) => {
                setPaymentStage(receipt);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {currentStep === "confirm" && service && pendingInput && shownTime && (
            <ConfirmStep
              captchaRef={captchaRef}
              business={business}
              professional={shownProfessional}
              service={service}
              input={pendingInput}
              error={bookingError}
              submitting={createBooking.isPending}
              onConfirm={() => submit(pendingInput)}
              onEdit={() => {
                setBookingError(null);
                setStep("details");
              }}
            />
          )}

          {currentStep === "details" && service && date && time && (
            <>
              <DetailsStep
                selection={{ serviceId: service.id, date, startTime: time }}
                service={service}
                business={business}
                contact={contact}
                onContactChange={setContact}
                whatsappFrom={profile.whatsapp?.from ?? null}
                onContinue={(input) => {
                  setPendingInput(input);
                  setBookingError(null);
                  setStep("confirm");
                }}
              />
              <Button variant="ghost" onClick={() => setStep("datetime")}>
                <ArrowLeft /> Cambiar fecha u hora
              </Button>
            </>
          )}
          {(currentStep === "details" || currentStep === "confirm") && !shownTime && (
            <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm">
              <p className="text-muted-foreground">La hora elegida ya no está disponible.</p>
              <Button variant="outline" className="mt-3" onClick={() => setStep("datetime")}>
                Elegir otra hora
              </Button>
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-6">
        <BookingSummary
          business={business}
          professional={bookedProfessional}
          service={service}
          date={confirmation?.date ?? date}
          time={confirmation?.startTime ?? shownTime}
          place={place}
          nextFree={nextFree.first}
        />
        {showLocation && <BusinessLocationCard business={business} />}
        <WhatsAppHelp business={business} />
      </aside>

      {dock && (
        <BookingDock
          title={dock.title}
          detail={dock.detail}
          actionLabel={dock.actionLabel}
          disabled={dock.disabled}
          onAction={() => goTo(dock.target)}
        />
      )}
    </div>
  );
}
