"use client";

import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

interface LazyLoadProps {
    children: React.ReactNode;
    placeholder?: React.ReactNode;
    rootMargin?: string;
    className?: string;
}

export function LazyLoad({
    children,
    placeholder,
    rootMargin = "200px",
    className = "w-full h-full",
}: LazyLoadProps) {
    const [isVisible, setIsVisible] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin },
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [rootMargin]);

    const fallback = placeholder ?? <Skeleton className="w-full h-full rounded-xl" />;

    return (
        <div ref={containerRef} className={className}>
            {isVisible ? children : fallback}
        </div>
    );
}
