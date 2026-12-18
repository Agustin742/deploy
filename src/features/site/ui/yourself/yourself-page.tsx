import type { CSSProperties } from "react";
import { SITE_CONTACT } from "../../domain/contact";
import {
  YOURSELF_CLOSING,
  YOURSELF_HERO,
  YOURSELF_METHOD,
  YOURSELF_PERSON,
  YOURSELF_PRICE,
  YOURSELF_QUESTIONS,
  YOURSELF_SAYINGS,
  YOURSELF_SERVICE_NAME,
  YOURSELF_SESSIONS,
} from "../../domain/yourself-content";
import { CountryPrice } from "../shell/country-price";
import { Cta, Draft, FranciscaSection, Intro, Questions, Reading } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import styles from "./yourself.module.css";
import { YourselfMotion } from "./yourself-motion";

const SECTIONS: SectionLink[] = [
  { href: "#sesiones", label: "Las sesiones" },
  { href: "#precio", label: "Precio" },
];

const PRICES = YOURSELF_PRICE.prices.map((price) => ({ ...price, note: YOURSELF_PRICE.note }));

const askOnWhatsapp = <Cta link={SITE_CONTACT.yourself}>{YOURSELF_HERO.action}</Cta>;

/** /personal: four sessions with a psychologist, for something a person wants to change. */
export function YourselfPage() {
  return (
    <SitePage
      sections={SECTIONS}
      motion={<YourselfMotion />}
      legalNote={<span>No atendemos urgencias.</span>}
      closing={
        <>
          <h2>{YOURSELF_CLOSING.title}</h2>
          <p>{YOURSELF_CLOSING.lead}</p>
          {askOnWhatsapp}
        </>
      }
    >
      <section className={styles.hero} data-part="hero">
        <div className={`${shell.stage} ${styles.stage}`}>
          <Intro serviceName={YOURSELF_SERVICE_NAME} {...YOURSELF_HERO} action={askOnWhatsapp} />
          <Sayings />
        </div>
      </section>
      <Reading {...YOURSELF_METHOD} className={styles.method} />
      <Sessions />
      <CountryPrice
        id="precio"
        title={YOURSELF_PRICE.title}
        prices={PRICES}
        tone="coral"
        badge={<Draft>{YOURSELF_PRICE.draft}</Draft>}
      >
        <div>
          <p>{YOURSELF_PRICE.terms}</p>
        </div>
        <div>
          <p>{YOURSELF_PRICE.nextStep}</p>
          {askOnWhatsapp}
        </div>
      </CountryPrice>
      <FranciscaSection image="/site/skin-coral.webp" paragraphs={YOURSELF_PERSON} />
      <Questions questions={YOURSELF_QUESTIONS} />
    </SitePage>
  );
}

/** The four thoughts. Over the skin each one is uncovered by a roll; before that, and without script, they are a plain list. */
function Sayings() {
  return (
    <ul className={styles.says}>
      {YOURSELF_SAYINGS.map((saying) => (
        <li key={saying} data-part="saying">
          <span>{saying}</span>
        </li>
      ))}
    </ul>
  );
}

function Sessions() {
  const { title, draft, sessions } = YOURSELF_SESSIONS;
  return (
    <section id="sesiones" className={styles.sessions}>
      <h2 className={shell.kicker}>
        {title} <Draft>{draft}</Draft>
      </h2>
      <ol>
        {sessions.map(({ word, detail, skinShift }) => (
          <li
            key={word}
            className={styles.session}
            data-part="session"
            style={{ "--shift": `${skinShift}%` } as CSSProperties}
          >
            {/* The word is written twice: the plain one reads, the painted one on top only decorates. */}
            <h3 className={styles.word}>
              {word}
              <span className={styles.painted} aria-hidden="true">
                {word}
              </span>
            </h3>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
