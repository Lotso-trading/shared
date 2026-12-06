import { z } from "zod";
import {
    EthereumAddressSchema,
    NonNegativeNumberSchema,
    PositiveNumberSchema,
    ProbabilityPriceSchema,
    UnixTimestampSchema,
} from "./common.schema.ts";
import { RejectionCategorySchema, TradeSideSchema } from "./trade.schema.ts";

export const WhaleTradeBotActionSchema = z.enum([
    "REPLICATED",
    "REJECTED",
    "PAUSED",
    "SKIPPED_SELL",
]);

export const WhaleTradeResolutionStatusSchema = z.enum([
    "OPEN",
    "RESOLVED_WIN",
    "RESOLVED_LOSS",
    "RESOLVED_CANCELLED",
]);

export const WhaleTradeSchema = z.object({
    detectedTradeId: z.string().min(1, "L'identifiant du signal détecté est requis"),
    targetAddress: EthereumAddressSchema,
    conditionId: z.string().min(1, "L'identifiant de condition est requis"),
    assetAddress: z.string().optional(),
    marketSlug: z.string().optional(),
    eventSlug: z.string().optional(),
    marketQuestion: z.string().optional(),
    outcomeLabel: z.string().optional(),
    endDate: z.string().optional(),
    side: TradeSideSchema,
    price: ProbabilityPriceSchema,
    sizeShares: PositiveNumberSchema,
    sizeUsdc: PositiveNumberSchema,
    transactionHash: z.string().optional(),
    detectedAt: UnixTimestampSchema,
    source: z.enum(["POLYMARKET_API", "POLYGON_RPC"]).default("POLYMARKET_API"),
    isDryRun: z.boolean().default(true),
    botAction: WhaleTradeBotActionSchema,
    botTradeId: z.string().optional(),
    botCostUsdc: NonNegativeNumberSchema.default(0),
    botShares: NonNegativeNumberSchema.default(0),
    botExecutedPrice: ProbabilityPriceSchema.optional(),
    rejectionReason: z.string().optional(),
    rejectionCategory: RejectionCategorySchema.optional(),
    intendedOrderUsdc: NonNegativeNumberSchema.default(0),
    intendedShares: NonNegativeNumberSchema.default(0),
    intendedPrice: ProbabilityPriceSchema.optional(),
    resolutionStatus: WhaleTradeResolutionStatusSchema.default("OPEN"),
    resolvedOutcome: z.string().optional(),
    payoutPricePerShare: NonNegativeNumberSchema.max(1).optional(),
    currentMarketPrice: ProbabilityPriceSchema.optional(),
    resolvedAt: UnixTimestampSchema.optional(),
});

export const BatchWhaleTradeResolutionItemSchema = z.object({
    conditionId: z.string().min(1),
    assetAddress: z.string().optional(),
    outcomeLabel: z.string().optional(),
    isClosed: z.boolean(),
    resolutionType: z.enum(["WIN_LOSS", "CANCELLED"]).optional(),
    winningOutcome: z.string().trim().min(1).optional(),
    payoutPricePerShare: NonNegativeNumberSchema.max(1).optional(),
    currentMarketPrice: ProbabilityPriceSchema.optional(),
    endDate: z.string().optional(),
    resolvedAt: UnixTimestampSchema.optional(),
});

export const BatchWhaleTradeResolutionsInputSchema = z.object({
    items: z.array(BatchWhaleTradeResolutionItemSchema).max(100),
});
