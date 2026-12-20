import { z } from "zod";
import {
    EthereumAddressSchema,
    NonNegativeNumberSchema,
    PositiveNumberSchema,
    RatioPercentSchema,
    UnixTimestampSchema,
} from "./common.schema.ts";
import {
    adaptivePercentValidator,
    hasValidAdaptiveBounds,
    MinTradeBehaviorSchema,
    makerPriceOffsetTicksValidator,
    makerRestTimeoutSecondsValidator,
    maxConsecutiveTargetFailuresValidator,
    maxHoldHoursValidator,
    maxNegativeSlippagePercentValidator,
    maxResolutionDaysValidator,
    maxSignalAgeSecondsValidator,
    maxSpreadPointsValidator,
    minOrderbookLiquidityPercentValidator,
    OrderExecutionTypeSchema,
    SellExitStrategySchema,
    SizingModeSchema,
    sizeTiersArraySchema,
    stopLossPercentValidator,
    takeProfitPercentValidator,
    targetFailureCooldownMinutesValidator,
    trailingStopPercentValidator,
} from "./risk.schema.ts";

const targetMinPriceValidator = z
    .number()
    .min(0.01, "La cote minimale doit être au moins de 0.01 (1%)")
    .max(0.98, "La cote minimale ne peut pas dépasser 0.98 (98%)");

const targetMaxPriceValidator = z
    .number()
    .min(0.02, "La cote maximale doit être au moins de 0.02 (2%)")
    .max(0.99, "La cote maximale ne peut pas dépasser 0.99 (99%)");

const targetWeightValidator = z
    .number()
    .min(0.01, "Le multiplicateur doit être d'au moins 0.01x")
    .max(10.0, "Le multiplicateur ne peut pas dépasser 10x");

const targetBalancePercentValidator = z
    .number()
    .min(0.001, "Le pourcentage de solde par trade doit être d'au moins 0.1% (0.001)")
    .max(0.2, "Le pourcentage de solde par trade ne peut pas dépasser 20% (0.20) par sécurité");

const targetWhaleProportionValidator = z
    .number()
    .min(0.1, "La proportion de la baleine doit être d'au moins 0.1%")
    .max(1000, "La proportion de la baleine ne peut pas dépasser 1000%");

const targetMaxSlippageValidator = z
    .number()
    .min(0.1, "Le slippage maximum doit être d'au moins 0.1%")
    .max(25.0, "Le slippage maximum ne peut pas dépasser 25.0%");

const targetBuyCooldownValidator = z
    .number()
    .int("Le cooldown doit être un nombre entier de secondes")
    .min(0, "Le cooldown ne peut pas être négatif")
    .max(86400, "Le cooldown ne peut pas dépasser 24h (86400 secondes)");

const targetSellExitPercentValidator = z
    .number()
    .min(1, "Le pourcentage de sortie doit être d'au moins 1%")
    .max(100, "Le pourcentage de sortie ne peut pas dépasser 100%");

function isValidHttpUrl(value: string): boolean {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
}

const OptionalTargetDiscordWebhookUrlSchema = z
    .string()
    .trim()
    .max(2048, "L'URL ne peut pas dépasser 2048 caractères")
    .refine((val) => val === "" || isValidHttpUrl(val), "URL webhook Discord HTTP/HTTPS invalide")
    .nullable()
    .optional();

const targetNotificationConfigFields = {
    webEnabled: z.boolean(),
    discordEnabled: z.boolean(),
    notifyOnBuy: z.boolean(),
    notifyOnSell: z.boolean(),
    notifyOnReject: z.boolean(),
    notifyOnClose: z.boolean(),
    hasCustomDiscordWebhook: z.boolean().optional(),
    discordWebhookUrl: OptionalTargetDiscordWebhookUrlSchema,
};

export const TargetNotificationConfigSchema = z.object({
    webEnabled: targetNotificationConfigFields.webEnabled.default(true),
    discordEnabled: targetNotificationConfigFields.discordEnabled.default(true),
    notifyOnBuy: targetNotificationConfigFields.notifyOnBuy.default(true),
    notifyOnSell: targetNotificationConfigFields.notifyOnSell.default(true),
    notifyOnReject: targetNotificationConfigFields.notifyOnReject.default(false),
    notifyOnClose: targetNotificationConfigFields.notifyOnClose.default(true),
    hasCustomDiscordWebhook: targetNotificationConfigFields.hasCustomDiscordWebhook,
    discordWebhookUrl: targetNotificationConfigFields.discordWebhookUrl,
});

export const UpdateTargetNotificationConfigInputSchema = z
    .object(targetNotificationConfigFields)
    .partial();

