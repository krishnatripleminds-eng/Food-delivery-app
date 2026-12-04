import { redirect } from "next/navigation";

export default function OffersRedirectPage() {
  redirect("/discover?view=offers");
}
