"use client";

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import RemarkGfm from 'remark-gfm';
import RemarkBreaks from 'remark-breaks';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';

// Dynamically import SyntaxHighlighter to keep it out of the main bundle
const SyntaxHighlighter = dynamic(
    () => import('react-syntax-highlighter').then((mod) => mod.Prism),
    { ssr: false }
);

const stylePromise = import('react-syntax-highlighter/dist/esm/styles/prism').then(mod => mod.vscDarkPlus);
import type { Components } from 'react-markdown';
import { Check, Copy } from '@/components/icons';

interface MarkdownRendererProps {
    children: string;
    className?: string;
}

// Optimization: Define plugins outside component to ensure referential stability
const REMARK_PLUGINS = [RemarkGfm, RemarkBreaks];

const CodeBlock = ({ inline, className, children, ...props }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean }) => {
    const match = /language-(\w+)/.exec(className || '');
    // Extract node to avoid passing it to DOM elements
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { node, ...rest } = props as unknown as { node?: unknown } & React.ComponentPropsWithoutRef<'code'>;
    const [isCopied, setIsCopied] = useState(false);

    const handleCopy = async () => {
        const textToCopy = String(children).replace(/\n$/, '');
        try {
            await navigator.clipboard.writeText(textToCopy);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    const [styleObj, setStyleObj] = useState<Record<string, React.CSSProperties>>({});

    React.useEffect(() => {
        stylePromise.then(s => setStyleObj(s));
    }, []);

    return !inline && match ? (
        <div className="relative group rounded-lg overflow-hidden my-3 border border-white/10 bg-[#1e1e1e]">
            <button
                onClick={handleCopy}
                className="absolute right-2 top-2 p-1.5 rounded-md text-white/50 hover:text-white hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white/20"
                aria-label={isCopied ? "Copied" : "Copy code"}
            >
                {isCopied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </button>
            <SyntaxHighlighter
                {...rest}
                style={styleObj}
                language={match[1]}
                PreTag="div"
                customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
            >
                {String(children).replace(/\n$/, '')}
            </SyntaxHighlighter>
        </div>
    ) : (
        <code className={cn("px-1.5 py-0.5 rounded bg-black/20 font-mono text-[0.9em]", className)} {...rest}>
            {children}
        </code>
    );
};

// Optimization: Define components map outside to prevent re-creation on every render
const MARKDOWN_COMPONENTS: Components = {
    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
    a: ({ href, children }) => (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-current/50 hover:decoration-current hover:opacity-80 transition-opacity"
        >
            {children}
        </a>
    ),
    ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
    ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
    li: ({ children }) => <li>{children}</li>,
    h1: ({ children }) => <h1 className="text-lg font-bold mt-4 mb-2">{children}</h1>,
    h2: ({ children }) => <h2 className="text-base font-bold mt-3 mb-2">{children}</h2>,
    h3: ({ children }) => <h3 className="text-sm font-bold mt-3 mb-1">{children}</h3>,
    h4: ({ children }) => <h4 className="text-xs font-bold mt-2 mb-1 uppercase tracking-wider opacity-80">{children}</h4>,
    blockquote: ({ children }) => (
        <blockquote className="border-l-2 border-white/20 pl-4 italic my-2 opacity-80">
            {children}
        </blockquote>
    ),
    code: CodeBlock,
    table: ({ children }) => (
        <div className="overflow-x-auto my-4 border border-white/10 rounded-lg">
            <table className="w-full text-left border-collapse">{children}</table>
        </div>
    ),
    thead: ({ children }) => <thead className="bg-white/5 border-b border-white/10">{children}</thead>,
    tbody: ({ children }) => <tbody>{children}</tbody>,
    tr: ({ children }) => <tr className="border-b border-white/5 last:border-0">{children}</tr>,
    th: ({ children }) => <th className="p-2 font-medium text-xs uppercase tracking-wider opacity-70">{children}</th>,
    td: ({ children }) => <td className="p-2 border-r border-white/5 last:border-0 align-top">{children}</td>,
    hr: () => <hr className="my-4 border-white/10" />,
};

export const MarkdownRenderer = React.memo(function MarkdownRenderer({ children, className }: MarkdownRendererProps) {
    return (
        <div className={cn("text-sm leading-relaxed", className)}>
            <ReactMarkdown
                remarkPlugins={REMARK_PLUGINS}
                components={MARKDOWN_COMPONENTS}
            >
                {children}
            </ReactMarkdown>
        </div>
    );
});
