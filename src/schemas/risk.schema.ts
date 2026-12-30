import { z } from "zod";
import { PositiveNumberSchema } from "./common.schema.ts";

export const SizingModeSchema = z.enum([
    "PERCENT_BALANCE",
    "FIXED_USDC",
    "PROPORTIONAL_TO_WHALE",
    "ADAPTIVE",
]);

export const MinTradeBehaviorSchema = z.enum(["CLAMP_TO_MIN", "SKIP"]);

export const SellExitStrategySchema = z.enum(["FULL_EXIT", "FIXED_PERCENT", "PROPORTIONAL"]);

export const OrderExecutionTypeSchema = z.enum(["FAK", "FOK", "GTC"]);

const balancePercentValidator = z
    .number()
    .min(0.001, "Le pourcentage de solde par trade doit être d'au moins 0.1% (0.001)")
    .max(0.2, "Le pourcentage de solde par trade ne peut pas dépasser 20% (0.20) par sécurité");

const maxSlippageValidator = z
    .number()
    .min(0.1, "Le slippage maximum doit être d'au moins 0.1%")
    .max(25.0, "Le slippage maximum ne peut pas dépasser 25.0%");

const minPriceValidator = z
    .number()
    .min(0.01, "La cote minimale doit être au moins de 0.01 (1%)")
    .max(0.98, "La cote minimale ne peut pas dépasser 0.98 (98%)");

const maxPriceValidator = z
    .number()
    .min(0.02, "La cote maximale doit être au moins de 0.02 (2%)")
    .max(0.99, "La cote maximale ne peut pas dépasser 0.99 (99%)");

const whaleProportionValidator = z
    .number()
    .min(0.1, "La proportion de la baleine doit être d'au moins 0.1%")
    .max(1000, "La proportion de la baleine ne peut pas dépasser 1000%");

const sellExitPercentValidator = z
    .number()
    .min(1, "Le pourcentage de sortie doit être d'au moins 1%")
    .max(100, "Le pourcentage de sortie ne peut pas dépasser 100%");

const buyCooldownValidator = z
    .number()
    .int("Le cooldown doit être un nombre entier de secondes")
    .min(0, "Le cooldown ne peut pas être négatif")
    .max(86400, "Le cooldown ne peut pas dépasser 24h (86400 secondes)");

const nonNegativeIntValidator = z
    .number()
    .int("La valeur doit être un entier")
    .min(0, "La valeur ne peut pas être négative");

const nonNegativeUsdcValidator = z.number().min(0, "Le montant en USDC doit être positif ou nul");

const profitReinvestmentValidator = z
    .number()
    .min(0, "Le pourcentage de réinvestissement doit être entre 0% et 100%")
    .max(100, "Le pourcentage de réinvestissement ne peut pas dépasser 100%");

export const maxResolutionDaysValidator = z
    .number()
    .int("L'horizon maximal avant résolution doit être un nombre entier de jours")
    .min(0, "L'horizon maximal ne peut pas être négatif")
    .max(3650, "L'horizon maximal ne peut pas dépasser 3650 jours");

export const maxNegativeSlippagePercentValidator = z
    .number()
    .min(0, "Le slippage négatif maximal ne peut pas être négatif")
    .max(100, "Le slippage négatif maximal ne peut pas dépasser 100%");

export const maxSignalAgeSecondsValidator = z
    .number()
    .int("L'âge maximal du signal doit être un entier en secondes")
    .min(0, "L'âge maximal du signal ne peut pas être négatif")
    .max(3600, "L'âge maximal du signal ne peut pas dépasser 3600 secondes");

export const maxSpreadPointsValidator = z
    .number()
    .min(0, "Le spread maximal en points ne peut pas être négatif")
    .max(100, "Le spread maximal ne peut pas dépasser 100 points");

export const minOrderbookLiquidityPercentValidator = z
    .number()
    .min(0, "La liquidité minimale du carnet ne peut pas être négative")
    .max(100, "La liquidité minimale du carnet ne peut pas dépasser 100%");

export const maxConsecutiveTargetFailuresValidator = z
    .number()
    .int("Le seuil d'échecs consécutifs doit être un entier")
    .min(0, "Le seuil d'échecs consécutifs ne peut pas être négatif")
    .max(50, "Le seuil d'échecs consécutifs ne peut pas dépasser 50");

