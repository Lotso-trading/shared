import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
    AddTargetInputSchema,
    DEFAULT_RISK_CONFIG,
    DEFAULT_TARGET_NOTIFICATION_CONFIG,
    estimateIntendedOrderUsdc,
    resolveEffectiveTargetRules,
    simulateOrderDecision,
    TargetNotificationConfigSchema,
    TargetTraderSchema,
    UpdateTargetInputSchema,
} from "../src/index.ts";

const VALID_ADDRESS = "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E";

Deno.test("TargetNotificationConfigSchema - applique les valeurs par défaut et valide l'URL webhook Discord", () => {
    const defaults = TargetNotificationConfigSchema.parse({});
    assertEquals(defaults, {
        webEnabled: true,
        discordEnabled: true,
        notifyOnBuy: true,
        notifyOnSell: true,
        notifyOnReject: false,
        notifyOnClose: true,
    });
    assertEquals(DEFAULT_TARGET_NOTIFICATION_CONFIG.notifyOnReject, false);
    assertEquals(DEFAULT_TARGET_NOTIFICATION_CONFIG.webEnabled, true);

    const withWebhook = TargetNotificationConfigSchema.parse({
        webEnabled: false,
        notifyOnReject: true,
        hasCustomDiscordWebhook: true,
        discordWebhookUrl: "  https://discord.com/api/webhooks/123456/secret-token  ",
    });
    assertEquals(withWebhook.webEnabled, false);
    assertEquals(withWebhook.notifyOnReject, true);
    assertEquals(withWebhook.hasCustomDiscordWebhook, true);
    assertEquals(
        withWebhook.discordWebhookUrl,
        "https://discord.com/api/webhooks/123456/secret-token"
    );

    // Vue publique sans exposition du webhook en clair
    const publicView = TargetNotificationConfigSchema.parse({
        hasCustomDiscordWebhook: true,
    });
    assertEquals(publicView.hasCustomDiscordWebhook, true);
    assertEquals(publicView.discordWebhookUrl, undefined);

    // Vide ou null autorisés pour effacer un webhook
    assertEquals(
        TargetNotificationConfigSchema.parse({ discordWebhookUrl: "   " }).discordWebhookUrl,
        ""
    );
    assertEquals(
        TargetNotificationConfigSchema.parse({ discordWebhookUrl: null }).discordWebhookUrl,
        null
    );

    // Protocoles non HTTP/HTTPS ou URLs malformées rejetés
    assertThrows(
        () => TargetNotificationConfigSchema.parse({ discordWebhookUrl: "ftp://discord.com/hook" }),
        Error
    );
    assertThrows(
        () => TargetNotificationConfigSchema.parse({ discordWebhookUrl: "not-a-valid-url" }),
        Error
    );
});

