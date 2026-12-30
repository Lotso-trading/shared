import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
    AddTargetInputSchema,
    DEFAULT_RISK_CONFIG,
    DEFAULT_WHALE_SCORING_CONFIG,
    ExecutedTradeSchema,
    evaluateBuyNegativeSlippage,
    evaluateResolutionHorizon,
    filterActiveExposurePositions,
    OpenPositionSchema,
    PositionCloseReasonSchema,
    RiskConfigSchema,
    resolveEffectiveMaxNegativeSlippagePercent,
    resolveEffectiveMaxResolutionDays,
    resolveEffectiveTargetRules,
    SizingModeSchema,
    simulateOrderDecision,
    TargetTraderSchema,
    UpdateRiskConfigInputSchema,
    UpdateTargetInputSchema,
    validateRiskConfigCoherence,
} from "../src/index.ts";

const VALID_ADDRESS = "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E";
const ASSET_ID = "86238856930269158297633894715344370305155758731248529282208377802102469059377";

Deno.test("RiskConfigSchema & DEFAULT_RISK_CONFIG - inclut tous les champs Top 8 et extensions unifiées", () => {
    assertEquals(SizingModeSchema.options, [
        "PERCENT_BALANCE",
        "FIXED_USDC",
        "PROPORTIONAL_TO_WHALE",
        "ADAPTIVE",
    ]);

    assertEquals(DEFAULT_RISK_CONFIG.maxResolutionDays, 0);
    assertEquals(DEFAULT_RISK_CONFIG.maxNegativeSlippagePercent, 5.0);
    assertEquals(DEFAULT_RISK_CONFIG.allowExitsWhilePaused, true);
    assertEquals(DEFAULT_RISK_CONFIG.maxSignalAgeSeconds, 0);
    assertEquals(DEFAULT_RISK_CONFIG.maxSpreadPoints, 0);
    assertEquals(DEFAULT_RISK_CONFIG.minOrderbookLiquidityPercent, 0);
    assertEquals(DEFAULT_RISK_CONFIG.maxConsecutiveTargetFailures, 3);
    assertEquals(DEFAULT_RISK_CONFIG.targetFailureCooldownMinutes, 30);
    assertEquals(DEFAULT_RISK_CONFIG.whaleScoringConfig, DEFAULT_WHALE_SCORING_CONFIG);
    assertEquals(DEFAULT_RISK_CONFIG.adaptiveMinPercent, 5.0);
    assertEquals(DEFAULT_RISK_CONFIG.adaptiveMaxPercent, 20.0);
    assertEquals(DEFAULT_RISK_CONFIG.adaptiveThresholdUsdc, 250.0);
    assertEquals(DEFAULT_RISK_CONFIG.sizeTiers, []);
    assertEquals(DEFAULT_RISK_CONFIG.dynamicSizingEnabled, false);
    assertEquals(DEFAULT_RISK_CONFIG.hybridClobSellEnabled, true);
    assertEquals(DEFAULT_RISK_CONFIG.hybridClobSellMinPrice, 0.99);
    assertEquals(DEFAULT_RISK_CONFIG.expiredPositionReleaseMinutes, 60);
    assertEquals(DEFAULT_RISK_CONFIG.orderExecutionType, "FAK");
    assertEquals(DEFAULT_RISK_CONFIG.makerPostOnly, true);
    assertEquals(DEFAULT_RISK_CONFIG.makerPriceOffsetTicks, 0);
    assertEquals(DEFAULT_RISK_CONFIG.makerRestTimeoutSeconds, 30);
    assertEquals(DEFAULT_RISK_CONFIG.takeProfitPercent, 0);
    assertEquals(DEFAULT_RISK_CONFIG.stopLossPercent, 0);
    assertEquals(DEFAULT_RISK_CONFIG.trailingStopPercent, 0);
    assertEquals(DEFAULT_RISK_CONFIG.maxHoldHours, 0);

    // Rejet adaptiveMinPercent > adaptiveMaxPercent
    assertThrows(
        () =>
            RiskConfigSchema.parse({
                ...DEFAULT_RISK_CONFIG,
                adaptiveMinPercent: 30,
                adaptiveMaxPercent: 10,
            }),
        Error
    );

    // Rejet sizeTiers qui se chevauchent ou maxUsdc <= minUsdc
    assertThrows(
        () =>
            RiskConfigSchema.parse({
                ...DEFAULT_RISK_CONFIG,
                sizeTiers: [
                    { minUsdc: 0, maxUsdc: 100, multiplier: 1 },
                    { minUsdc: 50, maxUsdc: 200, multiplier: 1.5 },
                ],
            }),
        Error
    );
    assertThrows(
        () =>
            UpdateRiskConfigInputSchema.parse({
                sizeTiers: [{ minUsdc: 100, maxUsdc: 50, multiplier: 1 }],
            }),
        Error
    );
    assertThrows(
        () =>
            UpdateRiskConfigInputSchema.parse({
                adaptiveMinPercent: 25,
                adaptiveMaxPercent: 15,
            }),
        Error
    );
});