export const DEFAULT_TARGET_NOTIFICATION_CONFIG = TargetNotificationConfigSchema.parse({});

export const TargetCircuitBreakerModeStateSchema = z.object({
    consecutiveFailures: z.number().int().min(0).default(0),
    pausedUntil: UnixTimestampSchema.optional(),
    lastFailureReason: z.string().optional(),
    lastFailureAt: UnixTimestampSchema.optional(),
    autoPaused: z.boolean().default(false),
});

export const TargetCircuitBreakerStateSchema = z.object({
    live: TargetCircuitBreakerModeStateSchema.default(() =>
        TargetCircuitBreakerModeStateSchema.parse({})
    ),
    dryRun: TargetCircuitBreakerModeStateSchema.default(() =>
        TargetCircuitBreakerModeStateSchema.parse({})
    ),
});

export const WhaleScoringVerdictSchema = z.enum([
    "ELIGIBLE",
    "WATCH",
    "UNDERPERFORMING",
    "INSUFFICIENT_DATA",
]);

export const TargetScoringSnapshotSchema = z.object({
    score: z.number().min(0).max(100),
    verdict: WhaleScoringVerdictSchema,
    evaluatedTrades: z.number().int().min(0),
    winRatePercent: z.number().min(0).max(100),
    realizedPnlUsdc: z.number(),
    profitFactor: z.number().min(0),
    maxDrawdownPercent: z.number().min(0).max(100),
    sharpeRatio: z.number(),
    consistencyPercent: z.number().min(0).max(100),
    maxSingleTradeSharePercent: z.number().min(0).max(100),
    failureReasons: z.array(z.string()),
    evaluatedAt: UnixTimestampSchema,
});

function hasValidPriceBounds(data: {
    minPrice?: number | null;
    maxPrice?: number | null;
}): boolean {
    if (
        data.minPrice !== undefined &&
        data.minPrice !== null &&
        data.maxPrice !== undefined &&
        data.maxPrice !== null
    ) {
        return data.minPrice < data.maxPrice;
    }
    return true;
}

export const AddTargetInputSchema = z
    .object({
        address: EthereumAddressSchema,
        proxyAddress: EthereumAddressSchema.optional(),
        username: z.string().trim().max(100).optional(),
        alias: z.string().trim().min(1, "L'alias du trader est requis").max(50),
        enabled: z.boolean().default(true),
        maxUsdcPerTrade: PositiveNumberSchema.optional(),
        weightMultiplier: targetWeightValidator.default(1.0),
        sizingModeOverride: SizingModeSchema.optional(),
        balancePercentPerTrade: targetBalancePercentValidator.optional(),
        fixedAmountUsdc: PositiveNumberSchema.optional(),
        whaleProportionPercent: targetWhaleProportionValidator.optional(),
        maxSlippagePercent: targetMaxSlippageValidator.optional(),
        rejectWhenOrderbookUnavailable: z.boolean().optional(),
        maxNegativeSlippagePercent: maxNegativeSlippagePercentValidator.optional(),
        maxResolutionDays: maxResolutionDaysValidator.optional(),
        maxSignalAgeSeconds: maxSignalAgeSecondsValidator.optional(),
        maxSpreadPoints: maxSpreadPointsValidator.optional(),
        minOrderbookLiquidityPercent: minOrderbookLiquidityPercentValidator.optional(),
        maxConsecutiveTargetFailures: maxConsecutiveTargetFailuresValidator.optional(),
        targetFailureCooldownMinutes: targetFailureCooldownMinutesValidator.optional(),
        adaptiveMinPercent: adaptivePercentValidator.optional(),
        adaptiveMaxPercent: adaptivePercentValidator.optional(),
        adaptiveThresholdUsdc: PositiveNumberSchema.optional(),
        sizeTiers: sizeTiersArraySchema.optional(),
        orderExecutionType: OrderExecutionTypeSchema.optional(),
        makerPostOnly: z.boolean().optional(),
        makerPriceOffsetTicks: makerPriceOffsetTicksValidator.optional(),
        makerRestTimeoutSeconds: makerRestTimeoutSecondsValidator.optional(),
        takeProfitPercent: takeProfitPercentValidator.optional(),
        stopLossPercent: stopLossPercentValidator.optional(),
        trailingStopPercent: trailingStopPercentValidator.optional(),
        maxHoldHours: maxHoldHoursValidator.optional(),
        maxExposureUsdc: NonNegativeNumberSchema.optional(),
        minTradeSizeUsdc: NonNegativeNumberSchema.optional(),
        minTradeBehavior: MinTradeBehaviorSchema.optional(),
        minWhaleTradeUsdc: NonNegativeNumberSchema.optional(),
        buyCooldownSeconds: targetBuyCooldownValidator.optional(),
        allowMarketAccumulation: z.boolean().optional(),
        copySellOrders: z.boolean().optional(),
        sellExitStrategy: SellExitStrategySchema.optional(),
        sellExitPercent: targetSellExitPercentValidator.optional(),
        autoRedeemEnabled: z.boolean().optional(),
        autoScoringExcluded: z.boolean().default(false),
        minPrice: targetMinPriceValidator.optional(),
        maxPrice: targetMaxPriceValidator.optional(),
        simulationMode: z.boolean().default(false),
        notifications: TargetNotificationConfigSchema.optional(),
    })
    .refine(hasValidPriceBounds, {
        message: "La cote minimale de la cible doit être strictement inférieure à sa cote maximale",
        path: ["minPrice"],
    })
    .refine(hasValidAdaptiveBounds, {
        message: "adaptiveMinPercent doit être inférieur ou égal à adaptiveMaxPercent",
        path: ["adaptiveMinPercent"],
    });

