"use client";

import { Fragment, useLayoutEffect, useRef, useState, type FocusEvent } from "react";
import Link from "next/link";
import { SITE_CONTACT } from "../../domain/contact";
import { HOME_HERO, HOME_WAYS } from "../../domain/home-content";
import { Cta } from "../shell/sections";
import styles from "./home.module.css";

const SETTLE = "cubic-bezier(.16, 1, .3, 1)";

/** 0 is the slogan; 1 to 3 are the needs, in the order of the links. */
const PHRASES: { title: readonly string[]; aside: string }[] = [
  { title: HOME_HERO.title, aside: "" },
  ...HOME_WAYS.map(({ thought, service }) => ({ title: serviceTitle(service.name), aside: thought })),
];

/** "Deploy Your Business" in two lines: "Deploy" alone, then the rest. */
function serviceTitle(name: string): [string, string] {
  const [first, ...rest] = name.split(" ");
  return [first, rest.join(" ")];
}

const movesAllowed = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Big title of the home. Under the pointer, each link writes its own need in the title; `data-way` tells the skin
 * which one is on.
 */
export function HeroTitle() {
  const [way, setWay] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const aside = useRef<HTMLParagraphElement>(null);
  const request = useRef(0);
  const wanted = useRef(0);
  const written = useRef(0);

  /** Takes away what hid the title and brings in the phrase that is written. */
  const reveal = () => {
    const elements = [title.current!, aside.current!];
    elements.forEach((element) => element.getAnimations().forEach((animation) => animation.cancel()));
    if (!movesAllowed()) return;
    [...title.current!.children, aside.current!].forEach((element, i) =>
      element.animate(
        { opacity: [0, 1], filter: ["blur(12px)", "blur(0)"], transform: ["translateY(.22em)", "none"] },
        { duration: 850, delay: i * 90, easing: SETTLE, fill: "backwards" },
      ),
    );
  };

  const write = async (next: number) => {
    if (next === wanted.current) return;
    wanted.current = next;
    const turn = ++request.current;
    if (movesAllowed()) {
      const leaving = [title.current!, aside.current!].map(
        (element) =>
          element.animate(
            { opacity: [1, 0], filter: ["blur(0)", "blur(8px)"] },
            { duration: 200, easing: "ease-in", fill: "forwards" },
          ).finished,
      );
      await Promise.all(leaving).catch(() => undefined);
      if (turn !== request.current || !title.current) return;
    }
    // The pointer came and went before the title changed: React has nothing to write, so nothing else would show it.
    if (next === written.current) reveal();
    else setWay(next);
  };

  useLayoutEffect(() => {
    if (written.current === way) return;
    written.current = way;
    reveal();
  }, [way]);

  const backToSlogan = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) write(0);
  };

  const phrase = PHRASES[way];
  return (
    <div className={styles.stage} data-part="stage" data-way={way}>
      <div className={styles.lead}>
        <h1 ref={title} className={styles.title} aria-label={HOME_HERO.title.join(" ")} data-part="title">
          {phrase.title.map((line) => (
            <Fragment key={line}>
              <span className={styles.line} aria-hidden="true">
                {[...line].map((letter, i) =>
                  letter === " " ? (
                    " "
                  ) : (
                    <span key={i} className={styles.letter} data-letter>
                      {letter}
                    </span>
                  ),
                )}
              </span>{" "}
            </Fragment>
          ))}
        </h1>
        <p ref={aside} className={styles.aside} data-part="aside">
          {phrase.aside}
        </p>
      </div>
      <div className={styles.what} data-part="what">
        <p>{HOME_HERO.lead}</p>
        <Cta link={SITE_CONTACT.general}>{HOME_HERO.action}</Cta>
      </div>
      <nav
        className={styles.needs}
        aria-label="¿Qué necesitás?"
        onPointerLeave={(event) => event.pointerType === "mouse" && write(0)}
        onBlur={backToSlogan}
      >
        {HOME_WAYS.map(({ id, service, need }, i) => (
          <Link
            key={id}
            href={service.path}
            data-part="need"
            data-on={way === i + 1 || undefined}
            onPointerEnter={(event) => event.pointerType === "mouse" && write(i + 1)}
            onFocus={(event) => event.target.matches(":focus-visible") && write(i + 1)}
          >
            {need}
          </Link>
        ))}
      </nav>
    </div>
  );
}
