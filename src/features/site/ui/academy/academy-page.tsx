import type { CSSProperties } from "react";
import {
  ACADEMY_AUDIENCE,
  ACADEMY_CLOSING,
  ACADEMY_HERO,
  ACADEMY_PRACTICE,
  ACADEMY_PRICE,
  ACADEMY_PROGRAM,
  ACADEMY_QUESTIONS,
} from "../../domain/academy-content";
import { SITE_CONTACT } from "../../domain/contact";
import { PRICING } from "../../domain/pricing-content";
import type { BuyPlan } from "../career/payment-dialog";
import { Pricing } from "../career/pricing";
import { Cta, Questions } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { AcademyMotion } from "./academy-motion";
import styles from "./academy.module.css";

const SECTIONS: SectionLink[] = [{ href: "#programa", label: "El programa" }];

/** /empleo/academy: for whoever accompanies the careers of others, or wants to learn how. */
export function AcademyPage({ buy }: { buy: BuyPlan }) {
  return (
    <SitePage
      sections={SECTIONS}
      pricesHref="#precio"
      appLink
      motion={<AcademyMotion />}
      legalNote={<p>{ACADEMY_CLOSING.legalNote}</p>}
      closing={
        <>
          <h2>{ACADEMY_CLOSING.title}</h2>
          <p>{ACADEMY_CLOSING.lead}</p>
          <Cta link={SITE_CONTACT.academy}>{ACADEMY_CLOSING.action}</Cta>
        </>
      }
    >
      <Hero />
      <Program />
      <Practice />
      <Pricing id="precio" title={ACADEMY_PRICE.title} sells="academy" buy={buy} open={PRICING.openToPay}>
        <Facts />
      </Pricing>
      <Questions questions={ACADEMY_QUESTIONS} />
    </SitePage>
  );
}

/** The name of the page is written with the skin; the scroll goes in through one of its letters. */
function Hero() {
  const { word, service, title, lead, action, program } = ACADEMY_HERO;
  const [start, end] = word;
  return (
    <section className={styles.hero} data-part="hero">
      <div className={styles.letters} aria-hidden="true" data-part="letters">
        <p data-part="word">
          <span>{start}</span>
          <span>
            <span data-part="way-in">{end[0]}</span>
            {end.slice(1)}
          </span>
        </p>
      </div>
      <div className={styles.front}>
        <div className={styles.intro} data-part="intro">
          <p className={styles.service}>{service}</p>
          <h1>{title}</h1>
          <div>
            <p>{lead}</p>
            <a href="#precio" className={shell.cta}>
              {action}
            </a>
            <a href="#programa" className={styles.more}>
              {program}
            </a>
          </div>
        </div>
        <div className={styles.audience} data-part="audience">
          <h2>{ACADEMY_AUDIENCE.title}</h2>
          <div>
            {ACADEMY_AUDIENCE.paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Beside the module being read stands its number, as tall as the screen and made of skin. */
function Program() {
  const { title, modules } = ACADEMY_PROGRAM;
  return (
    <section id="programa" className={styles.program} data-part="program">
      <h2>{title}</h2>
      <div className={styles.desk}>
        <ol>
          {modules.map(({ title: name, detail }, i) => (
            <li key={name} data-part="module">
              <b className={styles.number} aria-hidden="true">
                {i + 1}
              </b>
              <h3>{name}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
        <div className={styles.numbers} aria-hidden="true">
          <div data-part="numbers">
            {modules.map(({ title: name }, i) => (
              <b key={name} style={{ "--piece": `${(i * 37) % 100}%` } as CSSProperties}>
                {i + 1}
              </b>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Practice() {
  const { title, lead, items } = ACADEMY_PRACTICE;
  return (
    <section className={styles.practice} data-tone="paper">
      <div>
        <h2>{title}</h2>
        <p>{lead}</p>
      </div>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function Facts() {
  const { factsTitle, facts } = ACADEMY_PRICE;
  return (
    <div className={styles.facts}>
      <h3>{factsTitle}</h3>
      <dl>
        {facts.map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
