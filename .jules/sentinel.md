## 2024-05-22 - IP Spoofing in Rate Limiter
**Vulnerability:** The rate limiter blindly trusted the first IP in the `X-Forwarded-For` header, allowing attackers to spoof their IP by prepending a fake IP.
**Learning:** When using `X-Forwarded-For`, the standard behavior is that proxies *append* the client IP. Therefore, the first IP is the client's original IP, but if the client sends a header, it becomes the first one. Relying on the first element without verification allows spoofing.
**Prevention:** Use platform-specific IP detection (like `req.ip` in Next.js) or prioritize headers set by trusted proxies (like `X-Real-IP`) which overwrite user input.
