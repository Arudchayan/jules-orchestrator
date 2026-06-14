import fs from "node:fs/promises";
import path from "node:path";

const cwd = process.cwd();

async function safeStat(targetPath) {
    try {
        return await fs.stat(targetPath);
    } catch {
        return null;
    }
}

async function walkFiles(dirPath, collector, ignoredDirNames = new Set()) {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            if (ignoredDirNames.has(entry.name)) {
                continue;
            }
            await walkFiles(fullPath, collector, ignoredDirNames);
            continue;
        }
        if (!entry.isFile()) {
            continue;
        }
        const stat = await safeStat(fullPath);
        if (!stat) {
            continue;
        }
        collector.push({ filePath: fullPath, size: stat.size });
    }
}

function bytesToMB(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2);
}

function logSection(title) {
    console.log(`\n=== ${title} ===`);
}

async function printDirectoryDiagnostics(relativeDir, options = {}) {
    const ignoredDirNames = options.ignoredDirNames || [];
    const fullDir = path.join(cwd, relativeDir);
    const dirStat = await safeStat(fullDir);

    if (!dirStat || !dirStat.isDirectory()) {
        console.log(`${relativeDir}: not found`);
        return;
    }

    const files = [];
    await walkFiles(fullDir, files, new Set(ignoredDirNames));

    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    const topFiles = [...files]
        .sort((a, b) => b.size - a.size)
        .slice(0, 10)
        .map((file) => ({
            filePath: path.relative(cwd, file.filePath),
            sizeMB: bytesToMB(file.size),
            bytes: file.size,
        }));

    console.log(`${relativeDir} file count: ${files.length}`);
    console.log(`${relativeDir} total size MB: ${bytesToMB(totalSize)}`);

    if (topFiles.length === 0) {
        console.log(`${relativeDir} top files: none`);
        return;
    }

    console.log(`${relativeDir} top 10 largest files:`);
    for (const file of topFiles) {
        console.log(`- ${file.filePath} (${file.sizeMB} MB / ${file.bytes} bytes)`);
    }
}

async function run() {
    logSection("Build Diagnostics");
    console.log(`node: ${process.version}`);
    console.log(`platform: ${process.platform}`);
    console.log(`arch: ${process.arch}`);
    console.log(`cwd: ${cwd}`);

    logSection("Vercel Context");
    console.log(`VERCEL: ${process.env.VERCEL || ""}`);
    console.log(`VERCEL_ENV: ${process.env.VERCEL_ENV || ""}`);
    console.log(`VERCEL_REGION: ${process.env.VERCEL_REGION || ""}`);
    console.log(`VERCEL_GIT_COMMIT_SHA: ${process.env.VERCEL_GIT_COMMIT_SHA || ""}`);
    console.log(`VERCEL_GIT_COMMIT_REF: ${process.env.VERCEL_GIT_COMMIT_REF || ""}`);

    logSection("Artifacts");
    await printDirectoryDiagnostics(".next", { ignoredDirNames: ["cache"] });
    await printDirectoryDiagnostics(path.join(".next", "cache"));
    await printDirectoryDiagnostics(path.join(".next", "server"));
    await printDirectoryDiagnostics(path.join(".next", "static"));
    await printDirectoryDiagnostics(path.join(".vercel", "output"));

    if (process.env.VERCEL === "1") {
        logSection("Mitigation");
        const cacheDir = path.join(cwd, ".next", "cache");
        const cacheStat = await safeStat(cacheDir);

        if (cacheStat?.isDirectory()) {
            await fs.rm(cacheDir, { recursive: true, force: true });
            console.log("Pruned .next/cache to reduce deployment payload/cache-upload pressure.");
        } else {
            console.log("No .next/cache directory to prune.");
        }
    }

    logSection("Diagnostics Complete");
}

run().catch((error) => {
    console.error("diagnostics_failed", error instanceof Error ? error.message : error);
    process.exitCode = 0;
});