export const targetFailureCooldownMinutesValidator = z
    .number()
    .int("Le cooldown du circuit breaker doit être un entier en minutes")
    .min(1, "Le cooldown du circuit breaker doit être d'au moins 1 minute")
    .max(10080, "Le cooldown du circuit breaker ne peut pas dépasser 7 jours (10080 min)");

export const adaptivePercentValidator = z
    .number()
    .min(0.1, "Le pourcentage adaptatif doit être d'au moins 0.1%")
    .max(100, "Le pourcentage adaptatif ne peut pas dépasser 100%");

export const makerPriceOffsetTicksValidator = z
    .number()
    .int("Le décalage en ticks Maker doit être un entier")
    .min(-10, "Le décalage en ticks Maker ne peut pas être inférieur à -10")
    .max(10, "Le décalage en ticks Maker ne peut pas dépasser +10");

export const makerRestTimeoutSecondsValidator = z
    .number()
    .int("Le timeout Maker GTC doit être un entier en secondes")
    .min(0, "Le timeout Maker GTC ne peut pas être négatif")
    .max(3600, "Le timeout Maker GTC ne peut pas dépasser 3600 secondes");

export const takeProfitPercentValidator = z
    .number()
    .min(0, "Le Take Profit ne peut pas être négatif")
    .max(1000, "Le Take Profit ne peut pas dépasser 1000%");

export const stopLossPercentValidator = z
    .number()
    .min(0, "Le Stop Loss ne peut pas être négatif")
    .max(99, "Le Stop Loss ne peut pas dépasser 99%");

export const trailingStopPercentValidator = z
    .number()
    .min(0, "Le Trailing Stop ne peut pas être négatif")
    .max(99, "Le Trailing Stop ne peut pas dépasser 99%");

export const maxHoldHoursValidator = z
    .number()
    .min(0, "La durée maximale de détention ne peut pas être négative")
    .max(8760, "La durée maximale de détention ne peut pas dépasser 8760h (1 an)");

export const hybridClobSellMinPriceValidator = z
    .number()
    .min(0.9, "Le seuil CLOB hybride doit être >= 0.90")
    .max(0.999, "Le seuil CLOB hybride ne peut pas dépasser 0.999");

export const expiredPositionReleaseMinutesValidator = z
    .number()
    .int("Le délai de libération d'exposition expirée doit être un entier en minutes")
    .min(0, "Le délai ne peut pas être négatif")
    .max(10080, "Le délai ne peut pas dépasser 10080 minutes");

export const SizeMultiplierTierSchema = z
    .object({
        minUsdc: z.number().min(0, "Le seuil min d'un palier doit être >= 0"),
        maxUsdc: PositiveNumberSchema.nullable().default(null),
        multiplier: z
            .number()
            .min(0.01, "Le multiplicateur doit être d'au moins 0.01x")
            .max(10.0, "Le multiplicateur ne peut pas dépasser 10x"),
    })
    .refine((tier) => tier.maxUsdc === null || tier.maxUsdc > tier.minUsdc, {
        message: "maxUsdc doit être strictement supérieur à minUsdc",
        path: ["maxUsdc"],
    });

export function hasOverlappingSizeTiers(
    tiers?: readonly { minUsdc: number; maxUsdc: number | null }[] | null
): boolean {
    if (!tiers || tiers.length <= 1) return false;
    const sorted = [...tiers].sort((a, b) => a.minUsdc - b.minUsdc);
    for (let i = 0; i < sorted.length - 1; i++) {
        const current = sorted[i];
        const next = sorted[i + 1];
        if (!current || !next) continue;
        if (current.maxUsdc === null || current.maxUsdc > next.minUsdc) {
            return true;
        }
    }
    return false;
}

export function hasValidAdaptiveBounds(data: {
    adaptiveMinPercent?: number | null;
    adaptiveMaxPercent?: number | null;
}): boolean {
    if (
        data.adaptiveMinPercent !== undefined &&
        data.adaptiveMinPercent !== null &&
        data.adaptiveMaxPercent !== undefined &&
        data.adaptiveMaxPercent !== null
    ) {
        return data.adaptiveMinPercent <= data.adaptiveMaxPercent;
    }
    return true;
}

