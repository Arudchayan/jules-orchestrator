import type { NextConfig } from "next";
import path from "path";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
    enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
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
                ],
            },
        ];
    },
};

export default withBundleAnalyzer(nextConfig);
