import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SITE_CONTACT } from "../../domain/contact";
import {
  HOME_CLOSING,
  HOME_METHOD,
  HOME_NAME,
  HOME_STATEMENT,
  HOME_TEAM,
  HOME_WAYS,
  HOME_WORK,
} from "../../domain/home-content";
import { PersonFacts } from "../shell/person-facts";
import personFacts from "../shell/person-facts.module.css";
import { Cta, Words } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { HeroTitle } from "./hero-title";
import { HomeMotion } from "./home-motion";
import styles from "./home.module.css";
import { OldAnchors } from "./old-anchors";
import { OpeningScript } from "./opening-script";

const SECTIONS: SectionLink[] = [
  { href: "#nosotros", label: "Nosotros" },
  { href: "/eventos", label: "Eventos" },
];

/** Home of Somos Deploy: who we are, and the way to each of the four services. */
export function HomePage({ events }: { events?: ReactNode }) {
  return (
    <SitePage
      sections={SECTIONS}
      motion={<HomeMotion />}
      headerShade="none"
      closing={
        <>
          <h2 className={styles.closingTitle}>{HOME_CLOSING.title}</h2>
          <p>{HOME_CLOSING.lead}</p>
          <Cta link={SITE_CONTACT.general}>{HOME_CLOSING.action}</Cta>
        </>
      }
    >
      <OpeningScript />
      <OldAnchors />
      <Opening />
      <section className={styles.hero} data-part="hero">
        <HeroTitle />
      </section>
      <section className={styles.statement} data-part="statement">
        <div data-part="reading">
          <p>
            <Words text={HOME_STATEMENT} />
          </p>
        </div>
      </section>
      <Ways />
      <Work />
      <Method />
      <Team />
      {events}
    </SitePage>
  );
}

/** Only seen while the opening plays. */
function Opening() {
  return (
    <div className={styles.opening} aria-hidden="true">
      <div className={styles.openingPaper} />
      <div className={styles.openingWords}>
        {HOME_NAME.title.map((word) => (
          <span key={word} data-part="opening-word">
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}

function Ways() {
  return (
    <section className={styles.ways} aria-label="A quién acompañamos" data-part="ways">
      <div className={styles.waysStage} data-part="ways-stage">
        <div className={styles.waysPicture} aria-hidden="true" data-part="ways-picture" />
        {HOME_WAYS.map(({ id, service, title, thought, offer }) => (
          <article key={id} id={id} className={styles.way} data-part="way">
            <p className={styles.wayName}>{service.name}</p>
            <h2 data-opens-page>
              <span>{title[0]}</span> <span>{title[1]}</span>
            </h2>
            <p className={styles.thought} data-opens-page>
              {thought}
            </p>
            <p className={styles.offer}>{offer}</p>
            <Link href={service.path} className={styles.discover}>
              Conocé {service.name}
              <i aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function Work() {
  return (
    <section className={styles.work} data-part="work">
      <div className={styles.window} aria-hidden="true" data-part="work-window">
        {HOME_WORK.items.map(({ name, image }, i) => (
          <Image key={name} {...image} alt="" loading="lazy" unoptimized data-on={i === 0 || undefined} />
        ))}
      </div>
      <h2 className={shell.kicker}>{HOME_WORK.title}</h2>
      <ul data-part="work-list">
        {HOME_WORK.items.map(({ name, detail, image }) => (
          <li key={name} data-part="work-row">
            <h3>{name}</h3>
            <p>{detail}</p>
            <Image {...image} alt={image.alt} sizes="(max-width: 820px) 100vw, 1px" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Method() {
  return (
    <section className={styles.method} data-part="method">
      <h2>
        {HOME_METHOD.title.map((line, i) => (
          <span key={line}>
            {i > 0 && " "}
            {line}
          </span>
        ))}
      </h2>
      <ol>
        {HOME_METHOD.steps.map(({ name, detail }, i) => (
          <li key={name} data-part="method-step" style={{ "--skin-x": `${i * 31}%` } as CSSProperties}>
            <div className={styles.step}>
              <div className={styles.flood} aria-hidden="true" />
              <h3>{name}</h3>
              <p>{detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Team() {
  return (
    <section id="nosotros" className={styles.team} data-part="team">
      <h2 className={shell.kicker}>{HOME_TEAM.title}</h2>
      <div className={styles.doors}>
        {HOME_TEAM.people.map(({ name, about, image, facts, profile }) => (
          <div key={name[0]} className={styles.door} data-part="door">
            <Image src={image} alt="" width={1000} height={1100} sizes="(max-width: 820px) 100vw, 62vw" className={personFacts.drifting} />
            <PersonFacts facts={facts} />
            <div className={styles.person}>
              <h3>
                {name[0]}
                <br />
                {name[1]}
              </h3>
              <p>{about}</p>
              {profile && <a {...profile.link}>{profile.label}</a>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
