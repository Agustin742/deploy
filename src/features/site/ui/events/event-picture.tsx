import Image from "next/image";
import type { EventView } from "@/features/events/domain/event";
import styles from "./events.module.css";

/** The event's image, or a piece of skin when it has none. The frog looks out from behind when the host goes; the text says it too. */
export function EventPicture({ event }: { event: EventView }) {
  return (
    <div className={styles.picture} data-frog={event.hostGoing || undefined} aria-hidden="true">
      <Image className={styles.frog} src="/site/mark.webp" width={150} height={150} alt="" />
      <div className={styles.frame}>
        {event.image ? (
          // Already shrunk in the browser of whoever uploaded it.
          <Image src={event.image} alt="" fill unoptimized />
        ) : (
          <Image src="/site/skin-blue-tall.webp" alt="" fill sizes="(max-width: 820px) 100vw, 45vw" />
        )}
      </div>
    </div>
  );
}
