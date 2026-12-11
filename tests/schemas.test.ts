import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
    AddTargetInputSchema,
    AssetIdentifierSchema,
    BatchWhaleTradeResolutionsInputSchema,
    buildAutoRedeemEmbed,
    buildClosedPositionEmbed,
    buildClosedPositionsSummaryEmbed,
    ClosedPositionsQuerySchema,
    ClosePositionInputSchema,
    classifyRejectionCategory,
    DEFAULT_RISK_CONFIG,
    DetectedTradeSchema,
    DiscordWebhookPayloadSchema,
    EthereumAddressSchema,
    ExecutedTradeSchema,
    estimateIntendedOrderUsdc,
    PaginationQuerySchema,
    PeriodSummaryQuerySchema,
    PolymarketRawActivityTradeSchema,
    RiskConfigSchema,
    resolveEffectiveTargetRules,
    ServiceVersionsSchema,
    SyncRequestResponseSchema,
    simulateOrderDecision,
    TradesQuerySchema,
    UpdateRiskConfigInputSchema,
    UpdateTargetInputSchema,
    validateRiskConfigCoherence,
    WalletAdjustmentInputSchema,
    WhaleTradeSchema,
} from "../src/index.ts";

Deno.test("EthereumAddressSchema - valide et normalise en minuscules", () => {
    const mixedCase = "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E";
    const result = EthereumAddressSchema.parse(mixedCase);
    assertEquals(result, mixedCase.toLowerCase());
});

Deno.test("EthereumAddressSchema - rejette les adresses invalides", () => {
    assertThrows(() => EthereumAddressSchema.parse("0xinvalid"), Error);
    assertThrows(
        () => EthereumAddressSchema.parse("4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E"),
        Error
    );
    assertThrows(() => EthereumAddressSchema.parse("0x123"), Error);
});

Deno.test("AddTargetInputSchema - applique les valeurs par défaut", () => {
    const input = {
        address: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
        alias: "Whale Alpha",
    };
    const parsed = AddTargetInputSchema.parse(input);
    assertEquals(parsed.enabled, true);
    assertEquals(parsed.weightMultiplier, 1.0);
    assertEquals(parsed.address, input.address.toLowerCase());
});

Deno.test("AddTargetInputSchema - rejette un alias vide ou un multiplicateur négatif", () => {
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
                alias: "",
            }),
        Error
    );
    assertThrows(
        () =>
            AddTargetInputSchema.parse({
                address: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
                alias: "Whale Alpha",
                weightMultiplier: -1,
            }),
        Error
    );
});

Deno.test("RiskConfigSchema - valide une configuration conforme", () => {
    const validConfig = {
        balancePercentPerTrade: 0.03, // 3%
        maxSlippagePercent: 2.0, // 2%
        maxCapPerTradeUsdc: 50.0,
        minPrice: 0.05,
        maxPrice: 0.9,
        copySellOrders: true,
        dryRun: true,
    };
    const parsed = RiskConfigSchema.parse(validConfig);
    assertEquals(parsed.balancePercentPerTrade, 0.03);
    assertEquals(parsed.maxAllocatedCapitalUsdc, 0); // valeur par défaut
    assertEquals(parsed.profitReinvestmentPercent, 50.0); // valeur par défaut
    assertEquals(parsed.isBotRunning, true); // valeur par défaut
    assertEquals(parsed.isBotOnline, false); // valeur par défaut
});

Deno.test("RiskConfigSchema - valide les paramètres d'allocation de capital et réinvestissement", () => {
    const customConfig = {
        balancePercentPerTrade: 0.05,
        maxSlippagePercent: 1.0,
        maxCapPerTradeUsdc: 25.0,
        minPrice: 0.1,
        maxPrice: 0.8,
        copySellOrders: true,
        dryRun: false,
        maxAllocatedCapitalUsdc: 100.0,
        profitReinvestmentPercent: 50.0,
    };
    const parsed = RiskConfigSchema.parse(customConfig);
    assertEquals(parsed.maxAllocatedCapitalUsdc, 100.0);
    assertEquals(parsed.profitReinvestmentPercent, 50.0);
});

