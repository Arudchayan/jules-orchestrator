import { render, screen, fireEvent, act } from '@testing-library/react';
import { MarkdownRenderer } from './markdown-renderer';
import { describe, it, expect, vi } from 'vitest';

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

    it('strips unsafe javascript: markdown links', () => {
        render(<MarkdownRenderer>[Bad](javascript:alert(1))</MarkdownRenderer>);
        expect(screen.queryByRole('link', { name: 'Bad' })).not.toBeInTheDocument();
        expect(screen.getByText('Bad')).toBeInTheDocument();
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
        expect(screen.getByText('console.log("hello")')).toBeInTheDocument();
    });

    it('renders copy button in code blocks and copies text', async () => {
        const code = 'console.log("hello")';
        const writeTextMock = vi.fn().mockResolvedValue(undefined);

        // Mock navigator.clipboard
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                writeText: writeTextMock,
            },
            writable: true,
        });

        render(
            <MarkdownRenderer>
                {`\`\`\`javascript
${code}
\`\`\``}
            </MarkdownRenderer>
        );

        const copyButton = screen.getByRole('button', { name: 'Copy code' });
        expect(copyButton).toBeInTheDocument();

        await act(async () => {
            fireEvent.click(copyButton);
        });

        expect(writeTextMock).toHaveBeenCalledWith(code);
    });
});
