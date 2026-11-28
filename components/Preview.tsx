import React, { forwardRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import DOMPurify from 'dompurify';

import Mermaid from './Mermaid';
import { MarkdownSection } from '../utils/markdown';

/**
 * Annotations are written into the Markdown as raw HTML (`<mark>`, `<u>`), so
 * the preview has to pass that through — but only those tags. Everything else
 * is stripped by the sanitize schema, which is what keeps pasted/imported
 * content from executing anything.
 */
const annotationSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'mark', 'u'],
  attributes: {
    ...defaultSchema.attributes,
    sup: [...(defaultSchema.attributes?.sup ?? []), 'className'],
  },
};

export interface PreviewProps {
  sections: MarkdownSection[];
  isExport?: boolean;
  className?: string;
  zoom?: number;
}

export interface PreviewHandle {
  getContainer: () => HTMLDivElement | null;
}

const markdownComponents = {
  // react-markdown v10 no longer passes `inline` to `code`, so block vs inline
  // has to be decided at the `pre` level: every fenced block arrives wrapped in
  // `pre`, and the inner `code` element is re-rendered here so the inline chip
  // styling never leaks onto a block.
  pre({ node: _node, children, ...props }: any) {
    const child = React.Children.toArray(children)[0] as any;
    const className: string = child?.props?.className ?? '';
    const code = String(child?.props?.children ?? '').replace(/\n$/, '');

    if (/language-mermaid/.test(className)) {
      return (
        <div className="mermaid-wrapper my-4 flex justify-center overflow-visible">
          <Mermaid chart={code} />
        </div>
      );
    }

    return (
      <pre
        {...props}
        className="my-5 overflow-x-auto whitespace-pre-wrap break-words border border-line bg-paper-2 px-5 py-4 rounded-control"
      >
        <code className="font-mono text-[13px] font-normal leading-relaxed text-ink">
          {code}
        </code>
      </pre>
    );
  },
  code({ node: _node, className, children, ...props }: any) {
    return (
      <code
        {...props}
        className={`${className ?? ''} bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] font-medium text-accent rounded-sm`}
      >
        {children}
      </code>
    );
  },
  table: ({ children }: any) => (
    <div className="table-responsive my-6 overflow-x-auto">
      <table className="min-w-full">{children}</table>
    </div>
  ),
  img: ({ src, alt }: any) => (
    <div className="my-8 flex flex-col items-center">
      <img
        src={DOMPurify.sanitize(src || '')}
        alt={DOMPurify.sanitize(alt || '')}
        className="shadow-e2 border border-line rounded-control max-w-full h-auto"
      />
      {alt && (
        <span className="text-[11px] text-muted mt-2 font-medium italic">
          {DOMPurify.sanitize(alt || '')}
        </span>
      )}
    </div>
  ),
};

const Preview = forwardRef<HTMLDivElement, PreviewProps>(
  ({ sections, isExport = false, className = '', zoom = 1 }, ref) => {
    const annotationStyles =
      '[&_mark]:bg-amber-200 [&_mark]:px-0.5 [&_mark]:rounded-sm [&_mark]:text-slate-900 ' +
      '[&_u]:underline [&_u]:decoration-2 [&_u]:decoration-accent [&_u]:underline-offset-4 ' +
      '[&_sup.note-ref]:mx-0.5 [&_sup.note-ref]:rounded [&_sup.note-ref]:bg-accent-soft ' +
      '[&_sup.note-ref]:px-1 [&_sup.note-ref]:py-0.5 [&_sup.note-ref]:text-[0.65em] ' +
      '[&_sup.note-ref]:font-black [&_sup.note-ref]:text-accent';

    // The sheet stays white in both modes: it is the paper being produced, and
    // the tool's surfaces are what darken around it.
    const containerClassName = isExport
      ? `bg-plate w-[210mm] max-w-[210mm] min-h-[297mm] px-[15mm] py-[20mm] text-ink break-words prose-pdf ${annotationStyles}`
      : `bg-plate w-[794px] min-h-[1123px] shrink-0 paper-shadow px-8 py-10 sm:px-[15mm] sm:py-[20mm] md:px-[22mm] md:py-[25mm] text-ink break-words prose-pdf origin-top ${annotationStyles} ${className}`;

    return (
      <div
        ref={ref}
        className={containerClassName}
        style={isExport || zoom === 1 ? undefined : { zoom }}
      >
        {sections.map((section, index) => {
          if (section.type === 'page-break') {
            return (
              <div
                key={`page-break-${index}`}
                className="page-break"
                aria-hidden="true"
              />
            );
          }

          return (
            <section
              key={`section-${index}`}
              data-section-index={index}
              className={`content-section ${section.keepWithNext ? 'keep-with-next' : ''}`}
            >
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[
                  rehypeRaw,
                  [rehypeSanitize, annotationSchema],
                  [rehypeKatex, { strict: false }],
                ]}
                components={markdownComponents}
              >
                {section.content}
              </ReactMarkdown>
            </section>
          );
        })}
      </div>
    );
  }
);

Preview.displayName = 'Preview';

export default Preview;