Deno.test("Target & Position & Trade Schemas - valident surcharges Top 8, circuitBreaker, scoring et sorties", () => {
    const added = AddTargetInputSchema.parse({
        address: VALID_ADDRESS,
        alias: "Top8Whale",
        maxResolutionDays: 7,
        maxNegativeSlippagePercent: 4.5,
        maxSignalAgeSeconds: 20,
        maxSpreadPoints: 4,
        minOrderbookLiquidityPercent: 60,
        maxConsecutiveTargetFailures: 5,
        targetFailureCooldownMinutes: 45,
        adaptiveMinPercent: 4,
        adaptiveMaxPercent: 16,
        adaptiveThresholdUsdc: 300,
        sizeTiers: [
            { minUsdc: 0, maxUsdc: 100, multiplier: 0.8 },
            { minUsdc: 100, maxUsdc: null, multiplier: 1.2 },
        ],
        orderExecutionType: "GTC",
        makerPostOnly: true,
        makerPriceOffsetTicks: 1,
        makerRestTimeoutSeconds: 45,
        takeProfitPercent: 40,
        stopLossPercent: 20,
        trailingStopPercent: 15,
        maxHoldHours: 48,
        autoScoringExcluded: true,
    });
    assertEquals(added.orderExecutionType, "GTC");
    assertEquals(added.autoScoringExcluded, true);

    const cleared = UpdateTargetInputSchema.parse({
        maxResolutionDays: null,
        maxNegativeSlippagePercent: null,
        maxSignalAgeSeconds: null,
        maxSpreadPoints: null,
        minOrderbookLiquidityPercent: null,
        orderExecutionType: null,
        sizeTiers: null,
        takeProfitPercent: null,
        autoScoringExcluded: false,
    });
    assertEquals(cleared.orderExecutionType, null);
    assertEquals(cleared.sizeTiers, null);
    assertEquals(cleared.autoScoringExcluded, false);

    assertEquals(PositionCloseReasonSchema.options, [
        "RESOLVED_WIN",
        "RESOLVED_LOSS",
        "RESOLVED_CANCELLED",
        "WHALE_SELL",
        "MANUAL",
        "TAKE_PROFIT",
        "STOP_LOSS",
        "TRAILING_STOP",
        "MAX_HOLD",
    ]);

    const now = Date.now();
    const pos = OpenPositionSchema.parse({
        id: "pos-1",
        conditionId: "0xcond",
        assetAddress: ASSET_ID,
        marketSlug: "m-1",
        marketQuestion: "Will it pass?",
        outcomeLabel: "Yes",
        totalShares: 20,
        avgEntryPrice: 0.5,
        totalInvestedUsdc: 10,
        currentMarketPrice: 0.65,
        currentMarketValueUsdc: 13,
        unrealizedPnlUsdc: 3,
        unrealizedPnlPercent: 30,
        peakMarketPrice: 0.72,
        peakMarketPriceAt: now,
        targetAddress: VALID_ADDRESS,
        openedAt: now - 1000,
        updatedAt: now,
    });
    assertEquals(pos.peakMarketPrice, 0.72);

    const trade = ExecutedTradeSchema.parse({
        id: "tr-1",
        detectedTradeId: "det-1",
        targetAddress: VALID_ADDRESS,
        conditionId: "0xcond",
        side: "SELL",
        targetPrice: 0.7,
        executedPrice: 0.7,
        slippagePercent: 0,
        shares: 20,
        costUsdc: 14,
        status: "FILLED",
        exitReason: "TRAILING_STOP",
        orderExecutionType: "FAK",
        isDryRun: true,
        executedAt: now,
    });
    assertEquals(trade.exitReason, "TRAILING_STOP");
    assertEquals(trade.orderExecutionType, "FAK");

    const trader = TargetTraderSchema.parse({
        id: "t-1",
        address: VALID_ADDRESS,
        alias: "ScoredWhale",
        enabled: true,
        weightMultiplier: 1,
        circuitBreaker: {
            live: { consecutiveFailures: 1, autoPaused: false },
            dryRun: { consecutiveFailures: 3, pausedUntil: now + 60_000, autoPaused: true },
        },
        scoring: {
            score: 82,
            verdict: "ELIGIBLE",
            evaluatedTrades: 24,
            winRatePercent: 66.7,
            realizedPnlUsdc: 420.5,
            profitFactor: 2.1,
            maxDrawdownPercent: 12.5,
            sharpeRatio: 1.9,
            consistencyPercent: 70,
            maxSingleTradeSharePercent: 22,
            failureReasons: [],
            evaluatedAt: now,
        },
        stats: {
            totalCopiedTrades: 10,
            totalCopiedVolumeUsdc: 100,
            realizedPnlUsdc: 15,
            winRatePercent: 0.6,
        },
        createdAt: now,
        updatedAt: now,
    });
    assertEquals(trader.circuitBreaker?.dryRun.autoPaused, true);
    assertEquals(trader.scoring?.verdict, "ELIGIBLE");
});

