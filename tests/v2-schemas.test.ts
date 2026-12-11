import { assertEquals } from "jsr:@std/assert";
import {
    AuthSessionStatusSchema,
    BotRuntimeSecretsConfigSchema,
    ChangePasswordInputSchema,
    ConfirmTwoFactorInputSchema,
    CreateBotLogInputSchema,
    CreateBotLogsBatchInputSchema,
    CreateUserInputSchema,
    DEFAULT_RISK_CONFIG,
    DEFAULT_TARGET_NOTIFICATION_CONFIG,
    DisableTwoFactorInputSchema,
    LoginInputSchema,
    NotificationPreferencesSchema,
    PublicSystemConfigViewSchema,
    resolveEffectiveTargetRules,
    SetupAdminInputSchema,
    StrongPasswordSchema,
    SystemConfigUpdateInputSchema,
    SystemLogEntrySchema,
    SystemLogLevelSchema,
    SystemLogSourceSchema,
    SystemLogStats24hSchema,
    SystemLogsQuerySchema,
    UpdateNotificationPreferencesInputSchema,
    UpdateProfileInputSchema,
    UpdateUserInputSchema,
    UserProfileSchema,
    UserRoleSchema,
    UserSessionInfoSchema,
    VerifyTwoFactorInputSchema,
    WebNotificationSchema,
    WebNotificationsListResponseSchema,
    WebNotificationsQuerySchema,
} from "../src/index.ts";

Deno.test("StrongPasswordSchema - rejette les mots de passe faibles et accepte un mot de passe fort", () => {
    assertEquals(StrongPasswordSchema.safeParse("short1!A").success, false);
    assertEquals(StrongPasswordSchema.safeParse("alllowercase123!").success, false);
    assertEquals(StrongPasswordSchema.safeParse("ALLUPPERCASE123!").success, false);
    assertEquals(StrongPasswordSchema.safeParse("NoNumberPassword!").success, false);
    assertEquals(StrongPasswordSchema.safeParse("NoSpecialChar123").success, false);
    assertEquals(StrongPasswordSchema.safeParse(" Lotso$ecure2026!").success, false);
    assertEquals(StrongPasswordSchema.safeParse("Lotso$ecure2026! ").success, false);
    assertEquals(StrongPasswordSchema.safeParse(`${"A".repeat(126)}1!a`).success, false);
    assertEquals(StrongPasswordSchema.safeParse("Lotso$ecure2026!").success, true);
});

Deno.test("UserRoleSchema & NotificationPreferencesSchema - appliquent les rôles et valeurs par défaut", () => {
    assertEquals(UserRoleSchema.parse("ADMIN"), "ADMIN");
    assertEquals(UserRoleSchema.parse("OPERATOR"), "OPERATOR");
    assertEquals(UserRoleSchema.parse("VIEWER"), "VIEWER");
    assertEquals(UserRoleSchema.safeParse("SUPERUSER").success, false);

    const prefs = NotificationPreferencesSchema.parse({});
    assertEquals(prefs.browserPushEnabled, false);
    assertEquals(prefs.onlyWhenTabHidden, true);
    assertEquals(prefs.soundEnabled, false);
    assertEquals(prefs.notifyOnBuy, true);
    assertEquals(prefs.notifyOnSell, true);
    assertEquals(prefs.notifyOnReject, false);
    assertEquals(prefs.notifyOnClose, true);
    assertEquals(prefs.notifyOnError, true);
    assertEquals(prefs.dailySummaryEnabled, true);
    assertEquals(prefs.dailySummaryHourUtc, 21);
    assertEquals(prefs.dailySummaryMinuteUtc, 0);
    assertEquals(prefs.dailyGainAlertUsdc, 0);
    assertEquals(prefs.dailyLossAlertUsdc, 0);
});

