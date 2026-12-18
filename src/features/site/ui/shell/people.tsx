import Image from "next/image";
import type { Person } from "../../domain/people";
import { PersonFacts } from "./person-facts";
import factStyles from "./person-facts.module.css";
import styles from "./people.module.css";
import shell from "./site.module.css";

export interface PeopleProps {
  title: string;
  people: readonly (Person & { description: string })[];
}

/** Who gives the service, when both do: each one is a piece of skin with facts about them in its spots. */
export function People({ title, people }: PeopleProps) {
  return (
    <section className={styles.people}>
      <h2 className={`${shell.kicker} ${styles.peopleTitle}`}>{title}</h2>
      {people.map(({ name, description, image, facts, profile }) => (
        <article key={name.join(" ")} className={styles.person}>
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 820px) 100vw, 50vw"
            className={`${styles.texture} ${factStyles.drifting}`}
          />
          <PersonFacts facts={facts} />
          <div className={styles.about}>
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
