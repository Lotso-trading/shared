import type { z } from "zod";
import type {
    CreateBotLogInputSchema,
    CreateBotLogsBatchInputSchema,
    SystemLogEntrySchema,
    SystemLogLevelSchema,
    SystemLogSourceSchema,
    SystemLogStats24hSchema,
    SystemLogsQuerySchema,
} from "../schemas/log.schema.ts";

export type SystemLogLevel = z.infer<typeof SystemLogLevelSchema>;
export type SystemLogSource = z.infer<typeof SystemLogSourceSchema>;
export type SystemLogEntry = z.infer<typeof SystemLogEntrySchema>;
export type CreateBotLogInput = z.infer<typeof CreateBotLogInputSchema>;
export type CreateBotLogRawInput = z.input<typeof CreateBotLogInputSchema>;
export type CreateBotLogsBatchInput = z.infer<typeof CreateBotLogsBatchInputSchema>;
export type CreateBotLogsBatchRawInput = z.input<typeof CreateBotLogsBatchInputSchema>;
export type SystemLogsQuery = z.infer<typeof SystemLogsQuerySchema>;
export type SystemLogsQueryInput = z.input<typeof SystemLogsQuerySchema>;
export type SystemLogStats24h = z.infer<typeof SystemLogStats24hSchema>;
