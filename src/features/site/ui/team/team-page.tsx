import { SITE_CONTACT } from "../../domain/contact";
import {
  TEAM_CLOSING,
  TEAM_HERO,
  TEAM_HOW,
  TEAM_OPENING,
  TEAM_PEOPLE,
  TEAM_QUESTIONS,
  TEAM_TOPICS,
} from "../../domain/team-content";
import { Cta, Draft, Intro, Questions, Reading } from "../shell/sections";
import { People } from "../shell/people";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import styles from "./team.module.css";
import { TeamMotion } from "./team-motion";

const SECTIONS: SectionLink[] = [
  { href: "#temas", label: "Los temas" },
  { href: "#como", label: "Cómo se arma" },
];

const askForMeeting = <Cta link={SITE_CONTACT.team}>{TEAM_HERO.action}</Cta>;

/** /equipos-ia: training for teams that started using AI. */
export function TeamPage() {
  return (
    <SitePage
      sections={SECTIONS}
      motion={<TeamMotion />}
      headerShade="strong"
      closing={
        <>
          <h2>{TEAM_CLOSING.title}</h2>
          <p>{TEAM_CLOSING.lead}</p>
          {askForMeeting}
        </>
      }
    >
      <Hero />
      <Topics />
      <div className={styles.melt} data-tone="paper" aria-hidden="true" />
      <Reading id="como" className={styles.how} {...TEAM_HOW}>
        {askForMeeting}
      </Reading>
      <People {...TEAM_PEOPLE} />
      <Questions questions={TEAM_QUESTIONS} />
    </SitePage>
  );
}

function Hero() {
  return (
    <section className={styles.hero} data-part="hero">
      <div className={`${shell.stage} ${styles.stage}`}>
        <Intro {...TEAM_HERO} action={askForMeeting} />
        <div className={styles.opening} data-part="opening">
          <h2>{TEAM_OPENING.title}</h2>
          <p>{TEAM_OPENING.lead}</p>
        </div>
      </div>
    </section>
  );
}

function Topics() {
  const { title, draft, topics } = TEAM_TOPICS;
  return (
    <section id="temas" className={styles.topics} data-tone="paper">
      <h2 className={`${shell.kicker} ${styles.topicsTitle}`}>
        {title} <Draft>{draft}</Draft>
      </h2>
      <ul>
        {topics.map(({ title: topic, description }) => (
          <li key={topic}>
            {/* The letters move on their own, so the heading is named as a whole. */}
            <h3 aria-label={topic} data-part="topic-title">
              {[...topic].map((letter, i) => (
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
  );
}
