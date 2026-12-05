/** JSON-LD uses only the page's own verified content; escape HTML delimiters before embedding. */
export function StructuredData({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function websiteData(origin: string) {
  return { "@context": "https://schema.org", "@type": "WebSite", name: "ggcopilot", url: `${origin}/`, inLanguage: "en" };
}

export function faqData(questions: readonly { question: string; answer: string }[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) };
}
