import { z } from "zod";
import { EthereumAddressSchema, UnixTimestampSchema } from "./common.schema.ts";
import { RejectionCategorySchema, TradeSideSchema, TradeStatusSchema } from "./trade.schema.ts";
import {
    WhaleTradeBotActionSchema,
    WhaleTradeResolutionStatusSchema,
} from "./whale-trade.schema.ts";

export const SortOrderSchema = z.enum(["asc", "desc"]);

export const TradeSortFieldSchema = z.enum([
    "executedAt",
    "costUsdc",
    "shares",
    "executedPrice",
    "slippagePercent",
]);

export const TradeModeFilterSchema = z.enum(["ALL", "DRY_RUN", "LIVE"]);

export const PaginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
    limit: z.coerce.number().int().min(1).max(100, "La limite maximale est de 100").default(20),
    status: TradeStatusSchema.optional(),
    targetAddress: EthereumAddressSchema.optional(),
    side: TradeSideSchema.optional(),
    isDryRun: TradeModeFilterSchema.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: TradeSortFieldSchema.default("executedAt"),
    sortOrder: SortOrderSchema.default("desc"),
});

export const TradesQuerySchema = PaginationQuerySchema;

export const ClosedPositionsQuerySchema = z.object({
    page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
    limit: z.coerce.number().int().min(1).max(100, "La limite maximale est de 100").default(20),
    status: z.enum(["ALL", "WIN", "LOSS", "CANCELLED"]).optional().default("ALL"),
    since: z.coerce.number().int().min(0).optional(),
});
export type ClosedPositionsQuery = z.input<typeof ClosedPositionsQuerySchema>;

export const ClosedPositionsTotalsSchema = z.object({
    count: z.number().int().min(0),
    totalInvested: z.number(),
    totalPayout: z.number(),
    totalGains: z.number(),
    totalLosses: z.number(),
    netPnl: z.number(),
    totalShares: z.number(),
    avgEntryPrice: z.number(),
    winCount: z.number().int().min(0),
    lossCount: z.number().int().min(0),
    cancelledCount: z.number().int().min(0).default(0),
    winRate: z.number(),
    roiPercent: z.number(),
});

export const PeriodGranularitySchema = z.enum(["day", "week", "month", "year"]);

export const PeriodSortFieldSchema = z.enum([
    "period",
    "count",
    "winRate",
    "totalInvested",
    "netPnl",
    "roiPercent",
]);

export const PeriodSummaryQuerySchema = z.object({
    granularity: PeriodGranularitySchema.default("day"),
    page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
    limit: z.coerce.number().int().min(1).max(100, "La limite maximale est de 100").default(20),
    sortBy: PeriodSortFieldSchema.default("period"),
    sortOrder: SortOrderSchema.default("desc"),
    tz: z.string().trim().min(1).max(64).default("UTC"),
});
export type PeriodSummaryQuery = z.input<typeof PeriodSummaryQuerySchema>;

export const PeriodSummaryItemSchema = ClosedPositionsTotalsSchema.extend({
    periodKey: z.string().min(1),
    periodLabel: z.string().min(1),
    startTimestamp: z.number(),
    endTimestamp: z.number(),
    tradesCount: z.number().int().min(0).default(0),
});

export const PeriodSummaryResponseSchema = z.object({
    granularity: PeriodGranularitySchema,
    items: z.array(PeriodSummaryItemSchema),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    totalPages: z.number().int().min(1),
    totals: ClosedPositionsTotalsSchema,
    bestPeriod: PeriodSummaryItemSchema.nullable(),
    worstPeriod: PeriodSummaryItemSchema.nullable(),
    avgNetPnlPerPeriod: z.number(),
});

export const ServiceVersionsSchema = z.object({
    api: z.string().min(1),
    bot: z.string().nullable(),
    shared: z.string().min(1),
    botOnline: z.boolean().default(false),
    updatedAt: UnixTimestampSchema,
});

export const SyncRequestResponseSchema = z.object({
    requested: z.boolean(),
    botOnline: z.boolean(),
    message: z.string().min(1),
    requestedAt: UnixTimestampSchema,
});

export const ApiErrorResponseSchema = z.object({
    success: z.literal(false),
    error: z.object({
        code: z.string().min(1),
        message: z.string().min(1),
        details: z.unknown().optional(),
    }),
});

export const PerformanceWindowSchema = z.enum(["1H", "24H", "3J", "1M", "ALL"]);

export const PerformanceDashboardQuerySchema = z.object({
    period: PerformanceWindowSchema.default("ALL"),
    targetAddress: z.string().trim().min(1).default("ALL"),
    categories: z.string().trim().optional(),
    maxPoints: z.coerce.number().int().min(30).max(400).default(200),
    maxMarkers: z.coerce.number().int().min(10).max(120).default(60),
});

