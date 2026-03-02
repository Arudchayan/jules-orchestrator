import type { NextConfig } from "next";
import path from "path";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
    enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
    // Prevent Next from inferring the tracing root based on parent-level lockfiles.
    outputFileTracingRoot: path.resolve(__dirname),

    // Enable build cache for faster rebuilds
    cache: true,

    // Compress responses
    compress: true,

    // Enable SWC minification (default, but explicit)
    swcMinify: true,

    // Optimize package imports for tree-shaking
    experimental: {
        optimizePackageImports: [
            "lucide-react",
            "recharts",
            "@tanstack/react-query",
            "@radix-ui/react-dialog",
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-select",
            "@radix-ui/react-popover",
            "@radix-ui/react-tooltip",
        ],
    },
    // Prevent Next from inferring the tracing root based on parent-level lockfiles.
    outputFileTracingRoot: path.resolve(__dirname),

    // Compress responses
    compress: true,

    // Optimize package imports for tree-shaking
    experimental: {
        optimizePackageImports: [
            "lucide-react",
            "recharts",
            "@tanstack/react-query",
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
                            "connect-src 'self' https://jules.googleapis.com https://*.googleapis.com https://accounts.google.com https://oauth2.googleapis.com",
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
