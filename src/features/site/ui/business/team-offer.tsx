import { SITE_CONTACT } from "../../domain/contact";
import { TEAM_HOW, TEAM_ID, TEAM_OFFER, TEAM_TOPICS } from "../../domain/team-content";
import { Cta, Reading } from "../shell/sections";
import shell from "../shell/site.module.css";
import styles from "./team-offer.module.css";

/** The training for teams: what it is about, and how it is put together for each one. */
export function TeamOffer() {
  return (
    <>
      <section id={TEAM_ID} className={styles.team} data-tone="paper">
        <h2>{TEAM_OFFER.title}</h2>
        <p className={styles.lead}>{TEAM_OFFER.lead}</p>
        <h3 className={shell.kicker}>{TEAM_TOPICS.title}</h3>
        <ul>
          {TEAM_TOPICS.topics.map(({ title, description }) => (
            <li key={title}>
              {/* The letters move on their own, so the heading is named as a whole. */}
              <h3 aria-label={title} data-part="topic-title">
                {[...title].map((letter, i) => (
                  <span key={i} aria-hidden="true">
                    {letter}
                  </span>
                ))}
              </h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className={styles.melt} data-tone="paper" aria-hidden="true" />
      <Reading className={styles.how} {...TEAM_HOW}>
        <div className={styles.ask}>
          <Cta link={SITE_CONTACT.team}>{TEAM_OFFER.action}</Cta>
          <small>{TEAM_OFFER.note}</small>
        </div>
      </Reading>
    </>
  );
}