export const PerformanceSeriesPointSchema = z.object({
    timestamp: z.number(),
    botPnlUsdc: z.number(),
    counterfactualPnlUsdc: z.number(),
    whalePnlUsdc: z.number(),
    portfolioValueUsdc: z.number(),
    botRoiPercent: z.number(),
    counterfactualRoiPercent: z.number(),
    whaleRoiPercent: z.number(),
    whaleCumulativeInvestedUsdc: z.number(),
    botCumulativeInvestedUsdc: z.number(),
});

export const PerformanceHighlightMarkerSchema = z.object({
    key: z.string().min(1),
    timestamp: z.number(),
    kind: z.enum(["REPLICATED", "REJECTED", "WHALE_ONLY"]),
    side: TradeSideSchema.optional(),
    price: z.number().optional(),
    costUsdc: z.number().optional(),
    shares: z.number().optional(),
    targetAddress: z.string().optional(),
    targetAlias: z.string().optional(),
    marketQuestion: z.string().optional(),
    outcomeLabel: z.string().optional(),
    botAction: WhaleTradeBotActionSchema.optional(),
    rejectionReason: z.string().optional(),
    rejectionCategory: RejectionCategorySchema.optional(),
    whaleShares: z.number().optional(),
    whaleSizeUsdc: z.number().optional(),
    intendedOrderUsdc: z.number().optional(),
    intendedShares: z.number().optional(),
    resolutionStatus: WhaleTradeResolutionStatusSchema.optional(),
    potentialPnlUsdc: z.number().optional(),
    isUnrealizedPotential: z.boolean().optional(),
    whaleTradePnlUsdc: z.number().optional(),
    botPnlUsdc: z.number(),
    counterfactualPnlUsdc: z.number(),
    whalePnlUsdc: z.number(),
    botRoiPercent: z.number(),
    counterfactualRoiPercent: z.number(),
    whaleRoiPercent: z.number(),
});

export const RejectionCategoryStatsSchema = z.object({
    category: RejectionCategorySchema,
    label: z.string().min(1),
    shortLabel: z.string().min(1),
    count: z.number().int().min(0),
    resolvedCount: z.number().int().min(0),
    pendingCount: z.number().int().min(0),
    intendedStakeUsdc: z.number(),
    missedGainsUsdc: z.number(),
    avoidedLossesUsdc: z.number(),
    netImpactUsdc: z.number(),
    latentPnlUsdc: z.number(),
});

export const RejectionImpactSummarySchema = z.object({
    categories: z.array(RejectionCategoryStatsSchema),
    totalCount: z.number().int().min(0),
    resolvedCount: z.number().int().min(0),
    pendingCount: z.number().int().min(0),
    intendedStakeUsdc: z.number(),
    missedGainsUsdc: z.number(),
    avoidedLossesUsdc: z.number(),
    netImpactUsdc: z.number(),
    latentPnlUsdc: z.number(),
});

export const WhaleComparisonRowSchema = z.object({
    targetAddress: z.string().min(1),
    targetAlias: z.string().min(1),
    replicatedCount: z.number().int().min(0),
    botInvestedUsdc: z.number(),
    botPnlUsdc: z.number(),
    botRoiPercent: z.number(),
    whaleTradesCount: z.number().int().min(0),
    whaleInvestedUsdc: z.number(),
    whalePnlUsdc: z.number(),
    whaleRoiPercent: z.number(),
    rejectedCount: z.number().int().min(0),
    missedGainsUsdc: z.number(),
    avoidedLossesUsdc: z.number(),
    netRejectionImpactUsdc: z.number(),
});

export const PerformanceDashboardResponseSchema = z.object({
    period: PerformanceWindowSchema,
    targetAddress: z.string().min(1),
    timeRange: z.object({
        min: z.number(),
        max: z.number(),
    }),
    totalRawPoints: z.number().int().min(0),
    series: z.array(PerformanceSeriesPointSchema),
    markers: z.array(PerformanceHighlightMarkerSchema),
    rejectionSummary: RejectionImpactSummarySchema,
    whaleBreakdown: z.array(WhaleComparisonRowSchema),
});

export const BotMetricsSnapshotSchema = z.object({
    realizedPnlUsdc: z.number(),
    dailyRealizedPnlUsdc: z.number().optional(),
    peakRealizedPnlUsdc: z.number().optional(),
    availableCashUsdc: z.number().optional(),
    initialCapitalUsdc: z.number().optional(),
    totalSettledPayoutUsdc: z.number().optional(),
    consecutiveWins: z.number().int().min(0).optional(),
    consecutiveLosses: z.number().int().min(0).optional(),
});
