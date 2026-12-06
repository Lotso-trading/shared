export interface VersionMetadata {
    readonly version?: string;
    readonly build?: string | number;
}

const DEVELOP_PRERELEASE_RE = /^(.+)-develop\.(\d+)$/;

/**
 * Formats a semantic version and optional build number into `X.Y.Z (build #N)`.
 * Also normalizes pre-release strings such as `X.Y.Z-develop.N`.
 */
export function formatBuildVersion(version: string, build?: string | number | null): string {
    const cleanVersion = version.trim().replace(/^v/i, "") || "1.0.0";
    const cleanBuild =
        build !== undefined && build !== null ? String(build).trim().replace(/^#/, "") : "";

    if (cleanBuild.length > 0) {
        const baseVersion = cleanVersion.replace(DEVELOP_PRERELEASE_RE, "$1");
        return `${baseVersion} (build #${cleanBuild})`;
    }

    const developMatch = DEVELOP_PRERELEASE_RE.exec(cleanVersion);
    if (developMatch?.[1] && developMatch[2]) {
        return `${developMatch[1]} (build #${developMatch[2]})`;
    }

    return cleanVersion;
}

/**
 * Ensures a single leading `v` prefix for UI and log display.
 * Returns an empty string for empty or placeholder (`—`) values.
 */
export function formatDisplayVersion(version: string | null | undefined): string {
    const trimmed = version?.trim() ?? "";
    if (!trimmed || trimmed === "—") {
        return "";
    }
    return trimmed.startsWith("v") || trimmed.startsWith("V")
        ? `v${trimmed.slice(1)}`
        : `v${trimmed}`;
}

/**
 * Extracts and formats `version` and `build` fields from raw deno.json / package.json text.
 */
export function parseDenoJsonVersion(rawJson: string, fallback = "1.0.0"): string {
    try {
        const parsed = JSON.parse(rawJson) as VersionMetadata;
        const base = parsed.version?.trim();
        if (!base) {
            return fallback;
        }
        return formatBuildVersion(base, parsed.build);
    } catch {
        return fallback;
    }
}
