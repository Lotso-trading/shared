import { z } from "zod";
import { PositiveNumberSchema } from "./common.schema.ts";

export const SizingModeSchema = z.enum(["PERCENT_BALANCE", "FIXED_USDC", "PROPORTIONAL_TO_WHALE"]);

export const MinTradeBehaviorSchema = z.enum(["CLAMP_TO_MIN", "SKIP"]);

export const SellExitStrategySchema = z.enum(["FULL_EXIT", "FIXED_PERCENT", "PROPORTIONAL"]);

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

export const RiskConfigSchema = z
    .object({
        sizingMode: SizingModeSchema.default("PERCENT_BALANCE"),
        balancePercentPerTrade: balancePercentValidator,
        fixedTradeAmountUsdc: PositiveNumberSchema.default(10.0),
        whaleProportionPercent: whaleProportionValidator.default(10.0),
        maxSlippagePercent: maxSlippageValidator,
        rejectWhenOrderbookUnavailable: z.boolean().default(false),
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
        minPrice: minPriceValidator,
        maxPrice: maxPriceValidator,
        copySellOrders: z.boolean(),
        sellExitStrategy: SellExitStrategySchema.default("FULL_EXIT"),
        sellExitPercent: sellExitPercentValidator.default(100),
        autoRedeemEnabled: z.boolean().default(true),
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
        minPrice: minPriceValidator.optional(),
        maxPrice: maxPriceValidator.optional(),
        copySellOrders: z.boolean().optional(),
        sellExitStrategy: SellExitStrategySchema.optional(),
        sellExitPercent: sellExitPercentValidator.optional(),
        autoRedeemEnabled: z.boolean().optional(),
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
    );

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
