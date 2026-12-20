import type { z } from "zod";
import type {
    ClosePositionInputSchema,
    OpenPositionSchema,
    PositionCloseReasonSchema,
    PositionExitOrderSchema,
} from "../schemas/position.schema.ts";

export type OpenPosition = z.infer<typeof OpenPositionSchema>;
export type PositionExitOrder = z.infer<typeof PositionExitOrderSchema>;
export type ClosePositionInput = z.infer<typeof ClosePositionInputSchema>;
export type PositionCloseReason = z.infer<typeof PositionCloseReasonSchema>;
