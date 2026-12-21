import { pageMeta } from "@/lib/seo";
import SiteHeader from "../components/SiteHeader";
import styles from "../components/Comparator.module.css";
import GasCheck from "./GasCheck";
import SiteFooter from "../components/SiteFooter";

export const metadata = pageMeta({ title: "Compare gas plans in Victoria: free gas bill check", description: "Compare Victorian gas plans against your own gas bill. Snap your bill and see which plans would cost less for your home. Free, no account needed.", path: "/gas" });

export default function GasPage() {
  return (
    <>
      <SiteHeader active="other" />
      <div className={styles.wrap}>
        <GasCheck />
        <SiteFooter />
      </div>
    </>
  );
}