Deno.test("RiskConfigSchema - rejette un pourcentage de solde excessif (> 20%)", () => {
    assertThrows(
        () =>
            RiskConfigSchema.parse({
                balancePercentPerTrade: 0.5, // 50% non autorisé par sécurité
                maxSlippagePercent: 2.0,
                maxCapPerTradeUsdc: 50.0,
                minPrice: 0.05,
                maxPrice: 0.9,
                copySellOrders: true,
                dryRun: true,
            }),
        Error
    );
});

Deno.test("RiskConfigSchema - rejette si minPrice >= maxPrice", () => {
    assertThrows(
        () =>
            RiskConfigSchema.parse({
                balancePercentPerTrade: 0.03,
                maxSlippagePercent: 2.0,
                maxCapPerTradeUsdc: 50.0,
                minPrice: 0.85,
                maxPrice: 0.6, // Erreur : minPrice > maxPrice
                copySellOrders: true,
                dryRun: true,
            }),
        Error
    );
});

Deno.test("UpdateRiskConfigInputSchema - valide une mise à jour partielle", () => {
    const partial = {
        maxSlippagePercent: 1.5,
        dryRun: false,
        simulatedBalanceUsdc: 2500.0,
        isBotRunning: false,
    };
    const parsed = UpdateRiskConfigInputSchema.parse(partial);
    assertEquals(parsed.maxSlippagePercent, 1.5);
    assertEquals(parsed.dryRun, false);
    assertEquals(parsed.simulatedBalanceUsdc, 2500.0);
    assertEquals(parsed.isBotRunning, false);
});

Deno.test("WalletAdjustmentInputSchema - valide les dépôts et retraits", () => {
    const deposit = WalletAdjustmentInputSchema.parse({
        amountUsdc: 150.0,
        action: "DEPOSIT",
    });
    assertEquals(deposit.amountUsdc, 150.0);
    assertEquals(deposit.action, "DEPOSIT");

    const withdraw = WalletAdjustmentInputSchema.parse({
        amountUsdc: 75.5,
        action: "WITHDRAW",
    });
    assertEquals(withdraw.amountUsdc, 75.5);
    assertEquals(withdraw.action, "WITHDRAW");

    // Rejette les montants négatifs ou nuls et les actions invalides
    assertThrows(
        () => WalletAdjustmentInputSchema.parse({ amountUsdc: -10, action: "DEPOSIT" }),
        Error
    );
    assertThrows(
        () => WalletAdjustmentInputSchema.parse({ amountUsdc: 0, action: "DEPOSIT" }),
        Error
    );
    assertThrows(
        () => WalletAdjustmentInputSchema.parse({ amountUsdc: 50, action: "TRANSFER" }),
        Error
    );
});

Deno.test("DetectedTradeSchema - valide un trade détecté complet", () => {
    const trade = {
        id: "dt-12345",
        targetAddress: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
        marketSlug: "presidential-election-2024",
        marketQuestion: "Will Trump win the 2024 election?",
        conditionId: "cond-999",
        assetAddress: "0xE111180000d2663C0091e4f400237545B87B996B",
        outcomeIndex: 0,
        outcomeLabel: "Yes",
        side: "BUY",
        price: 0.52,
        sizeShares: 100,
        sizeUsdc: 52,
        detectedAt: 1731000000000,
        source: "POLYMARKET_API",
    };
    const parsed = DetectedTradeSchema.parse(trade);
    assertEquals(parsed.id, "dt-12345");
    assertEquals(parsed.side, "BUY");
});

