
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Button, Badge, SessionStatus } from '../ui';

describe('Button', () => {
    it('renders correctly', () => {
        render(<Button>Click me</Button>);
        expect(screen.getByText('Click me')).toBeInTheDocument();
    });

    it('applies variant classes', () => {
        const { container } = render(<Button variant="destructive">Delete</Button>);
        expect(container.firstChild).toHaveClass('from-red-500');
    });
});

describe('Badge', () => {
    it('renders correctly', () => {
        render(<Badge>Status</Badge>);
        expect(screen.getByText('Status')).toBeInTheDocument();
    });

    it('applies variant classes', () => {
        const { container } = render(<Badge variant="success">Active</Badge>);
        expect(container.firstChild).toHaveClass('text-emerald-300');
    });
});

describe('SessionStatus', () => {
    it('renders correct label for state', () => {
        render(<SessionStatus state="IN_PROGRESS" />);
        expect(screen.getByText('Running')).toBeInTheDocument();
    });

    it('renders unknown state as is', () => {
        render(<SessionStatus state="UNKNOWN_STATE" />);
        expect(screen.getByText('UNKNOWN_STATE')).toBeInTheDocument();
    });

    it('renders active animation for running states', () => {
        const { container } = render(<SessionStatus state="IN_PROGRESS" />);
        expect(container.querySelector('.animate-ping')).toBeInTheDocument();
    });
});