Deno.test("simulateOrderDecision - gère ADAPTIVE, sizeTiers et dynamicSizingEnabled", () => {
    const baseConfig = {
        ...DEFAULT_RISK_CONFIG,
        isBotRunning: true,
        sizingMode: "ADAPTIVE" as const,
        adaptiveMinPercent: 5,
        adaptiveMaxPercent: 20,
        adaptiveThresholdUsdc: 250,
        maxCapPerTradeUsdc: 100,
        minTradeSizeUsdc: 1,
    };

    // Interpolation linéaire 2 points : $0 -> 20%, $125 -> 12.5%, $250 -> 5%, $500 -> 5%
    const atHalf = simulateOrderDecision({
        config: baseConfig,
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 125, // 12.5% de 125 = 15.625 -> 15.62
        marketPrice: 0.5,
    });
    assertEquals(atHalf.accepted, true);
    assertEquals(atHalf.finalOrderUsdc, 15.62);

    const atThreshold = simulateOrderDecision({
        config: baseConfig,
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 250, // 5% de 250 = 12.50
        marketPrice: 0.5,
    });
    assertEquals(atThreshold.accepted, true);
    assertEquals(atThreshold.finalOrderUsdc, 12.5);

    const aboveThreshold = simulateOrderDecision({
        config: baseConfig,
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 500, // clampée à 5% de 500 = 25.00
        marketPrice: 0.5,
    });
    assertEquals(aboveThreshold.accepted, true);
    assertEquals(aboveThreshold.finalOrderUsdc, 25);

    // Paliers (sizeTiers) : 500$ * 5% = 25$ * 1.5 = 37.50$
    const withTiers = simulateOrderDecision({
        config: {
            ...baseConfig,
            sizeTiers: [
                { minUsdc: 0, maxUsdc: 200, multiplier: 0.5 },
                { minUsdc: 200, maxUsdc: null, multiplier: 1.5 },
            ],
        },
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 500,
        marketPrice: 0.5,
    });
    assertEquals(withTiers.accepted, true);
    assertEquals(withTiers.finalOrderUsdc, 37.5);

    // Dynamic sizing : 4 pertes consécutives avec grace=2 et réduction 20%/perte => 25 * (1 - 2*0.20) = 15.00
    const withLosses = simulateOrderDecision({
        config: {
            ...baseConfig,
            dynamicSizingEnabled: true,
            dynamicMinMultiplier: 0.4,
            dynamicMaxMultiplier: 1.5,
            lossGraceCount: 2,
            lossReductionPercent: 20,
            winGraceCount: 3,
            winBoostPercent: 10,
            maxWinBoostSteps: 5,
        },
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 500,
        marketPrice: 0.5,
        consecutiveLosses: 4,
    });
    assertEquals(withLosses.accepted, true);
    assertEquals(withLosses.finalOrderUsdc, 15);

    // Dynamic sizing : 5 gains avec grace=3 et boost 10% => 25 * (1 + 2*0.10) = 30.00
    const withWins = simulateOrderDecision({
        config: {
            ...baseConfig,
            dynamicSizingEnabled: true,
            dynamicMinMultiplier: 0.4,
            dynamicMaxMultiplier: 1.5,
            lossGraceCount: 2,
            lossReductionPercent: 20,
            winGraceCount: 3,
            winBoostPercent: 10,
            maxWinBoostSteps: 5,
        },
        effectiveBalanceUsdc: 1000,
        whaleTradeUsdc: 500,
        marketPrice: 0.5,
        consecutiveWins: 5,
    });
    assertEquals(withWins.accepted, true);
    assertEquals(withWins.finalOrderUsdc, 30);
});