Deno.test("ExecutedTradeSchema - valide un trade exécuté avec slippage", () => {
    const executed = {
        id: "et-999",
        detectedTradeId: "dt-12345",
        targetAddress: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
        conditionId: "cond-999",
        side: "BUY",
        targetPrice: 0.52,
        executedPrice: 0.525,
        slippagePercent: 0.96,
        shares: 50,
        costUsdc: 26.25,
        status: "FILLED",
        isDryRun: true,
        executedAt: 1731000001000,
    };
    const parsed = ExecutedTradeSchema.parse(executed);
    assertEquals(parsed.status, "FILLED");
});

Deno.test("PolymarketRawActivityTradeSchema - convertit les chaînes numériques et conserve event_slug", () => {
    const rawApiData = {
        id: "act-1",
        timestamp: "1731000000000",
        user: "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E",
        side: "buy",
        price: "0.45",
        size: "200.5",
        asset: "0xE111180000d2663C0091e4f400237545B87B996B",
        event_slug: "anthropic-ipo-date",
        market: {
            slug: "will-anthropic-ipo-in-november-2026",
            event_slug: "anthropic-ipo-date",
        },
    };
    const parsed = PolymarketRawActivityTradeSchema.parse(rawApiData);
    assertEquals(parsed.side, "BUY");
    assertEquals(parsed.price, 0.45);
    assertEquals(parsed.size, 200.5);
    assertEquals(parsed.timestamp, 1731000000000);
    assertEquals(parsed.event_slug, "anthropic-ipo-date");
    assertEquals(parsed.market?.event_slug, "anthropic-ipo-date");
});

Deno.test("DiscordWebhookPayloadSchema - valide un payload d'alerte", () => {
    const payload = {
        username: "[TEST] Lotso",
        embeds: [
            {
                title: "🟢 Achat Répliqué",
                description: "Copie exécutée avec succès",
                color: 0x00c853,
                fields: [
                    { name: "Cible", value: "Whale Alpha", inline: true },
                    { name: "Prix", value: "0.52 USDC", inline: true },
                ],
                timestamp: new Date().toISOString(),
            },
        ],
    };
    const parsed = DiscordWebhookPayloadSchema.parse(payload);
    assertEquals(parsed.embeds.length, 1);
});

Deno.test("PaginationQuerySchema - convertit et assigne les valeurs par défaut", () => {
    const parsedDefault = PaginationQuerySchema.parse({});
    assertEquals(parsedDefault.page, 1);
    assertEquals(parsedDefault.limit, 20);

    const parsedCustom = PaginationQuerySchema.parse({ page: "3", limit: "50", side: "BUY" });
    assertEquals(parsedCustom.page, 3);
    assertEquals(parsedCustom.limit, 50);
    assertEquals(parsedCustom.side, "BUY");
});

Deno.test("ClosedPositionsQuerySchema - valide et parse les filtres et la pagination", () => {
    const parsedDefault = ClosedPositionsQuerySchema.parse({});
    assertEquals(parsedDefault.page, 1);
    assertEquals(parsedDefault.limit, 20);
    assertEquals(parsedDefault.status, "ALL");

    const parsedCustom = ClosedPositionsQuerySchema.parse({
        page: "2",
        limit: "50",
        status: "WIN",
        since: "1730000000000",
    });
    assertEquals(parsedCustom.page, 2);
    assertEquals(parsedCustom.limit, 50);
    assertEquals(parsedCustom.status, "WIN");
    assertEquals(parsedCustom.since, 1730000000000);
});

Deno.test("TradesQuerySchema - valide filtres avancés, recherche et tri", () => {
    const parsed = TradesQuerySchema.parse({
        page: "2",
        limit: "20",
        status: "FILLED",
        side: "BUY",
        isDryRun: "DRY_RUN",
        search: "Trump",
        sortBy: "costUsdc",
        sortOrder: "asc",
    });
    assertEquals(parsed.page, 2);
    assertEquals(parsed.limit, 20);
    assertEquals(parsed.status, "FILLED");
    assertEquals(parsed.side, "BUY");
    assertEquals(parsed.isDryRun, "DRY_RUN");
    assertEquals(parsed.search, "Trump");
    assertEquals(parsed.sortBy, "costUsdc");
    assertEquals(parsed.sortOrder, "asc");
});