Deno.test("Auth schemas - valident setup, login, 2FA, utilisateurs, sessions et statut", () => {
    const setupParsed = SetupAdminInputSchema.parse({
        username: " Admin_Lotso ",
        email: "Admin@Example.com",
        displayName: "Admin Principal",
        password: "Lotso$ecure2026!",
    });
    assertEquals(setupParsed.username, "admin_lotso");
    assertEquals(setupParsed.email, "admin@example.com");

    assertEquals(
        SetupAdminInputSchema.safeParse({
            username: "ab",
            password: "Lotso$ecure2026!",
        }).success,
        false
    );

    const loginParsed = LoginInputSchema.parse({
        username: " Operator1 ",
        password: "any-existing-password",
    });
    assertEquals(loginParsed.username, "operator1");

    assertEquals(
        VerifyTwoFactorInputSchema.safeParse({
            challengeToken: "jwt-challenge-token",
            code: "123456",
        }).success,
        true
    );
    assertEquals(
        VerifyTwoFactorInputSchema.safeParse({
            challengeToken: "jwt-challenge-token",
            code: "123",
        }).success,
        false
    );

    const createdUser = CreateUserInputSchema.parse({
        username: "Viewer_1",
        password: "Lotso$ecure2026!",
    });
    assertEquals(createdUser.username, "viewer_1");
    assertEquals(createdUser.role, "VIEWER");
    assertEquals(createdUser.isActive, true);

    assertEquals(
        UpdateUserInputSchema.safeParse({
            role: "OPERATOR",
            isActive: false,
            displayName: null,
        }).success,
        true
    );

    assertEquals(
        ChangePasswordInputSchema.safeParse({
            currentPassword: "OldPassword123!",
            newPassword: "NewLotso$ecure2026!",
        }).success,
        true
    );
    assertEquals(
        ChangePasswordInputSchema.safeParse({
            currentPassword: "OldPassword123!",
            newPassword: "weak",
        }).success,
        false
    );

    const now = Date.now();
    const profile = UserProfileSchema.parse({
        id: "u1",
        username: "admin",
        email: "admin@lotso.local",
        displayName: "Admin",
        role: "ADMIN",
        isActive: true,
        twoFactorEnabled: true,
        notificationPreferences: {},
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
    });
    assertEquals(profile.role, "ADMIN");
    assertEquals(profile.notificationPreferences.dailySummaryHourUtc, 21);

    const sessionInfo = UserSessionInfoSchema.parse({
        sessionId: "550e8400-e29b-41d4-a716-446655440000",
        ipAddress: "127.0.0.1",
        userAgent: "Mozilla/5.0",
        createdAt: now,
        lastSeenAt: now,
        expiresAt: now + 86_400_000,
        revokedAt: null,
    });
    assertEquals(sessionInfo.isCurrent, false);

    assertEquals(
        AuthSessionStatusSchema.safeParse({
            authenticated: true,
            userRole: "ADMIN",
            sessionId: sessionInfo.sessionId,
            user: profile,
            expiresAt: now + 86_400_000,
        }).success,
        true
    );
    assertEquals(
        AuthSessionStatusSchema.safeParse({
            authenticated: false,
            setupRequired: true,
            user: null,
        }).success,
        true
    );
});

