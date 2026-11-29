import { z } from "zod";
import {
    EthereumAddressSchema,
    NonNegativeNumberSchema,
    PositiveNumberSchema,
    RatioPercentSchema,
    UnixTimestampSchema,
} from "./common.schema.ts";
import { SizingModeSchema } from "./risk.schema.ts";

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
        fixedAmountUsdc: PositiveNumberSchema.optional(),
        maxExposureUsdc: NonNegativeNumberSchema.optional(),
        minWhaleTradeUsdc: NonNegativeNumberSchema.optional(),
        copySellOrders: z.boolean().optional(),
        minPrice: targetMinPriceValidator.optional(),
        maxPrice: targetMaxPriceValidator.optional(),
    })
    .refine(hasValidPriceBounds, {
        message: "La cote minimale de la cible doit être strictement inférieure à sa cote maximale",
        path: ["minPrice"],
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
        fixedAmountUsdc: PositiveNumberSchema.nullable().optional(),
        maxExposureUsdc: NonNegativeNumberSchema.nullable().optional(),
        minWhaleTradeUsdc: NonNegativeNumberSchema.nullable().optional(),
        copySellOrders: z.boolean().nullable().optional(),
        minPrice: targetMinPriceValidator.nullable().optional(),
        maxPrice: targetMaxPriceValidator.nullable().optional(),
    })
    .refine(hasValidPriceBounds, {
        message: "La cote minimale de la cible doit être strictement inférieure à sa cote maximale",
        path: ["minPrice"],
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
    fixedAmountUsdc: PositiveNumberSchema.optional(),
    maxExposureUsdc: NonNegativeNumberSchema.optional(),
    minWhaleTradeUsdc: NonNegativeNumberSchema.optional(),
    copySellOrders: z.boolean().optional(),
    minPrice: targetMinPriceValidator.optional(),
    maxPrice: targetMaxPriceValidator.optional(),
    stats: TargetTraderStatsSchema,
    createdAt: UnixTimestampSchema,
    updatedAt: UnixTimestampSchema,
});
