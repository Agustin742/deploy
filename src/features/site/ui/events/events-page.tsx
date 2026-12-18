import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { dateParts, goingLabel, HOST_NAME, whenLabel, whereLabel, type EventView } from "@/features/events/domain/event";
import { SITE_CONTACT } from "../../domain/contact";
import { EVENTS_CLOSING, EVENTS_TEXT } from "../../domain/events-content";
import { Cta } from "../shell/sections";
import { SitePage } from "../shell/site-page";
import { EventsMotion } from "./events-motion";
import styles from "./events-page.module.css";
import { Reel } from "./reel";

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
      <h1>{EVENTS_TEXT.title}</h1>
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

/**
 * Every event, the next one first. `events` is null when they could not be read.
 * The screen stays and each event takes it in turn; without movement they are one under the other.
 */
export function EventsList({ events }: { events: readonly EventView[] | null }) {
  if (!events?.length) return <EventsNotice>{events ? EVENTS_TEXT.none : EVENTS_TEXT.failed}</EventsNotice>;
  const dates = events.map(({ date }) => dateParts(date) ?? { day: "", month: "" });
  return (
    <section className={styles.events} data-part="events" style={{ "--count": events.length, "--chosen": 0 } as CSSProperties}>
      <div className={styles.stage} data-part="events-stage">
        <Title />
        <div className={styles.date} aria-hidden="true">
          <Reel items={dates.map(({ day }) => day)} />
          <Reel items={dates.map(({ month }) => month)} />
        </div>
        {events.map((event, i) => (
          <EventScene key={event.id} event={event} first={i === 0} />
        ))}
        {events.length > 1 && (
          <nav className={styles.dates} aria-label={EVENTS_TEXT.dates}>
            {events.map((event, i) => (
              <a key={event.id} href={`#${anchorOf(event)}`} data-part="event-date" aria-label={`${event.name}, ${whenLabel(event)}`}>
                {dates[i].day} {dates[i].month.slice(0, 3)}
              </a>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}

function EventScene({ event, first }: { event: EventView; first: boolean }) {
  // With only the host going, the number would just repeat their name.
  const others = event.going > (event.hostGoing ? 1 : 0);
  return (
    <article id={anchorOf(event)} className={styles.event} data-part="event" data-on={first || undefined}>
      {/* Without an image the live skin is the picture. */}
      {event.image && (
        <div className={styles.picture} aria-hidden="true">
          <Image src={event.image} alt="" fill unoptimized />
        </div>
      )}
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
