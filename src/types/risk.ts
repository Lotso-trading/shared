import type { z } from "zod";
import type {
    MinTradeBehaviorSchema,
    OrderExecutionTypeSchema,
    RiskConfigSchema,
    SellExitStrategySchema,
    SizeMultiplierTierSchema,
    SizingModeSchema,
    UpdateRiskConfigInputSchema,
    UpdateWhaleScoringConfigInputSchema,
    ValidationResultSchema,
    WalletAdjustmentInputSchema,
    WalletDepositInputSchema,
    WalletWithdrawInputSchema,
    WhaleScoringConfigSchema,
} from "../schemas/risk.schema.ts";

export type SizingMode = z.infer<typeof SizingModeSchema>;
export type MinTradeBehavior = z.infer<typeof MinTradeBehaviorSchema>;
export type SellExitStrategy = z.infer<typeof SellExitStrategySchema>;
export type OrderExecutionType = z.infer<typeof OrderExecutionTypeSchema>;
export type SizeMultiplierTier = z.infer<typeof SizeMultiplierTierSchema>;
export type WhaleScoringConfig = z.infer<typeof WhaleScoringConfigSchema>;
export type UpdateWhaleScoringConfigInput = z.infer<typeof UpdateWhaleScoringConfigInputSchema>;
export type RiskConfig = z.infer<typeof RiskConfigSchema>;
export type UpdateRiskConfigInput = z.infer<typeof UpdateRiskConfigInputSchema>;
export type ValidationResult = z.infer<typeof ValidationResultSchema>;
export type WalletAdjustmentInput = z.infer<typeof WalletAdjustmentInputSchema>;
export type WalletDepositInput = z.infer<typeof WalletDepositInputSchema>;
export type WalletWithdrawInput = z.infer<typeof WalletWithdrawInputSchema>;
