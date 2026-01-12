import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
};

export default nextConfig;
