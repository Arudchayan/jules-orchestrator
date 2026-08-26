import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        globals: true,
        include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
        exclude: ['**/*.bench.test.{ts,tsx}'],
        coverage: {
            reporter: ['text', 'json', 'html'],
            include: ['src/lib/**/*.ts', 'src/components/**/*.tsx'],
            exclude: ['**/*.test.{ts,tsx}', '**/*.d.ts'],
        },
        setupFiles: ['./src/test-setup.ts'],
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
})
