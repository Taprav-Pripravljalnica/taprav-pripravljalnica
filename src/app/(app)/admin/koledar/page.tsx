import { redirect } from "next/navigation";

// Koledar zaprtij je zdaj na strani »Vloge in urnik«.
export default function KoledarStran() {
  redirect("/admin/urnik");
}
