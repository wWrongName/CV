import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";
import { caseStories } from "@/lib/workshop/case-stories";
import { projectHref } from "@/lib/workshop/sections";
import { pageMetadata, siteUrl } from "@/lib/seo";

const paasSearchCopy = {
  ru: { title: "Внутренняя PaaS для запуска приложений из Git", description: "Кейс WWN IT Solutions о развёртывании внутренней PaaS. Запуск приложений из GitHub или GitLab в инфраструктуре компании с доступом к сервису и логам." },
  en: { title: "On-premises PaaS for deploying apps from Git", description: "A WWN IT Solutions case study on internal PaaS. Deploy applications from GitHub or GitLab on company infrastructure and get a service URL and logs." },
};

export function projectAlternates(locale: Locale, id: string) {
  return { canonical: `${siteUrl}${projectHref(locale, id)}`, languages: {
    ru: `${siteUrl}${projectHref("ru", id)}`, en: `${siteUrl}${projectHref("en", id)}`,
  } };
}
export function projectMetadata(locale: Locale, id: string): Metadata {
  const story = caseStories[id];
  const searchCopy = id === "paas" ? paasSearchCopy[locale] : null;
  const title = searchCopy?.title ?? story.title[locale];
  const description = searchCopy?.description ?? [story.summary[locale], story.context?.[locale]].filter(Boolean).join(" ");
  const base = pageMetadata(locale, "projects");
  const alternates = projectAlternates(locale, id);
  return { ...base, title: { absolute: `${title} · WWN` }, description, alternates,
    openGraph: { ...base.openGraph, title, description, url: alternates.canonical },
    twitter: { card: "summary", title, description },
  };
}
