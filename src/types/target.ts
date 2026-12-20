import type { z } from "zod";
import type {
    AddTargetInputSchema,
    TargetCircuitBreakerModeStateSchema,
    TargetCircuitBreakerStateSchema,
    TargetNotificationConfigSchema,
    TargetScoringSnapshotSchema,
    TargetTraderSchema,
    TargetTraderStatsSchema,
    UpdateTargetInputSchema,
    UpdateTargetNotificationConfigInputSchema,
    WhaleScoringVerdictSchema,
} from "../schemas/target.schema.ts";

export type TargetNotificationConfig = z.infer<typeof TargetNotificationConfigSchema>;
export type TargetNotificationConfigInput = z.input<typeof TargetNotificationConfigSchema>;
export type UpdateTargetNotificationConfigInput = z.infer<
    typeof UpdateTargetNotificationConfigInputSchema
>;
export type TargetCircuitBreakerModeState = z.infer<typeof TargetCircuitBreakerModeStateSchema>;
export type TargetCircuitBreakerState = z.infer<typeof TargetCircuitBreakerStateSchema>;
export type WhaleScoringVerdict = z.infer<typeof WhaleScoringVerdictSchema>;
export type TargetScoringSnapshot = z.infer<typeof TargetScoringSnapshotSchema>;
export type AddTargetInput = z.infer<typeof AddTargetInputSchema>;
export type AddTargetRawInput = z.input<typeof AddTargetInputSchema>;
export type UpdateTargetInput = z.infer<typeof UpdateTargetInputSchema>;
export type TargetTraderStats = z.infer<typeof TargetTraderStatsSchema>;
export type TargetTrader = z.infer<typeof TargetTraderSchema>;
