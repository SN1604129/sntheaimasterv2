import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { isValidElement } from "react";
import { CodeBlock } from "@/components/code-block";

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    table: (props) => (
      <div className="article-table markdown-table" role="region" aria-label="Scrollable table" tabIndex={0}>
        <table {...props} />
      </div>
    ),
    pre: ({ children, ...props }) => {
      const language = isValidElement<{ className?: string }>(children)
        ? children.props.className?.match(/\blanguage-([\w-]+)/)?.[1]
        : undefined;
      return <CodeBlock language={language} {...props}>{children}</CodeBlock>;
    },
    li: ({ children, ...props }) => {
      // A bold question and its answer share a list item separated by a Markdown soft break.
      if (Array.isArray(children) && children.length === 2) {
        const [question, answer] = children;
        if (isValidElement(question) && question.type === "strong" &&
            typeof answer === "string" && answer.startsWith("\n")) {
          return <li {...props} className="article-question">{question}<p>{answer.trim()}</p></li>;
        }
      }
      return <li {...props}>{children}</li>;
    },
    a: ({ href = "", children, ...props }) =>
      href.startsWith("/") ? (
        <Link href={href} {...props}>
          {children}
        </Link>
      ) : (
        <a href={href} {...props} rel="noreferrer">
          {children}
        </a>
      ),
    ...components,
  };
}
