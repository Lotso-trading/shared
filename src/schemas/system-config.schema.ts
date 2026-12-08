import { z } from "zod";
import { EthereumAddressSchema, UnixTimestampSchema } from "./common.schema.ts";

function isValidUrlWithProtocols(value: string, allowedProtocols: readonly string[]): boolean {
    try {
        const parsed = new URL(value);
        return allowedProtocols.includes(parsed.protocol);
    } catch {
        return false;
    }
}

function createOptionalUrlSchema(allowedProtocols: readonly string[], errorMessage: string) {
    return z
        .string()
        .trim()
        .max(2048, "L'URL ne peut pas dépasser 2048 caractères")
        .refine((val) => val === "" || isValidUrlWithProtocols(val, allowedProtocols), errorMessage)
        .nullable()
        .optional();
}

const OptionalHttpUrlSchema = createOptionalUrlSchema(
    ["http:", "https:"],
    "URL HTTP/HTTPS invalide"
);

const OptionalWsUrlSchema = createOptionalUrlSchema(
    ["ws:", "wss:"],
    "URL WebSocket (ws:// ou wss://) invalide"
);

const OptionalSecretInputSchema = z.string().trim().max(2048).nullable().optional();

const OptionalPrivateKeyInputSchema = z
    .string()
    .trim()
    .max(256)
    .refine(
        (val) => val === "" || /^(0x)?[a-fA-F0-9]{64}$/.test(val),
        "Format de clé privée hexadécimale invalide (64 caractères hexadécimaux attendus)"
    )
    .nullable()
    .optional();

const OptionalAddressInputSchema = z
    .preprocess(
        (val) => (typeof val === "string" ? val.trim() : val),
        EthereumAddressSchema.or(z.literal(""))
    )
    .nullable()
    .optional();

export const PolymarketSignatureTypeSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);

const pollingIntervalSchema = z
    .number()
    .int("L'intervalle de polling doit être un entier")
    .min(100, "L'intervalle de polling minimum est de 100 ms")
    .max(60_000, "L'intervalle de polling maximum est de 60000 ms");

const logRetentionDaysSchema = z
    .number()
    .int("La durée de rétention des logs doit être un entier")
    .min(1, "La rétention minimum des logs est de 1 jour")
    .max(365, "La rétention maximum des logs est de 365 jours");

export const SystemConfigUpdateInputSchema = z.object({
    polymarketPrivateKey: OptionalPrivateKeyInputSchema,
    polymarketFunderAddress: OptionalAddressInputSchema,
    polymarketSignatureType: PolymarketSignatureTypeSchema.optional(),
    polymarketClobApiUrl: OptionalHttpUrlSchema,
    polymarketDataApiUrl: OptionalHttpUrlSchema,
    polymarketRelayerUrl: OptionalHttpUrlSchema,
    polymarketRelayerApiKey: OptionalSecretInputSchema,
    polymarketRelayerApiKeyAddress: OptionalAddressInputSchema,
    polymarketBuilderApiKey: OptionalSecretInputSchema,
    polymarketBuilderSecret: OptionalSecretInputSchema,
    polymarketBuilderPassphrase: OptionalSecretInputSchema,
    polygonRpcUrl: OptionalHttpUrlSchema,
    polygonWsRpcUrl: OptionalWsUrlSchema,
    ctfExchangeAddress: OptionalAddressInputSchema,
    negRiskExchangeAddress: OptionalAddressInputSchema,
    autoSetupApprovals: z.boolean().optional(),
    pollingIntervalMs: pollingIntervalSchema.optional(),
    enablePolygonRpcTracker: z.boolean().optional(),
    debugPolygonRpc: z.boolean().optional(),
    discordBuyWebhookUrl: OptionalHttpUrlSchema,
    discordSellWebhookUrl: OptionalHttpUrlSchema,
    discordClosedPositionsWebhookUrl: OptionalHttpUrlSchema,
    discordAutoRedeemWebhookUrl: OptionalHttpUrlSchema,
    discordWebhookUrl: OptionalHttpUrlSchema,
    requireTwoFactorForAdmins: z.boolean().optional(),
    logRetentionDays: logRetentionDaysSchema.optional(),
});

