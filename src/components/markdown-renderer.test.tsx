import { render, screen } from '@testing-library/react';
import { MarkdownRenderer } from './markdown-renderer';
import { describe, it, expect } from 'vitest';

describe('MarkdownRenderer', () => {
    it('renders basic text', () => {
        render(<MarkdownRenderer>Hello World</MarkdownRenderer>);
        expect(screen.getByText('Hello World')).toBeInTheDocument();
    });

    it('renders markdown headers', () => {
        render(<MarkdownRenderer># Heading 1</MarkdownRenderer>);
        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading).toHaveTextContent('Heading 1');
        expect(heading).toHaveClass('text-lg font-bold');
    });

    it('renders markdown links', () => {
        render(<MarkdownRenderer>[Link](https://example.com)</MarkdownRenderer>);
        const link = screen.getByRole('link', { name: 'Link' });
        expect(link).toHaveAttribute('href', 'https://example.com');
        expect(link).toHaveAttribute('target', '_blank');
    });

    it('renders code blocks', () => {
        const code = 'console.log("hello")';
        render(
            <MarkdownRenderer>
                {`\`\`\`javascript
${code}
\`\`\``}
            </MarkdownRenderer>
        );
        // SyntaxHighlighter splits text into spans, so we check for tokens
        expect(screen.getByText('console')).toBeInTheDocument();
        expect(screen.getByText('log')).toBeInTheDocument();
        expect(screen.getByText('"hello"')).toBeInTheDocument();
    });
});
