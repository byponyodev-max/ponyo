"use client";

import { useLocalization } from "@/components/layout/localization-provider";

const steps = [
  {
    id: "preorder",
    number: "01",
    glyph: "✦",
    titleKey: "home.how.preorder_title",
    title: "Order",
    bodyKey: "home.how.preorder_body",
    body: "Payment is taken when you order. The estimated delivery date is shown before payment, and tracking is provided once the order ships.",
  },
  {
    id: "reserve",
    number: "02",
    glyph: "♡",
    titleKey: "home.how.reserve_title",
    title: "Reserve",
    bodyKey: "home.how.reserve_body",
    body: "Free and non-binding — simply tell us which pieces you love.",
  },
] as const;

export function HomeHowItWorks() {
  const { t } = useLocalization();
  return (
    <section className="home-how-it-works container" id="how-it-works" aria-labelledby="home-how-it-works-title">
      <div className="section-head">
        <div>
          <p className="eyebrow">{t("home.how.eyebrow", "A THOUGHTFUL WAY TO SHOP")}</p>
          <h2 className="section-title" id="home-how-it-works-title">{t("home.how.title", "How it works")}</h2>
          <p className="section-sub">{t("home.how.sub", "Clear details, an estimated delivery date, and thoughtful finds from independent makers.")}</p>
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