Deno.test("AddTargetInputSchema, UpdateTargetInputSchema & TargetTraderSchema - valident les règles indépendantes par baleine", () => {
    const minimalV1 = AddTargetInputSchema.parse({
        address: VALID_ADDRESS,
        alias: "Whale V1",
    });
    assertEquals(minimalV1.simulationMode, false);
    assertEquals(minimalV1.notifications, undefined);

    const fullV2 = AddTargetInputSchema.parse({
        address: VALID_ADDRESS,
        alias: "Whale V2",
        balancePercentPerTrade: 0.08,
        whaleProportionPercent: 25,
        maxSlippagePercent: 5.5,
        rejectWhenOrderbookUnavailable: true,
        minTradeSizeUsdc: 4,
        minTradeBehavior: "SKIP",
        buyCooldownSeconds: 15,
        allowMarketAccumulation: false,
        sellExitStrategy: "FIXED_PERCENT",
        sellExitPercent: 50,
        autoRedeemEnabled: false,
        simulationMode: true,
        notifications: {
            notifyOnReject: true,
            discordWebhookUrl: "https://discord.com/api/webhooks/999/abc",
        },
    });
    assertEquals(fullV2.balancePercentPerTrade, 0.08);
    assertEquals(fullV2.whaleProportionPercent, 25);
    assertEquals(fullV2.maxSlippagePercent, 5.5);
    assertEquals(fullV2.rejectWhenOrderbookUnavailable, true);
    assertEquals(fullV2.minTradeSizeUsdc, 4);
    assertEquals(fullV2.minTradeBehavior, "SKIP");
    assertEquals(fullV2.buyCooldownSeconds, 15);
    assertEquals(fullV2.allowMarketAccumulation, false);
    assertEquals(fullV2.sellExitStrategy, "FIXED_PERCENT");
    assertEquals(fullV2.sellExitPercent, 50);
    assertEquals(fullV2.autoRedeemEnabled, false);
    assertEquals(fullV2.simulationMode, true);
    assertEquals(fullV2.notifications?.notifyOnReject, true);
    assertEquals(fullV2.notifications?.webEnabled, true);

    // Bornes cohérentes avec risk.schema.ts
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                balancePercentPerTrade: 0.25,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                balancePercentPerTrade: 0.0005,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                whaleProportionPercent: 1001,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                maxSlippagePercent: 26,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                minTradeSizeUsdc: -1,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                buyCooldownSeconds: 86401,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                buyCooldownSeconds: 1.5,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                sellExitPercent: 0,
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: VALID_ADDRESS,
                alias: "Bad",
                sellExitPercent: 101,
            }),
        Error
    );

    // Update partiel + remise à null des surcharges
    const partialUpdate = UpdateTargetInputSchema.parse({
        balancePercentPerTrade: null,
        maxSlippagePercent: 4.0,
        buyCooldownSeconds: 0,
        sellExitStrategy: null,
        simulationMode: true,
        notifications: {
            notifyOnReject: true,
            discordWebhookUrl: "",
        },
    });
    assertEquals(partialUpdate.balancePercentPerTrade, null);
    assertEquals(partialUpdate.maxSlippagePercent, 4.0);
    assertEquals(partialUpdate.buyCooldownSeconds, 0);
    assertEquals(partialUpdate.sellExitStrategy, null);
    assertEquals(partialUpdate.simulationMode, true);
    assertEquals(partialUpdate.notifications?.notifyOnReject, true);
    assertEquals(partialUpdate.notifications?.webEnabled, undefined);
    assertEquals(partialUpdate.notifications?.discordWebhookUrl, "");

    assertEquals(UpdateTargetInputSchema.parse({ notifications: null }).notifications, null);

    // Rétrocompatibilité TargetTraderSchema sans notifications/simulationMode
    const now = Date.now();
    const legacyTrader = TargetTraderSchema.parse({
        id: "t-1",
        address: VALID_ADDRESS,
        alias: "Legacy",
        enabled: true,
        weightMultiplier: 1.0,
        stats: {
            totalCopiedTrades: 0,
            totalCopiedVolumeUsdc: 0,
            realizedPnlUsdc: 0,
            winRatePercent: 0,
        },
        createdAt: now,
        updatedAt: now,
    });
    assertEquals(legacyTrader.alias, "Legacy");
});

