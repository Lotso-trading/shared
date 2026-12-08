import type { z } from "zod";
import type {
    BotRuntimeSecretsConfigSchema,
    PolymarketSignatureTypeSchema,
    PublicSystemConfigViewSchema,
    SystemConfigUpdateInputSchema,
} from "../schemas/system-config.schema.ts";

export type PolymarketSignatureType = z.infer<typeof PolymarketSignatureTypeSchema>;
export type SystemConfigUpdateInput = z.infer<typeof SystemConfigUpdateInputSchema>;
export type PublicSystemConfigView = z.infer<typeof PublicSystemConfigViewSchema>;
export type BotRuntimeSecretsConfig = z.infer<typeof BotRuntimeSecretsConfigSchema>;
