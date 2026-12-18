import type { ReactNode } from "react";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { dateParts, goingLabel, HOST_NAME, whenLabel, whereLabel, type EventView } from "@/features/events/domain/event";
import { SITE_CONTACT } from "../../domain/contact";
import { EVENTS_CLOSING, EVENTS_TEXT } from "../../domain/events-content";
import { Cta } from "../shell/sections";
import { SitePage } from "../shell/site-page";
import { EventPicture } from "./event-picture";
import { EventsMotion } from "./events-motion";
import styles from "./events.module.css";

/** /eventos. `children` is the list, which waits for the database. */
export function EventsPage({ children }: { children: ReactNode }) {
  return (
    <SitePage
      sections={[]}
      motion={<EventsMotion />}
      closing={
        <>
          <h2>{EVENTS_CLOSING.title}</h2>
          <p>{EVENTS_CLOSING.lead}</p>
          <div className={styles.actions}>
            <Cta link={SITE_CONTACT.events}>{EVENTS_CLOSING.action}</Cta>
            <Link href={`${APP_PATH}?tab=eventos`}>{EVENTS_CLOSING.signIn}</Link>
          </div>
        </>
      }
    >
      <section className={styles.hero} data-tone="lime">
        <h1>{EVENTS_TEXT.title}</h1>
        <p>{EVENTS_TEXT.lead}</p>
      </section>
      {children}
      <div className={styles.melt} data-tone="lime" aria-hidden="true" />
    </SitePage>
  );
}

/** Every event, the next one first. `events` is null when they could not be read. */
export function EventsList({ events }: { events: readonly EventView[] | null }) {
  if (!events?.length) return <EventsNotice>{events ? EVENTS_TEXT.none : EVENTS_TEXT.failed}</EventsNotice>;
  return (
    <section className={styles.list} data-tone="lime" aria-label={EVENTS_TEXT.title}>
      {events.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
    </section>
  );
}

export function EventsNotice({ children }: { children: ReactNode }) {
  return (
    <section className={styles.notice} data-tone="lime">
      <p>{children}</p>
    </section>
  );
}

function EventRow({ event }: { event: EventView }) {
  const date = dateParts(event.date);
  // With only the host going, the number would just repeat their name.
  const others = event.going > (event.hostGoing ? 1 : 0);
  return (
    <article className={styles.row}>
      <p className={styles.date} aria-hidden="true">
        <span>{date?.day}</span>
        <span>{date?.month}</span>
      </p>
      <div className={styles.about}>
        <h2>{event.name}</h2>
        <p>{whenLabel(event)}</p>
        <p>{whereLabel(event)}</p>
        {event.hostGoing && <p className={styles.host}>Va {HOST_NAME}</p>}
        {others && <p>{goingLabel(event.going)}</p>}
        <a
          href={event.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver el evento: ${event.name}`}
          className={styles.button}
        >
          Ver el evento
        </a>
      </div>
      <EventPicture event={event} />
    </article>
  );
}
