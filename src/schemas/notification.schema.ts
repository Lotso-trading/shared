import { z } from "zod";
import { EthereumAddressSchema, UnixTimestampSchema } from "./common.schema.ts";

export const WebNotificationCategorySchema = z.enum([
    "DAILY_SUMMARY",
    "DAILY_THRESHOLD",
    "TRADE",
    "POSITION",
    "ERROR",
    "SECURITY",
]);

export const WebNotificationSeveritySchema = z.enum(["info", "success", "warning", "error"]);

export const WebNotificationSchema = z.object({
    id: z.string().min(1, "L'identifiant de notification est requis"),
    category: WebNotificationCategorySchema,
    severity: WebNotificationSeveritySchema,
    title: z.string().min(1, "Le titre de la notification est requis").max(200),
    body: z.string().min(1, "Le contenu de la notification est requis").max(2000),
    targetAddress: EthereumAddressSchema.optional(),
    targetAlias: z.string().trim().max(100).optional(),
    conditionId: z.string().min(1).optional(),
    isDryRun: z.boolean().optional(),
    dedupKey: z.string().min(1).max(200).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    isRead: z.boolean().default(false),
    createdAt: UnixTimestampSchema,
});

const OptionalBooleanQueryParamSchema = z
    .union([
        z.boolean(),
        z.literal("true").transform(() => true),
        z.literal("false").transform(() => false),
    ])
    .optional();

export const WebNotificationsQuerySchema = z.object({
    page: z.coerce.number().int().min(1, "La page doit être >= 1").default(1),
    limit: z.coerce.number().int().min(1).max(100, "La limite maximale est de 100").default(20),
    category: WebNotificationCategorySchema.optional(),
    severity: WebNotificationSeveritySchema.optional(),
    unreadOnly: OptionalBooleanQueryParamSchema,
});

export const WebNotificationsListResponseSchema = z.object({
    items: z.array(WebNotificationSchema),
    total: z.number().int().min(0),
    unreadCount: z.number().int().min(0),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    totalPages: z.number().int().min(1),
});
