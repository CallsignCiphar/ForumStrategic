import { redirect } from "next/navigation";
import { previewOnly } from "@/lib/preview";
export default function Concepts() {
  previewOnly();
  redirect("/concepts/a");
}