export const UpdateTargetInputSchema = z
    .object({
        alias: z.string().trim().min(1).max(50).optional(),
        proxyAddress: EthereumAddressSchema.nullable().optional(),
        username: z.string().trim().max(100).optional(),
        enabled: z.boolean().optional(),
        maxUsdcPerTrade: PositiveNumberSchema.nullable().optional(),
        weightMultiplier: targetWeightValidator.optional(),
        sizingModeOverride: SizingModeSchema.nullable().optional(),
        balancePercentPerTrade: targetBalancePercentValidator.nullable().optional(),
        fixedAmountUsdc: PositiveNumberSchema.nullable().optional(),
        whaleProportionPercent: targetWhaleProportionValidator.nullable().optional(),
        maxSlippagePercent: targetMaxSlippageValidator.nullable().optional(),
        rejectWhenOrderbookUnavailable: z.boolean().nullable().optional(),
        maxNegativeSlippagePercent: maxNegativeSlippagePercentValidator.nullable().optional(),
        maxResolutionDays: maxResolutionDaysValidator.nullable().optional(),
        maxSignalAgeSeconds: maxSignalAgeSecondsValidator.nullable().optional(),
        maxSpreadPoints: maxSpreadPointsValidator.nullable().optional(),
        minOrderbookLiquidityPercent: minOrderbookLiquidityPercentValidator.nullable().optional(),
        maxConsecutiveTargetFailures: maxConsecutiveTargetFailuresValidator.nullable().optional(),
        targetFailureCooldownMinutes: targetFailureCooldownMinutesValidator.nullable().optional(),
        adaptiveMinPercent: adaptivePercentValidator.nullable().optional(),
        adaptiveMaxPercent: adaptivePercentValidator.nullable().optional(),
        adaptiveThresholdUsdc: PositiveNumberSchema.nullable().optional(),
        sizeTiers: sizeTiersArraySchema.nullable().optional(),
        orderExecutionType: OrderExecutionTypeSchema.nullable().optional(),
        makerPostOnly: z.boolean().nullable().optional(),
        makerPriceOffsetTicks: makerPriceOffsetTicksValidator.nullable().optional(),
        makerRestTimeoutSeconds: makerRestTimeoutSecondsValidator.nullable().optional(),
        takeProfitPercent: takeProfitPercentValidator.nullable().optional(),
        stopLossPercent: stopLossPercentValidator.nullable().optional(),
        trailingStopPercent: trailingStopPercentValidator.nullable().optional(),
        maxHoldHours: maxHoldHoursValidator.nullable().optional(),
        maxExposureUsdc: NonNegativeNumberSchema.nullable().optional(),
        minTradeSizeUsdc: NonNegativeNumberSchema.nullable().optional(),
        minTradeBehavior: MinTradeBehaviorSchema.nullable().optional(),
        minWhaleTradeUsdc: NonNegativeNumberSchema.nullable().optional(),
        buyCooldownSeconds: targetBuyCooldownValidator.nullable().optional(),
        allowMarketAccumulation: z.boolean().nullable().optional(),
        copySellOrders: z.boolean().nullable().optional(),
        sellExitStrategy: SellExitStrategySchema.nullable().optional(),
        sellExitPercent: targetSellExitPercentValidator.nullable().optional(),
        autoRedeemEnabled: z.boolean().nullable().optional(),
        autoScoringExcluded: z.boolean().optional(),
        minPrice: targetMinPriceValidator.nullable().optional(),
        maxPrice: targetMaxPriceValidator.nullable().optional(),
        simulationMode: z.boolean().optional(),
        notifications: UpdateTargetNotificationConfigInputSchema.nullable().optional(),
    })
    .refine(hasValidPriceBounds, {
        message: "La cote minimale de la cible doit être strictement inférieure à sa cote maximale",
        path: ["minPrice"],
    })
    .refine(hasValidAdaptiveBounds, {
        message: "adaptiveMinPercent doit être inférieur ou égal à adaptiveMaxPercent",
        path: ["adaptiveMinPercent"],
    });

