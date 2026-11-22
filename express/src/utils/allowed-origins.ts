export function getAllowedOrigins(): Set<string> {
    const configuredOrigins = process.env.CORS_ORIGINS;

    if (!configuredOrigins) {
        throw new Error("CORS_ORIGINS environment variable is not set");
    }

    return new Set(
        configuredOrigins
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean),
    );
}
