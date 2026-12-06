import type { z } from "zod";
import type {
    DetectedTradeSchema,
    ExecutedTradeSchema,
    PolymarketRawActivityTradeSchema,
    RejectionCategorySchema,
    TradeSideSchema,
    TradeStatusSchema,
} from "../schemas/trade.schema.ts";
import type {
    BatchWhaleTradeResolutionItemSchema,
    BatchWhaleTradeResolutionsInputSchema,
    WhaleTradeBotActionSchema,
    WhaleTradeResolutionStatusSchema,
    WhaleTradeSchema,
} from "../schemas/whale-trade.schema.ts";

export type TradeSide = z.infer<typeof TradeSideSchema>;
export type RejectionCategory = z.infer<typeof RejectionCategorySchema>;
export type TradeStatus = z.infer<typeof TradeStatusSchema>;
export type DetectedTrade = z.infer<typeof DetectedTradeSchema>;
export type ExecutedTrade = z.infer<typeof ExecutedTradeSchema>;
export type PolymarketRawActivityTrade = z.infer<typeof PolymarketRawActivityTradeSchema>;
export type WhaleTradeBotAction = z.infer<typeof WhaleTradeBotActionSchema>;
export type WhaleTradeResolutionStatus = z.infer<typeof WhaleTradeResolutionStatusSchema>;
export type WhaleTradeRecord = z.infer<typeof WhaleTradeSchema>;
export type BatchWhaleTradeResolutionItem = z.infer<typeof BatchWhaleTradeResolutionItemSchema>;
export type BatchWhaleTradeResolutionsInput = z.infer<typeof BatchWhaleTradeResolutionsInputSchema>;

export interface UnresolvedWhaleTradeMarket {
    readonly conditionId: string;
    readonly assetAddress?: string;
    readonly outcomeLabel?: string;
    readonly marketSlug?: string;
}
