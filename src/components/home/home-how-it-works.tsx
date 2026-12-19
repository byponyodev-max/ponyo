"use client";

import { useLocalization } from "@/components/layout/localization-provider";

const steps = [
  {
    id: "preorder",
    number: "01",
    glyph: "✦",
    titleKey: "home.how.preorder_title",
    title: "Pre-order",
    bodyKey: "home.how.preorder_body",
    body: "Pay now, the maker makes it, and it arrives by the date shown.",
  },
  {
    id: "reserve",
    number: "02",
    glyph: "♡",
    titleKey: "home.how.reserve_title",
    title: "Reserve",
    bodyKey: "home.how.reserve_body",
    body: "Free, for pieces coming soon. You get first access when pre-orders open.",
  },
] as const;

export function HomeHowItWorks() {
  const { t } = useLocalization();
  return (
    <section className="home-how-it-works container" id="how-it-works" aria-labelledby="home-how-it-works-title">
      <div className="section-head">
        <div>
          <p className="eyebrow">{t("home.how.eyebrow", "MADE TO ORDER, MADE WITH CARE")}</p>
          <h2 className="section-title" id="home-how-it-works-title">{t("home.how.title", "How it works")}</h2>
          <p className="section-sub">{t("home.how.sub", "Every Ponyo piece is made by an independent maker. Here’s how you bring one home.")}</p>
        </div>
      </div>
      <ol className="home-how-steps">
        {steps.map((step) => (
          <li className={`home-how-step home-how-step--${step.id}`} key={step.id}>
            <span className="home-how-step-index" aria-hidden="true">{step.number}</span>
            <span className="home-how-step-badge" aria-hidden="true">
              <i>{step.glyph}</i>
            </span>
            <strong>{t(step.titleKey, step.title)}</strong>
            <p>{t(step.bodyKey, step.body)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
