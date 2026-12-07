"use client";

import { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocalization } from "@/components/layout/localization-provider";
import autumnDesktop from "../../../public/images/seasonal-hero/desktop/autumn.png";
import christmasDesktop from "../../../public/images/seasonal-hero/desktop/christmas.png";
import halloweenDesktop from "../../../public/images/seasonal-hero/desktop/halloween.png";
import springDesktop from "../../../public/images/seasonal-hero/desktop/spring.png";
import summerDesktop from "../../../public/images/seasonal-hero/desktop/summer.png";
import winterDesktop from "../../../public/images/seasonal-hero/desktop/winter.png";
import autumnMobile from "../../../public/images/seasonal-hero/mobile/autumn.png";
import christmasMobile from "../../../public/images/seasonal-hero/mobile/christmas.png";
import halloweenMobile from "../../../public/images/seasonal-hero/mobile/halloween.png";
import springMobile from "../../../public/images/seasonal-hero/mobile/spring.png";
import summerMobile from "../../../public/images/seasonal-hero/mobile/summer.png";
import winterMobile from "../../../public/images/seasonal-hero/mobile/winter.png";
import {
  getSeasonalCampaign,
  type SeasonalCampaignKey,
} from "@/lib/seasonal-campaign";
import { HomeSparkleRain } from "@/components/home/home-sparkle-rain";

const campaignImages = {
  spring: { desktop: springDesktop, mobile: springMobile },
  summer: { desktop: summerDesktop, mobile: summerMobile },
  autumn: { desktop: autumnDesktop, mobile: autumnMobile },
  winter: { desktop: winterDesktop, mobile: winterMobile },
  halloween: { desktop: halloweenDesktop, mobile: halloweenMobile },
  christmas: { desktop: christmasDesktop, mobile: christmasMobile },
} satisfies Record<SeasonalCampaignKey, { desktop: typeof springDesktop; mobile: typeof springMobile }>;

const campaignCopy: Record<SeasonalCampaignKey, {
  eyebrow: string;
  title: string;
  body: string;
}> = {
  spring: {
    eyebrow: "SPRING CAMPAIGN",
    title: "A softer kind of spring",
    body: "Meet plush friends and cozy touches made for brighter days.",
  },
  summer: {
    eyebrow: "SUMMER CAMPAIGN",
    title: "Make room for sunny days",
    body: "Bring home lighthearted plush companions for every summer adventure.",
  },
  autumn: {
    eyebrow: "AUTUMN CAMPAIGN",
    title: "Cozy up to autumn",
    body: "Find soft companions and warm details for slow, golden days.",
  },
  winter: {
    eyebrow: "WINTER CAMPAIGN",
    title: "A little warmth for winter",
    body: "Wrap your season in comforting plush and cozy touches for home.",
  },
  halloween: {
    eyebrow: "HALLOWEEN CAMPAIGN",
    title: "A little spooky, a lot of soft",
    body: "Meet playful plush companions for the sweetest Halloween surprises.",
  },
  christmas: {
    eyebrow: "CHRISTMAS CAMPAIGN",
    title: "A softer kind of Christmas",
    body: "Share a little warmth with plush friends made for memorable gifting.",
  },
};

export function SeasonalCampaignHero({ initialCampaign }: { initialCampaign: SeasonalCampaignKey }) {
  const [currentCampaign, setCurrentCampaign] = useState(initialCampaign);
  const campaign = currentCampaign;
  const { t } = useLocalization();
  const copy = campaignCopy[campaign];
  const images = campaignImages[campaign];

  useEffect(() => {
    const syncCampaign = () => setCurrentCampaign(getSeasonalCampaign(new Date()));
    syncCampaign();
    const interval = window.setInterval(syncCampaign, 60_000);
    document.addEventListener("visibilitychange", syncCampaign);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", syncCampaign);
    };
  }, []);

  const { props: desktopImage } = getImageProps({
    alt: "",
    src: images.desktop,
    width: 1672,
    height: 941,
    sizes: "100vw",
    quality: 85,
    fetchPriority: "high",
  });
  const { props: mobileImage } = getImageProps({
    alt: "",
    src: images.mobile,
    width: 941,
    height: 1672,
    sizes: "100vw",
    quality: 85,
    fetchPriority: "high",
  });

  return (
    <section className="seasonal-campaign-hero" data-season={campaign} aria-labelledby="seasonal-campaign-title">
      <picture className="seasonal-campaign-hero__picture">
        <source media="(max-width: 767px)" srcSet={mobileImage.srcSet} sizes={mobileImage.sizes} />
        <img {...desktopImage} alt="" className="seasonal-campaign-hero__image" />
      </picture>
      <HomeSparkleRain season={campaign} />
      <div className="seasonal-campaign-hero__copy" aria-live="polite">
        <span className="seasonal-campaign-hero__eyebrow">
          {t(`home.seasonal.${campaign}.eyebrow`, copy.eyebrow)}
        </span>
        <h1 id="seasonal-campaign-title">
          {t(`home.seasonal.${campaign}.title`, copy.title)}
        </h1>
        <p>{t(`home.seasonal.${campaign}.body`, copy.body)}</p>
        <Link className="seasonal-campaign-hero__action" href="/collections/all">
          {t("home.seasonal.cta", "Discover the collection")}
        </Link>
      </div>
    </section>
  );
}
