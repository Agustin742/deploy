import Link from "next/link";
import { dayLabel, type EventView } from "@/features/events/domain/event";
import { EVENTS_PATH } from "@/features/events/domain/paths";
import { HOME_EVENTS } from "../../domain/home-content";
import shell from "../shell/site.module.css";
import styles from "./home.module.css";

const SHOWN = 3;

/** The next events the community goes to. Nothing without events. */
export function EventsBand({ events }: { events: readonly EventView[] }) {
  if (events.length === 0) return null;
  return (
    <section className={styles.events}>
      <h2 className={shell.kicker}>{HOME_EVENTS.title}</h2>
      <ul>
        {events.slice(0, SHOWN).map(({ id, name, date, time, online, place }) => (
          <li key={id}>
            <h3>{name}</h3>
            <p>
              {dayLabel(date)}, {time}. {online ? "Online" : place}
            </p>
          </li>
        ))}
      </ul>
      <Link href={EVENTS_PATH} className={styles.discover}>
        {HOME_EVENTS.action}
        <i aria-hidden="true" />
      </Link>
    </section>
  );
}
