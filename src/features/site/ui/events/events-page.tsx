import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { dateParts, dayLabel, goingLabel, HOST_NAME, whenLabel, whereLabel, type EventView } from "@/features/events/domain/event";
import { SITE_CONTACT } from "../../domain/contact";
import { EVENTS_CLOSING, EVENTS_TEXT } from "../../domain/events-content";
import { leafKinds, type LeafKind } from "../../domain/paper/leaf-kinds";
import { Cta } from "../shell/sections";
import { SitePage } from "../shell/site-page";
import { EventPicture } from "./event-picture";
import { EventsMotion } from "./events-motion";
import styles from "./events-page.module.css";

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
      {children}
    </SitePage>
  );
}

function Title() {
  return (
    <header className={styles.title}>
      <h1 data-part="events-title">{EVENTS_TEXT.title}</h1>
      <p>{EVENTS_TEXT.lead}</p>
    </header>
  );
}

export function EventsNotice({ children }: { children: ReactNode }) {
  return (
    <section className={styles.notice}>
      <Title />
      <p>{children}</p>
    </section>
  );
}

const anchorOf = (event: EventView) => `evento-${event.id}`;

const shortDate = (date: string) => {
  const parts = dateParts(date);
  return parts && `${parts.day} ${parts.month.slice(0, 3)}`;
};

/**
 * Every event, the next one first. `events` is null when they could not be read.
 * They are the leaves of a calendar on the wall; without movement, one under the other.
 */
export function EventsList({ events }: { events: readonly EventView[] | null }) {
  if (!events?.length) return <EventsNotice>{events ? EVENTS_TEXT.none : EVENTS_TEXT.failed}</EventsNotice>;
  const kinds = leafKinds(events.length);
  // One more stop than events: the calendar with no leaves left.
  const stops = { "--count": events.length + 1 } as CSSProperties;
  return (
    <section className={styles.events} data-part="events" data-wall={kinds[0] === "frog" ? "paper" : "blue"} style={stops}>
      <div className={styles.stage} data-part="events-stage">
        <Title />
        {events.map((event, i) => (
          <EventScene key={event.id} event={event} kind={kinds[i]} first={i === 0} />
        ))}
        <div className={`${styles.event} ${styles.finished}`} data-part="event">
          <div className={styles.about}>
            <h2>{EVENTS_TEXT.finished}</h2>
            <p>{EVENTS_TEXT.finishedNote}</p>
          </div>
        </div>
        <Calendar />
        {events.length > 1 && (
          <nav className={styles.dates} aria-label={EVENTS_TEXT.dates}>
            {events.map((event) => (
              <a key={event.id} href={`#${anchorOf(event)}`} data-part="event-date" aria-label={`${event.name}, ${whenLabel(event)}`}>
                {shortDate(event.date)}
              </a>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}

/** Where the calendar is painted, and the frog that eats the last leaf. Only for the eyes: the text says it all. */
function Calendar() {
  return (
    <>
      <div className={styles.leaf} data-part="leaf" aria-hidden="true" />
      <div className={styles.frog} data-part="frog" aria-hidden="true" />
      <canvas className={styles.paper} data-part="almanac" aria-hidden="true" />
      <svg className={styles.tongue} aria-hidden="true">
        <path data-part="tongue" />
        <circle data-part="tongue-tip" />
      </svg>
    </>
  );
}

function EventScene({ event, kind, first }: { event: EventView; kind: LeafKind; first: boolean }) {
  const date = dateParts(event.date);
  // With only the host going, the number would just repeat their name.
  const others = event.going > (event.hostGoing ? 1 : 0);
  return (
    <article
      id={anchorOf(event)}
      className={styles.event}
      data-part="event"
      data-on={first || undefined}
      data-kind={kind}
      data-day={date?.day}
      data-month={date?.month}
      data-weekday={dayLabel(event.date).split(" ")[0]}
      data-image={event.image ?? undefined}
    >
      <div className={styles.plainLeaf}>
        <EventPicture event={event} />
      </div>
      <div className={styles.about}>
        <h2>{event.name}</h2>
        <p>
          {whenLabel(event)}
          <br />
          {whereLabel(event)}
        </p>
        {(event.hostGoing || others) && (
          <div className={styles.going}>
            {event.hostGoing && <Image src="/site/mark.webp" width={150} height={150} alt="" />}
            <div>
              {event.hostGoing && <p>Va {HOST_NAME}</p>}
              {others && <p>{goingLabel(event.going)}</p>}
            </div>
          </div>
        )}
        <a
          href={event.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${EVENTS_TEXT.open}: ${event.name}`}
          className={styles.open}
        >
          {EVENTS_TEXT.open}
        </a>
      </div>
    </article>
  );
}