Deno.test("PeriodSummaryQuerySchema - valide granularité et pagination par défaut", () => {
    const parsedDefault = PeriodSummaryQuerySchema.parse({});
    assertEquals(parsedDefault.granularity, "day");
    assertEquals(parsedDefault.page, 1);
    assertEquals(parsedDefault.limit, 20);
    assertEquals(parsedDefault.sortBy, "period");
    assertEquals(parsedDefault.sortOrder, "desc");
    assertEquals(parsedDefault.tz, "UTC");

    const parsedMonth = PeriodSummaryQuerySchema.parse({
        granularity: "month",
        sortBy: "netPnl",
        sortOrder: "asc",
        tz: "Europe/Paris",
    });
    assertEquals(parsedMonth.granularity, "month");
    assertEquals(parsedMonth.sortBy, "netPnl");
    assertEquals(parsedMonth.sortOrder, "asc");
    assertEquals(parsedMonth.tz, "Europe/Paris");
});

Deno.test("ClosePositionInputSchema & ServiceVersionsSchema & SyncRequestResponseSchema", () => {
    const closeInput = ClosePositionInputSchema.parse({
        closeReason: "RESOLVED_WIN",
        winningOutcome: "Yes",
        settledPayoutUsdc: 42.5,
    });
    assertEquals(closeInput.closeReason, "RESOLVED_WIN");
    assertEquals(closeInput.settledPayoutUsdc, 42.5);

    const versions = ServiceVersionsSchema.parse({
        api: "1.0.0",
        bot: "1.0.0",
        shared: "1.0.0",
        botOnline: true,
        updatedAt: Date.now(),
    });
    assertEquals(versions.api, "1.0.0");
    assertEquals(versions.botOnline, true);

    const syncRes = SyncRequestResponseSchema.parse({
        requested: true,
        botOnline: true,
        message: "Demande transmise au bot",
        requestedAt: Date.now(),
    });
    assertEquals(syncRes.requested, true);
});

Deno.test("buildClosedPositionEmbed - construit et valide un payload pour une victoire", () => {
    const position = {
        id: "pos-win-1",
        conditionId: "0x1234567890abcdef1234567890abcdef12345678",
        assetAddress: "0x2005d16a84ceefa912d4e380cd32e7ff827875ea",
        marketSlug: "presidential-election-2026",
        marketQuestion: "Who will win the 2026 election?",
        outcomeLabel: "Democrat",
        status: "CLOSED" as const,
        closeReason: "RESOLVED_WIN" as const,
        settledPayoutUsdc: 60.0,
        realizedPnlUsdc: 30.0,
        totalShares: 60.0,
        avgEntryPrice: 0.5,
        totalInvestedUsdc: 30.0,
        currentMarketPrice: 1.0,
        currentMarketValueUsdc: 60.0,
        unrealizedPnlUsdc: 0,
        unrealizedPnlPercent: 0,
        targetAddress: "0x2005d16a84ceefa912d4e380cd32e7ff827875ea",
        openedAt: Date.now() - 3600000,
        closedAt: Date.now(),
        updatedAt: Date.now(),
    };

    const payload = buildClosedPositionEmbed(position, "RN1 (+13.4M$)");
    const parsed = DiscordWebhookPayloadSchema.parse(payload);
    assertEquals(parsed.embeds.length, 1);
    assertEquals(parsed.embeds[0]?.title?.includes("VICTOIRE"), true);
    assertEquals(parsed.embeds[0]?.color, 0x00c853);
});

