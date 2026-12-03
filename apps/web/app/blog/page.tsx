import type { Metadata } from "next";
import Link from "next/link";
import { CONTENT_ITEMS, contentLabel } from "@/content";
import styles from "@/content/growth-content.module.css";

const BLOG_ITEMS = CONTENT_ITEMS.filter((item) => item.type !== "community-feed");

export const metadata: Metadata = {
  title: { absolute: "Blog · D2 Copilot" },
  description: "Análisis, guías y noticias de Dota 2 escritos para tomar mejores decisiones de draft.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "Blog · D2 Copilot", description: "Análisis, guías y noticias de Dota 2 para el draft.", type: "website" },
};

export default function BlogPage() {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>D2 Copilot</p>
        <h1 className={styles.title}>Blog para leer el draft con contexto</h1>
        <p className={styles.lede}>Piezas editoriales versionadas: cada artículo explica una idea, sus límites y cómo llevarla a una partida.</p>
      </header>
      <section aria-label="Artículos del blog" className={styles.grid}>
        {BLOG_ITEMS.map((item) => (
          <article className={styles.card} key={item.slug}>
            <p className={styles.eyebrow}>{contentLabel(item.type)}</p>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <Link className={styles.link} href={`/blog/${item.slug}`}>Leer artículo</Link>
          </article>
        ))}
      </section>
      <p className={styles.next}><Link className={styles.link} href="/discover">Explorar el Community Feed y todas las selecciones</Link></p>
    </main>
  );
}
