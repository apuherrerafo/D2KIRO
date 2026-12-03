import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdPlacement } from "@/components/ads";
import { ContentViewTracker } from "@/content/ContentViewTracker";
import { CONTENT_ITEMS, contentLabel, getContentBySlug, type ContentItem } from "@/content";
import styles from "@/content/growth-content.module.css";

type BlogArticlePageProps = { params: Promise<{ slug: string }> };

function CommunityVideos({ videos }: { videos: ContentItem["videos"] }) {
  if (!videos || videos.length === 0) return null;
  return <ul aria-label="Videos seleccionados" className={styles.videos}>{videos.map((video) => <li key={video.url}><a className={styles.link} href={video.url} rel="noopener noreferrer" target="_blank">{video.title}</a></li>)}</ul>;
}

export function generateStaticParams() {
  return CONTENT_ITEMS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = getContentBySlug(slug);
  if (item === null) return {};
  return {
    title: { absolute: `${item.title} · D2 Copilot` },
    description: item.description,
    alternates: { canonical: `/blog/${item.slug}` },
    openGraph: {
      title: item.title,
      description: item.description,
      type: "article",
      publishedTime: item.publishedAt,
      modifiedTime: item.updatedAt,
    },
  };
}

export default async function BlogArticlePage({ params }: BlogArticlePageProps) {
  const { slug } = await params;
  const item = getContentBySlug(slug);
  if (item === null) notFound();

  return (
    <main className={`${styles.page} ${styles.article}`}>
      <ContentViewTracker contentId={item.slug} contentType={item.type} />
      <article>
        <header className={styles.articleHeader}>
          <p className={styles.eyebrow}>{contentLabel(item.type)}</p>
          <h1 className={styles.title}>{item.title}</h1>
          <p className={styles.lede}>{item.description}</p>
          <p className={styles.meta}>Publicado {item.publishedAt} · versión {item.version}</p>
        </header>
        <div className={styles.articleBody}>
          <p>{item.body[0]}</p>
          <AdPlacement placement="content-inline" />
          <p>{item.body[1]}</p>
          <CommunityVideos videos={item.videos} />
        </div>
      </article>
      <nav aria-label="Lecturas relacionadas" className={styles.next}>
        <Link className={styles.link} href="/blog">Volver al Blog</Link>
        <Link className={styles.link} href="/discover">Descubrir más contenido</Link>
      </nav>
    </main>
  );
}
