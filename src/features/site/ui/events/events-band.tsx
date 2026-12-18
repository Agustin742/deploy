"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { companyLabel, dateParts, whenLabel, whereLabel, type EventView } from "@/features/events/domain/event";
import { EVENTS_PATH } from "@/features/events/domain/paths";
import { EVENTS_TEXT } from "../../domain/events-content";
import { useAim } from "../motion/use-aim";
import { EventPicture } from "./event-picture";
import styles from "./events.module.css";

const SHOWN = 3;

/** The next events, on the home: the one pointed at shows its picture and turns the date. Nothing without events. */
export function EventsBand({ events }: { events: readonly EventView[] }) {
  const [chosen, setChosen] = useState(0);
  const { follow, leave } = useAim(setChosen);
  if (events.length === 0) return null;
  const shown = events.slice(0, SHOWN);
  const dates = shown.map(({ date }) => dateParts(date));
  return (
    <>
      <section className={styles.band} data-tone="lime">
        <div>
          <h2>{EVENTS_TEXT.title}</h2>
          <p className={styles.notOurs}>{EVENTS_TEXT.notOurs}</p>
          <ul onPointerLeave={leave}>
            {shown.map((event, i) => (
              <li key={event.id} data-on={i === chosen || undefined} onPointerMove={follow(i)}>
                <a href={event.link} target="_blank" rel="noopener noreferrer" onFocus={() => setChosen(i)}>
                  <h3>{event.name}</h3>
                  <p>
                    {whenLabel(event)}. {whereLabel(event)}. {companyLabel(event)}
                  </p>
                </a>
              </li>
            ))}
          </ul>
          <Link href={EVENTS_PATH} className={styles.button}>
            {EVENTS_TEXT.seeAll}
          </Link>
        </div>
        <div className={styles.poster} aria-hidden="true" style={{ "--chosen": chosen } as CSSProperties}>
          <div className={styles.pictures}>
            {shown.map((event, i) => (
              <div key={event.id} data-on={i === chosen || undefined}>
                <EventPicture event={event} />
              </div>
            ))}
          </div>
          <div className={styles.date}>
            <Reel items={dates.map((date) => date?.day ?? "")} />
            <Reel items={dates.map((date) => date?.month ?? "")} />
          </div>
        </div>
      </section>
      <div className={styles.melt} data-tone="lime" aria-hidden="true" />
    </>
  );
}

/** Texts one under the other behind a slot; the chosen event moves them. */
function Reel({ items }: { items: string[] }) {
  return (
    <div className={styles.reel}>
      <div>
        {items.map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </div>
    </div>
  );
}
