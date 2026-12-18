import Image from "next/image";
import type { ContactLink } from "@/features/offer/domain/contact";
import styles from "./people.module.css";
import shell from "./site.module.css";

export interface PeopleProps {
  title: string;
  photoSlot: string;
  people: readonly {
    name: readonly string[];
    description: string;
    image: string;
    profile: { link: ContactLink; label: string } | null;
  }[];
}

/** Who gives the service, when both do. Until the photos arrive, each one is over a piece of skin. */
export function People({ title, photoSlot, people }: PeopleProps) {
  return (
    <section className={styles.people}>
      <h2 className={`${shell.kicker} ${styles.peopleTitle}`}>{title}</h2>
      {people.map(({ name, description, image, profile }) => (
        <article key={name.join(" ")} className={styles.person}>
          <Image src={image} alt="" fill sizes="(max-width: 820px) 100vw, 50vw" className={styles.photo} />
          <span className={styles.slot}>{photoSlot}</span>
          <div>
            <h3>
              {name[0]}
              <br />
              {name[1]}
            </h3>
            <p>{description}</p>
            {profile && <a {...profile.link}>{profile.label}</a>}
          </div>
        </article>
      ))}
    </section>
  );
}
