import { PreorderReminderUnsubscribeForm } from "./preorder-reminder-unsubscribe-form";

type PreorderReminderUnsubscribePageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function PreorderReminderUnsubscribePage({ searchParams }: PreorderReminderUnsubscribePageProps) {
  const search = await searchParams;
  const token = typeof search.token === "string" ? search.token : "";
  return <main className="preorder-reminder-unsubscribe-page"><PreorderReminderUnsubscribeForm token={token} /></main>;
}