Deno.test("Helpers unifiés - filterActiveExposurePositions, evaluateResolutionHorizon, evaluateBuyNegativeSlippage & validateRiskConfigCoherence", () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    const makePos = (id: string, endDate?: string) =>
        OpenPositionSchema.parse({
            id,
            conditionId: `0x${id}`,
            assetAddress: ASSET_ID,
            marketSlug: id,
            marketQuestion: id,
            outcomeLabel: "Yes",
            endDate,
            totalShares: 10,
            avgEntryPrice: 0.5,
            totalInvestedUsdc: 5,
            currentMarketPrice: 0.5,
            currentMarketValueUsdc: 5,
            unrealizedPnlUsdc: 0,
            unrealizedPnlPercent: 0,
            targetAddress: VALID_ADDRESS,
            openedAt: now - 7_200_000,
            updatedAt: now - 60_000,
        });

    const positions = [
        makePos("expired-2h", new Date(now - 120 * 60_000).toISOString()),
        makePos("expired-30m", new Date(now - 30 * 60_000).toISOString()),
        makePos("future", new Date(now + 3600_000).toISOString()),
        makePos("no-enddate", undefined),
    ];

    // releaseMinutes = 60 : seule expired-2h est libérée
    const active = filterActiveExposurePositions(positions, 60, now);
    assertEquals(
        active.map((p) => p.id),
        ["expired-30m", "future", "no-enddate"]
    );

    // releaseMinutes = 0 (désactivé) : aucune n'est libérée
    assertEquals(filterActiveExposurePositions(positions, 0, now).length, 4);

    // Horizon & slippage négatif
    assertEquals(
        resolveEffectiveMaxResolutionDays(
            { ...DEFAULT_RISK_CONFIG, maxResolutionDays: 14 },
            { maxResolutionDays: 3 }
        ),
        3
    );
    const far = evaluateResolutionHorizon(new Date(now + 10 * 86_400_000).toISOString(), 7, now);
    assertEquals(far.isValid, false);

    assertEquals(
        resolveEffectiveMaxNegativeSlippagePercent(
            { ...DEFAULT_RISK_CONFIG, maxNegativeSlippagePercent: 5 },
            { maxNegativeSlippagePercent: 2.5 }
        ),
        2.5
    );
    const drop = evaluateBuyNegativeSlippage(0.45, 0.5, 5); // -10% < -5%
    assertEquals(drop.isValid, false);

    // resolveEffectiveTargetRules expose bien les nouvelles surcharges
    const rules = resolveEffectiveTargetRules(DEFAULT_RISK_CONFIG, {
        orderExecutionType: "GTC",
        maxSpreadPoints: 4,
    });
    assertEquals(rules.orderExecutionType, "GTC");
    assertEquals(rules.maxSpreadPoints, 4);

    // validateRiskConfigCoherence retourne une erreur si adaptiveMinPercent > adaptiveMaxPercent
    const coherenceIssues = validateRiskConfigCoherence({
        ...DEFAULT_RISK_CONFIG,
        adaptiveMinPercent: 30,
        adaptiveMaxPercent: 10,
    });
    assertEquals(
        coherenceIssues.some((i) => i.code === "INVALID_ADAPTIVE_BOUNDS" && i.level === "error"),
        true
    );
});
