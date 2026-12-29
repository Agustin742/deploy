import type { ReactNode } from "react";
import { AAIP_LEGEND, CONTROLLER, PRIVACY_UPDATED } from "../domain/privacy";

const mail = (
  <a href={`mailto:${CONTROLLER.email}`} className="font-semibold text-accent underline underline-offset-2">
    {CONTROLLER.email}
  </a>
);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="mb-3 font-display text-section font-bold">
        {title}
      </h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

const list = "m-0 flex list-disc flex-col gap-1.5 pl-5";

/**
 * Privacy policy under Ley 25.326 (Argentina). Covers what art. 6 requires before collecting data:
 * purpose and recipients, the database and its controller, what is mandatory, consequences, and rights.
 */
export function PrivacyPolicy() {
  return (
    <article className="mx-auto max-w-[70ch] pt-10 leading-relaxed">
      <h1 className="text-3xl font-extrabold">Política de privacidad</h1>
      <p className="mt-2 text-small text-muted">Última actualización: {PRIVACY_UPDATED}</p>
      <p className="mt-6">
        Esta política explica qué datos guarda Deploy your Career, para qué los usa, quién puede verlos y cómo podés
        acceder a ellos, corregirlos o pedir que se borren, según la Ley 25.326 de Protección de los Datos Personales.
      </p>

      <Section id="responsable" title="Quién es responsable de tus datos">
        <p>
          Los datos forman parte de la base de usuarios de Deploy your Career. La responsable es{" "}
          <b>{CONTROLLER.name}</b>, con domicilio en {CONTROLLER.country}. Podés escribirle a {mail}.
        </p>
      </Section>

      <Section id="datos" title="Qué datos guardamos">
        <ul className={list}>
          <li>
            <b>Tu cuenta:</b> tu nombre y tu email. Si ingresás con Google, también tu foto de perfil de Google.
          </li>
          <li>
            <b>Lo que cargás en la app:</b> tu CV y tu perfil, tus postulaciones, entrevistas, objetivos, registros y
            notas.
          </li>
          <li>
            <b>Los eventos a los que vas:</b> en la página pública se ve cuántas personas van, nunca quiénes.
          </li>
          <li>
            <b>Tu perfil de la comunidad, solo si lo publicás:</b> lo que escribas en él (nombre, ocupación, ciudad, con
            qué das una mano, qué buscás, links) y tu foto. Lo ven las personas con cuenta en la app, nunca el público. Tu
            CV, tu email y tus postulaciones no aparecen ahí, y podés dejar de mostrarlo cuando quieras.
          </li>
          <li>
            <b>Lo que pegás en el corcho de la comunidad:</b> tus notas y con cuáles participaste. Las ven las personas con
            cuenta en la app, con tu nombre. Si le das una mano a alguien, lo que le escribís lo ve solo esa persona. Si
            pedís una mano, el contacto que dejás lo ve solo quien te la da. Podés despegar tus notas cuando quieras; los
            logros y datos que se despegan solos quedan en tu perfil.
          </li>
          <li>
            <b>Tus pagos, si pagás o te suscribís:</b> qué elegiste, el importe, la fecha, el estado y los emails que dejaste.
          </li>
          <li>
            <b>Tu actividad:</b> cuándo ingresás, cuándo subís un CV y cuándo guardás un informe.
          </li>
          <li>
            <b>Datos de la sesión:</b> la dirección IP y el navegador desde los que ingresaste, que guarda el sistema de
            inicio de sesión.
          </li>
        </ul>
      </Section>

      <Section id="para-que" title="Para qué los usamos">
        <ul className={list}>
          <li>Para darte el servicio: guardar tu búsqueda y mostrártela desde cualquier dispositivo.</li>
          <li>Para enviarte el link con el que ingresás.</li>
          <li>Para que {CONTROLLER.name} pueda acompañar tu búsqueda (ver el punto siguiente).</li>
        </ul>
        <p>No vendemos tus datos ni los usamos para publicidad.</p>
      </Section>

      <Section id="que-ve" title={`Qué puede ver ${CONTROLLER.name}`}>
        <p>
          Para acompañarte, {CONTROLLER.name} ve tu nombre, tu email y <b>números sobre tu búsqueda</b>: cuántas
          postulaciones tenés y en qué etapa está cada una, por dónde postulás, tu meta del mes, cuándo fue tu última
          actividad, cuántas veces ingresaste y cuántos CVs subiste e informes guardaste.
        </p>
        <p>
          <b>Nunca ve el contenido:</b> ni el texto de tu CV, ni las descripciones de los puestos, ni tus notas,
          comentarios, respuestas de entrevistas o contactos.
        </p>
      </Section>

      <Section id="terceros" title="Con quién se comparten">
        <p>Solo con los proveedores que hacen funcionar la app, para ese fin:</p>
        <ul className={list}>
          <li>Hostinger, que aloja la app y su base de datos.</li>
          <li>El servicio de correo que envía el link para ingresar.</li>
          <li>
            Mercado Pago, solo si pagás o te suscribís: procesa el pago y recibe el email que dejás para eso. Los datos de
            tu tarjeta los cargás en su página y nosotros no los vemos.
          </li>
          <li>Google, solo si elegís ingresar con tu cuenta de Google.</li>
        </ul>
      </Section>

      <Section id="cookies" title="Cookies">
        <p>
          Usamos una cookie de sesión para mantenerte conectado, y tu navegador guarda si preferís el tema claro u
          oscuro. No usamos cookies de publicidad ni de analítica.
        </p>
      </Section>

      <Section id="obligatorio" title="Qué es obligatorio">
        <p>
          Solo tu email: sin él no podemos crear tu cuenta ni enviarte el link para ingresar. Todo lo demás lo cargás
          si querés; si no lo cargás, la app simplemente tiene menos información para ayudarte.
        </p>
      </Section>

      <Section id="derechos" title="Tus derechos">
        <ul className={list}>
          <li>
            <b>Acceso:</b> podés pedir qué datos tuyos guardamos. Es gratis cada seis meses y te respondemos dentro de
            los 10 días corridos.
          </li>
          <li>
            <b>Rectificación y supresión:</b> podés pedir que corrijamos o borremos tus datos. Lo hacemos dentro de los
            5 días hábiles.
          </li>
        </ul>
        <p>
          Para ejercerlos, escribí a {mail} desde el email de tu cuenta. Muchos datos también los podés corregir o borrar
          vos desde la app.
        </p>
      </Section>

      <Section id="conservacion" title="Cuánto tiempo los guardamos">
        <p>Mientras tengas tu cuenta. Si pedís la baja, borramos tu cuenta y todo lo que cargaste en ella.</p>
      </Section>

      <Section id="control" title="Órgano de control">
        <p className="text-small text-muted">{AAIP_LEGEND}</p>
      </Section>
    </article>
  );
}