Deno.test("SystemConfigUpdateInputSchema & SystemLogs & WebNotification - valident les payloads", () => {
    const cfg = SystemConfigUpdateInputSchema.safeParse({
        polymarketSignatureType: 1,
        pollingIntervalMs: 500,
    });
    assertEquals(cfg.success, true);

    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polymarketPrivateKey: "invalid-key",
        }).success,
        false
    );
    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polymarketPrivateKey: `0x${"a".repeat(64)}`,
            discordBuyWebhookUrl: "https://discord.com/api/webhooks/123/abc",
            polymarketBuilderSecret: null,
            polygonWsRpcUrl: "wss://polygon-bor-rpc.publicnode.com",
        }).success,
        true
    );
    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polymarketSignatureType: 3,
        }).success,
        false
    );
    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polygonRpcUrl: "ftp://invalid.example.com",
        }).success,
        false
    );
    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polygonWsRpcUrl: "https://not-ws.example.com",
        }).success,
        false
    );
    assertEquals(
        SystemConfigUpdateInputSchema.safeParse({
            polymarketPrivateKey: "",
            discordBuyWebhookUrl: "",
        }).success,
        true
    );

    assertEquals(
        PublicSystemConfigViewSchema.safeParse({
            hasPolymarketPrivateKey: true,
            maskedPolymarketPrivateKey: "0x1234...abcd",
            hasPolymarketFunderAddress: true,
            maskedFunderAddress: "0x4bFb...982E",
            polymarketSignatureType: 1,
            polymarketClobApiUrl: "https://clob.polymarket.com",
            polymarketDataApiUrl: "https://data-api.polymarket.com",
            polymarketRelayerUrl: "https://relayer-v2.polymarket.com",
            hasPolymarketRelayerApiKey: false,
            hasPolymarketBuilderApiKey: false,
            hasPolymarketBuilderSecret: false,
            hasPolymarketBuilderPassphrase: false,
            polygonRpcUrl: "https://polygon-bor-rpc.publicnode.com",
            hasPolygonWsRpcUrl: false,
            ctfExchangeAddress: "0xe111180000d2663c0091e4f400237545b87b996b",
            negRiskExchangeAddress: "0xe2222d279d744050d28e00520010520000310f59",
            autoSetupApprovals: true,
            pollingIntervalMs: 500,
            enablePolygonRpcTracker: false,
            debugPolygonRpc: false,
            hasDiscordBuyWebhook: true,
            maskedDiscordBuyWebhookUrl: "https://discord.com/.../abc",
            hasDiscordSellWebhook: false,
            hasDiscordClosedPositionsWebhook: false,
            hasDiscordAutoRedeemWebhook: false,
            hasDiscordWebhook: false,
            requireTwoFactorForAdmins: false,
            logRetentionDays: 30,
        }).success,
        true
    );

    const botCfg = BotRuntimeSecretsConfigSchema.parse({
        polymarketPrivateKey: "",
    });
    assertEquals(botCfg.polymarketSignatureType, 1);
    assertEquals(botCfg.pollingIntervalMs, 500);

    const logInput = CreateBotLogInputSchema.parse({
        level: "ERROR",
        source: "BOT",
        category: "CLOB_ERROR",
        message: "Timeout CLOB",
    });
    assertEquals(logInput.source, "BOT");
    assertEquals(SystemLogLevelSchema.parse("CRITICAL"), "CRITICAL");
    assertEquals(SystemLogSourceSchema.parse("AUTH"), "AUTH");

    assertEquals(
        CreateBotLogsBatchInputSchema.safeParse({
            entries: [logInput],
        }).success,
        true
    );
    assertEquals(
        CreateBotLogsBatchInputSchema.safeParse({
            entries: [],
        }).success,
        false
    );
    assertEquals(
        CreateBotLogsBatchInputSchema.safeParse({
            entries: Array.from({ length: 101 }, () => logInput),
        }).success,
        false
    );

    assertEquals(
        SystemLogEntrySchema.safeParse({
            id: "log1",
            level: "WARN",
            source: "TRADING",
            category: "SLIPPAGE_HIGH",
            message: "Slippage trop élevé",
            targetAddress: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
            createdAt: Date.now(),
        }).success,
        true
    );

    const logsQuery = SystemLogsQuerySchema.parse({});
    assertEquals(logsQuery.page, 1);
    assertEquals(logsQuery.limit, 20);

    assertEquals(
        WebNotificationSchema.safeParse({
            id: "n1",
            category: "DAILY_SUMMARY",
            severity: "success",
            title: "Bilan du jour",
            body: "+12.50 USDC",
            isRead: false,
            createdAt: Date.now(),
        }).success,
        true
    );

    const notifQuery = WebNotificationsQuerySchema.parse({ unreadOnly: "false" });
    assertEquals(notifQuery.unreadOnly, false);
    assertEquals(notifQuery.page, 1);
    assertEquals(notifQuery.limit, 20);
    assertEquals(WebNotificationsQuerySchema.parse({ unreadOnly: "true" }).unreadOnly, true);
    assertEquals(WebNotificationsQuerySchema.safeParse({ unreadOnly: "maybe" }).success, false);
});