export const WhaleScoringConfigSchema = z.object({
    enabled: z.boolean().default(true),
    evaluationIntervalMinutes: z.number().int().min(5).max(1440).default(60),
    lookbackDays: z.number().int().min(1).max(365).default(30),
    minTrades: z.number().int().min(1).max(1000).default(15),
    minWinRatePercent: z.number().min(0).max(100).default(52),
    minProfitFactor: z.number().min(0).max(20).default(1.2),
    maxDrawdownPercent: z.number().min(0).max(100).default(35),
    minConsistencyPercent: z.number().min(0).max(100).default(50),
    consistencyWindowTrades: z.number().int().min(3).max(50).default(10),
    maxSingleTradeSharePercent: z.number().min(5).max(100).default(50),
    autoDisableUnderperforming: z.boolean().default(false),
});

export const UpdateWhaleScoringConfigInputSchema = WhaleScoringConfigSchema.partial();

export const DEFAULT_WHALE_SCORING_CONFIG = WhaleScoringConfigSchema.parse({});

export const sizeTiersArraySchema = z
    .array(SizeMultiplierTierSchema)
    .max(10, "Maximum 10 paliers de sizing autorisés")
    .refine((tiers) => !hasOverlappingSizeTiers(tiers), {
        message: "Les paliers de sizing (sizeTiers) ne doivent pas se chevaucher",
    });

export const RiskConfigSchema = z
    .object({
        sizingMode: SizingModeSchema.default("PERCENT_BALANCE"),
        balancePercentPerTrade: balancePercentValidator,
        fixedTradeAmountUsdc: PositiveNumberSchema.default(10.0),
        whaleProportionPercent: whaleProportionValidator.default(10.0),
        maxSlippagePercent: maxSlippageValidator,
        rejectWhenOrderbookUnavailable: z.boolean().default(false),
        maxNegativeSlippagePercent: maxNegativeSlippagePercentValidator.default(5.0),
        maxResolutionDays: maxResolutionDaysValidator.default(0),
        maxSignalAgeSeconds: maxSignalAgeSecondsValidator.default(0),
        maxSpreadPoints: maxSpreadPointsValidator.default(0),
        minOrderbookLiquidityPercent: minOrderbookLiquidityPercentValidator.default(0),
        maxCapPerTradeUsdc: PositiveNumberSchema,
        maxExposurePerMarketUsdc: nonNegativeUsdcValidator.default(150.0),
        maxExposurePerTargetUsdc: nonNegativeUsdcValidator.default(300.0),
        minCashReserveUsdc: nonNegativeUsdcValidator.default(5.0),
        minTradeSizeUsdc: nonNegativeUsdcValidator.default(2.0),
        minTradeBehavior: MinTradeBehaviorSchema.default("CLAMP_TO_MIN"),
        minWhaleTradeUsdc: nonNegativeUsdcValidator.default(0),
        buyCooldownSeconds: buyCooldownValidator.default(60),
        maxOpenPositions: nonNegativeIntValidator.default(0),
        maxDailyLossUsdc: nonNegativeUsdcValidator.default(0),
        allowMarketAccumulation: z.boolean().default(true),
        allowExitsWhilePaused: z.boolean().default(true),
        minPrice: minPriceValidator,
        maxPrice: maxPriceValidator,
        copySellOrders: z.boolean(),
        sellExitStrategy: SellExitStrategySchema.default("FULL_EXIT"),
        sellExitPercent: sellExitPercentValidator.default(100),
        autoRedeemEnabled: z.boolean().default(true),
        hybridClobSellEnabled: z.boolean().default(true),
        hybridClobSellMinPrice: hybridClobSellMinPriceValidator.default(0.99),
        expiredPositionReleaseMinutes: expiredPositionReleaseMinutesValidator.default(60),
        maxConsecutiveTargetFailures: maxConsecutiveTargetFailuresValidator.default(3),
        targetFailureCooldownMinutes: targetFailureCooldownMinutesValidator.default(30),
        whaleScoringConfig: WhaleScoringConfigSchema.default(() =>
            WhaleScoringConfigSchema.parse({})
        ),
        adaptiveMinPercent: adaptivePercentValidator.default(5.0),
        adaptiveMaxPercent: adaptivePercentValidator.default(20.0),
        adaptiveThresholdUsdc: PositiveNumberSchema.default(250.0),
        sizeTiers: sizeTiersArraySchema.default([]),
        dynamicSizingEnabled: z.boolean().default(false),
        dynamicMinMultiplier: z.number().min(0.1).max(1).default(0.4),
        dynamicMaxMultiplier: z.number().min(1).max(5).default(1.5),
        lossReductionPercent: z.number().min(0).max(50).default(20),
        lossGraceCount: z.number().int().min(0).max(10).default(2),
        winBoostPercent: z.number().min(0).max(50).default(10),
        winGraceCount: z.number().int().min(0).max(10).default(3),
        maxWinBoostSteps: z.number().int().min(0).max(10).default(5),
        orderExecutionType: OrderExecutionTypeSchema.default("FAK"),
        makerPostOnly: z.boolean().default(true),
        makerPriceOffsetTicks: makerPriceOffsetTicksValidator.default(0),
        makerRestTimeoutSeconds: makerRestTimeoutSecondsValidator.default(30),
        takeProfitPercent: takeProfitPercentValidator.default(0),
        stopLossPercent: stopLossPercentValidator.default(0),
        trailingStopPercent: trailingStopPercentValidator.default(0),
        maxHoldHours: maxHoldHoursValidator.default(0),
        dryRun: z.boolean(),
        simulatedBalanceUsdc: nonNegativeUsdcValidator.default(1000.0),
        maxAllocatedCapitalUsdc: nonNegativeUsdcValidator.default(0),
        profitReinvestmentPercent: profitReinvestmentValidator.default(50.0),
        isBotRunning: z.boolean().default(true),
        isBotOnline: z.boolean().default(false),
    })
    .refine((data) => data.minPrice < data.maxPrice, {
        message:
            "La cote minimale (minPrice) doit être strictement inférieure à la cote maximale (maxPrice)",
        path: ["minPrice"],
    })
    .refine((data) => hasValidAdaptiveBounds(data), {
        message: "adaptiveMinPercent doit être inférieur ou égal à adaptiveMaxPercent",
        path: ["adaptiveMinPercent"],
    });

