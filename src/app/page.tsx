import styles from "./page.module.css";
import HomeClient from "@/components/HomeClient";

export default function Home() {
  return (
    <main className={styles.main}>
      <HomeClient />
    </main>
  );
}
