import { redirect } from "next/navigation";

export default function ExercisesPage() {
  redirect("/progress?tab=exercises");
}