Deno.test("resolveEffectiveTargetRules - applique les surcharges par baleine, isSimulationMode et notifications par défaut", () => {
    const liveGlobal = {
        ...DEFAULT_RISK_CONFIG,
        dryRun: false,
        balancePercentPerTrade: 0.03,
        whaleProportionPercent: 10,
        maxSlippagePercent: 2.0,
        rejectWhenOrderbookUnavailable: false,
        minTradeSizeUsdc: 2.0,
        minTradeBehavior: "CLAMP_TO_MIN" as const,
        buyCooldownSeconds: 60,
        allowMarketAccumulation: true,
        sellExitStrategy: "FULL_EXIT" as const,
        sellExitPercent: 100,
        autoRedeemEnabled: true,
    };

    // Baleine avec surcharges indépendantes + simulationMode=true alors que global dryRun=false
    const rulesOverridden = resolveEffectiveTargetRules(liveGlobal, {
        balancePercentPerTrade: 0.1,
        whaleProportionPercent: 50,
        maxSlippagePercent: 6.5,
        rejectWhenOrderbookUnavailable: true,
        minTradeSizeUsdc: 5.0,
        minTradeBehavior: "SKIP",
        buyCooldownSeconds: 10,
        allowMarketAccumulation: false,
        sellExitStrategy: "FIXED_PERCENT",
        sellExitPercent: 40,
        autoRedeemEnabled: false,
        simulationMode: true,
    });

    assertEquals(rulesOverridden.balancePercentPerTrade, 0.1);
    assertEquals(rulesOverridden.whaleProportionPercent, 50);
    assertEquals(rulesOverridden.maxSlippagePercent, 6.5);
    assertEquals(rulesOverridden.rejectWhenOrderbookUnavailable, true);
    assertEquals(rulesOverridden.minTradeSizeUsdc, 5.0);
    assertEquals(rulesOverridden.minTradeBehavior, "SKIP");
    assertEquals(rulesOverridden.buyCooldownSeconds, 10);
    assertEquals(rulesOverridden.allowMarketAccumulation, false);
    assertEquals(rulesOverridden.sellExitStrategy, "FIXED_PERCENT");
    assertEquals(rulesOverridden.sellExitPercent, 40);
    assertEquals(rulesOverridden.autoRedeemEnabled, false);
    assertEquals(rulesOverridden.simulationMode, true);
    assertEquals(rulesOverridden.isSimulationMode, true);
    assertEquals(rulesOverridden.notifications, {
        webEnabled: true,
        discordEnabled: true,
        notifyOnBuy: true,
        notifyOnSell: true,
        notifyOnReject: false,
        notifyOnClose: true,
        hasCustomDiscordWebhook: false,
    });

    // Global dryRun=false et target.simulationMode=false -> isSimulationMode=false
    const liveRules = resolveEffectiveTargetRules(liveGlobal, { simulationMode: false });
    assertEquals(liveRules.isSimulationMode, false);

    // Global dryRun=true et target.simulationMode=false -> isSimulationMode=true
    const dryRules = resolveEffectiveTargetRules(
        { ...liveGlobal, dryRun: true },
        { simulationMode: false }
    );
    assertEquals(dryRules.isSimulationMode, true);
});