Deno.test("buildClosedPositionEmbed - garantit la cohérence du Payout et PnL sur RESOLVED_WIN même si les champs en base étaient désynchronisés", () => {
    const positionDesync = {
        id: "pos-desync-1",
        conditionId: "0x823cec29f6a0f5e45926c045d7bc310f5dafe674d79933d9c519327b0f1b94d1",
        assetAddress:
            "0x29970436340857700276269059517904531209554568958844470089010288759046371916280",
        marketSlug: "atp-geerts-nagal-2026-11-11",
        marketQuestion: "Hersonissos 3: Michael Geerts vs Sumit Nagal",
        outcomeLabel: "Sumit Nagal",
        status: "CLOSED" as const,
        closeReason: "RESOLVED_WIN" as const,
        settledPayoutUsdc: 4.45, // Valeur périmée
        realizedPnlUsdc: 0.62, // Valeur périmée
        totalShares: 8.5, // Valeur à jour
        avgEntryPrice: 0.689,
        totalInvestedUsdc: 5.86, // Valeur à jour
        currentMarketPrice: 1.0,
        currentMarketValueUsdc: 8.5,
        unrealizedPnlUsdc: 0,
        unrealizedPnlPercent: 0,
        targetAddress: "0x2005d16a84ceefa912d4e380cd32e7ff827875ea",
        openedAt: Date.now() - 3600000,
        closedAt: Date.now(),
        updatedAt: Date.now(),
    };

    const payload = buildClosedPositionEmbed(positionDesync, "RN1");
    const fields = payload.embeds[0]?.fields ?? [];
    const payoutField = fields.find((f) => f.name.includes("Cash Récupéré"));
    const pnlField = fields.find((f) => f.name.includes("Gain Net"));
    const sharesField = fields.find((f) => f.name.includes("Parts Détenues"));

    assertEquals(payoutField?.value, "**8.50 USDC**");
    assertEquals(pnlField?.value.includes("+2.64 USDC"), true);
    assertEquals(sharesField?.value, "8.50 parts");
});

Deno.test("buildClosedPositionsSummaryEmbed - construit et valide un payload de synthèse", () => {
    const summary = {
        totalCount: 28,
        wonCount: 24,
        lostCount: 4,
        whaleSellCount: 0,
        totalInvestedUsdc: 653.11,
        totalPayoutUsdc: 1231.9,
        totalRealizedPnlUsdc: 578.79,
        winRatePercent: 85.71,
    };

    const payload = buildClosedPositionsSummaryEmbed(summary);
    const parsed = DiscordWebhookPayloadSchema.parse(payload);
    assertEquals(parsed.embeds.length, 1);
    assertEquals(parsed.embeds[0]?.title?.includes("Bilan Global"), true);
    assertEquals(parsed.embeds[0]?.color, 0x00c853);
});

Deno.test("AssetIdentifierSchema - accepte les token IDs ERC-1155 décimaux et les adresses/hashes hex", () => {
    const tokenId = "86238856930269158297633894715344370305155758731248529282208377802102469059377";
    assertEquals(AssetIdentifierSchema.parse(tokenId), tokenId);
    assertEquals(
        AssetIdentifierSchema.parse("0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E"),
        "0x4bfb41d5b3570defd03c39a9a4d8de6bd8b8982e"
    );
    assertThrows(() => AssetIdentifierSchema.parse("not-a-valid-asset"), Error);
});

Deno.test("PolymarketRawActivityTradeSchema - ne fabrique plus de BUY @ 0.50 sur une activité REDEEM/CONVERSION", () => {
    const redeemRaw = PolymarketRawActivityTradeSchema.parse({
        type: "REDEEM",
        timestamp: 1795691075,
        side: "",
        price: 0,
        size: 100,
    });
    assertEquals(redeemRaw.type, "REDEEM");
    assertEquals(redeemRaw.side, undefined);
    assertEquals(redeemRaw.price, 0);

    const conversionRaw = PolymarketRawActivityTradeSchema.parse({
        type: "CONVERSION",
        timestamp: 1795691779,
    });
    assertEquals(conversionRaw.side, undefined);
    assertEquals(conversionRaw.price, undefined);
    assertEquals(conversionRaw.size, undefined);
});

