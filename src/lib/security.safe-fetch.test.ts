import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import http from 'http';
import { EventEmitter } from 'events';

// Hoisted mock function
const { mockLookup } = vi.hoisted(() => {
  return { mockLookup: vi.fn() };
});

// Mock module using the hoisted function
vi.mock('dns/promises', () => {
  return {
    lookup: mockLookup,
    default: { lookup: mockLookup }
  };
});

import { safeFetch } from './security';

describe('safeFetch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should resolve safe IP and make request', async () => {
    // Mock successful DNS resolution to a public IP
    mockLookup.mockResolvedValue({ address: '93.184.216.34', family: 4 });

    const req = new EventEmitter();
    (req as any).end = vi.fn();
    (req as any).write = vi.fn();

    const requestSpy = vi.spyOn(http, 'request').mockImplementation((url: any, options: any, cb: any) => {
        const hostname = url instanceof URL ? url.hostname : new URL(url).hostname;

        if (options.lookup) {
           options.lookup(hostname, {}, (err: any, address: string, family: number) => {
               if (err) {
                   req.emit('error', err);
               } else {
                   const res = new EventEmitter();
                   (res as any).statusCode = 200;
                   (res as any).statusMessage = 'OK';
                   if (cb) cb(res);

                   process.nextTick(() => {
                       res.emit('data', Buffer.from('{"success":true}'));
                       res.emit('end');
                   });
               }
           });
        }
        return req as any;
    });

    const res = await safeFetch('http://example.com/api');

    expect(res.ok).toBe(true);
    expect(await res.json()).toEqual({ success: true });
    expect(mockLookup).toHaveBeenCalledWith('example.com');
  });

  it('should reject unsafe IP (private range)', async () => {
    // Mock DNS resolution to loopback
    mockLookup.mockResolvedValue({ address: '127.0.0.1', family: 4 });

    const req = new EventEmitter();
    (req as any).end = vi.fn();

    vi.spyOn(http, 'request').mockImplementation((url: any, options: any, cb: any) => {
        const hostname = url instanceof URL ? url.hostname : new URL(url).hostname;

        if (options.lookup) {
           options.lookup(hostname, {}, (err: any, address: string, family: number) => {
               if (err) {
                   req.emit('error', err);
               }
           });
        }
        return req as any;
    });

    await expect(safeFetch('http://localhost')).rejects.toThrow('Unsafe IP address resolved: 127.0.0.1');
  });

  it('should pass Host header', async () => {
    mockLookup.mockResolvedValue({ address: '93.184.216.34', family: 4 });

    const req = new EventEmitter();
    (req as any).end = vi.fn();

    let capturedOptions: any;

    vi.spyOn(http, 'request').mockImplementation((url: any, options: any, cb: any) => {
        capturedOptions = options;
        const hostname = url instanceof URL ? url.hostname : new URL(url).hostname;

        if (options.lookup) {
            options.lookup(hostname, {}, (err: any) => {
                if (!err && cb) {
                     const res = new EventEmitter();
                     (res as any).statusCode = 200;
                     if(cb) cb(res);
                     res.emit('end');
                }
            });
        }
        return req as any;
    });

    await safeFetch('http://example.com/api');

    expect(capturedOptions.headers).toHaveProperty('Host', 'example.com');
  });
});
