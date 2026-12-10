import { redirect } from "next/navigation";
import { site } from "@/content/site";

/** The in-app room form is not used. Every visit goes to the current Wayground quiz. */
export default function QuizPage() {
  redirect(site.quizUrl);
}