Deno.test("ClosePositionInputSchema & buildClosedPositionEmbed - gère RESOLVED_CANCELLED (50/50)", () => {
    const input = ClosePositionInputSchema.parse({
        closeReason: "RESOLVED_CANCELLED",
        payoutPricePerShare: 0.5,
        settledPayoutUsdc: 10.46,
    });
    assertEquals(input.closeReason, "RESOLVED_CANCELLED");
    assertEquals(input.payoutPricePerShare, 0.5);

    const cancelledPos = {
        id: "pos-cancel-1",
        conditionId: "0xe4701628a8a5a26993f4949c5e74712be1dba01793d3cd0eb7006c3c9dadf38c",
        assetAddress:
            "86238856930269158297633894715344370305155758731248529282208377802102469059377",
        marketSlug: "ufc-kev-uro-2026-11-14",
        marketQuestion: "UFC 334: Kevin Holland vs. Uroš Medic",
        outcomeLabel: "Uroš Medic",
        status: "CLOSED" as const,
        closeReason: "RESOLVED_CANCELLED" as const,
        settledPayoutUsdc: 10.46,
        realizedPnlUsdc: -1.7,
        totalShares: 20.92,
        avgEntryPrice: 0.5813,
        totalInvestedUsdc: 12.16,
        currentMarketPrice: 0.5,
        currentMarketValueUsdc: 10.46,
        unrealizedPnlUsdc: 0,
        unrealizedPnlPercent: 0,
        targetAddress: "0xf0318c3200000000000000000000000000000001",
        openedAt: Date.now() - 3600000,
        closedAt: Date.now(),
        updatedAt: Date.now(),
    };

    const embed = buildClosedPositionEmbed(cancelledPos, "BreakTheBank");
    assertEquals(embed.embeds[0]?.title?.includes("ANNULÉE 50/50"), true);
    assertEquals(embed.embeds[0]?.color, 0x64748b);

    const redeemEmbed = buildAutoRedeemEmbed(cancelledPos, `0x${"a".repeat(64)}`, false);
    assertEquals(redeemEmbed.embeds[0]?.title?.includes("Remboursement 50/50"), true);

    const query = ClosedPositionsQuerySchema.parse({ status: "CANCELLED" });
    assertEquals(query.status, "CANCELLED");
});

Deno.test("RiskConfigSchema & TargetSchemas - accepte les bornes étendues et surcharges par baleine", () => {
    const favoritesOnly = RiskConfigSchema.parse({
        ...DEFAULT_RISK_CONFIG,
        sizingMode: "FIXED_USDC",
        fixedTradeAmountUsdc: 15,
        minCashReserveUsdc: 0,
        minTradeSizeUsdc: 0,
        minTradeBehavior: "SKIP",
        minPrice: 0.65,
        maxPrice: 0.95,
        buyCooldownSeconds: 0,
        maxOpenPositions: 12,
        maxDailyLossUsdc: 40,
        allowMarketAccumulation: false,
        sellExitStrategy: "FIXED_PERCENT",
        sellExitPercent: 50,
        autoRedeemEnabled: false,
    });
    assertEquals(favoritesOnly.minPrice, 0.65);
    assertEquals(favoritesOnly.minCashReserveUsdc, 0);
    assertEquals(favoritesOnly.sizingMode, "FIXED_USDC");

    const partialUpdate = UpdateRiskConfigInputSchema.parse({
        buyCooldownSeconds: 120,
    });
    assertEquals(partialUpdate.buyCooldownSeconds, 120);
    assertEquals(partialUpdate.sizingMode, undefined);

    const targetPatch = UpdateTargetInputSchema.parse({
        sizingModeOverride: "PROPORTIONAL_TO_WHALE",
        maxExposureUsdc: null,
        copySellOrders: false,
        minPrice: 0.2,
        maxPrice: 0.8,
    });
    assertEquals(targetPatch.sizingModeOverride, "PROPORTIONAL_TO_WHALE");
    assertEquals(targetPatch.maxExposureUsdc, null);
    assertEquals(targetPatch.copySellOrders, false);

    assertThrows(() => UpdateTargetInputSchema.parse({ minPrice: 0.8, maxPrice: 0.4 }), Error);
});

