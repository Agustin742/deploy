"use client";

import { useSyncExternalStore } from "react";
import { COUNTRIES, HOME_COUNTRY } from "@/features/offer/domain/prices";

/** The country the person reads the prices in. One choice for the whole site, remembered in the browser. */

const KEY = "somos-deploy-country";
const listeners = new Set<() => void>();
/** Used alone where the browser does not let the page store anything. */
let chosen: string | null = null;

function read(): string {
  try {
    chosen = window.localStorage.getItem(KEY);
  } catch {}
  return chosen && COUNTRIES.includes(chosen) ? chosen : HOME_COUNTRY;
}

function choose(country: string): void {
  chosen = country;
  try {
    window.localStorage.setItem(KEY, country);
  } catch {}
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const useCountry = (): string => useSyncExternalStore(subscribe, read, () => HOME_COUNTRY);

/** The countries, to choose one. It changes every price of the site. */
export function CountryPicker({ className }: { className: string }) {
  const country = useCountry();
  return (
    <div className={className} role="group" aria-label="Elegí tu país">
      {COUNTRIES.map((one) => (
        <button key={one} type="button" aria-pressed={one === country} onClick={() => choose(one)}>
          <span>{one}</span>
        </button>
      ))}
    </div>
  );
}
