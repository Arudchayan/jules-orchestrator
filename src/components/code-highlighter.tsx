"use client";

import React, { useEffect, useRef, useState } from 'react';
import type { SyntaxHighlighterProps } from 'react-syntax-highlighter';

type PrismLightType = React.ComponentClass<SyntaxHighlighterProps> & {
    registerLanguage(name: string, func: unknown): void;
};

type HighlighterModule = {
    PrismLight: PrismLightType;
    vscDarkPlus: Record<string, React.CSSProperties>;
};

let basePromise: Promise<HighlighterModule> | null = null;
const registeredLanguages = new Set<string>();

// Static map of language loaders.  Each entry becomes its own lazy chunk so
// webpack never bundles unused grammars in the initial payload.  Languages
// outside this map fall back to unstyled plain-text display.
const LANGUAGE_LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
    javascript: () => import('react-syntax-highlighter/dist/esm/languages/prism/javascript'),
    typescript: () => import('react-syntax-highlighter/dist/esm/languages/prism/typescript'),
    jsx:        () => import('react-syntax-highlighter/dist/esm/languages/prism/jsx'),
    tsx:        () => import('react-syntax-highlighter/dist/esm/languages/prism/tsx'),
    python:     () => import('react-syntax-highlighter/dist/esm/languages/prism/python'),
    bash:       () => import('react-syntax-highlighter/dist/esm/languages/prism/bash'),
    shell:      () => import('react-syntax-highlighter/dist/esm/languages/prism/bash'),
    sh:         () => import('react-syntax-highlighter/dist/esm/languages/prism/bash'),
    json:       () => import('react-syntax-highlighter/dist/esm/languages/prism/json'),
    yaml:       () => import('react-syntax-highlighter/dist/esm/languages/prism/yaml'),
    yml:        () => import('react-syntax-highlighter/dist/esm/languages/prism/yaml'),
    css:        () => import('react-syntax-highlighter/dist/esm/languages/prism/css'),
    html:       () => import('react-syntax-highlighter/dist/esm/languages/prism/markup'),
    xml:        () => import('react-syntax-highlighter/dist/esm/languages/prism/markup'),
    markdown:   () => import('react-syntax-highlighter/dist/esm/languages/prism/markdown'),
    md:         () => import('react-syntax-highlighter/dist/esm/languages/prism/markdown'),
    sql:        () => import('react-syntax-highlighter/dist/esm/languages/prism/sql'),
    go:         () => import('react-syntax-highlighter/dist/esm/languages/prism/go'),
    rust:       () => import('react-syntax-highlighter/dist/esm/languages/prism/rust'),
    java:       () => import('react-syntax-highlighter/dist/esm/languages/prism/java'),
    c:          () => import('react-syntax-highlighter/dist/esm/languages/prism/c'),
    cpp:        () => import('react-syntax-highlighter/dist/esm/languages/prism/cpp'),
    csharp:     () => import('react-syntax-highlighter/dist/esm/languages/prism/csharp'),
    ruby:       () => import('react-syntax-highlighter/dist/esm/languages/prism/ruby'),
    diff:       () => import('react-syntax-highlighter/dist/esm/languages/prism/diff'),
    graphql:    () => import('react-syntax-highlighter/dist/esm/languages/prism/graphql'),
    docker:     () => import('react-syntax-highlighter/dist/esm/languages/prism/docker'),
    toml:       () => import('react-syntax-highlighter/dist/esm/languages/prism/toml'),
    kotlin:     () => import('react-syntax-highlighter/dist/esm/languages/prism/kotlin'),
    swift:      () => import('react-syntax-highlighter/dist/esm/languages/prism/swift'),
    php:        () => import('react-syntax-highlighter/dist/esm/languages/prism/php'),
    scala:      () => import('react-syntax-highlighter/dist/esm/languages/prism/scala'),
};

function loadBase(): Promise<HighlighterModule> {
    if (!basePromise) {
        basePromise = Promise.all([
            import('react-syntax-highlighter/dist/esm/prism-light'),
            import('react-syntax-highlighter/dist/esm/styles/prism/vsc-dark-plus'),
        ]).then(([syntaxMod, styleMod]) => ({
            PrismLight: syntaxMod.default as unknown as PrismLightType,
            vscDarkPlus: styleMod.default,
        }));
    }
    return basePromise;
}

async function loadForLanguage(language: string): Promise<HighlighterModule> {
    const mod = await loadBase();

    if (language && !registeredLanguages.has(language)) {
        const loader = LANGUAGE_LOADERS[language];
        if (loader) {
            const langMod = await loader().catch(() => null);
            if (langMod) {
                mod.PrismLight.registerLanguage(language, langMod.default);
                registeredLanguages.add(language);
            }
        }
    }

    return mod;
}

interface CodeHighlighterProps {
    language: string;
    children: string;
}

export function CodeHighlighter({ language, children }: CodeHighlighterProps) {
    const [mod, setMod] = useState<HighlighterModule | null>(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        loadForLanguage(language).then((loaded) => {
            if (mountedRef.current) setMod(loaded);
        });
        return () => {
            mountedRef.current = false;
        };
    }, [language]);

    if (mod) {
        const { PrismLight: SyntaxHighlighter, vscDarkPlus } = mod;
        return (
            <SyntaxHighlighter
                style={vscDarkPlus}
                language={language}
                PreTag="div"
                customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
            >
                {children}
            </SyntaxHighlighter>
        );
    }

    return (
        <pre className="p-4 overflow-x-auto">
            <code className="font-mono text-sm">{children}</code>
        </pre>
    );
}
