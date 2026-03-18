import { vi } from 'vitest';


vi.mock('@/env', () => {
    return {
        env: {
            NODE_ENV: 'test',
            E2E_BYPASS_AUTH: 'false',
            AUTH_SECRET: 'test-secret',
            INTEGRATION_CONFIG_ENCRYPTION_KEY: 'test-encryption-key',
            NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321',
            NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
            DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/postgres',
            NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
        }
    }
});
