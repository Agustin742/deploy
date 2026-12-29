import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { consultLink, contactLink, whatsappUrl } from "@/features/offer/domain/contact";
import {
  CAREER_CALL,
  CAREER_CLOSING,
  CAREER_COMPANION,
  CAREER_EXTRAS,
  CAREER_HERO,
  CAREER_PATH,
  CAREER_PRICES,
  CAREER_QUESTIONS,
  CAREER_SERVICE_NAME,
  CAREER_STEPS,
  CAREER_TOOL,
} from "../../domain/career-content";
import { ACADEMY } from "../../domain/services";
import { Cta, Intro, Questions } from "../shell/sections";
import { SitePage, type SectionLink } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { CareerMotion } from "./career-motion";
import styles from "./career.module.css";
import type { BuyPlan } from "./payment-dialog";
import { Pricing } from "./pricing";

const SECTIONS: SectionLink[] = [
  { href: "#herramienta", label: "La plataforma" },
];

/** The first step of whoever wants to be accompanied. */
const callLink = contactLink(whatsappUrl(CAREER_CALL.message));

/** /empleo: accompaniment to find a job in any field, and the tool that comes with it. */
export function CareerPage({ buy }: { buy: BuyPlan }) {
  return (
    <SitePage
      sections={SECTIONS}
      pricesHref="#precios"
      appLink
      motion={<CareerMotion />}
      legalNote={<p>{CAREER_CLOSING.legalNote}</p>}
      closing={
        <>
          <h2>{CAREER_CLOSING.title}</h2>
          <p>{CAREER_CLOSING.lead}</p>
          <Cta link={callLink}>{CAREER_CALL.action}</Cta>
          <a href="#precios" className={styles.signIn}>
            {CAREER_CLOSING.tryIt}
          </a>
        </>
      }
    >
      <Hero />
      <Steps />
      <Tool />
      <More />
      <Path />
      <Pricing id="precios" title={CAREER_PRICES.title} sells="career" buy={buy}>
        <p className={styles.toAcademy}>
          {CAREER_PRICES.others} <Link href={ACADEMY.path}>{CAREER_PRICES.academy}</Link>
        </p>
      </Pricing>
      <Extras />
      <Call />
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
            action={
              <>
                <Cta link={callLink}>{CAREER_HERO.action}</Cta>
                <Link href={APP_PATH} className={styles.signIn}>
                  {CAREER_HERO.signIn}
                </Link>
              </>
            }
          />
        </div>
        <div className={styles.behindSpot} data-part="behind-spot">
          <h2>{CAREER_COMPANION.title}</h2>
          {CAREER_COMPANION.paragraphs.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The blue the spot opened goes on here, with the three steps at once. */
function Steps() {
  const { title, steps } = CAREER_STEPS;
  return (
    <>
      <section className={styles.steps} data-tone="blue">
        <h2>{title}</h2>
        <ol>
          {steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className={styles.melt} data-tone="blue" aria-hidden="true" />
    </>
  );
}

function Tool() {
  const { title, paragraphs, screens } = CAREER_TOOL;
  return (
    <section id="herramienta" className={styles.tool}>
      <h2>{title}</h2>
      {paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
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

/** What the platform does besides its screens, and the way to try it. */
function More() {
  const { more, close, action } = CAREER_TOOL;
  return (
    <section className={styles.more}>
      <ul>
        {more.map(({ title, detail }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ul>
      <div>
        <p>{close}</p>
        <a href="#precios" className={shell.cta}>
          {action}
        </a>
      </div>
    </section>
  );
}

function Path() {
  const { title, lead, resultLabel, stages, note } = CAREER_PATH;
  return (
    <section id="proceso" className={styles.path} data-tone="paper">
      <h2>{title}</h2>
      <p>{lead}</p>
      <ol>
        {stages.map(({ title: name, detail, result }) => (
          <li key={name}>
            {/* A strip of skin that grows with each stage */}
            <i aria-hidden="true" />
            <h3>{name}</h3>
            <p>{detail}</p>
            <p className={styles.result}>
              <b>{resultLabel}</b> {result}
            </p>
          </li>
        ))}
      </ol>
      <p className={styles.pathNote}>{note}</p>
    </section>
  );
}

function Extras() {
  const { title, lead, action, asksFor, services } = CAREER_EXTRAS;
  return (
    <section id="servicios" className={styles.extras}>
      <h2 className={shell.kicker}>{title}</h2>
      <p>{lead}</p>
      <ul>
        {services.map(({ word, detail }) => (
          <li key={word} data-part="extra">
            <h3>
              {word}
              {/* Painted copy of the word: screen readers read it once. */}
              <span aria-hidden="true">{word}</span>
            </h3>
            <p>{detail}</p>
          </li>
        ))}
      </ul>
      <Cta link={consultLink(asksFor)}>{action}</Cta>
    </section>
  );
}

function Call() {
  return (
    <section className={styles.gift}>
      <div>
        <h2>{CAREER_CALL.title}</h2>
        <p>{CAREER_CALL.lead}</p>
        <Cta link={callLink}>{CAREER_CALL.action}</Cta>
      </div>
    </section>
  );
}
