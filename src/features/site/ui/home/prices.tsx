"use client";

import Link from "next/link";
import { HOME_PRICES_TITLE, homePrices } from "../../domain/home-content";
import { PRICES_ID } from "../../domain/services";
import { CountryPicker, useCountry } from "../shell/country";
import shell from "../shell/site.module.css";
import styles from "./home.module.css";

/** The price of every service in the chosen country, with the way to its page. */
export function Prices() {
  const country = useCountry();
  return (
    <section id={PRICES_ID} className={styles.prices}>
      <h2 className={shell.kicker}>{HOME_PRICES_TITLE}</h2>
      <CountryPicker className={styles.countries} />
      <ul>
        {homePrices(country).map(({ name, href, amount, detail }) => (
          <li key={name}>
            <Link href={href}>
              <h3>{name}</h3>{" "}
              <p>
                <b>{amount}</b> {detail}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