export const DEFAULT_RISK_CONFIG = RiskConfigSchema.parse({
    balancePercentPerTrade: 0.03,
    maxSlippagePercent: 2.0,
    maxCapPerTradeUsdc: 50.0,
    minPrice: 0.05,
    maxPrice: 0.9,
    copySellOrders: true,
    dryRun: true,
});

export const UpdateRiskConfigInputSchema = z
    .object({
        sizingMode: SizingModeSchema.optional(),
        balancePercentPerTrade: balancePercentValidator.optional(),
        fixedTradeAmountUsdc: PositiveNumberSchema.optional(),
        whaleProportionPercent: whaleProportionValidator.optional(),
        maxSlippagePercent: maxSlippageValidator.optional(),
        rejectWhenOrderbookUnavailable: z.boolean().optional(),
        maxNegativeSlippagePercent: maxNegativeSlippagePercentValidator.optional(),
        maxResolutionDays: maxResolutionDaysValidator.optional(),
        maxSignalAgeSeconds: maxSignalAgeSecondsValidator.optional(),
        maxSpreadPoints: maxSpreadPointsValidator.optional(),
        minOrderbookLiquidityPercent: minOrderbookLiquidityPercentValidator.optional(),
        maxCapPerTradeUsdc: PositiveNumberSchema.optional(),
        maxExposurePerMarketUsdc: nonNegativeUsdcValidator.optional(),
        maxExposurePerTargetUsdc: nonNegativeUsdcValidator.optional(),
        minCashReserveUsdc: nonNegativeUsdcValidator.optional(),
        minTradeSizeUsdc: nonNegativeUsdcValidator.optional(),
        minTradeBehavior: MinTradeBehaviorSchema.optional(),
        minWhaleTradeUsdc: nonNegativeUsdcValidator.optional(),
        buyCooldownSeconds: buyCooldownValidator.optional(),
        maxOpenPositions: nonNegativeIntValidator.optional(),
        maxDailyLossUsdc: nonNegativeUsdcValidator.optional(),
        allowMarketAccumulation: z.boolean().optional(),
        allowExitsWhilePaused: z.boolean().optional(),
        minPrice: minPriceValidator.optional(),
        maxPrice: maxPriceValidator.optional(),
        copySellOrders: z.boolean().optional(),
        sellExitStrategy: SellExitStrategySchema.optional(),
        sellExitPercent: sellExitPercentValidator.optional(),
        autoRedeemEnabled: z.boolean().optional(),
        hybridClobSellEnabled: z.boolean().optional(),
        hybridClobSellMinPrice: hybridClobSellMinPriceValidator.optional(),
        expiredPositionReleaseMinutes: expiredPositionReleaseMinutesValidator.optional(),
        maxConsecutiveTargetFailures: maxConsecutiveTargetFailuresValidator.optional(),
        targetFailureCooldownMinutes: targetFailureCooldownMinutesValidator.optional(),
        whaleScoringConfig: UpdateWhaleScoringConfigInputSchema.optional(),
        adaptiveMinPercent: adaptivePercentValidator.optional(),
        adaptiveMaxPercent: adaptivePercentValidator.optional(),
        adaptiveThresholdUsdc: PositiveNumberSchema.optional(),
        sizeTiers: sizeTiersArraySchema.optional(),
        dynamicSizingEnabled: z.boolean().optional(),
        dynamicMinMultiplier: z.number().min(0.1).max(1).optional(),
        dynamicMaxMultiplier: z.number().min(1).max(5).optional(),
        lossReductionPercent: z.number().min(0).max(50).optional(),
        lossGraceCount: z.number().int().min(0).max(10).optional(),
        winBoostPercent: z.number().min(0).max(50).optional(),
        winGraceCount: z.number().int().min(0).max(10).optional(),
        maxWinBoostSteps: z.number().int().min(0).max(10).optional(),
        orderExecutionType: OrderExecutionTypeSchema.optional(),
        makerPostOnly: z.boolean().optional(),
        makerPriceOffsetTicks: makerPriceOffsetTicksValidator.optional(),
        makerRestTimeoutSeconds: makerRestTimeoutSecondsValidator.optional(),
        takeProfitPercent: takeProfitPercentValidator.optional(),
        stopLossPercent: stopLossPercentValidator.optional(),
        trailingStopPercent: trailingStopPercentValidator.optional(),
        maxHoldHours: maxHoldHoursValidator.optional(),
        dryRun: z.boolean().optional(),
        simulatedBalanceUsdc: nonNegativeUsdcValidator.optional(),
        maxAllocatedCapitalUsdc: nonNegativeUsdcValidator.optional(),
        profitReinvestmentPercent: profitReinvestmentValidator.optional(),
        isBotRunning: z.boolean().optional(),
    })
    .refine(
        (data) => {
            if (data.minPrice !== undefined && data.maxPrice !== undefined) {
                return data.minPrice < data.maxPrice;
            }
            return true;
        },
        {
            message:
                "La cote minimale (minPrice) doit être strictement inférieure à la cote maximale (maxPrice)",
            path: ["minPrice"],
        }
    )
    .refine((data) => hasValidAdaptiveBounds(data), {
        message: "adaptiveMinPercent doit être inférieur ou égal à adaptiveMaxPercent",
        path: ["adaptiveMinPercent"],
    });

export const ValidationResultSchema = z.discriminatedUnion("isValid", [
    z.object({
        isValid: z.literal(true),
        approvedSizeUsdc: PositiveNumberSchema,
    }),
    z.object({
        isValid: z.literal(false),
        reason: z.string().min(1, "Le motif du rejet est obligatoire"),
    }),
]);

export const WalletAdjustmentInputSchema = z.object({
    amountUsdc: PositiveNumberSchema,
    action: z.enum(["DEPOSIT", "WITHDRAW"]),
});

export const WalletDepositInputSchema = z.object({
    amountUsdc: PositiveNumberSchema,
});

export const WalletWithdrawInputSchema = z.object({
    amountUsdc: PositiveNumberSchema,
});
