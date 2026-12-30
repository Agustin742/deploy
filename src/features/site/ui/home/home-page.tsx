import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SITE_CONTACT } from "../../domain/contact";
import {
  HOME_BELIEFS,
  HOME_CLOSING,
  HOME_METHOD,
  HOME_NAME,
  HOME_STATEMENT,
  HOME_TEAM,
  HOME_WAYS,
  HOME_WORK,
} from "../../domain/home-content";
import { PRICES_ID } from "../../domain/services";
import { PersonFacts } from "../shell/person-facts";
import { Cta } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { HeroTitle } from "./hero-title";
import { HomeMotion } from "./home-motion";
import styles from "./home.module.css";
import { OldAnchors } from "./old-anchors";
import { OpeningScript } from "./opening-script";
import { Prices } from "./prices";

const SECTIONS: SectionLink[] = [
  { href: "#nosotros", label: "Nosotros" },
  { href: "/eventos", label: "Eventos" },
];

/** Home of Somos Deploy: who we are, and the way to each of the three services. */
export function HomePage({ events }: { events?: ReactNode }) {
  return (
    <SitePage
      sections={SECTIONS}
      pricesHref={`#${PRICES_ID}`}
      motion={<HomeMotion />}
      headerShade="none"
      closing={
        <>
          <h2 className={styles.closingTitle}>{HOME_CLOSING.title}</h2>
          <p>{HOME_CLOSING.paragraphs.join(" ")}</p>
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
      <section className={styles.statement} data-tone="paper" data-part="statement">
        <p>{HOME_STATEMENT.lead}</p>
        <div>
          {HOME_STATEMENT.paragraphs.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </section>
      <Ways />
      <Work />
      <Method />
      <Beliefs />
      <Prices />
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
        {HOME_NAME.map((word) => (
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
        {HOME_WAYS.map(({ id, service, title, thought, offer, branches }) => (
          <article key={id} id={id} className={styles.way} data-part="way">
            <p className={styles.wayName}>{service.name}</p>
            <h2 data-opens-page>
              {title.map((line, i) => (
                <span key={line}>
                  {i > 0 && " "}
                  {line}
                </span>
              ))}
            </h2>
            <p className={styles.thought} data-opens-page>
              {thought}
            </p>
            <p className={styles.offer}>{offer}</p>
            {branches ? (
              <ul className={styles.branches}>
                {branches.map(({ gives, name, path }) => (
                  <li key={path}>
                    <p>{gives}</p>
                    <Discover href={path} name={name} />
                  </li>
                ))}
              </ul>
            ) : (
              <Discover href={service.path} name={service.name} />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function Discover({ href, name }: { href: string; name: string }) {
  return (
    <Link href={href} className={styles.discover}>
      Conocé {name}
      <i aria-hidden="true" />
    </Link>
  );
}

function Work() {
  return (
    <section className={styles.work}>
      <h2 className={shell.kicker}>{HOME_WORK.title}</h2>
      <ul>
        {HOME_WORK.items.map(({ name, detail }) => (
          <li key={name}>
            <h3>{name}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Method() {
  return (
    <section className={styles.method}>
      <h2>
        {HOME_METHOD.title.map((line, i) => (
          <span key={line}>
            {i > 0 && " "}
            {line}
          </span>
        ))}
      </h2>
      <ol>
        {HOME_METHOD.steps.map(({ name, detail }) => (
          <li key={name} data-part="method-step">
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

function Beliefs() {
  return (
    <section className={styles.beliefs} data-tone="paper">
      {HOME_BELIEFS.map(({ name, title, paragraphs }) => (
        <article key={name}>
          <p className={shell.kicker}>{name}</p>
          <h2>{title}</h2>
          <div>
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}

function Team() {
  return (
    <section id="nosotros" className={styles.team}>
      <h2 className={shell.kicker}>{HOME_TEAM.title}</h2>
      <div className={styles.doors}>
        {HOME_TEAM.people.map(({ name, role, about, image, facts, profile }) => (
          <div key={name[0]} className={styles.door}>
            <Image src={image} alt="" width={1000} height={1100} sizes="(max-width: 820px) 100vw, 62vw" />
            <PersonFacts facts={facts} />
            <div className={styles.person}>
              <h3>
                {name[0]}
                <br />
                {name[1]}
              </h3>
              <p className={styles.role}>{role}</p>
              <p>{about}</p>
              {profile && <a {...profile.link}>{profile.label}</a>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
