import type { Metadata } from "next";
import Link from "next/link";
import { CONTENT_ITEMS, contentLabel } from "@/content";
import styles from "@/content/growth-content.module.css";

export const metadata: Metadata = {
  title: { absolute: "Discover · D2 Copilot" },
  description: "Explora análisis, guías, pro scene y selecciones de comunidad con contexto para tu próximo draft.",
  alternates: { canonical: "/discover" },
  openGraph: { title: "Discover · D2 Copilot", description: "Contenido seleccionado para entender el draft con contexto.", type: "website" },
};

export default function DiscoverPage() {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Discover</p>
        <h1 className={styles.title}>Contenido elegido por su contexto, no por volumen</h1>
        <p className={styles.lede}>Solo publicamos rutas con una pieza editorial concreta, una guía o una selección explicada. No hay páginas automáticas de héroes, parches o torneos sin valor adicional.</p>
      </header>
      <section aria-label="Contenido seleccionado" className={styles.grid}>
        {CONTENT_ITEMS.map((item) => (
          <article className={styles.card} key={item.slug}>
            <p className={styles.eyebrow}>{contentLabel(item.type)}</p>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <Link className={styles.link} href={`/blog/${item.slug}`}>Abrir selección</Link>
          </article>
        ))}
      </section>
      <p className={styles.next}><Link className={styles.link} href="/blog">Leer el Blog editorial</Link></p>
    </main>
  );
}
