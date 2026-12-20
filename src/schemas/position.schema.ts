import { z } from "zod";
import {
    AssetIdentifierSchema,
    EthereumAddressSchema,
    NonNegativeNumberSchema,
    PositiveNumberSchema,
    ProbabilityPriceSchema,
    RatioPercentSchema,
    UnixTimestampSchema,
} from "./common.schema.ts";

export const PositionStatusSchema = z.enum(["OPEN", "CLOSED"]);

export const PositionCloseReasonSchema = z.enum([
    "RESOLVED_WIN",
    "RESOLVED_LOSS",
    "RESOLVED_CANCELLED",
    "WHALE_SELL",
    "MANUAL",
    "TAKE_PROFIT",
    "STOP_LOSS",
    "TRAILING_STOP",
    "MAX_HOLD",
]);

export const OpenPositionSchema = z.object({
    id: z.string().min(1, "L'identifiant de la position est requis"),
    conditionId: z.string().min(1, "L'identifiant de condition est requis"),
    assetAddress: AssetIdentifierSchema,
    marketSlug: z.string().min(1, "Le slug du marché est requis"),
    eventSlug: z.string().optional(),
    marketQuestion: z.string().min(1, "La question du marché est requise"),
    outcomeLabel: z.string().min(1, "Le libellé de l'issue est requis"),
    endDate: z.string().optional(),
    status: PositionStatusSchema.default("OPEN"),
    closeReason: PositionCloseReasonSchema.optional(),
    settledPayoutUsdc: z.number().optional(),
    realizedPnlUsdc: z.number().optional(),
    settleTxHash: z.string().optional(),
    closedAt: UnixTimestampSchema.optional(),
    totalShares: PositiveNumberSchema,
    avgEntryPrice: ProbabilityPriceSchema,
    totalInvestedUsdc: PositiveNumberSchema,
    currentMarketPrice: ProbabilityPriceSchema,
    currentMarketValueUsdc: NonNegativeNumberSchema,
    unrealizedPnlUsdc: z.number(),
    unrealizedPnlPercent: z.number(),
    peakMarketPrice: NonNegativeNumberSchema.max(1).optional(),
    peakMarketPriceAt: UnixTimestampSchema.optional(),
    targetAddress: EthereumAddressSchema,
    isDryRun: z.boolean().optional(),
    openedAt: UnixTimestampSchema,
    updatedAt: UnixTimestampSchema,
});

export const PositionExitOrderSchema = z.object({
    positionId: z.string().min(1, "L'identifiant de position est requis"),
    conditionId: z.string().min(1, "L'identifiant de condition est requis"),
    assetAddress: AssetIdentifierSchema,
    sharesToSell: PositiveNumberSchema,
    reason: z.enum(["TARGET_SELL", "EMERGENCY", "MANUAL"]),
    targetSoldRatio: RatioPercentSchema,
});

export const ClosePositionInputSchema = z.object({
    positionId: z.string().min(1).optional(),
    assetAddress: AssetIdentifierSchema.optional(),
    closeReason: PositionCloseReasonSchema,
    winningOutcome: z.string().trim().min(1).optional(),
    payoutPricePerShare: NonNegativeNumberSchema.max(1).optional(),
    endDate: z.string().optional(),
    settledPayoutUsdc: NonNegativeNumberSchema.optional(),
    closedAt: UnixTimestampSchema.optional(),
});
