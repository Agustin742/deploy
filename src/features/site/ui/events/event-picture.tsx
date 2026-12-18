import Image from "next/image";
import type { EventView } from "@/features/events/domain/event";
import styles from "./events.module.css";

/** The event's image, or a piece of skin when it has none. */
export function EventPicture({ event }: { event: EventView }) {
  return (
    <div className={styles.frame} aria-hidden="true">
      {event.image ? (
        // Already shrunk in the browser of whoever uploaded it.
        <Image src={event.image} alt="" fill unoptimized />
      ) : (
        <Image src="/site/skin-blue-tall.webp" alt="" fill sizes="(max-width: 820px) 100vw, 45vw" />
      )}
    </div>
  );
}