export const PublicSystemConfigViewSchema = z.object({
    hasPolymarketPrivateKey: z.boolean(),
    maskedPolymarketPrivateKey: z.string().nullable().optional(),
    hasPolymarketFunderAddress: z.boolean(),
    maskedFunderAddress: z.string().nullable().optional(),
    polymarketSignatureType: PolymarketSignatureTypeSchema,
    polymarketClobApiUrl: z.string().min(1),
    polymarketDataApiUrl: z.string().min(1),
    polymarketRelayerUrl: z.string().min(1),
    hasPolymarketRelayerApiKey: z.boolean(),
    maskedPolymarketRelayerApiKey: z.string().nullable().optional(),
    polymarketRelayerApiKeyAddress: z.string().nullable().optional(),
    hasPolymarketBuilderApiKey: z.boolean(),
    maskedPolymarketBuilderApiKey: z.string().nullable().optional(),
    hasPolymarketBuilderSecret: z.boolean(),
    hasPolymarketBuilderPassphrase: z.boolean(),
    polygonRpcUrl: z.string().min(1),
    hasPolygonWsRpcUrl: z.boolean(),
    maskedPolygonWsRpcUrl: z.string().nullable().optional(),
    ctfExchangeAddress: z.string().min(1),
    negRiskExchangeAddress: z.string().min(1),
    autoSetupApprovals: z.boolean(),
    pollingIntervalMs: pollingIntervalSchema,
    enablePolygonRpcTracker: z.boolean(),
    debugPolygonRpc: z.boolean(),
    hasDiscordBuyWebhook: z.boolean(),
    maskedDiscordBuyWebhookUrl: z.string().nullable().optional(),
    hasDiscordSellWebhook: z.boolean(),
    maskedDiscordSellWebhookUrl: z.string().nullable().optional(),
    hasDiscordClosedPositionsWebhook: z.boolean(),
    maskedDiscordClosedPositionsWebhookUrl: z.string().nullable().optional(),
    hasDiscordAutoRedeemWebhook: z.boolean(),
    maskedDiscordAutoRedeemWebhookUrl: z.string().nullable().optional(),
    hasDiscordWebhook: z.boolean(),
    maskedDiscordWebhookUrl: z.string().nullable().optional(),
    requireTwoFactorForAdmins: z.boolean(),
    logRetentionDays: logRetentionDaysSchema,
    updatedAt: UnixTimestampSchema.optional(),
    updatedBy: z.string().nullable().optional(),
});

export const BotRuntimeSecretsConfigSchema = z.object({
    polymarketPrivateKey: z.string(),
    polymarketFunderAddress: z.string().optional(),
    polymarketSignatureType: PolymarketSignatureTypeSchema.default(1),
    polymarketClobApiUrl: z.string().default("https://clob.polymarket.com"),
    polymarketDataApiUrl: z.string().default("https://data-api.polymarket.com"),
    polymarketRelayerUrl: z.string().default("https://relayer-v2.polymarket.com"),
    polymarketRelayerApiKey: z.string().optional(),
    polymarketRelayerApiKeyAddress: z.string().optional(),
    polymarketBuilderApiKey: z.string().optional(),
    polymarketBuilderSecret: z.string().optional(),
    polymarketBuilderPassphrase: z.string().optional(),
    polygonRpcUrl: z.string().default("https://polygon-bor-rpc.publicnode.com"),
    polygonWsRpcUrl: z.string().default(""),
    ctfExchangeAddress: z.string().default("0xE111180000d2663C0091e4f400237545B87B996B"),
    negRiskExchangeAddress: z.string().default("0xe2222d279d744050d28e00520010520000310F59"),
    autoSetupApprovals: z.boolean().default(true),
    pollingIntervalMs: pollingIntervalSchema.default(500),
    enablePolygonRpcTracker: z.boolean().default(false),
    debugPolygonRpc: z.boolean().default(false),
    discordBuyWebhookUrl: z.string().optional(),
    discordSellWebhookUrl: z.string().optional(),
    discordClosedPositionsWebhookUrl: z.string().optional(),
    discordAutoRedeemWebhookUrl: z.string().optional(),
    discordWebhookUrl: z.string().optional(),
    updatedAt: UnixTimestampSchema.optional(),
});