Deno.test("Final Fix Wave - validation des schémas et utilitaires corrigés", () => {
    // 1. SystemLogsQuerySchema : "" / espaces -> undefined + cohérence since <= until
    const logsEmptyBounds = SystemLogsQuerySchema.parse({ since: "   ", until: "" });
    assertEquals(logsEmptyBounds.since, undefined);
    assertEquals(logsEmptyBounds.until, undefined);

    const logsZeroBound = SystemLogsQuerySchema.parse({ since: "0", until: "100" });
    assertEquals(logsZeroBound.since, 0);
    assertEquals(logsZeroBound.until, 100);

    const logsEqualBounds = SystemLogsQuerySchema.safeParse({ since: "500", until: "500" });
    assertEquals(logsEqualBounds.success, true);

    const logsInvalidBounds = SystemLogsQuerySchema.safeParse({ since: "2000", until: "1000" });
    assertEquals(logsInvalidBounds.success, false);

    // 2. OptionalAddressInputSchema : trim des espaces -> "" ou adresse normalisée
    const clearedAddr = SystemConfigUpdateInputSchema.parse({
        polymarketFunderAddress: "   ",
        ctfExchangeAddress: "  0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E  ",
    });
    assertEquals(clearedAddr.polymarketFunderAddress, "");
    assertEquals(clearedAddr.ctfExchangeAddress, "0x4bfb41d5b3570defd03c39a9a4d8de6bd8b8982e");

    // 3. AuthSessionStatusSchema : twoFactorSetupRequired
    const sessionWith2faPrompt = AuthSessionStatusSchema.parse({
        authenticated: true,
        userRole: "ADMIN",
        twoFactorSetupRequired: true,
    });
    assertEquals(sessionWith2faPrompt.twoFactorSetupRequired, true);

    // 4. resolveEffectiveNotifications : effacement du drapeau hasCustomDiscordWebhook sur "" / null
    const clearedNotifRules = resolveEffectiveTargetRules(DEFAULT_RISK_CONFIG, {
        notifications: {
            ...DEFAULT_TARGET_NOTIFICATION_CONFIG,
            hasCustomDiscordWebhook: true,
            discordWebhookUrl: "",
        },
    });
    assertEquals(clearedNotifRules.notifications.hasCustomDiscordWebhook, false);
    assertEquals(clearedNotifRules.notifications.discordWebhookUrl, undefined);

    const clearedNotifNull = resolveEffectiveTargetRules(DEFAULT_RISK_CONFIG, {
        notifications: {
            ...DEFAULT_TARGET_NOTIFICATION_CONFIG,
            hasCustomDiscordWebhook: true,
            discordWebhookUrl: null,
        },
    });
    assertEquals(clearedNotifNull.notifications.hasCustomDiscordWebhook, false);

    const preservedNotifRules = resolveEffectiveTargetRules(DEFAULT_RISK_CONFIG, {
        notifications: {
            ...DEFAULT_TARGET_NOTIFICATION_CONFIG,
            hasCustomDiscordWebhook: true,
        },
    });
    assertEquals(preservedNotifRules.notifications.hasCustomDiscordWebhook, true);

    // 5. Schémas compagnons (profil, 2FA, préférences, stats logs, liste notifications)
    const profileUpdate = UpdateProfileInputSchema.parse({
        displayName: "  Opérateur Principal  ",
        email: "Op@Lotso.local",
    });
    assertEquals(profileUpdate.displayName, "Opérateur Principal");
    assertEquals(profileUpdate.email, "op@lotso.local");
    assertEquals(UpdateProfileInputSchema.safeParse({ displayName: "   " }).success, false);

    assertEquals(ConfirmTwoFactorInputSchema.parse({ code: "123456" }).code, "123456");
    assertEquals(ConfirmTwoFactorInputSchema.safeParse({ code: "12" }).success, false);

    assertEquals(
        DisableTwoFactorInputSchema.safeParse({ password: "secret", code: "654321" }).success,
        true
    );
    assertEquals(
        DisableTwoFactorInputSchema.safeParse({ password: "", code: "654321" }).success,
        false
    );

    const notifPrefsPatch = UpdateNotificationPreferencesInputSchema.parse({
        browserPushEnabled: true,
        dailySummaryHourUtc: 18,
    });
    assertEquals(notifPrefsPatch.browserPushEnabled, true);
    assertEquals(notifPrefsPatch.dailySummaryHourUtc, 18);
    assertEquals(
        UpdateNotificationPreferencesInputSchema.safeParse({ dailySummaryHourUtc: 24 }).success,
        false
    );

    assertEquals(
        SystemLogStats24hSchema.safeParse({
            total: 10,
            debugCount: 2,
            infoCount: 5,
            warnCount: 2,
            errorCount: 1,
            criticalCount: 0,
        }).success,
        true
    );
    assertEquals(
        SystemLogStats24hSchema.safeParse({
            total: -1,
            debugCount: 0,
            infoCount: 0,
            warnCount: 0,
            errorCount: 0,
            criticalCount: 0,
        }).success,
        false
    );

    assertEquals(
        WebNotificationsListResponseSchema.safeParse({
            items: [
                {
                    id: "n1",
                    category: "SECURITY",
                    severity: "warning",
                    title: "2FA requis",
                    body: "Activez la 2FA",
                    isRead: false,
                    createdAt: Date.now(),
                },
            ],
            total: 1,
            unreadCount: 1,
            page: 1,
            limit: 20,
            totalPages: 1,
        }).success,
        true
    );
});
