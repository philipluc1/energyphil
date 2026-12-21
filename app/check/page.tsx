import { pageMeta } from "@/lib/seo";
import Comparator from "../components/Comparator";

export const metadata = pageMeta({ title: "Compare electricity plans in Victoria: free bill check", description: "Compare every Victorian electricity plan against your own bill. Upload a photo or PDF, or answer a few questions, and see what each retailer's plan would cost you. About a minute, and free.", path: "/check" });

export default function CheckPage() {
  return <Comparator />;
}