Deno.test("simulateOrderDecision & estimateIntendedOrderUsdc - consomment les règles surchargées par baleine", () => {
    const baseConfig = {
        ...DEFAULT_RISK_CONFIG,
        sizingMode: "PERCENT_BALANCE" as const,
        balancePercentPerTrade: 0.02, // 2%
        whaleProportionPercent: 10, // 10%
        minTradeSizeUsdc: 2.0,
        minTradeBehavior: "CLAMP_TO_MIN" as const,
        buyCooldownSeconds: 60,
        allowMarketAccumulation: true,
        maxCapPerTradeUsdc: 100,
    };

    // 1. Cooldown surchargé plus court (10s vs global 60s) -> accepté à 20s
    const shorterCooldown = simulateOrderDecision({
        config: baseConfig,
        target: { buyCooldownSeconds: 10 },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
        secondsSinceLastMarketBuy: 20,
    });
    assertEquals(shorterCooldown.accepted, true);

    // 2. Cooldown surchargé plus long (120s vs global 60s) -> rejeté à 90s
    const longerCooldown = simulateOrderDecision({
        config: baseConfig,
        target: { buyCooldownSeconds: 120 },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
        secondsSinceLastMarketBuy: 90,
    });
    assertEquals(longerCooldown.accepted, false);
    assertEquals(longerCooldown.rejectionCode, "COOLDOWN_ANTI_RAFALE");

    // 3. allowMarketAccumulation=false surchargé sur la baleine (alors que global=true)
    const blockedAccumulation = simulateOrderDecision({
        config: baseConfig,
        target: { allowMarketAccumulation: false },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
        hasExistingPositionOnMarket: true,
    });
    assertEquals(blockedAccumulation.accepted, false);
    assertEquals(blockedAccumulation.rejectionCode, "ACCUMULATION_MARCHE_DESACTIVEE");

    // 4. allowMarketAccumulation=true surchargé sur la baleine (alors que global=false)
    const allowedAccumulation = simulateOrderDecision({
        config: { ...baseConfig, allowMarketAccumulation: false },
        target: { allowMarketAccumulation: true },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
        hasExistingPositionOnMarket: true,
    });
    assertEquals(allowedAccumulation.accepted, true);

    // 5. balancePercentPerTrade surchargé (10% de 200 = 20 USDC vs global 2% = 4 USDC)
    const overriddenBalancePercent = simulateOrderDecision({
        config: baseConfig,
        target: { balancePercentPerTrade: 0.1 },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(overriddenBalancePercent.accepted, true);
    assertEquals(overriddenBalancePercent.finalOrderUsdc, 20);

    // 6. whaleProportionPercent surchargé (25% de 100 = 25 USDC vs global 10% = 10 USDC)
    const overriddenWhaleProp = simulateOrderDecision({
        config: { ...baseConfig, sizingMode: "PROPORTIONAL_TO_WHALE" },
        target: { whaleProportionPercent: 25 },
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(overriddenWhaleProp.accepted, true);
    assertEquals(overriddenWhaleProp.finalOrderUsdc, 25);

    // 7. minTradeSizeUsdc & minTradeBehavior surchargés (100 * 2% = 2 USDC < min 5 USDC, mode SKIP -> rejeté)
    const overriddenMinSkip = simulateOrderDecision({
        config: baseConfig,
        target: { minTradeSizeUsdc: 5, minTradeBehavior: "SKIP" },
        effectiveBalanceUsdc: 100,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(overriddenMinSkip.accepted, false);
    assertEquals(overriddenMinSkip.rejectionCode, "TAILLE_SOUS_MINIMUM");

    // 8. minTradeSizeUsdc surchargé avec CLAMP_TO_MIN (100 * 2% = 2 USDC < min 6 USDC -> remonté à 6 USDC)
    const overriddenMinClamp = simulateOrderDecision({
        config: { ...baseConfig, minTradeBehavior: "SKIP" },
        target: { minTradeSizeUsdc: 6, minTradeBehavior: "CLAMP_TO_MIN" },
        effectiveBalanceUsdc: 100,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(overriddenMinClamp.accepted, true);
    assertEquals(overriddenMinClamp.finalOrderUsdc, 6);

    // 9. estimateIntendedOrderUsdc consomme également rules.* (minTradeSizeUsdc, minTradeBehavior, balancePercentPerTrade)
    const estClamp = estimateIntendedOrderUsdc({
        config: { ...baseConfig, minTradeBehavior: "SKIP", minTradeSizeUsdc: 2 },
        target: {
            balancePercentPerTrade: 0.05,
            minTradeSizeUsdc: 8,
            minTradeBehavior: "CLAMP_TO_MIN",
        },
        effectiveBalanceUsdc: 100, // 5% = 5 USDC < 8 USDC -> clampé à 8 USDC
        whaleTradeUsdc: 100,
        intendedPrice: 0.5,
    });
    assertEquals(estClamp.intendedOrderUsdc, 8);
    assertEquals(estClamp.intendedShares, 16);

    const estSkip = estimateIntendedOrderUsdc({
        config: { ...baseConfig, minTradeBehavior: "CLAMP_TO_MIN", minTradeSizeUsdc: 10 },
        target: { balancePercentPerTrade: 0.05, minTradeSizeUsdc: 8, minTradeBehavior: "SKIP" },
        effectiveBalanceUsdc: 100, // 5% = 5 USDC, SKIP ne remonte pas au plancher
        whaleTradeUsdc: 100,
        intendedPrice: 0.5,
    });
    assertEquals(estSkip.intendedOrderUsdc, 5);
    assertEquals(estSkip.intendedShares, 10);
});