export const TargetTraderStatsSchema = z.object({
    totalCopiedTrades: NonNegativeNumberSchema,
    totalCopiedVolumeUsdc: NonNegativeNumberSchema,
    realizedPnlUsdc: z.number(),
    winRatePercent: RatioPercentSchema,
    wonTrades: NonNegativeNumberSchema.optional(),
    lostTrades: NonNegativeNumberSchema.optional(),
});

export const TargetTraderSchema = z.object({
    id: z.string().min(1, "L'identifiant est requis"),
    address: EthereumAddressSchema,
    proxyAddress: EthereumAddressSchema.optional(),
    username: z.string().optional(),
    alias: z.string().min(1),
    enabled: z.boolean(),
    maxUsdcPerTrade: PositiveNumberSchema.optional(),
    weightMultiplier: z.number().positive(),
    sizingModeOverride: SizingModeSchema.optional(),
    balancePercentPerTrade: targetBalancePercentValidator.optional(),
    fixedAmountUsdc: PositiveNumberSchema.optional(),
    whaleProportionPercent: targetWhaleProportionValidator.optional(),
    maxSlippagePercent: targetMaxSlippageValidator.optional(),
    rejectWhenOrderbookUnavailable: z.boolean().optional(),
    maxNegativeSlippagePercent: maxNegativeSlippagePercentValidator.optional(),
    maxResolutionDays: maxResolutionDaysValidator.optional(),
    maxSignalAgeSeconds: maxSignalAgeSecondsValidator.optional(),
    maxSpreadPoints: maxSpreadPointsValidator.optional(),
    minOrderbookLiquidityPercent: minOrderbookLiquidityPercentValidator.optional(),
    maxConsecutiveTargetFailures: maxConsecutiveTargetFailuresValidator.optional(),
    targetFailureCooldownMinutes: targetFailureCooldownMinutesValidator.optional(),
    adaptiveMinPercent: adaptivePercentValidator.optional(),
    adaptiveMaxPercent: adaptivePercentValidator.optional(),
    adaptiveThresholdUsdc: PositiveNumberSchema.optional(),
    sizeTiers: sizeTiersArraySchema.optional(),
    orderExecutionType: OrderExecutionTypeSchema.optional(),
    makerPostOnly: z.boolean().optional(),
    makerPriceOffsetTicks: makerPriceOffsetTicksValidator.optional(),
    makerRestTimeoutSeconds: makerRestTimeoutSecondsValidator.optional(),
    takeProfitPercent: takeProfitPercentValidator.optional(),
    stopLossPercent: stopLossPercentValidator.optional(),
    trailingStopPercent: trailingStopPercentValidator.optional(),
    maxHoldHours: maxHoldHoursValidator.optional(),
    maxExposureUsdc: NonNegativeNumberSchema.optional(),
    minTradeSizeUsdc: NonNegativeNumberSchema.optional(),
    minTradeBehavior: MinTradeBehaviorSchema.optional(),
    minWhaleTradeUsdc: NonNegativeNumberSchema.optional(),
    buyCooldownSeconds: targetBuyCooldownValidator.optional(),
    allowMarketAccumulation: z.boolean().optional(),
    copySellOrders: z.boolean().optional(),
    sellExitStrategy: SellExitStrategySchema.optional(),
    sellExitPercent: targetSellExitPercentValidator.optional(),
    autoRedeemEnabled: z.boolean().optional(),
    autoScoringExcluded: z.boolean().optional(),
    minPrice: targetMinPriceValidator.optional(),
    maxPrice: targetMaxPriceValidator.optional(),
    simulationMode: z.boolean().optional(),
    notifications: TargetNotificationConfigSchema.optional(),
    circuitBreaker: TargetCircuitBreakerStateSchema.optional(),
    scoring: TargetScoringSnapshotSchema.optional(),
    stats: TargetTraderStatsSchema,
    createdAt: UnixTimestampSchema,
    updatedAt: UnixTimestampSchema,
});
