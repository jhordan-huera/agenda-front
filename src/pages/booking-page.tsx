import { CalendarX2, SearchX } from "@/components/icons";
import { Link, useParams, useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Logo } from "@/components/shared/logo";
import { MadeWithAgenda360 } from "@/components/shared/made-with";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandThemeProvider } from "@/features/branding/brand-theme-provider";
import { BookingFlow } from "@/features/booking/booking-flow";
import { BookingHeader } from "@/features/booking/booking-header";
import "@/features/booking/booking.css";
import { SocialLinks } from "@/features/loyalty/social-links";
import { SeasonSnow } from "@/features/seasonal";
import { usePublicProfile } from "@/hooks/queries/use-public-booking";

/** Página pública de reservas: /book/:username (sin sesión ni panel). */
export default function BookingPage() {
  const { username = "" } = useParams<{ username: string }>();
  // Desde «Reservar esta hora» (spec 047), los horarios al día: la hora se acaba de liberar.
  const [searchParams] = useSearchParams();
  const profileQuery = usePublicProfile(username, searchParams.has("espera"));

  if (profileQuery.isPending) {
    // Con la forma de la página (spec 055): la franja, en gris, y la tarjeta y «Tu reserva» montadas encima. Al
    // llegar los datos cambian los colores, no el sitio de las cosas. `data-page-loader`: al abrir el enlace, la
    // puerta de la pantalla de carga (src/app/boot-screen.ts) se abre sobre la reserva ya cargada, no sobre esto.
    return (
      <div className="min-h-screen bg-muted dark:bg-canvas" role="status" aria-label="Cargando" data-page-loader>
        <div className="bg-foreground/[0.07]">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 pt-8 pb-28 sm:flex-row sm:gap-6 sm:pt-12 sm:pb-36">
            <Skeleton className="size-16 rounded-2xl sm:size-24" />
            <div className="space-y-3">
              <Skeleton className="h-9 w-56 sm:h-11 sm:w-96" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-5 w-72 max-w-full" />
            </div>
          </div>
        </div>
        <div className="mx-auto -mt-20 grid max-w-5xl grid-cols-1 gap-6 px-4 sm:-mt-24 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="h-[28rem] rounded-3xl bg-background" />
          <div className="hidden h-60 rounded-3xl bg-background lg:block" />
        </div>
      </div>
    );
  }

  // Si falla una recarga en segundo plano, se sigue mostrando la página (y la cita recién reservada,
  // con los datos para pagar): el error sólo se muestra si no hay nada que enseñar.
  if (profileQuery.isError && profileQuery.data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <ErrorState className="w-full max-w-md" onRetry={() => profileQuery.refetch()} />
      </div>
    );
  }

  const profile = profileQuery.data;
  if (!profile) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
          <PageTitle title="Página no encontrada" />
          <Logo />
          <EmptyState
            icon={SearchX}
            className="w-full max-w-md"
            title="No encontramos esta página de reservas"
            description="Revisa que el enlace sea correcto o contacta con el profesional."
            action={
              <Button asChild variant="outline">
                <Link to="/">Ir al inicio</Link>
              </Button>
            }
          />
        </div>
        {/* También en la de un negocio suspendido o que no existe (la API no los distingue). */}
        <MadeWithAgenda360 />
      </div>
    );
  }

  // La página de reservas lleva los colores del negocio.
  return (
    <BrandThemeProvider colors={profile.business.brandColors}>
      {/* En el oscuro, el fondo es el lienzo: así las tarjetas quedan más claras que él, como en el claro (spec 019). */}
      <div className="booking-page flex min-h-screen flex-col bg-muted dark:bg-canvas">
        <PageTitle title={`Reservar con ${profile.business.name}`} />
        <BookingHeader business={profile.business} professionals={profile.professionals} />
        {/* La tarjeta y «Tu reserva» suben sobre el borde de la franja (spec 055); z-10 las deja delante de la nieve. */}
        <main className="relative z-10 mx-auto -mt-20 w-full max-w-5xl flex-1 px-4 pb-6 sm:-mt-24 sm:pb-8">
          {profile.services.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              className="rounded-3xl border-solid"
              title="Este negocio aún no tiene servicios disponibles"
              description="Vuelve a intentarlo más tarde."
            />
          ) : (
            <BookingFlow slug={username} profile={profile} />
          )}
        </main>
        {/* Las redes del negocio (spec 052): sólo las que puso; sin ninguna, nada. */}
        <SocialLinks links={profile.business.socialLinks} businessName={profile.business.name} className="px-4 pt-2" />
        {/* «Hecho con Agenda360» (spec 022): en todos los pasos y en «¡Cita reservada!». */}
        <MadeWithAgenda360 slug={username}>
          {" · "}
          <a href="/privacidad" target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">
            Privacidad
          </a>
        </MadeWithAgenda360>
        {/* La nieve de fin de año, en todos los pasos y en «¡Cita reservada!»: tranquila, detrás de la tarjeta. */}
        <SeasonSnow calm />
      </div>
    </BrandThemeProvider>
  );
}
