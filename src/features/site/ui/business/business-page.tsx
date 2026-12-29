import {
  BUSINESS_AUDIENCE,
  BUSINESS_CHANGE,
  BUSINESS_CLOSING,
  BUSINESS_HAND_OVER,
  BUSINESS_HERO,
  BUSINESS_PEOPLE,
  BUSINESS_PRICE,
  BUSINESS_PROGRAM,
  BUSINESS_QUESTIONS,
  BUSINESS_THOUGHTS,
} from "../../domain/business-content";
import { SITE_CONTACT } from "../../domain/contact";
import { TEAM_ID, TEAM_OFFER, TEAM_QUESTIONS } from "../../domain/team-content";
import { Cta, Intro, Questions, Reading } from "../shell/sections";
import { People } from "../shell/people";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { BusinessMotion } from "./business-motion";
import styles from "./business.module.css";
import { ProgramSessions } from "./program-sessions";
import { TeamOffer } from "./team-offer";

const SECTIONS: SectionLink[] = [
  { href: "#programa", label: "El programa" },
  { href: `#${TEAM_ID}`, label: "Para equipos" },
  { href: "#soltar", label: "Soltar tareas" },
];

const bookCall = <Cta link={SITE_CONTACT.business}>{BUSINESS_HERO.action}</Cta>;

/** /negocios: the program for business owners, the training for their teams, and the tasks an owner can hand over. */
export function BusinessPage() {
  return (
    <SitePage
      sections={SECTIONS}
      pricesHref="#precio"
      motion={<BusinessMotion />}
      closing={
        <>
          <h2>{BUSINESS_CLOSING.title}</h2>
          <p>{BUSINESS_CLOSING.lead}</p>
          {bookCall}
        </>
      }
    >
      <section className={styles.hero} data-part="hero">
        <div className={shell.stage}>
          <Intro
            serviceName="Deploy Your Business"
            {...BUSINESS_HERO}
            action={
              <>
                {bookCall}
                <a href={`#${TEAM_ID}`} className={styles.toTeam}>
                  {TEAM_OFFER.shortcut}
                </a>
              </>
            }
          />
        </div>
      </section>
      <Thoughts />
      <Reading {...BUSINESS_AUDIENCE} />
      <Change />
      <section id="programa" className={styles.program}>
        <h2>{BUSINESS_PROGRAM.title}</h2>
        <p>{BUSINESS_PROGRAM.lead}</p>
        <ProgramSessions sessions={BUSINESS_PROGRAM.sessions} />
      </section>
      <Price />
      <TeamOffer />
      <HandOver />
      <People {...BUSINESS_PEOPLE} />
      <Questions questions={[...BUSINESS_QUESTIONS, ...TEAM_QUESTIONS]} />
    </SitePage>
  );
}

function Thoughts() {
  return (
    <>
      <section className={styles.thoughts} data-tone="lime" data-part="thoughts">
        <h2>{BUSINESS_THOUGHTS.title}</h2>
        <ul>
          {BUSINESS_THOUGHTS.thoughts.map((thought) => (
            <li key={thought} data-part="thought">
              {thought}
            </li>
          ))}
        </ul>
        <p>{BUSINESS_THOUGHTS.closing}</p>
      </section>
      <div className={styles.melt} data-tone="lime" aria-hidden="true" />
    </>
  );
}

function Change() {
  const { nowTitle, afterTitle, pairs, horizon } = BUSINESS_CHANGE;
  return (
    <>
      <section className={styles.change} data-part="change">
        <div>
          <h2>{nowTitle}</h2>
          {pairs.map(({ now }) => (
            <p key={now}>{now}</p>
          ))}
        </div>
        <div>
          <h2>{afterTitle}</h2>
          {pairs.map(({ after }) => (
            <p key={after}>{after}</p>
          ))}
        </div>
      </section>
      <section className={styles.horizon}>
        {horizon.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </section>
    </>
  );
}

function Price() {
  const { currency, amount, terms, afterTitle, after } = BUSINESS_PRICE;
  return (
    <section id="precio" className={styles.price}>
      <p className={styles.amount}>
        <small>{currency}</small> {amount}
      </p>
      <div>
        {terms.map((text) => (
          <p key={text}>{text}</p>
        ))}
        {bookCall}
      </div>
      <div className={styles.afterwards}>
        <h3>{afterTitle}</h3>
        <p>{after}</p>
      </div>
    </section>
  );
}

/** Each task is crossed out as it goes up the screen, and who does it now appears beside it. */
function HandOver() {
  const { title, tasks, terms, action } = BUSINESS_HAND_OVER;
  return (
    <section id="soltar" className={styles.handOver} data-tone="paper" data-part="hand-over">
      <h2 className={shell.kicker}>{title}</h2>
      <ul>
        {tasks.map(({ task, after }) => (
          <li key={task} data-part="task">
            <h3>
              <span>{task}</span>
            </h3>
            <p>{after}</p>
          </li>
        ))}
      </ul>
      <p>
        {terms} <a {...SITE_CONTACT.handOver}>{action}</a>
      </p>
    </section>
  );
}
