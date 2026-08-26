import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
    enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
    compress: true,

    // Playwright and local tooling often hit the app via 127.0.0.1 while
    // `next dev` advertises localhost. Allow both so client chunks hydrate.
    allowedDevOrigins: ["127.0.0.1", "localhost"],

    // This repo lives under a directory that also contains unrelated lockfiles.
    // Pin tracing to the app root so dev workers and production builds do not
    // resolve runtime modules (e.g. pino thread-stream) from the parent tree.
    outputFileTracingRoot: __dirname,
    turbopack: {
        root: __dirname,
    },

    // Optimize package imports for tree-shaking
    experimental: {
        optimizePackageImports: [
            "lucide-react",
            "recharts",
            "@xyflow/react",
            "@tanstack/react-query",
            "@radix-ui/react-dialog",
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-select",
            "@radix-ui/react-popover",
            "@radix-ui/react-tooltip",
        ],
    },

    // Reduce bundle size by optimizing images
    images: {
        formats: ["image/avif", "image/webp"],
    },

    // Security headers
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    {
                        key: "X-DNS-Prefetch-Control",
                        value: "on",
                    },
                    {
                        key: "Strict-Transport-Security",
                        value: "max-age=63072000; includeSubDomains; preload",
                    },
                    {
                        key: "X-Frame-Options",
                        value: "SAMEORIGIN",
                    },
                    {
                        key: "X-Content-Type-Options",
                        value: "nosniff",
                    },
                    {
                        key: "Referrer-Policy",
                        value: "origin-when-cross-origin",
                    },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=()",
                    },
                    {
                        key: "Content-Security-Policy",
                        value: [
                            "default-src 'self'",
                            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
                            "style-src 'self' 'unsafe-inline' https:",
                            "img-src 'self' data: blob: https:",
                            "font-src 'self' data: https:",
                            "connect-src 'self' https://jules.googleapis.com https://*.googleapis.com https://accounts.google.com https://oauth2.googleapis.com https://*.supabase.co wss://*.supabase.co",
                            "frame-ancestors 'self'",
                            "base-uri 'self'",
                            "form-action 'self' https://accounts.google.com",
                            "upgrade-insecure-requests",
                        ].join("; "),
                    },
                ],
            },
        ];
    },
};

export default withBundleAnalyzer(nextConfig);
