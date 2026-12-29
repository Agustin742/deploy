import type { ReactNode } from "react";
import Image from "next/image";
import type { ContactLink } from "@/features/offer/domain/contact";
import { FRANCISCA } from "../../domain/people";
import { PersonFacts } from "./person-facts";
import styles from "./site.module.css";

/** The one action of a section: it always opens a WhatsApp chat. */
export function Cta({ link, children }: { link: ContactLink; children: ReactNode }) {
  return (
    <a {...link} className={styles.cta}>
      {children}
    </a>
  );
}

interface IntroProps {
  serviceName: string;
  title: string;
  lead: string;
  note?: string;
  action: ReactNode;
}

/** First screen of a service page. */
export function Intro({ serviceName, title, lead, note, action }: IntroProps) {
  return (
    <div className={styles.intro} data-part="intro">
      <p className={styles.serviceName}>{serviceName}</p>
      <h1>{title}</h1>
      <p className={styles.lead}>{lead}</p>
      <div>
        {action}
        {note && <small>{note}</small>}
      </div>
    </div>
  );
}

interface ReadingProps {
  id?: string;
  title: string;
  paragraphs: readonly string[];
  className?: string;
  children?: ReactNode;
}

/** A few big paragraphs under a small title. */
export function Reading({ id, title, paragraphs, className = "", children }: ReadingProps) {
  return (
    <section id={id} className={`${styles.reading} ${className}`}>
      <h2 className={styles.kicker}>{title}</h2>
      {paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {children}
    </section>
  );
}

interface PersonProps {
  image: string;
  paragraphs: readonly string[];
}

/** Who gives the service, when it is only Francisca: facts about her over a piece of skin. */
export function FranciscaSection({ image, paragraphs }: PersonProps) {
  return (
    <section className={styles.person}>
      <Image src={image} alt="" width={1000} height={1100} sizes="(max-width: 820px) 100vw, 58vw" />
      <div className={styles.personFacts}>
        <PersonFacts facts={FRANCISCA.facts} />
      </div>
      <div>
        <h2>{FRANCISCA.name.join(" ")}</h2>
        {paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
        {FRANCISCA.profile && <a {...FRANCISCA.profile.link}>{FRANCISCA.profile.label}</a>}
      </div>
    </section>
  );
}

export interface Question {
  question: string;
  answer: string;
}

export function Questions({ id, questions }: { id?: string; questions: readonly Question[] }) {
  return (
    <section id={id} className={styles.faq}>
      <h2>Preguntas</h2>
      <div>
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>
              {question}
              <i aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
