"use client";

import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import RemarkGfm from 'remark-gfm';
import RemarkBreaks from 'remark-breaks';
import { cn } from '@/lib/utils';
import type { Components } from 'react-markdown';
import { Check, Copy } from '@/components/icons';
import type { Prism as PrismType } from 'react-syntax-highlighter';
import { logger } from '@/lib/logger';

interface MarkdownRendererProps {
    children: string;
    className?: string;
}

const REMARK_PLUGINS = [RemarkGfm, RemarkBreaks];

type SyntaxHighlighterModule = {
    Prism: typeof PrismType;
    vscDarkPlus: Record<string, React.CSSProperties>;
};

let highlighterPromise: Promise<SyntaxHighlighterModule> | null = null;

function loadHighlighter(): Promise<SyntaxHighlighterModule> {
    if (!highlighterPromise) {
        highlighterPromise = Promise.all([
            import('react-syntax-highlighter'),
            import('react-syntax-highlighter/dist/esm/styles/prism'),
        ]).then(([syntaxMod, stylesMod]) => ({
            Prism: syntaxMod.Prism,
            vscDarkPlus: stylesMod.vscDarkPlus,
        }));
    }
    return highlighterPromise;
}

const CodeBlock = ({ inline, className, children, ...props }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean }) => {
    const match = /language-(\w+)/.exec(className || '');
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { node, ...rest } = props as unknown as { node?: unknown } & React.ComponentPropsWithoutRef<'code'>;
    const [isCopied, setIsCopied] = useState(false);
    const [highlighter, setHighlighter] = useState<SyntaxHighlighterModule | null>(null);
    const mountedRef = useRef(true);
    const copyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        mountedRef.current = true;
        if (!inline && match) {
            loadHighlighter().then((mod) => {
                if (mountedRef.current) setHighlighter(mod);
            });
        }
        return () => {
            mountedRef.current = false;
            if (copyResetTimeoutRef.current) {
                clearTimeout(copyResetTimeoutRef.current);
                copyResetTimeoutRef.current = null;
            }
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleCopy = async () => {
        const textToCopy = String(children).replace(/\n$/, '');
        try {
            await navigator.clipboard.writeText(textToCopy);
            if (copyResetTimeoutRef.current) clearTimeout(copyResetTimeoutRef.current);
            setIsCopied(true);
            copyResetTimeoutRef.current = setTimeout(() => {
                copyResetTimeoutRef.current = null;
                if (mountedRef.current) setIsCopied(false);
            }, 2000);
        } catch (err) {
            logger.error({ err }, 'Failed to copy text');
        }
    };

    if (!inline && match) {
        const { Prism: SyntaxHighlighter, vscDarkPlus } = highlighter ?? {};
        return (
            <div className="relative group rounded-lg overflow-hidden my-3 border border-border bg-card">
                <button
                    onClick={handleCopy}
                    className="absolute right-2 top-2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100 transition-all focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={isCopied ? "Copied" : "Copy code"}
                >
                    {isCopied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
                </button>
                {SyntaxHighlighter && vscDarkPlus ? (
                    <SyntaxHighlighter
                        {...rest}
                        style={vscDarkPlus}
                        language={match[1]}
                        PreTag="div"
                        customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
                    >
                        {String(children).replace(/\n$/, '')}
                    </SyntaxHighlighter>
                ) : (
                    <pre className="p-4 overflow-x-auto">
                        <code className="font-mono text-sm">{String(children).replace(/\n$/, '')}</code>
                    </pre>
                )}
            </div>
        );
    }

    return (
        <code className={cn("px-1.5 py-0.5 rounded bg-muted font-mono text-[0.9em]", className)} {...rest}>
            {children}
        </code>
    );
};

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
        <blockquote className="border-l-2 border-border pl-4 italic my-2 opacity-80">
            {children}
        </blockquote>
    ),
    code: CodeBlock,
    table: ({ children }) => (
        <div className="overflow-x-auto my-4 border border-border rounded-lg">
            <table className="w-full text-left border-collapse">{children}</table>
        </div>
    ),
    thead: ({ children }) => <thead className="bg-muted border-b border-border">{children}</thead>,
    tbody: ({ children }) => <tbody>{children}</tbody>,
    tr: ({ children }) => <tr className="border-b border-border last:border-0">{children}</tr>,
    th: ({ children }) => <th className="p-2 font-medium text-xs uppercase tracking-wider opacity-70">{children}</th>,
    td: ({ children }) => <td className="p-2 border-r border-border last:border-0 align-top">{children}</td>,
    hr: () => <hr className="my-4 border-border" />,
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
