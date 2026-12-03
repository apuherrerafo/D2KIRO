import type { ContentType } from "@/lib/analytics";

export type CommunityVideo = { title: string; url: string };

export type ContentItem = {
  body: readonly string[];
  description: string;
  publishedAt: string;
  slug: string;
  title: string;
  type: ContentType;
  updatedAt: string;
  version: "1.0.0";
  videos?: readonly CommunityVideo[];
};

export const CONTENT_ITEMS: readonly ContentItem[] = [
  {
    body: [
      "Un análisis de parche útil empieza por las decisiones que cambian el draft, no por una lista interminable de números. Al abrir una nota de actualización, marca primero los héroes que cambian su ventana de poder, los objetos que alteran el ritmo y las interacciones que cierran o abren respuestas.",
      "Después llévalo a una partida concreta: identifica una prioridad, una respuesta posible y una condición para abandonar el plan. Esa estructura evita convertir cada cambio de balance en una certeza antes de tener datos de partidas suficientes.",
    ],
    description: "Un marco para traducir un parche nuevo en decisiones de draft verificables.",
    publishedAt: "2026-12-01",
    slug: "patch-analysis-from-notes-to-draft",
    title: "Patch Analysis: de las notas al siguiente draft",
    type: "patch-analysis",
    updatedAt: "2026-12-01",
    version: "1.0.0",
  },
  {
    body: [
      "Mirar una serie profesional sirve cuando separamos ejecución de información estratégica. Antes del primer pick, anota qué equipo protege el último pick, qué flexibilidad conserva y qué amenaza quiere forzar en las líneas.",
      "Al terminar, vuelve a los dos momentos que condicionaron el mapa: el primer cruce de prioridades y el primer ajuste. El objetivo no es copiar cinco héroes, sino aprender qué evidencia hizo que una composición fuera razonable en ese contexto.",
    ],
    description: "Cómo usar una serie profesional para entrenar lectura de prioridades, no imitaciones ciegas.",
    publishedAt: "2026-12-01",
    slug: "pro-scene-read-the-draft",
    title: "Pro Scene: mirar el draft antes de mirar el resultado",
    type: "pro-scene",
    updatedAt: "2026-12-01",
    version: "1.0.0",
  },
  {
    body: [
      "D2 Copilot abre su etapa de soft launch con una promesa pequeña y comprobable: ayudarte a preparar y leer decisiones de draft sin esconder la incertidumbre. Las recomendaciones enseñan su evidencia y distinguen cuando faltan datos.",
      "Durante esta etapa el producto aprende de recorridos agregados y de feedback explícito. El registro, las activaciones y los permisos siguen teniendo su fuente de verdad en la base de datos; esta capa editorial no los reemplaza.",
    ],
    description: "D2 Copilot comienza su soft launch con una experiencia de draft explicable.",
    publishedAt: "2026-12-01",
    slug: "d2-copilot-soft-launch",
    title: "Noticias: D2 Copilot inicia su soft launch",
    type: "news",
    updatedAt: "2026-12-01",
    version: "1.0.0",
  },
  {
    body: [
      "Antes de entrar a cola, reduce tu preparación a tres preguntas: qué posiciones jugarás, qué héroes realmente puedes ejecutar y qué elecciones dejarás fuera si el draft las vuelve malas. Un pool pequeño y honesto da mejores decisiones que una lista enciclopédica.",
      "En la partida, revisa el primer pick y el primer ban que cambian tu plan. No necesitas narrar todo el draft: guarda la decisión, la alternativa y el motivo. Esa revisión corta crea material útil para la próxima sesión.",
    ],
    description: "Una rutina breve para convertir práctica, pool y revisión en mejores decisiones de draft.",
    publishedAt: "2026-12-01",
    slug: "draft-basics",
    title: "Guía: una rutina de draft que cabe antes de una partida",
    type: "guide",
    updatedAt: "2026-12-01",
    version: "1.0.0",
  },
  {
    body: [
      "La recomendación más útil no es siempre el héroe con la cifra más alta. Es la elección cuyo porqué puedes comprobar: encaja con una posición, responde a una amenaza visible y no depende de una suposición que la partida todavía no confirmó.",
      "Por eso un buen coach necesita expresar la confianza. Cuando el contexto es incompleto, la salida correcta es una opción condicionada y una pregunta para el jugador, no una certeza decorativa.",
    ],
    description: "Por qué la evidencia y la incertidumbre hacen más útil una recomendación de draft.",
    publishedAt: "2026-12-01",
    slug: "evidence-over-certainty",
    title: "Análisis: la mejor recomendación enseña su incertidumbre",
    type: "original-analysis",
    updatedAt: "2026-12-01",
    version: "1.0.0",
  },
  {
    body: [
      "El Community Feed reúne piezas que ayudan a mirar Dota con intención: una fuente oficial para novedades y un espacio de análisis de partidas. Los enlaces se abren fuera de D2 Copilot; no incrustamos reproductores ni cargamos rastreadores de terceros en esta página.",
      "Cuando una selección deje de aportar contexto, se reemplaza en una nueva versión editorial. El feed no genera páginas automáticas: cada entrada necesita una razón de lectura o de práctica.",
    ],
    description: "Dos puntos de partida seleccionados para seguir novedades y análisis de la comunidad.",
    publishedAt: "2026-12-01",
    slug: "community-video-feed",
    title: "Community Feed: dos fuentes para seguir el juego con contexto",
    type: "community-feed",
    updatedAt: "2026-12-01",
    version: "1.0.0",
    videos: [
      { title: "Dota 2 — videos oficiales", url: "https://www.youtube.com/@dota2/videos" },
      { title: "DotaCinema — análisis y comunidad", url: "https://www.youtube.com/@DotaCinema/videos" },
    ],
  },
];

export function getContentBySlug(slug: string): ContentItem | null {
  return CONTENT_ITEMS.find((item) => item.slug === slug) ?? null;
}

export function contentLabel(type: ContentType): string {
  const labels: Record<ContentType, string> = {
    "patch-analysis": "Patch Analysis",
    "pro-scene": "Pro Scene",
    news: "Noticias",
    guide: "Guía",
    "original-analysis": "Análisis",
    "community-feed": "Community Feed",
  };
  return labels[type];
}
