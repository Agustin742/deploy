import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { consultLink, contactLink } from "@/features/offer/domain/contact";
import { OFERTA } from "@/features/offer/domain/offer";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import {
  CAREER_CLOSING,
  CAREER_COMPANION,
  CAREER_EXTRAS,
  CAREER_GIFT,
  CAREER_HERO,
  CAREER_PRICE,
  CAREER_QUESTIONS,
  CAREER_SERVICE_NAME,
  CAREER_STEPS,
  CAREER_TOOL,
} from "../../domain/career-content";
import { CountryPrice, type CountryPriceOption } from "../shell/country-price";
import { Cta, Intro, Questions } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { CareerMotion } from "./career-motion";
import styles from "./career.module.css";

const SECTIONS: SectionLink[] = [
  { href: "#herramienta", label: "La herramienta" },
  { href: "#precios", label: "Precios" },
];

const PRICES: CountryPriceOption[] = SESSION_PRICES.map(({ country, base, promo }) => ({
  country,
  amount: promo,
  note: (
    <>
      {CAREER_PRICE.withoutDiscount} <s>{base}</s>
    </>
  ),
}));

/** The offer has one product that is free: the first look at the CV and the LinkedIn profile. */
function freeReviewName(): string {
  const free = OFERTA.productos.find(({ gratis }) => gratis);
  if (!free) throw new Error("The offer has no free product");
  return free.n;
}

const writeUs = <Cta link={contactLink()}>{CAREER_HERO.action}</Cta>;

/** /empleo: accompaniment to find a job in IT, and the tool that comes with it. */
export function CareerPage() {
  return (
    <SitePage
      sections={SECTIONS}
      appLink
      motion={<CareerMotion />}
      legalNote={<p>{CAREER_CLOSING.legalNote}</p>}
      closing={
        <>
          <h2>{CAREER_CLOSING.title}</h2>
          <p>{CAREER_CLOSING.lead}</p>
          <Cta link={contactLink()}>{CAREER_CLOSING.action}</Cta>
        </>
      }
    >
      <Hero />
      <Tool />
      <section className={styles.also}>
        <p>{CAREER_TOOL.also}</p>
      </section>
      <Price />
      <Extras />
      <Gift />
      <Questions id="preguntas" questions={CAREER_QUESTIONS} />
    </SitePage>
  );
}

function Hero() {
  return (
    <section className={styles.hero} data-part="hero">
      <div className={`${shell.stage} ${styles.stage}`}>
        <div className={styles.first} data-part="first">
          <Intro
            serviceName={CAREER_SERVICE_NAME}
            title={CAREER_HERO.title}
            lead={CAREER_HERO.lead}
            note={CAREER_HERO.note}
            action={
              <>
                {writeUs}
                <Link href={APP_PATH} className={styles.signIn}>
                  {CAREER_HERO.signIn}
                </Link>
              </>
            }
          />
        </div>
        <div className={styles.story} data-tone="blue">
          <div className={styles.behindSpot} data-part="behind-spot">
            <h2>{CAREER_COMPANION.title}</h2>
            <p>{CAREER_COMPANION.lead}</p>
          </div>
          <ol className={styles.steps}>
            {CAREER_STEPS.map(({ title, detail }) => (
              <li key={title} data-part="step">
                <div className={styles.stepText} data-part="step-text">
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Tool() {
  const { title, lead, screens } = CAREER_TOOL;
  return (
    <section id="herramienta" className={styles.tool}>
      <h2>{title}</h2>
      <p>{lead}</p>
      <div className={styles.desk} data-part="desk">
        <ol>
          {screens.map(({ title: name, detail, image, width, height }) => (
            <li key={name} className={styles.screen} data-part="tool-screen">
              <h3>{name}</h3>
              <p>{detail}</p>
              <Image src={image} width={width} height={height} alt={`Pantalla de ejemplo: ${name}`} sizes="(max-width: 820px) 100vw, 50vw" />
            </li>
          ))}
        </ol>
        {/* The same screens, piled up beside the text as it goes by. */}
        <div className={styles.pile} aria-hidden="true">
          {screens.map(({ image, width, height, tilt }) => (
            <Image
              key={image}
              src={image}
              width={width}
              height={height}
              alt=""
              sizes="55vw"
              data-part="sheet"
              style={{ "--tilt": `${tilt}deg` } as CSSProperties}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function Price() {
  const [aboutSessions, aboutTool] = CAREER_PRICE.terms;
  return (
    <CountryPrice
      id="precios"
      title={CAREER_PRICE.title}
      prices={PRICES}
      tone="lime"
    >
      <div>
        <p>{aboutSessions}</p>
        <p>{aboutTool}</p>
      </div>
      <div>
        <p>{CAREER_PRICE.access}</p>
        <Cta link={contactLink()}>{CAREER_PRICE.action}</Cta>
      </div>
    </CountryPrice>
  );
}

function Extras() {
  const { title, lead, action, services } = CAREER_EXTRAS;
  return (
    <section id="servicios" className={styles.extras} data-part="extras">
      <h2 className={shell.kicker}>{title}</h2>
      <p>{lead}</p>
      <ul>
        {services.map(({ productName, word, detail }) => (
          <li key={productName} data-part="extra">
            <h3>
              {word}
              {/* Painted copy of the word: screen readers read it once. */}
              <span aria-hidden="true">{word}</span>
            </h3>
            <div>
              <p>{detail}</p>
              <a {...consultLink(productName)} aria-label={`${action}: ${productName}`}>
                {action}
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Gift() {
  return (
    <section className={styles.gift}>
      <div data-part="gift">
        <h2>{CAREER_GIFT.title}</h2>
        <p>{CAREER_GIFT.lead}</p>
        <Cta link={consultLink(freeReviewName())}>{CAREER_GIFT.action}</Cta>
      </div>
    </section>
  );
}
