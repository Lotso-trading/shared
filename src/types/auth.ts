import type { z } from "zod";
import type {
    AuthSessionStatusSchema,
    ChangePasswordInputSchema,
    ConfirmTwoFactorInputSchema,
    CreateUserInputSchema,
    DisableTwoFactorInputSchema,
    LoginInputSchema,
    NotificationPreferencesSchema,
    SetupAdminInputSchema,
    UpdateNotificationPreferencesInputSchema,
    UpdateProfileInputSchema,
    UpdateUserInputSchema,
    UserProfileSchema,
    UserRoleSchema,
    UserSessionInfoSchema,
    VerifyTwoFactorInputSchema,
} from "../schemas/auth.schema.ts";

export type UserRole = z.infer<typeof UserRoleSchema>;
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;
export type NotificationPreferencesInput = z.input<typeof NotificationPreferencesSchema>;
export type UpdateNotificationPreferencesInput = z.infer<
    typeof UpdateNotificationPreferencesInputSchema
>;
export type SetupAdminInput = z.infer<typeof SetupAdminInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type VerifyTwoFactorInput = z.infer<typeof VerifyTwoFactorInputSchema>;
export type ConfirmTwoFactorInput = z.infer<typeof ConfirmTwoFactorInputSchema>;
export type DisableTwoFactorInput = z.infer<typeof DisableTwoFactorInputSchema>;
export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;
export type CreateUserRawInput = z.input<typeof CreateUserInputSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type UserSessionInfo = z.infer<typeof UserSessionInfoSchema>;
export type AuthSessionStatus = z.infer<typeof AuthSessionStatusSchema>;
