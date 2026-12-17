import { ArrowLeft } from "@/components/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/shared/logo";
import { PageTitle } from "@/components/shared/page-title";
import { SupportContact } from "@/components/shared/support-contact";
import { usePlatformSettings } from "@/hooks/queries/use-admin";
import { APP_NAME, DEFAULT_SUPPORT_EMAIL } from "@/lib/constants/app";

const LAST_UPDATED = "9 de diciembre de 2026";

/**
 * Política de privacidad (Ley Orgánica de Protección de Datos Personales del Ecuador, LOPDP).
 * Pública: la enlazan la web, el inicio de sesión, el registro y la página de reservas. Sólo promete
 * lo que existe (spec 015): lo que falta (avisar de los cambios desde la app) no. La descarga de los
 * datos desde el panel existe desde la spec 028; la cuenta del paciente para la tarjeta de fidelización, desde la
 * spec 052 (punto 7); los avisos al profesional por Telegram y su agenda en el calendario del celular, desde la spec
 * 062 (puntos 3, 8 y 9), y el soporte por Telegram, desde la spec 063 (punto 8).
 */
export default function PrivacyPage() {
  const settings = usePlatformSettings();
  const contact = (
    <SupportContact
      email={settings.data?.supportEmail ?? DEFAULT_SUPPORT_EMAIL}
      phone={settings.data?.supportPhone}
      message={`Hola, tengo una consulta sobre mis datos personales en ${APP_NAME}.`}
    />
  );

  return (
    <div className="min-h-screen bg-muted/30 dark:bg-canvas">
      <PageTitle title="Política de privacidad" />
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" aria-label={`Ir al inicio de ${APP_NAME}`}>
            <Logo />
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden /> Inicio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <article className="space-y-8 rounded-2xl border bg-background p-6 text-sm leading-relaxed sm:p-10">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Política de privacidad</h1>
            <p className="text-muted-foreground">Última actualización: {LAST_UPDATED}</p>
            <p>
              En {APP_NAME} cuidamos los datos de los profesionales que usan la plataforma y de las personas que reservan
              con ellos. Aquí explicamos, sin letra pequeña, qué datos tratamos, para qué, con quién los compartimos, cuánto
              tiempo los guardamos y cómo puedes ejercer tus derechos, según la Ley Orgánica de Protección de Datos
              Personales del Ecuador (LOPDP).
            </p>
          </div>

          <Section title="1. Quiénes somos y cómo contactarnos">
            <p>
              {APP_NAME} es una plataforma de agenda y reservas en línea para profesionales y negocios. Para cualquier
              consulta sobre tus datos escríbenos a {contact}.
            </p>
          </Section>

          <Section title="2. Quién decide sobre tus datos">
            <ul>
              <li>
                <strong>Si tienes una cuenta en {APP_NAME}</strong> (eres profesional o parte de su equipo), {APP_NAME} es el
                responsable de los datos de tu cuenta.
              </li>
              <li>
                <strong>Si reservas una cita o eres cliente o paciente de un negocio</strong>, ese negocio es el responsable
                de tus datos: decide qué registra y para qué. {APP_NAME} los trata por cuenta del negocio (encargado del
                tratamiento) y sólo para prestarle el servicio. Para ejercer tus derechos, dirígete primero al negocio; si nos
                escribes a nosotros, se lo trasladaremos.
              </li>
              <li>
                <strong>Si creas la cuenta de tu tarjeta de fidelización</strong>, {APP_NAME} es el responsable de los datos de
                esa cuenta. Tus sellos y tus premios son del negocio, como tu ficha (ver punto 7).
              </li>
            </ul>
          </Section>

          <Section title="3. Qué datos tratamos">
            <ul>
              <li>
                <strong>Cuentas:</strong> nombre, apellido, email, teléfono y contraseña (guardada cifrada: nadie puede
                leerla, ni nosotros).
              </li>
              <li>
                <strong>Negocios:</strong> nombre, tipo de negocio, datos de contacto, dirección y ubicación en el mapa,
                horarios, servicios y precios.
              </li>
              <li>
                <strong>Clientes y reservas:</strong> nombre, cédula, email, teléfono, dirección, notas y citas. En las citas
                a domicilio, la dirección y el punto marcado en el mapa.
              </li>
              <li>
                <strong>Cuenta del paciente (opcional):</strong> nombre, teléfono, contraseña (guardada cifrada) y un código
                QR; y, en la tarjeta de fidelización, los sellos, los premios y sus códigos (ver punto 7).
              </li>
              <li>
                <strong>Avisos por Telegram del profesional (opcional):</strong> el chat de Telegram al que le llegan y el
                nombre que muestra esa cuenta (ver punto 8).
              </li>
              <li>
                <strong>Historia clínica:</strong> si el profesional la usa, datos de salud de sus pacientes (antecedentes,
                evoluciones, cuestionarios y archivos como radiografías o exámenes). Son datos sensibles y tienen protección
                reforzada (ver punto 6).
              </li>
              <li>
                <strong>Registro de actividad (auditoría):</strong> quién hizo cada acción y cuándo (por ejemplo, crear una
                cita o editar un cliente) y qué cambió. En los inicios y cierres de sesión, y en los intentos fallidos,
                también la dirección IP y el navegador desde el que se hizo.
              </li>
              <li>
                <strong>Emails enviados:</strong> copia de los emails automáticos (confirmaciones, recordatorios y avisos) y
                si se entregaron. Las contraseñas que van en los emails de acceso no se guardan en esa copia.
              </li>
            </ul>
          </Section>

          <Section title="4. Para qué los usamos y con qué base legal">
            <ul>
              <li>
                <strong>Prestar el servicio</strong> (agenda, página de reservas, recordatorios y emails de las citas): es
                necesario para cumplir el contrato con el negocio y para atender la reserva que solicitas.
              </li>
              <li>
                <strong>Recordatorios de cita por WhatsApp</strong>, en los negocios que los ofrecen y sólo si los aceptas
                (al reservar online, o pidiéndoselo al negocio): tu consentimiento. Salen de un número de {APP_NAME}, con el
                nombre del negocio, el día, la hora, el profesional y el enlace a tu cita; nunca el servicio, el precio ni
                nada de tu historia clínica. Para dejar de recibirlos, responde BAJA: dejan de salir en todos los negocios y
                los emails te siguen llegando. Ese número no lee los mensajes.
              </li>
              <li>
                <strong>Seguridad y prevención de fraude</strong> (registro de actividad, límite de intentos de inicio de
                sesión y alertas de accesos sospechosos): nuestro interés legítimo en proteger las cuentas y los datos.
              </li>
              <li>
                <strong>Soporte:</strong> resolver las consultas e incidencias que nos planteas.
              </li>
              <li>
                <strong>Cumplir obligaciones legales</strong> cuando una ley o una autoridad competente lo exija.
              </li>
            </ul>
            <p>
              No vendemos datos, no mostramos publicidad, no los usamos para perfiles comerciales y no tomamos decisiones
              automatizadas sobre las personas. Los emails que enviamos son los del servicio, no promocionales.
            </p>
          </Section>

          <Section title="5. Quién puede ver los datos">
            <ul>
              <li>
                <strong>El equipo de cada negocio</strong>, según su rol. Dentro del negocio, la historia clínica sólo la ven
                las personas a las que el negocio da acceso clínico.
              </li>
              <li>
                <strong>El soporte de {APP_NAME}</strong> puede entrar al panel de un negocio para darle asistencia, y ahí ve
                lo mismo que su propietario, <strong>salvo la historia clínica</strong>: no puede abrirla, ni sus archivos, ni
                cambiarla. Tampoco puede descargar los datos del negocio. Todo lo que cambie queda en el registro de actividad
                del negocio.
              </li>
              <li>
                <strong>El acceso técnico a la base de datos</strong> queda reservado al mantenimiento del servicio y a las
                copias de seguridad (cifradas), y no se usa para leer historias clínicas.
              </li>
              <li>
                <strong>Los inicios de sesión, las IP y los navegadores</strong> sólo los ve el equipo de {APP_NAME}, para la
                seguridad de la plataforma.
              </li>
            </ul>
          </Section>

          <Section title="6. Datos de salud">
            <p>
              El profesional es responsable de obtener el consentimiento de su paciente antes de registrar su historia
              clínica (la plataforma guarda la fecha de ese consentimiento). Las evoluciones registradas no se pueden
              modificar ni borrar, sólo completar con una aclaración; únicamente su fecha de consulta se puede corregir,
              hasta 30 días antes del día en que se registraron, y cada cambio queda anotado. También queda registrado
              quién del equipo del negocio abre cada historia clínica y cada archivo. Los archivos se guardan en un
              almacenamiento privado y sólo se abren con enlaces temporales de unos minutos.
            </p>
          </Section>

          <Section title="7. La cuenta del paciente y la tarjeta de fidelización">
            <p>
              Algunos negocios tienen una tarjeta de fidelización: cada cita atendida suma un sello y, con los sellos, el
              paciente gana premios. Para ver su tarjeta, el paciente puede crear una cuenta en «Mi tarjeta».{" "}
              <strong>La cuenta es opcional</strong>: para reservar una cita no hace falta, y los sellos se suman igual en
              la ficha del negocio.
            </p>
            <ul>
              <li>
                <strong>Qué guarda la cuenta:</strong> tu nombre, tu teléfono (con él entras), tu contraseña (guardada
                cifrada: nadie puede leerla, ni nosotros) y un código QR propio, que puedes cambiar cuando quieras. Si el
                negocio te envía un enlace para crear otra contraseña, también guarda qué negocio lo envió y cuándo, para
                avisarte.
              </li>
              <li>
                <strong>Cómo se une a tu ficha:</strong> sólo cuando alguien del equipo de un negocio escanea tu QR en
                persona, en una cita, y elige tu ficha. Antes de eso, tu cuenta no ve nada de ningún negocio: crear una
                cuenta con un teléfono no da acceso a ningún dato.
              </li>
              <li>
                <strong>Lo que ves tú:</strong> sólo tus tarjetas, de los negocios que escanearon tu QR: tus sellos, tus
                premios con su código y tus visitas (la fecha y el servicio). Nunca nada de la historia clínica ni de otros
                pacientes.
              </li>
              <li>
                <strong>Lo que ve el negocio:</strong> al escanear tu QR, el nombre de tu cuenta; después, en tu ficha, que
                tienes cuenta, tus sellos y tus premios. Si olvidas tu contraseña, puede enviarte por WhatsApp, al teléfono de
                tu cuenta, un enlace de un solo uso que vence a las 24 horas: queda en su registro de actividad y, al usarlo,
                tu cuenta te avisa. Nunca ve tu contraseña.
              </li>
              <li>
                <strong>Eliminarla:</strong> puedes eliminar tu cuenta cuando quieras desde el engranaje de «Mi tarjeta». Se
                borran tu cuenta, tu QR y tus sesiones; los negocios conservan tu ficha, tus sellos y tus premios como parte
                de sus registros.
              </li>
            </ul>
          </Section>

          <Section title="8. Proveedores y transferencias internacionales">
            <p>Para funcionar usamos estos proveedores, que tratan los datos sólo para prestarnos su servicio:</p>
            <ul>
              <li>
                <strong>Supabase</strong> (base de datos y archivos), <strong>Amazon Web Services</strong> (el servidor de
                la aplicación) y <strong>Vercel</strong> (la página web), en Estados Unidos.
              </li>
              <li>
                <strong>Google (Gmail)</strong>, para enviar los emails y guardar las copias de seguridad (cifradas).
              </li>
              <li>
                <strong>WhatsApp (Meta)</strong>, que entrega los recordatorios a quien los aceptó: recibe tu teléfono y el
                texto del recordatorio. El programa que los envía funciona en un servidor de <strong>Oracle Cloud</strong>.
              </li>
              <li>
                <strong>GitHub</strong>, que ejecuta las tareas automáticas (por ejemplo, los recordatorios de las citas y
                la copia de seguridad diaria).
              </li>
              <li>
                <strong>OpenFreeMap</strong>, que dibuja los mapas: tu navegador le pide las imágenes del mapa, así que ve tu
                dirección IP.
              </li>
              <li>
                <strong>Nominatim (Fundación OpenStreetMap)</strong>, que busca en el mapa la dirección que escribes (por
                ejemplo, la de una cita a domicilio): recibe el texto que buscas y tu dirección IP.
              </li>
              <li>
                <strong>Google Maps</strong>, que muestra en la página de reservas el mapa de los negocios que escribieron su
                dirección sin marcar su punto: se carga desde Google cuando bajas hasta él, así que ve tu dirección IP y la
                dirección del negocio, nunca tus datos.
              </li>
              <li>
                <strong>Vercel Analytics</strong>, que mide qué páginas se visitan y cuánto tardan en cargar, sin cookies y
                sin datos que te identifiquen: las direcciones de las páginas le llegan sin nombres, números ni enlaces de
                pago.
              </li>
              <li>
                <strong>Cloudflare (Turnstile)</strong>, que comprueba en la página de reservas, y al crear la cuenta de la
                tarjeta de fidelización, que quien busca su cédula, reserva o crea la cuenta no es un programa automático: ve
                tu dirección IP y datos técnicos de tu navegador.
              </li>
              <li>
                <strong>ntfy y healthchecks.io</strong>, para avisos internos de funcionamiento al equipo de {APP_NAME}, con
                datos mínimos: qué emails automáticos se enviaron y qué citas se reservaron o cambiaron, con el nombre
                abreviado del paciente, su email y su teléfono parcialmente ocultos, el negocio y la fecha de la cita; y, en
                las alertas de seguridad, el email de la cuenta parcialmente oculto.
              </li>
              <li>
                <strong>Sentry</strong>, en Estados Unidos, que avisa al equipo de {APP_NAME} cuando la aplicación falla: recibe
                el error técnico (en qué parte del código falló), la página sin nombres, números ni enlaces privados, el
                navegador y el tipo de aparato, y un número al azar de la visita que se borra al cerrar la pestaña. No
                recibe nombres, contactos, cédulas ni nada de la historia clínica. Si el aviso sale de tu navegador, Sentry
                ve tu dirección IP al recibirlo, pero no la guarda.
              </li>
              <li>
                <strong>Telegram</strong>, si el profesional lo activa desde el panel (es opcional), para avisarle al momento
                de las citas de su agenda y enviarle su agenda del día. Recibe el nombre del paciente a medias («María P.»),
                el servicio y el horario, nunca su contacto, sus notas ni nada de la historia clínica.{" "}
                <strong>Además, le llega el comprobante de pago que sube el paciente</strong> (la foto o el PDF), que puede
                llevar su nombre y los datos de la transferencia. Telegram no cifra de punta a punta los chats con bots. El
                profesional lo desconecta cuando quiera desde el panel, escribiendo /stop o bloqueando el bot.
              </li>
              <li>
                <strong>Soporte por Telegram:</strong> el profesional conectado puede escribirle al soporte de {APP_NAME} por
                el mismo bot. Sus mensajes pasan por los servidores de Telegram y llegan al equipo de {APP_NAME} en Telegram;{" "}
                {APP_NAME} no guarda su texto ni sus archivos. No se deben enviar datos clínicos de los pacientes.
              </li>
              <li>
                <strong>El calendario del celular del profesional</strong> (el del iPhone o Google Calendar), si agrega su
                agenda: lee sus citas con el paciente a medias, el servicio, el horario y el lugar. El enlace es secreto y
                el profesional lo cambia desde el panel para cortarlo.
              </li>
              <li>
                <strong>Avisos en el celular:</strong> si el propietario de un negocio o el super admin los activan, cada
                aviso viaja cifrado por el servicio de avisos de su navegador (Google, Apple, Mozilla o Microsoft), que no
                puede leer su contenido. Sólo lleva el nombre del paciente abreviado, nunca su contacto ni su historia
                clínica.
              </li>
            </ul>
            <p>
              Al usar {APP_NAME}, los datos se transfieren y se guardan fuera del Ecuador, principalmente en Estados Unidos.
              Elegimos proveedores reconocidos que cifran las comunicaciones y controlan el acceso a la información.
            </p>
          </Section>

          <Section title="9. Cuánto tiempo los guardamos">
            <ul>
              <li>Los datos de cada negocio, sus clientes y sus citas, mientras el negocio tenga su cuenta.</li>
              <li>
                Al eliminar un negocio se borran de forma definitiva sus datos, sus archivos y las cuentas de su equipo.
                Las copias de seguridad de la base de datos ya hechas (diarias y cifradas) guardan esos datos hasta que
                se borra cada copia.
              </li>
              <li>
                Registro de actividad: los inicios y cierres de sesión, 90 días; las acciones en el panel, 3 meses; los accesos
                y cambios en las historias clínicas, 5 años. Después se borran automáticamente.
              </li>
              <li>
                Comprobantes de pago que sube el paciente: 3 meses después de la cita. La cita y si está pagada se conservan.
              </li>
              <li>
                Comprobantes de las mensualidades que suben los negocios: 3 meses. El cobro y si está pagado se conservan.
              </li>
              <li>
                Contenido de los emails enviados: 30 días. Después queda sólo el registro: a quién se envió, el asunto, la
                fecha y si se entregó.
              </li>
              <li>
                El registro de los WhatsApp enviados (a quién, cuándo y si salió, sin el texto): 180 días.
              </li>
              <li>El registro de los avisos por Telegram (de qué tipo, cuándo y si salió, sin el texto): 30 días.</li>
              <li>
                La cuenta del paciente, hasta que la elimine. Los enlaces para crear otra contraseña vencen a las 24 horas y
                se borran 30 días después.
              </li>
              <li>
                El negocio decide cuánto tiempo conserva las historias clínicas de sus pacientes, según la normativa de salud
                que le aplique.
              </li>
            </ul>
          </Section>

          <Section title="10. Cómo protegemos los datos">
            <ul>
              <li>Conexiones cifradas (HTTPS) y contraseñas guardadas cifradas.</li>
              <li>Cookie de sesión protegida, accesos por roles y aislamiento entre negocios.</li>
              <li>
                Bloqueo temporal de la cuenta tras varios intentos fallidos de inicio de sesión y alertas ante intentos
                sospechosos.
              </li>
              <li>Verificación anti-robots en la página de reservas y al crear la cuenta de la tarjeta de fidelización.</li>
              <li>Un límite de intentos de inicio de sesión en la cuenta de la tarjeta de fidelización.</li>
              <li>
                Una copia de seguridad diaria de la base de datos, cifrada: sólo {APP_NAME} tiene la clave para abrirla.
              </li>
              <li>Verificación en dos pasos (código del celular) en la cuenta de administración de la plataforma.</li>
              <li>Un registro de actividad que nadie puede modificar ni borrar desde la aplicación.</li>
            </ul>
          </Section>

          <Section title="11. Cookies y almacenamiento del navegador">
            <p>
              Usamos una cookie, imprescindible para mantener tu sesión iniciada: dura 24 horas o 30 días si eliges
              «recordarme», y se borra al cerrar sesión. Si tienes la cuenta de tu tarjeta de fidelización, otra cookie,
              aparte, mantiene esa sesión: dura 180 días y se borra al salir. El navegador también guarda datos temporales
              de la pestaña para que la aplicación funcione. No usamos cookies de publicidad ni de analítica.
            </p>
          </Section>

          <Section title="12. Tus derechos">
            <p>
              Puedes pedir en cualquier momento <strong>acceder</strong> a tus datos, <strong>rectificarlos y
              actualizarlos</strong>, <strong>eliminarlos</strong>, <strong>oponerte</strong> a su tratamiento,
              <strong> suspenderlo</strong>, recibirlos en un formato que puedas llevar a otro servicio
              (<strong>portabilidad</strong>) y no ser objeto de decisiones basadas sólo en tratamientos automatizados.
            </p>
            <p>
              Escríbenos a {contact}. Si eres cliente o paciente de un negocio, también puedes pedírselo directamente a él.
              Si tienes la cuenta de la tarjeta de fidelización, puedes eliminarla tú mismo desde el engranaje de «Mi
              tarjeta».
              Responderemos en un plazo máximo de 15 días. Para la portabilidad, el propietario de cada negocio puede
              descargar sus datos en cualquier momento desde su panel (pacientes y citas en Excel, historias clínicas y sus
              archivos), y cada profesional, los de su agenda. Si no quedas conforme, puedes reclamar ante la
              Superintendencia de Protección de Datos Personales.
            </p>
          </Section>

          <Section title="13. Menores de edad">
            <p>
              Las cuentas de {APP_NAME} son para personas mayores de edad. Cuando un profesional atiende a menores, es quien
              registra sus datos, con el consentimiento de su representante legal.
            </p>
          </Section>

          <Section title="14. Cambios en esta política">
            <p>
              Si cambiamos esta política, publicaremos aquí la nueva versión con su fecha de actualización. Si el cambio es
              importante, se lo comunicaremos a los negocios antes de que se aplique.
            </p>
          </Section>
        </article>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