Deno.test("simulateOrderDecision & validateRiskConfigCoherence - gère modes de mise, SKIP/CLAMP et conflits", () => {
    const baseTarget = {
        weightMultiplier: 1.5,
        maxUsdcPerTrade: 40,
        minWhaleTradeUsdc: 20,
    };

    // 1. Mode FIXED_USDC avec poids 1.5x -> $10 * 1.5 = $15
    const fixedSim = simulateOrderDecision({
        config: {
            ...DEFAULT_RISK_CONFIG,
            sizingMode: "FIXED_USDC",
            fixedTradeAmountUsdc: 10,
            maxCapPerTradeUsdc: 50,
        },
        target: baseTarget,
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(fixedSim.accepted, true);
    assertEquals(fixedSim.finalOrderUsdc, 15);

    // 2. Mode PROPORTIONAL_TO_WHALE (10% de 100$ * 1.5x = 15$)
    const propSim = simulateOrderDecision({
        config: {
            ...DEFAULT_RISK_CONFIG,
            sizingMode: "PROPORTIONAL_TO_WHALE",
            whaleProportionPercent: 10,
        },
        target: baseTarget,
        effectiveBalanceUsdc: 200,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(propSim.accepted, true);
    assertEquals(propSim.finalOrderUsdc, 15);

    // 3. Mode SKIP sous le minimum (50 * 0.02 = 1.00$ < min 2.00$)
    const skipSim = simulateOrderDecision({
        config: {
            ...DEFAULT_RISK_CONFIG,
            balancePercentPerTrade: 0.02,
            minTradeSizeUsdc: 2,
            minTradeBehavior: "SKIP",
        },
        effectiveBalanceUsdc: 50,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(skipSim.accepted, false);
    assertEquals(skipSim.rejectionCode, "TAILLE_SOUS_MINIMUM");

    // 4. Mode CLAMP_TO_MIN sous le minimum -> remonte à 2.00$ (5 étapes séquentielles)
    const clampSim = simulateOrderDecision({
        config: {
            ...DEFAULT_RISK_CONFIG,
            balancePercentPerTrade: 0.02,
            minTradeSizeUsdc: 2,
            minTradeBehavior: "CLAMP_TO_MIN",
        },
        effectiveBalanceUsdc: 50,
        whaleTradeUsdc: 100,
        marketPrice: 0.5,
    });
    assertEquals(clampSim.accepted, true);
    assertEquals(clampSim.finalOrderUsdc, 2);
    assertEquals(
        clampSim.steps.map((s) => s.label),
        [
            "1. Filtres préalables",
            "2. Budget utilisable",
            "3. Calcul brut",
            "4. Plancher minimum",
            "5. Plafonds",
        ]
    );

    // 4b. Sans plancher minimum (0$) -> 4 étapes séquentielles sans saut 3 -> 5
    const noFloorSim = simulateOrderDecision({
        config: {
            ...DEFAULT_RISK_CONFIG,
            balancePercentPerTrade: 0.1,
            minCashReserveUsdc: 2,
            minTradeSizeUsdc: 0,
        },
        effectiveBalanceUsdc: 13.64,
        whaleTradeUsdc: 250,
        marketPrice: 0.45,
    });
    assertEquals(noFloorSim.accepted, true);
    assertEquals(noFloorSim.finalOrderUsdc, 1.36);
    assertEquals(
        noFloorSim.steps.map((s) => s.label),
        ["1. Filtres préalables", "2. Budget utilisable", "3. Calcul brut", "4. Plafonds"]
    );

    // 5. Détecteur de cohérence + fusion des règles cible
    const issues = validateRiskConfigCoherence({
        ...DEFAULT_RISK_CONFIG,
        minTradeSizeUsdc: 60,
        maxCapPerTradeUsdc: 50,
        minPrice: 0.7,
        maxPrice: 0.6,
    });
    assertEquals(
        issues.some((i) => i.code === "INVALID_PRICE_RANGE" && i.level === "error"),
        true
    );
    assertEquals(
        issues.some((i) => i.code === "MIN_EXCEEDS_MAX_CAP" && i.level === "warning"),
        true
    );

    const effective = resolveEffectiveTargetRules(DEFAULT_RISK_CONFIG, {
        weightMultiplier: 2,
        maxUsdcPerTrade: 25,
        copySellOrders: false,
    });
    assertEquals(effective.maxCapPerTradeUsdc, 25);
    assertEquals(effective.copySellOrders, false);
});

Deno.test("WhaleTradeSchema, classifyRejectionCategory & estimateIntendedOrderUsdc - valident et estiment les rejets", () => {
    assertEquals(
        classifyRejectionCategory("SOLDE_INSUFFISANT : Cash disponible 2.00 <= Réserve 5.00"),
        "CAPITAL_BALANCE"
    );
    assertEquals(classifyRejectionCategory("SLIPPAGE_EXCESSIF (+8.2% > 2.0%)"), "SLIPPAGE");
    assertEquals(classifyRejectionCategory("EXPOSITION_MAX_MARCHE_ATTEINTE"), "RISK_LIMITS");
    assertEquals(classifyRejectionCategory("COOLDOWN_ANTI_RAFALE (15s < 60s)"), "COOLDOWN_PRICE");
    assertEquals(classifyRejectionCategory("BOT_EN_PAUSE"), "COOLDOWN_PRICE");
    assertEquals(classifyRejectionCategory("INCONNU"), "OTHER");

    // Quand le cash disponible est nul (<= réserve), l'estimateur utilise le capital de référence
    const estZeroCash = estimateIntendedOrderUsdc({
        config: {
            ...DEFAULT_RISK_CONFIG,
            sizingMode: "PERCENT_BALANCE",
            balancePercentPerTrade: 0.05,
            maxCapPerTradeUsdc: 50,
            simulatedBalanceUsdc: 1000,
        },
        target: { weightMultiplier: 1 },
        effectiveBalanceUsdc: 0,
        referenceCapitalUsdc: 500,
        whaleTradeUsdc: 200,
        intendedPrice: 0.5,
    });
    assertEquals(estZeroCash.intendedOrderUsdc, 25);
    assertEquals(estZeroCash.intendedShares, 50);

    // En mode FIXED_USDC avec poids cible et plafond
    const estFixed = estimateIntendedOrderUsdc({
        config: {
            ...DEFAULT_RISK_CONFIG,
            sizingMode: "FIXED_USDC",
            fixedTradeAmountUsdc: 20,
            maxCapPerTradeUsdc: 30,
        },
        target: { weightMultiplier: 2 },
        effectiveBalanceUsdc: 1,
        whaleTradeUsdc: 500,
        intendedPrice: 0.4,
    });
    assertEquals(estFixed.intendedOrderUsdc, 30);
    assertEquals(estFixed.intendedShares, 75);

    const parsedWhaleTrade = WhaleTradeSchema.parse({
        detectedTradeId: "det_123",
        targetAddress: "0x4bfb41d5b3570defd03c39a9a4d8de6bd8b8982e",
        conditionId: "cond_1",
        side: "BUY",
        price: 0.55,
        sizeShares: 200,
        sizeUsdc: 110,
        detectedAt: 1700000000000,
        botAction: "REJECTED",
        rejectionReason: "SLIPPAGE_EXCESSIF",
        rejectionCategory: "SLIPPAGE",
        intendedOrderUsdc: 25,
        intendedShares: 45.45,
    });
    assertEquals(parsedWhaleTrade.resolutionStatus, "OPEN");

    const parsedBatch = BatchWhaleTradeResolutionsInputSchema.parse({
        items: [
            {
                conditionId: "cond_1",
                isClosed: true,
                resolutionType: "WIN_LOSS",
                winningOutcome: "Yes",
            },
        ],
    });
    assertEquals(parsedBatch.items.length, 1);
});
