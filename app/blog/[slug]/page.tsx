import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { posts, getPost, formatPostDate, listedPosts, type BlogPost } from "@/content/blog";
import "katex/dist/katex.min.css";
import { ArticleActions } from "@/components/article-actions";
import { ArticleVisitors } from "@/components/article-visitors";
import { BrandMark } from "@/components/brand";
import { profile } from "@/content/profile";
import { pageMetadata } from "@/lib/metadata";

export const dynamicParams = false;
export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const post = getPost((await params).slug);
  if (!post) return {};
  const base = pageMetadata(post.seoTitle || post.title, post.description, `/blog/${post.slug}`);
  return {
    ...base,
    ...(post.seoTitle ? { title: { absolute: post.seoTitle } } : {}),
    keywords: post.keywords,
    openGraph: {
      ...base.openGraph,
      type: "article" as const,
      authors: [profile.url],
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      tags: post.tags,
      ...(post.image ? { images: [{ url: post.image.src, width: post.image.width, height: post.image.height, alt: post.image.alt }] } : {}),
    },
    twitter: {
      ...base.twitter,
      ...(post.image ? { images: [{ url: post.image.src, alt: post.image.alt }] } : {}),
    },
    robots: { index: post.published, follow: true },
  };
}

function SeriesNavigation({ post }: { post: BlogPost }) {
  const { series } = post;
  if (!series) return null;
  const siblings = listedPosts.filter((entry) => entry.series?.name === series.name);
  const previous = siblings.find((entry) => entry.series?.part === series.part - 1);
  const next = siblings.find((entry) => entry.series?.part === series.part + 1);
  if (!previous && !next) return null;

  return (
    <nav className="article-series" aria-label={series.name}>
      <h2 className="eyebrow">{series.name}</h2>
      {previous && (
        <Link rel="prev" href={`/blog/${previous.slug}`}>
          <span>← Previous</span>
          {previous.title}
        </Link>
      )}
      {next && (
        <Link rel="next" href={`/blog/${next.slug}`}>
          <span>Next →</span>
          {next.title}
        </Link>
      )}
    </nav>
  );
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const { default: Content } = await post.load();
  const portrait = post.image && post.image.width < post.image.height;
  const showVisitors = post.published && Boolean(
    process.env.VERCEL_ANALYTICS_TOKEN && process.env.VERCEL_ANALYTICS_PROJECT_ID,
  );
  const structuredData = [
    ...(post.published ? [{ "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.description, datePublished: post.publishedAt, author: { "@type": "Person", name: profile.name, url: profile.url }, publisher: { "@type": "Person", name: profile.name, url: profile.url }, mainEntityOfPage: `${profile.url}/blog/${post.slug}`, image: new URL(post.image?.src || "/opengraph-image", profile.url).href, keywords: post.keywords.join(", ") }] : []),
    ...(post.faq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: post.faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) }] : []),
  ];
  return (
    <article className="article-page container">
      {structuredData.map((schema) => <script key={schema["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />)}
      <Link className="back-link" href="/blog">
        ← All notes
      </Link>
      <header className="article-header">
        <div className="post-meta">
          <span className={post.seriesLabel ? "eyebrow" : undefined}>
            {post.seriesLabel || post.category}
          </span>{" "}
          <span className="status-tag">{post.status}</span>
        </div>
        <h1>{post.title}</h1>
        <p>
          {profile.name} · {post.readingTime}
          {post.publishedAt && (
            <>
              {" "}
              ·{" "}
              <time dateTime={post.publishedAt}>
                {formatPostDate(post.publishedAt)}
              </time>
            </>
          )}
          {showVisitors && <ArticleVisitors key={post.slug} slug={post.slug} />}
        </p>
        {post.tags.length > 0 && <ul className="tag-list article-tags" aria-label="Article topics">{post.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
      </header>
      {post.image && (
        <figure className="article-cover">
          <Image
            className={portrait ? "article-image-portrait" : undefined}
            src={post.image.src}
            alt={post.image.alt}
            width={post.image.width}
            height={post.image.height}
            sizes={portrait ? "(max-width: 480px) calc(100vw - 40px), 440px" : "(max-width: 850px) calc(100vw - 40px), 810px"}
            preload
          />
        </figure>
      )}
      <div className="prose">
        <Content />
      </div>
      <SeriesNavigation post={post} />
      <ArticleActions
        title={post.title}
        url={`${profile.url}/blog/${post.slug}`}
      />
      {post.projectSlug && (
        <Link
          className="article-project-link"
          href={`/projects/${post.projectSlug}`}
        >
          Explore the project behind this note{" "}
          <span aria-hidden="true">↗</span>
        </Link>
      )}
      <div className="article-end">
        <BrandMark />
        <p>
          Have a question about this work?
          <br />
          <a href={`mailto:${profile.email}`}>Let’s talk.</a>
        </p>
      </div>
    </article>
  );
}
