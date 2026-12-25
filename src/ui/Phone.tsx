"use client";

import { useRef, useState } from "react";
import { CV, person } from "@/content/profile";
import { contacts, Education } from "./blocks";

const ICON: Record<string, string> = {
  LinkedIn: "M50 46a16 16 0 1 0 0-32 16 16 0 0 0 0 32ZM18 86c0-20 14-30 32-30s32 10 32 30",
  GitHub: "M34 24L10 50l24 26M66 24l24 26-24 26M57 16L43 84",
  Email: "M10 22H90V78H10ZM12 26L50 56 88 26",
  Instagram: "M12 18H88V68H44L24 86V68H12ZM30 36H70M30 50H56",
  Education: "M50 20L94 40 50 60 6 40ZM24 50V72c14 12 38 12 52 0V50M88 43V70",
  CV: "M22 8H62L80 26V92H22ZM60 8V28H80M34 46H66M34 60H66M34 74H52",
};

function Row({ name, value }: { name: string; value: string }) {
  return (
    <>
      <span className="round">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <path d={ICON[name]} />
        </svg>
      </span>
      <strong>{name}</strong>
      <span className="value">{value}</span>
    </>
  );
}

/** What the phone shows: continues pipeline/graphics/out/screen-phone.png once it docks. */
export function Phone() {
  const [school, setSchool] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const show = (on: boolean) => {
    setSchool(on);
    requestAnimationFrame(() => (on ? back : opener).current?.focus({ preventScroll: true }));
  };
  const links = ["LinkedIn", "GitHub", "Email", "Instagram"].map((n) => contacts.find((c) => c.name === n)!);

  return (
    <div className="screen phone" data-screen="phone">
      <div className="screenIn">
        <div hidden={school}>
          <p className="who">{person.name}</p>
          <p className="where">{person.city}</p>
          <ul className="apps">
            {links.map((c) => (
              <li key={c.name}>
                <a href={c.href}>
                  <Row name={c.name} value={c.label} />
                </a>
              </li>
            ))}
            <li>
              <button ref={opener} type="button" onClick={() => show(true)}>
                <Row name="Education" value="TU Darmstadt, B.Sc. CS" />
              </button>
            </li>
            <li>
              <a href={CV} download>
                <Row name="CV" value="PDF download" />
              </a>
            </li>
          </ul>
        </div>
        <div className="school" hidden={!school}>
          <button ref={back} type="button" onClick={() => show(false)}>
            Back
          </button>
          <h3>Education</h3>
          <Education />
        </div>
      </div>
    </div>
  );
}
