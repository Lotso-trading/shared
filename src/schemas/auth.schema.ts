import { z } from "zod";
import { NonNegativeNumberSchema, UnixTimestampSchema } from "./common.schema.ts";

export const UserRoleSchema = z.enum(["ADMIN", "OPERATOR", "VIEWER"]);

export const UsernameSchema = z
    .string()
    .trim()
    .min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères")
    .max(32, "Le nom d'utilisateur ne peut pas dépasser 32 caractères")
    .regex(
        /^[a-zA-Z0-9._-]+$/,
        "Le nom d'utilisateur ne peut contenir que des lettres, chiffres, '.', '_' ou '-'"
    )
    .transform((val) => val.toLowerCase());

export const EmailSchema = z
    .string()
    .trim()
    .email("Format d'adresse email invalide")
    .max(160, "L'adresse email ne peut pas dépasser 160 caractères")
    .transform((val) => val.toLowerCase());

export const StrongPasswordSchema = z
    .string()
    .min(12, "Le mot de passe doit contenir au moins 12 caractères")
    .max(128, "Le mot de passe ne peut pas dépasser 128 caractères")
    .refine(
        (val) => val === val.trim(),
        "Le mot de passe ne doit pas contenir d'espaces en début ou fin"
    )
    .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une lettre majuscule")
    .regex(/[a-z]/, "Le mot de passe doit contenir au moins une lettre minuscule")
    .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre")
    .regex(/[^A-Za-z0-9]/, "Le mot de passe doit contenir au moins un caractère spécial");

export const TwoFactorCodeSchema = z
    .string()
    .trim()
    .min(6, "Le code 2FA doit contenir au moins 6 caractères")
    .max(32, "Le code 2FA ne peut pas dépasser 32 caractères")
    .regex(/^[A-Za-z0-9-]+$/, "Format de code 2FA invalide");

export const NotificationPreferencesSchema = z.object({
    browserPushEnabled: z.boolean().default(false),
    onlyWhenTabHidden: z.boolean().default(true),
    soundEnabled: z.boolean().default(false),
    notifyOnBuy: z.boolean().default(true),
    notifyOnSell: z.boolean().default(true),
    notifyOnReject: z.boolean().default(false),
    notifyOnClose: z.boolean().default(true),
    notifyOnError: z.boolean().default(true),
    dailySummaryEnabled: z.boolean().default(true),
    dailySummaryHourUtc: z
        .number()
        .int("L'heure UTC doit être un entier")
        .min(0, "L'heure UTC doit être comprise entre 0 et 23")
        .max(23, "L'heure UTC doit être comprise entre 0 et 23")
        .default(21),
    dailySummaryMinuteUtc: z
        .number()
        .int("La minute UTC doit être un entier")
        .min(0, "La minute UTC doit être comprise entre 0 et 59")
        .max(59, "La minute UTC doit être comprise entre 0 et 59")
        .default(0),
    dailyGainAlertUsdc: NonNegativeNumberSchema.default(0),
    dailyLossAlertUsdc: NonNegativeNumberSchema.default(0),
});

export const UpdateNotificationPreferencesInputSchema = NotificationPreferencesSchema.partial();

export const SetupAdminInputSchema = z.object({
    username: UsernameSchema,
    email: EmailSchema.optional(),
    displayName: z
        .string()
        .trim()
        .min(1, "Le nom d'affichage ne peut pas être vide")
        .max(64)
        .optional(),
    password: StrongPasswordSchema,
});

export const LoginInputSchema = z.object({
    username: z
        .string()
        .trim()
        .min(1, "L'identifiant est requis")
        .max(160)
        .transform((val) => val.toLowerCase()),
    password: z.string().min(1, "Le mot de passe est requis").max(256),
});

export const VerifyTwoFactorInputSchema = z.object({
    challengeToken: z.string().trim().min(1, "Le jeton de vérification 2FA est requis"),
    code: TwoFactorCodeSchema,
});

export const ConfirmTwoFactorInputSchema = z.object({
    code: TwoFactorCodeSchema,
});

export const DisableTwoFactorInputSchema = z.object({
    password: z.string().min(1, "Le mot de passe est requis").max(256),
    code: TwoFactorCodeSchema,
});

export const CreateUserInputSchema = z.object({
    username: UsernameSchema,
    email: EmailSchema.optional(),
    displayName: z
        .string()
        .trim()
        .min(1, "Le nom d'affichage ne peut pas être vide")
        .max(64)
        .optional(),
    password: StrongPasswordSchema,
    role: UserRoleSchema.default("VIEWER"),
    isActive: z.boolean().default(true),
});

export const UpdateUserInputSchema = z.object({
    email: EmailSchema.nullable().optional(),
    displayName: z
        .string()
        .trim()
        .min(1, "Le nom d'affichage ne peut pas être vide")
        .max(64)
        .nullable()
        .optional(),
    role: UserRoleSchema.optional(),
    isActive: z.boolean().optional(),
    password: StrongPasswordSchema.optional(),
});

export const UpdateProfileInputSchema = z.object({
    displayName: z
        .string()
        .trim()
        .min(1, "Le nom d'affichage ne peut pas être vide")
        .max(64)
        .nullable()
        .optional(),
    email: EmailSchema.nullable().optional(),
});

export const ChangePasswordInputSchema = z.object({
    currentPassword: z.string().min(1, "Le mot de passe actuel est requis").max(256),
    newPassword: StrongPasswordSchema,
});

export const UserProfileSchema = z.object({
    id: z.string().min(1, "L'identifiant utilisateur est requis"),
    username: z.string().min(1, "Le nom d'utilisateur est requis"),
    email: EmailSchema.nullable().optional(),
    displayName: z.string().min(1).nullable().optional(),
    role: UserRoleSchema,
    isActive: z.boolean(),
    twoFactorEnabled: z.boolean(),
    notificationPreferences: NotificationPreferencesSchema,
    lastLoginAt: UnixTimestampSchema.nullable().optional(),
    createdAt: UnixTimestampSchema,
    updatedAt: UnixTimestampSchema,
});

export const UserSessionInfoSchema = z.object({
    sessionId: z.string().min(1, "L'identifiant de session est requis"),
    ipAddress: z.string().nullable().optional(),
    userAgent: z.string().nullable().optional(),
    isCurrent: z.boolean().default(false),
    createdAt: UnixTimestampSchema,
    lastSeenAt: UnixTimestampSchema,
    expiresAt: UnixTimestampSchema,
    revokedAt: UnixTimestampSchema.nullable().optional(),
});

export const AuthSessionStatusSchema = z.object({
    authenticated: z.boolean(),
    setupRequired: z.boolean().optional(),
    twoFactorSetupRequired: z.boolean().optional(),
    role: z.literal("dashboard").optional(),
    userRole: UserRoleSchema.nullable().optional(),
    sessionId: z.string().min(1).nullable().optional(),
    user: UserProfileSchema.nullable().optional(),
    expiresAt: UnixTimestampSchema.nullable().optional(),
});
