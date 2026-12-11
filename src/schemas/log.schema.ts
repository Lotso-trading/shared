import { z } from "zod";
import { EthereumAddressSchema, UnixTimestampSchema } from "./common.schema.ts";

export const SystemLogLevelSchema = z.enum(["DEBUG", "INFO", "WARN", "ERROR", "CRITICAL"]);

export const SystemLogSourceSchema = z.enum(["API", "BOT", "AUTH", "TRADING", "SYSTEM"]);

export const SystemLogEntrySchema = z.object({
    id: z.string().min(1, "L'identifiant du log est requis"),
    level: SystemLogLevelSchema,
    source: SystemLogSourceSchema,
    category: z.string().trim().min(1, "La catégorie du log est requise").max(100),
    message: z.string().min(1, "Le message du log est requis").max(4000),
    details: z.record(z.string(), z.unknown()).optional(),
    stack: z.string().max(4000).optional(),
    actorUserId: z.string().min(1).optional(),
    actorUsername: z.string().min(1).max(64).optional(),
    targetAddress: EthereumAddressSchema.optional(),
    conditionId: z.string().min(1).optional(),
    requestId: z.string().min(1).max(128).optional(),
    createdAt: UnixTimestampSchema,
});

export const CreateBotLogInputSchema = z.object({
    level: SystemLogLevelSchema,
    source: SystemLogSourceSchema.default("BOT"),
    category: z.string().trim().min(1, "La catégorie du log est requise").max(100),
    message: z.string().trim().min(1, "Le message du log est requis").max(4000),
    details: z.record(z.string(), z.unknown()).optional(),
    stack: z.string().max(4000).optional(),
    targetAddress: EthereumAddressSchema.optional(),
    conditionId: z.string().min(1).optional(),
    requestId: z.string().min(1).max(128).optional(),
    createdAt: UnixTimestampSchema.optional(),
});

export const CreateBotLogsBatchInputSchema = z.object({
    entries: z
        .array(CreateBotLogInputSchema)
        .min(1, "Au moins une entrée de log est requise")
        .max(100, "Maximum 100 logs par lot"),
});

const OptionalTimestampQuerySchema = z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.coerce.number().int().min(0).optional()
);

export const SystemLogsQuerySchema = z
    .object({
        page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
        limit: z.coerce.number().int().min(1).max(100, "La limite maximale est de 100").default(20),
        level: SystemLogLevelSchema.optional(),
        source: SystemLogSourceSchema.optional(),
        category: z.string().trim().min(1).max(100).optional(),
        search: z.string().trim().max(120).optional(),
        since: OptionalTimestampQuerySchema,
        until: OptionalTimestampQuerySchema,
        targetAddress: EthereumAddressSchema.optional(),
    })
    .refine(
        (q) => q.since === undefined || q.until === undefined || q.since <= q.until,
        "La date de début doit être antérieure ou égale à la date de fin"
    );

export const SystemLogStats24hSchema = z.object({
    total: z.number().int().min(0),
    debugCount: z.number().int().min(0),
    infoCount: z.number().int().min(0),
    warnCount: z.number().int().min(0),
    errorCount: z.number().int().min(0),
    criticalCount: z.number().int().min(0),
});
