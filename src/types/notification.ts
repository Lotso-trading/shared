import type { z } from "zod";
import type {
    WebNotificationCategorySchema,
    WebNotificationSchema,
    WebNotificationSeveritySchema,
    WebNotificationsListResponseSchema,
    WebNotificationsQuerySchema,
} from "../schemas/notification.schema.ts";

export type WebNotificationCategory = z.infer<typeof WebNotificationCategorySchema>;
export type WebNotificationSeverity = z.infer<typeof WebNotificationSeveritySchema>;
export type WebNotification = z.infer<typeof WebNotificationSchema>;
export type WebNotificationsQuery = z.infer<typeof WebNotificationsQuerySchema>;
export type WebNotificationsQueryInput = z.input<typeof WebNotificationsQuerySchema>;
export type WebNotificationsListResponse = z.infer<typeof WebNotificationsListResponseSchema>;
