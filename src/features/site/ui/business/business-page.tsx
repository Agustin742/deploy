import Image from "next/image";
import {
  BUSINESS_AUDIENCE,
  BUSINESS_CHANGE,
  BUSINESS_CLOSING,
  BUSINESS_HELP,
  BUSINESS_HERO,
  BUSINESS_PERSON,
  BUSINESS_PRICE,
  BUSINESS_PROGRAM,
  BUSINESS_QUESTIONS,
  BUSINESS_SOFTWARE,
  BUSINESS_THOUGHTS,
} from "../../domain/business-content";
import { SITE_CONTACT } from "../../domain/contact";
import { Cta, FranciscaSection, Intro, Questions, Reading } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { BusinessMotion } from "./business-motion";
import styles from "./business.module.css";
import { ProgramSessions } from "./program-sessions";

const SECTIONS: SectionLink[] = [
  { href: "#programa", label: "El programa" },
  { href: "#software", label: "Software" },
];

const bookCall = <Cta link={SITE_CONTACT.business}>{BUSINESS_HERO.action}</Cta>;

/** /negocios: the program for business owners, and the software on its own. */
export function BusinessPage() {
  return (
    <SitePage
      sections={SECTIONS}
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
          <Intro serviceName="Deploy Your Business" {...BUSINESS_HERO} action={bookCall} />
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
      <Help />
      <Software />
      <FranciscaSection image="/site/skin-blue-tall.webp" paragraphs={BUSINESS_PERSON} />
      <Questions questions={BUSINESS_QUESTIONS} />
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
    <section className={styles.price}>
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

function Help() {
  return (
    <section className={styles.help}>
      <h2 className={shell.kicker}>{BUSINESS_HELP.title}</h2>
      <ul>
        {BUSINESS_HELP.items.map(({ problem, help }) => (
          <li key={problem}>
            <h3>{problem}</h3>
            <p>{help}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Software() {
  const { title, lead, terms, action, imageAlt, caption } = BUSINESS_SOFTWARE;
  return (
    <section id="software" className={styles.software} data-tone="blue">
      <div>
        <h2>{title}</h2>
        <p>{lead}</p>
        <p>{terms}</p>
        <Cta link={SITE_CONTACT.software}>{action}</Cta>
      </div>
      <figure data-part="software-figure">
        <Image src="/site/tool.webp" width={1360} height={900} alt={imageAlt} sizes="(max-width: 820px) 100vw, 60vw" />
        <figcaption>{caption}</figcaption>
      </figure>
    </section>
  );
}
