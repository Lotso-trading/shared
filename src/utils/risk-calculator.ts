import { hasOverlappingSizeTiers } from "../schemas/risk.schema.ts";
import { DEFAULT_TARGET_NOTIFICATION_CONFIG } from "../schemas/target.schema.ts";
import type {
    MinTradeBehavior,
    OrderExecutionType,
    RiskConfig,
    SellExitStrategy,
    SizeMultiplierTier,
    SizingMode,
} from "../types/risk.ts";
import type { TargetNotificationConfig, TargetTrader } from "../types/target.ts";
import type { RejectionCategory } from "../types/trade.ts";

export const DEFAULT_MAX_NEGATIVE_SLIPPAGE_PERCENT = 5;
const MS_PER_DAY = 86_400_000;
const SLIPPAGE_EPSILON = 1e-9;

export type HorizonCheckResult =
    { readonly isValid: true } | { readonly isValid: false; readonly reason: string };

export type NegativeSlippageCheckResult =
    | { readonly isValid: true }
    | {
          readonly isValid: false;
          readonly observedSlippagePercent: number;
          readonly reason: string;
      };

export interface BotBudgetBreakdown {
    readonly effectiveBaseCapitalUsdc: number;
    readonly isAllocatedCapExceedingInitial: boolean;
    readonly sanctuarizedProfitUsdc: number;
    readonly reinvestedProfitUsdc: number;
    readonly maxBotBudgetUsdc: number;
    readonly botUsableCashUsdc: number;
    readonly protectedCashShortfallUsdc: number;
}

export interface EffectiveTargetRules {
    readonly sizingMode: SizingMode;
    readonly balancePercentPerTrade: number;
    readonly fixedTradeAmountUsdc: number;
    readonly whaleProportionPercent: number;
    readonly weightMultiplier: number;
    readonly maxCapPerTradeUsdc: number;
    readonly maxExposurePerTargetUsdc: number;
    readonly minWhaleTradeUsdc: number;
    readonly maxSlippagePercent: number;
    readonly rejectWhenOrderbookUnavailable: boolean;
    readonly maxNegativeSlippagePercent: number;
    readonly maxResolutionDays: number;
    readonly maxSignalAgeSeconds: number;
    readonly maxSpreadPoints: number;
    readonly minOrderbookLiquidityPercent: number;
    readonly maxConsecutiveTargetFailures: number;
    readonly targetFailureCooldownMinutes: number;
    readonly adaptiveMinPercent: number;
    readonly adaptiveMaxPercent: number;
    readonly adaptiveThresholdUsdc: number;
    readonly sizeTiers: readonly SizeMultiplierTier[];
    readonly orderExecutionType: OrderExecutionType;
    readonly makerPostOnly: boolean;
    readonly makerPriceOffsetTicks: number;
    readonly makerRestTimeoutSeconds: number;
    readonly takeProfitPercent: number;
    readonly stopLossPercent: number;
    readonly trailingStopPercent: number;
    readonly maxHoldHours: number;
    readonly autoScoringExcluded: boolean;
    readonly minTradeSizeUsdc: number;
    readonly minTradeBehavior: MinTradeBehavior;
    readonly buyCooldownSeconds: number;
    readonly allowMarketAccumulation: boolean;
    readonly copySellOrders: boolean;
    readonly sellExitStrategy: SellExitStrategy;
    readonly sellExitPercent: number;
    readonly autoRedeemEnabled: boolean;
    readonly minPrice: number;
    readonly maxPrice: number;
    readonly isPriceRangeInvalid: boolean;
    readonly simulationMode: boolean;
    readonly isSimulationMode: boolean;
    readonly notifications: TargetNotificationConfig;
}

export interface OrderSizingSimulationInput {
    readonly config: RiskConfig;
    readonly target?: Partial<TargetTrader> | null;
    readonly effectiveBalanceUsdc: number;
    readonly whaleTradeUsdc: number;
    readonly marketPrice: number;
    readonly currentMarketExposureUsdc?: number;
    readonly currentTargetExposureUsdc?: number;
    readonly openPositionsCount?: number;
    readonly hasExistingPositionOnMarket?: boolean;
    readonly dailyRealizedPnlUsdc?: number;
    readonly secondsSinceLastMarketBuy?: number | null;
    readonly consecutiveWins?: number;
    readonly consecutiveLosses?: number;
}

export type OrderLimitingFactor =
    | "NONE"
    | "MIN_FLOOR"
    | "TARGET_CAP"
    | "GLOBAL_CAP"
    | "MARKET_EXPOSURE"
    | "TARGET_EXPOSURE"
    | "AVAILABLE_CASH";

export interface OrderSimulationStep {
    readonly label: string;
    readonly detail: string;
    readonly status: "pass" | "cap" | "reject";
}

export interface OrderSizingSimulationResult {
    readonly accepted: boolean;
    readonly rejectionCode?: string;
    readonly rejectionReason?: string;
    readonly rawComputedUsdc: number;
    readonly afterMinFloorUsdc: number;
    readonly finalOrderUsdc: number;
    readonly estimatedShares: number;
    readonly limitingFactor: OrderLimitingFactor;
    readonly effectiveRules: EffectiveTargetRules;
    readonly steps: readonly OrderSimulationStep[];
}

export interface ConfigCoherenceIssue {
    readonly level: "error" | "warning";
    readonly code: string;
    readonly message: string;
    readonly fields: readonly string[];
}

function roundUsdc(value: number): number {
    return Math.round(value * 100) / 100;
}

/**
 * Formule unique de calcul du budget utilisable et des gains protégés (High-Water Mark).
 * Partagée entre ReplicateTradeUseCase (Bot) et usePortfolioMetrics / RiskSettingsPanel (Dashboard).
 */
export function computeBotBudgetBreakdown(params: {
    dryRun: boolean;
    initialCapitalUsdc: number;
    maxAllocatedCapitalUsdc: number;
    profitReinvestmentPercent: number;
    realizedPnlUsdc: number;
    peakRealizedPnlUsdc: number;
    totalInvestedUsdc: number;
    availableCashUsdc: number;
}): BotBudgetBreakdown {
    const configuredCap = Math.max(0, Number(params.maxAllocatedCapitalUsdc || 0));
    const initialCapital = Math.max(0, Number(params.initialCapitalUsdc || 0));
    const isAllocatedCapExceedingInitial =
        params.dryRun && configuredCap > 0 && initialCapital > 0 && configuredCap > initialCapital;
    const effectiveBaseCapitalUsdc =
        configuredCap > 0
            ? params.dryRun && initialCapital > 0
                ? Math.min(initialCapital, configuredCap)
                : configuredCap
            : initialCapital;

    const reinvestPercent = Math.min(100, Math.max(0, Number(params.profitReinvestmentPercent)));
    const peak = Math.max(
        0,
        Number(params.peakRealizedPnlUsdc || 0),
        Number(params.realizedPnlUsdc || 0)
    );
    const sanctuarizedProfitUsdc = peak > 0 ? (peak * (100 - reinvestPercent)) / 100 : 0;
    const reinvestedProfitUsdc =
        params.realizedPnlUsdc > 0
            ? Math.max(0, params.realizedPnlUsdc - sanctuarizedProfitUsdc)
            : 0;

    const availableCash = Math.max(0, Number(params.availableCashUsdc || 0));
    const totalInvested = Math.max(0, Number(params.totalInvestedUsdc || 0));

    if (reinvestPercent >= 100 && configuredCap <= 0) {
        return {
            effectiveBaseCapitalUsdc,
            isAllocatedCapExceedingInitial,
            sanctuarizedProfitUsdc: 0,
            reinvestedProfitUsdc: Math.max(0, params.realizedPnlUsdc),
            maxBotBudgetUsdc: availableCash + totalInvested,
            botUsableCashUsdc: availableCash,
            protectedCashShortfallUsdc: 0,
        };
    }

    const protectedCashShortfallUsdc = Math.max(
        0,
        (Math.round(sanctuarizedProfitUsdc * 100) - Math.round(availableCash * 100)) / 100
    );
    const walletSpendableCash = Math.max(0, availableCash - sanctuarizedProfitUsdc);

    if (effectiveBaseCapitalUsdc <= 0) {
        return {
            effectiveBaseCapitalUsdc,
            isAllocatedCapExceedingInitial,
            sanctuarizedProfitUsdc,
            reinvestedProfitUsdc,
            maxBotBudgetUsdc: walletSpendableCash,
            botUsableCashUsdc: walletSpendableCash,
            protectedCashShortfallUsdc,
        };
    }

    const maxBotBudgetUsdc = Math.max(
        0,
        effectiveBaseCapitalUsdc + params.realizedPnlUsdc - sanctuarizedProfitUsdc
    );
    const botRemainingCash = Math.max(0, maxBotBudgetUsdc - totalInvested);
    const botUsableCashUsdc = Math.min(walletSpendableCash, botRemainingCash);

    return {
        effectiveBaseCapitalUsdc,
        isAllocatedCapExceedingInitial,
        sanctuarizedProfitUsdc,
        reinvestedProfitUsdc,
        maxBotBudgetUsdc,
        botUsableCashUsdc,
        protectedCashShortfallUsdc,
    };
}

function resolveEffectiveNotifications(
    notif?: Partial<TargetNotificationConfig> | null
): TargetNotificationConfig {
    const trimmedWebhook =
        typeof notif?.discordWebhookUrl === "string" ? notif.discordWebhookUrl.trim() : undefined;
    const nonEmptyWebhook =
        trimmedWebhook && trimmedWebhook.length > 0 ? trimmedWebhook : undefined;
    const hasCustomDiscordWebhook =
        notif?.discordWebhookUrl !== undefined
            ? Boolean(nonEmptyWebhook)
            : Boolean(notif?.hasCustomDiscordWebhook);

    return {
        webEnabled: notif?.webEnabled ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.webEnabled,
        discordEnabled: notif?.discordEnabled ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.discordEnabled,
        notifyOnBuy: notif?.notifyOnBuy ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.notifyOnBuy,
        notifyOnSell: notif?.notifyOnSell ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.notifyOnSell,
        notifyOnReject: notif?.notifyOnReject ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.notifyOnReject,
        notifyOnClose: notif?.notifyOnClose ?? DEFAULT_TARGET_NOTIFICATION_CONFIG.notifyOnClose,
        hasCustomDiscordWebhook,
        ...(nonEmptyWebhook ? { discordWebhookUrl: nonEmptyWebhook } : {}),
    };
}

/**
 * Fusionne la configuration globale et les surcharges éventuelles d'une baleine cible.
 */
export function resolveEffectiveMaxResolutionDays(
    riskConfig: RiskConfig,
    target?:
        | (Omit<Partial<TargetTrader>, "maxResolutionDays"> & {
              maxResolutionDays?: number | null;
          })
        | null
): number {
    const raw =
        target?.maxResolutionDays !== undefined && target.maxResolutionDays !== null
            ? target.maxResolutionDays
            : (riskConfig.maxResolutionDays ?? 0);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * Évalue si la date de résolution d'un marché respecte la fenêtre maximale configurée.
 */
export function evaluateResolutionHorizon(
    endDate: string | undefined,
    maxResolutionDays: number,
    nowMs = Date.now()
): HorizonCheckResult {
    if (maxResolutionDays <= 0 || !endDate) {
        return { isValid: true };
    }
    const endMs = Date.parse(endDate);
    if (!Number.isFinite(endMs)) {
        return { isValid: true };
    }
    const daysRemaining = (endMs - nowMs) / MS_PER_DAY;
    if (daysRemaining > maxResolutionDays) {
        return {
            isValid: false,
            reason: `HORIZON_TROP_LOINTAIN (Fin dans ${daysRemaining.toFixed(1)}j > Max: ${maxResolutionDays}j [${endDate.slice(0, 10)}])`,
        };
    }
    return { isValid: true };
}

/**
 * Résout la tolérance maximale de slippage négatif (%) sur un BUY pour une cible donnée.
 * Une valeur >= 100 désactive ce garde-fou (prix Polymarket bornés à [0, 1]).
 */
export function resolveEffectiveMaxNegativeSlippagePercent(
    riskConfig: RiskConfig,
    target?:
        | (Omit<Partial<TargetTrader>, "maxNegativeSlippagePercent"> & {
              maxNegativeSlippagePercent?: number | null;
          })
        | null
): number {
    const raw =
        target?.maxNegativeSlippagePercent !== undefined &&
        target.maxNegativeSlippagePercent !== null
            ? target.maxNegativeSlippagePercent
            : (riskConfig.maxNegativeSlippagePercent ?? DEFAULT_MAX_NEGATIVE_SLIPPAGE_PERCENT);
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
        return DEFAULT_MAX_NEGATIVE_SLIPPAGE_PERCENT;
    }
    return Math.min(100, num);
}

/**
 * Garde-fou anti-couteau qui tombe (falling knife) sur un BUY :
 * rejette si le meilleur prix actuel est tombé trop fortement sous le prix d'entrée de la baleine.
 */
export function evaluateBuyNegativeSlippage(
    currentMarketPrice: number,
    referencePrice: number,
    maxNegativeSlippagePercent: number
): NegativeSlippageCheckResult {
    if (
        !Number.isFinite(currentMarketPrice) ||
        !Number.isFinite(referencePrice) ||
        referencePrice <= 0 ||
        !Number.isFinite(maxNegativeSlippagePercent) ||
        maxNegativeSlippagePercent < 0 ||
        maxNegativeSlippagePercent >= 100
    ) {
        return { isValid: true };
    }

    const slippagePercent = ((currentMarketPrice - referencePrice) / referencePrice) * 100;
    if (slippagePercent < -maxNegativeSlippagePercent - SLIPPAGE_EPSILON) {
        return {
            isValid: false,
            observedSlippagePercent: slippagePercent,
            reason: `SLIPPAGE_EXCESSIF_NEGATIF (Slippage: ${slippagePercent.toFixed(2)}% < Min: -${maxNegativeSlippagePercent.toFixed(2)}%)`,
        };
    }

    return { isValid: true };
}

/**
 * Filtre les positions encore comptabilisées dans l'exposition active en libérant celles expirées
 * depuis plus de `releaseMinutes` après leur `endDate`.
 */
export function filterActiveExposurePositions<T extends { endDate?: string }>(
    positions: readonly T[],
    releaseMinutes: number,
    nowMs = Date.now()
): T[] {
    const normalizedMinutes = Number(releaseMinutes);
    if (!Number.isFinite(normalizedMinutes) || normalizedMinutes <= 0) {
        return [...positions];
    }
    const releaseMs = normalizedMinutes * 60_000;
    return positions.filter((pos) => {
        if (!pos.endDate) return true;
        const endMs = Date.parse(pos.endDate);
        if (!Number.isFinite(endMs)) return true;
        return endMs + releaseMs >= nowMs;
    });
}

/**
 * Fusionne la configuration globale et les surcharges éventuelles d'une baleine cible.
 */
export function resolveEffectiveTargetRules(
    config: RiskConfig,
    target?: Partial<TargetTrader> | null
): EffectiveTargetRules {
    const minPrice = target?.minPrice ?? config.minPrice ?? 0.05;
    const maxPrice = target?.maxPrice ?? config.maxPrice ?? 0.9;
    const globalMaxCap = Math.max(0, Number(config.maxCapPerTradeUsdc ?? 50));
    const targetMaxCap =
        target?.maxUsdcPerTrade !== undefined && target.maxUsdcPerTrade > 0
            ? Math.min(globalMaxCap, target.maxUsdcPerTrade)
            : globalMaxCap;
    const simulationMode = Boolean(target?.simulationMode);
    const isSimulationMode = Boolean(config.dryRun) || simulationMode;
    const adaptiveMinPercent = Math.max(
        0.1,
        Number(target?.adaptiveMinPercent ?? config.adaptiveMinPercent ?? 5.0)
    );
    const rawAdaptiveMax = Math.max(
        0.1,
        Number(target?.adaptiveMaxPercent ?? config.adaptiveMaxPercent ?? 20.0)
    );
    const adaptiveMaxPercent = Math.max(adaptiveMinPercent, rawAdaptiveMax);
    const adaptiveThresholdUsdc = Math.max(
        1,
        Number(target?.adaptiveThresholdUsdc ?? config.adaptiveThresholdUsdc ?? 250.0)
    );

    return {
        sizingMode: target?.sizingModeOverride ?? config.sizingMode ?? "PERCENT_BALANCE",
        balancePercentPerTrade: Number(
            target?.balancePercentPerTrade ?? config.balancePercentPerTrade ?? 0.03
        ),
        fixedTradeAmountUsdc: Number(
            target?.fixedAmountUsdc ?? config.fixedTradeAmountUsdc ?? 10.0
        ),
        whaleProportionPercent: Number(
            target?.whaleProportionPercent ?? config.whaleProportionPercent ?? 10.0
        ),
        weightMultiplier: Math.max(0.01, Number(target?.weightMultiplier ?? 1.0)),
        maxCapPerTradeUsdc: targetMaxCap,
        maxExposurePerTargetUsdc: Number(
            target?.maxExposureUsdc ?? config.maxExposurePerTargetUsdc ?? 300.0
        ),
        minWhaleTradeUsdc: Number(target?.minWhaleTradeUsdc ?? config.minWhaleTradeUsdc ?? 0),
        maxSlippagePercent: Number(target?.maxSlippagePercent ?? config.maxSlippagePercent ?? 2.0),
        rejectWhenOrderbookUnavailable: Boolean(
            target?.rejectWhenOrderbookUnavailable ?? config.rejectWhenOrderbookUnavailable ?? false
        ),
        maxNegativeSlippagePercent: resolveEffectiveMaxNegativeSlippagePercent(config, target),
        maxResolutionDays: resolveEffectiveMaxResolutionDays(config, target),
        maxSignalAgeSeconds: Math.max(
            0,
            Number(target?.maxSignalAgeSeconds ?? config.maxSignalAgeSeconds ?? 0)
        ),
        maxSpreadPoints: Math.max(
            0,
            Number(target?.maxSpreadPoints ?? config.maxSpreadPoints ?? 0)
        ),
        minOrderbookLiquidityPercent: Math.max(
            0,
            Number(target?.minOrderbookLiquidityPercent ?? config.minOrderbookLiquidityPercent ?? 0)
        ),
        maxConsecutiveTargetFailures: Math.max(
            0,
            Number(target?.maxConsecutiveTargetFailures ?? config.maxConsecutiveTargetFailures ?? 3)
        ),
        targetFailureCooldownMinutes: Math.max(
            1,
            Number(
                target?.targetFailureCooldownMinutes ?? config.targetFailureCooldownMinutes ?? 30
            )
        ),
        adaptiveMinPercent,
        adaptiveMaxPercent,
        adaptiveThresholdUsdc,
        sizeTiers: target?.sizeTiers ?? config.sizeTiers ?? [],
        orderExecutionType: target?.orderExecutionType ?? config.orderExecutionType ?? "FAK",
        makerPostOnly: Boolean(target?.makerPostOnly ?? config.makerPostOnly ?? true),
        makerPriceOffsetTicks: Math.trunc(
            Number(target?.makerPriceOffsetTicks ?? config.makerPriceOffsetTicks ?? 0)
        ),
        makerRestTimeoutSeconds: Math.max(
            0,
            Number(target?.makerRestTimeoutSeconds ?? config.makerRestTimeoutSeconds ?? 30)
        ),
        takeProfitPercent: Math.max(
            0,
            Number(target?.takeProfitPercent ?? config.takeProfitPercent ?? 0)
        ),
        stopLossPercent: Math.max(
            0,
            Number(target?.stopLossPercent ?? config.stopLossPercent ?? 0)
        ),
        trailingStopPercent: Math.max(
            0,
            Number(target?.trailingStopPercent ?? config.trailingStopPercent ?? 0)
        ),
        maxHoldHours: Math.max(0, Number(target?.maxHoldHours ?? config.maxHoldHours ?? 0)),
        autoScoringExcluded: Boolean(target?.autoScoringExcluded ?? false),
        minTradeSizeUsdc: Math.max(
            0,
            Number(target?.minTradeSizeUsdc ?? config.minTradeSizeUsdc ?? 2.0)
        ),
        minTradeBehavior: target?.minTradeBehavior ?? config.minTradeBehavior ?? "CLAMP_TO_MIN",
        buyCooldownSeconds: Math.max(
            0,
            Number(target?.buyCooldownSeconds ?? config.buyCooldownSeconds ?? 60)
        ),
        allowMarketAccumulation: Boolean(
            target?.allowMarketAccumulation ?? config.allowMarketAccumulation ?? true
        ),
        copySellOrders: Boolean(target?.copySellOrders ?? config.copySellOrders),
        sellExitStrategy: target?.sellExitStrategy ?? config.sellExitStrategy ?? "FULL_EXIT",
        sellExitPercent: Number(target?.sellExitPercent ?? config.sellExitPercent ?? 100),
        autoRedeemEnabled: Boolean(target?.autoRedeemEnabled ?? config.autoRedeemEnabled ?? true),
        minPrice,
        maxPrice,
        isPriceRangeInvalid: minPrice >= maxPrice,
        simulationMode,
        isSimulationMode,
        notifications: resolveEffectiveNotifications(target?.notifications),
    };
}

function rejectSimulation(
    rules: EffectiveTargetRules,
    steps: OrderSimulationStep[],
    code: string,
    reason: string,
    rawComputedUsdc = 0,
    afterMinFloorUsdc = 0
): OrderSizingSimulationResult {
    return {
        accepted: false,
        rejectionCode: code,
        rejectionReason: reason,
        rawComputedUsdc: roundUsdc(rawComputedUsdc),
        afterMinFloorUsdc: roundUsdc(afterMinFloorUsdc),
        finalOrderUsdc: 0,
        estimatedShares: 0,
        limitingFactor: "NONE",
        effectiveRules: rules,
        steps,
    };
}

export function computeAdaptivePercent(
    whaleTradeUsdc: number,
    minPercent: number,
    maxPercent: number,
    thresholdUsdc: number
): number {
    const safeTrade = Math.max(0, Number(whaleTradeUsdc || 0));
    const safeMin = Math.max(0.1, Number(minPercent || 0.1));
    const safeMax = Math.max(safeMin, Number(maxPercent || safeMin));
    const safeThreshold = Math.max(1e-9, Number(thresholdUsdc || 1));
    const ratio = Math.min(1, safeTrade / safeThreshold);
    return safeMax + (safeMin - safeMax) * ratio;
}

export function resolveSizeTierMultiplier(
    whaleTradeUsdc: number,
    tiers: readonly SizeMultiplierTier[]
): number {
    if (!tiers || tiers.length === 0) return 1;
    const safeTrade = Math.max(0, Number(whaleTradeUsdc || 0));
    const match = tiers.find(
        (t) => safeTrade >= t.minUsdc && (t.maxUsdc === null || safeTrade < t.maxUsdc)
    );
    return match ? Math.max(0.01, match.multiplier) : 1;
}

export function computeDynamicSizingMultiplier(
    config: RiskConfig,
    streaks?: { consecutiveWins?: number; consecutiveLosses?: number }
): { readonly multiplier: number; readonly detail: string | null } {
    if (!config.dynamicSizingEnabled) {
        return { multiplier: 1, detail: null };
    }
    const minMult = Math.max(0.1, Math.min(1, Number(config.dynamicMinMultiplier ?? 0.4)));
    const maxMult = Math.max(1, Number(config.dynamicMaxMultiplier ?? 1.5));
    const losses = Math.max(0, Math.trunc(Number(streaks?.consecutiveLosses ?? 0)));
    const wins = Math.max(0, Math.trunc(Number(streaks?.consecutiveWins ?? 0)));
    const lossGrace = Math.max(0, Number(config.lossGraceCount ?? 2));
    const winGrace = Math.max(0, Number(config.winGraceCount ?? 3));

    if (losses > lossGrace) {
        const steps = losses - lossGrace;
        const reduction = (Number(config.lossReductionPercent ?? 20) / 100) * steps;
        const mult = Math.max(minMult, Math.min(maxMult, 1 - reduction));
        return {
            multiplier: mult,
            detail: `${losses} pertes consécutives (grâce ${lossGrace}) -> ×${mult.toFixed(2)}`,
        };
    }

    if (wins > winGrace) {
        const maxSteps = Math.max(0, Number(config.maxWinBoostSteps ?? 5));
        const steps = Math.min(maxSteps, wins - winGrace);
        const boost = (Number(config.winBoostPercent ?? 10) / 100) * steps;
        const mult = Math.max(minMult, Math.min(maxMult, 1 + boost));
        return {
            multiplier: mult,
            detail: `${wins} gains consécutifs (grâce ${winGrace}) -> ×${mult.toFixed(2)}`,
        };
    }

    return { multiplier: 1, detail: "Série dans la zone neutre -> ×1.00" };
}

function computeRawSizing(
    config: RiskConfig,
    rules: EffectiveTargetRules,
    effectiveBalanceUsdc: number,
    whaleTradeUsdc: number,
    streaks?: { consecutiveWins?: number; consecutiveLosses?: number }
): { raw: number; formulaLabel: string } {
    let baseAmount = 0;
    let baseLabel = "";

    if (rules.sizingMode === "FIXED_USDC") {
        baseAmount = rules.fixedTradeAmountUsdc;
        baseLabel = `Montant fixe $${rules.fixedTradeAmountUsdc.toFixed(2)}`;
    } else if (rules.sizingMode === "PROPORTIONAL_TO_WHALE") {
        const rate = rules.whaleProportionPercent / 100;
        baseAmount = Math.max(0, whaleTradeUsdc) * rate;
        baseLabel = `${rules.whaleProportionPercent.toFixed(1)}% de $${whaleTradeUsdc.toFixed(2)}`;
    } else if (rules.sizingMode === "ADAPTIVE") {
        const pct = computeAdaptivePercent(
            whaleTradeUsdc,
            rules.adaptiveMinPercent,
            rules.adaptiveMaxPercent,
            rules.adaptiveThresholdUsdc
        );
        baseAmount = Math.max(0, whaleTradeUsdc) * (pct / 100);
        baseLabel = `Adaptatif ${pct.toFixed(2)}% de $${whaleTradeUsdc.toFixed(2)}`;
    } else {
        baseAmount = Math.max(0, effectiveBalanceUsdc) * rules.balancePercentPerTrade;
        baseLabel = `${(rules.balancePercentPerTrade * 100).toFixed(1)}% de $${effectiveBalanceUsdc.toFixed(2)}`;
    }

    const tierMultiplier = resolveSizeTierMultiplier(whaleTradeUsdc, rules.sizeTiers);
    const dynamic = computeDynamicSizingMultiplier(config, streaks);
    const raw = baseAmount * rules.weightMultiplier * tierMultiplier * dynamic.multiplier;

    const modifiers: string[] = [`${rules.weightMultiplier.toFixed(2)}x`];
    if (tierMultiplier !== 1) modifiers.push(`palier ×${tierMultiplier.toFixed(2)}`);
    if (dynamic.multiplier !== 1) modifiers.push(`série ×${dynamic.multiplier.toFixed(2)}`);

    return {
        raw,
        formulaLabel: `${baseLabel} × ${modifiers.join(" × ")} = $${raw.toFixed(2)}`,
    };
}

/**
 * Pipeline unifié d'évaluation et de calcul de taille d'un ordre BUY.
 * Utilisé à la fois par ReplicateTradeUseCase (exécution réelle) et par le Simulateur UI.
 */
export function simulateOrderDecision(
    input: OrderSizingSimulationInput
): OrderSizingSimulationResult {
    const { config } = input;
    const rules = resolveEffectiveTargetRules(config, input.target);
    const steps: OrderSimulationStep[] = [];
    const pushStep = (
        title: string,
        detail: string,
        status: OrderSimulationStep["status"]
    ): void => {
        steps.push({ label: `${steps.length + 1}. ${title}`, detail, status });
    };
    const effectiveBalance = Math.max(0, Number(input.effectiveBalanceUsdc || 0));
    const minReserve = Math.max(0, Number(config.minCashReserveUsdc ?? 5.0));
    const currentMarketExposure = Math.max(0, Number(input.currentMarketExposureUsdc ?? 0));
    const currentTargetExposure = Math.max(0, Number(input.currentTargetExposureUsdc ?? 0));
    const openPositionsCount = Math.max(0, Number(input.openPositionsCount ?? 0));
    const hasExistingMarket = Boolean(input.hasExistingPositionOnMarket);
    const dailyLossLimit = Math.max(0, Number(config.maxDailyLossUsdc ?? 0));
    const dailyRealizedPnl = Number(input.dailyRealizedPnlUsdc ?? 0);

    // 1. Bot actif & garde-fous globaux
    if (!config.isBotRunning) {
        const reason = "BOT_EN_PAUSE (La copie automatique est actuellement mise en pause)";
        pushStep("État du bot", reason, "reject");
        return rejectSimulation(rules, steps, "BOT_EN_PAUSE", reason);
    }

    if (dailyLossLimit > 0 && dailyRealizedPnl <= -dailyLossLimit) {
        const reason = `PERTE_MAX_JOURNALIERE_ATTEINTE (PnL du jour: ${dailyRealizedPnl.toFixed(2)} USDC <= -${dailyLossLimit.toFixed(2)} USDC)`;
        pushStep("Perte max du jour", reason, "reject");
        return rejectSimulation(rules, steps, "PERTE_MAX_JOURNALIERE_ATTEINTE", reason);
    }

    if (
        config.maxOpenPositions > 0 &&
        !hasExistingMarket &&
        openPositionsCount >= config.maxOpenPositions
    ) {
        const reason = `MAX_POSITIONS_OUVERTES_ATTEINT (${openPositionsCount} / ${config.maxOpenPositions} positions max)`;
        pushStep("Positions max", reason, "reject");
        return rejectSimulation(rules, steps, "MAX_POSITIONS_OUVERTES_ATTEINT", reason);
    }

    if (rules.allowMarketAccumulation === false && hasExistingMarket) {
        const reason =
            "ACCUMULATION_MARCHE_DESACTIVEE (Une position est déjà ouverte sur ce marché)";
        pushStep("Accumulation marché", reason, "reject");
        return rejectSimulation(rules, steps, "ACCUMULATION_MARCHE_DESACTIVEE", reason);
    }

    // 2. Filtre taille min de la baleine & cooldown
    if (rules.minWhaleTradeUsdc > 0 && input.whaleTradeUsdc < rules.minWhaleTradeUsdc) {
        const reason = `TRADE_BALEINE_TROP_PETIT (Mise baleine: ${input.whaleTradeUsdc.toFixed(2)} USDC < Min: ${rules.minWhaleTradeUsdc.toFixed(2)} USDC)`;
        pushStep("Filtre mise baleine", reason, "reject");
        return rejectSimulation(rules, steps, "TRADE_BALEINE_TROP_PETIT", reason);
    }

    const cooldownSeconds = Math.max(0, rules.buyCooldownSeconds);
    if (
        cooldownSeconds > 0 &&
        input.secondsSinceLastMarketBuy !== undefined &&
        input.secondsSinceLastMarketBuy !== null &&
        input.secondsSinceLastMarketBuy < cooldownSeconds
    ) {
        const reason = `COOLDOWN_ANTI_RAFALE (Achat déjà répliqué sur ce marché il y a ${Math.round(input.secondsSinceLastMarketBuy)}s < ${cooldownSeconds}s)`;
        pushStep("Cooldown marché", reason, "reject");
        return rejectSimulation(rules, steps, "COOLDOWN_ANTI_RAFALE", reason);
    }

    // 3. Cotes min / max
    if (rules.isPriceRangeInvalid) {
        const reason = `BORNES_COTES_INVALIDES (Min ${rules.minPrice.toFixed(2)} >= Max ${rules.maxPrice.toFixed(2)})`;
        pushStep("Plage de cotes", reason, "reject");
        return rejectSimulation(rules, steps, "BORNES_COTES_INVALIDES", reason);
    }

    if (input.marketPrice < rules.minPrice) {
        const reason = `COTE_TROP_FAIBLE (Cote: ${input.marketPrice.toFixed(3)} < Min: ${rules.minPrice.toFixed(3)})`;
        pushStep("Plage de cotes", reason, "reject");
        return rejectSimulation(rules, steps, "COTE_TROP_FAIBLE", reason);
    }

    if (input.marketPrice > rules.maxPrice) {
        const reason = `COTE_TROP_ELEVEE (Cote: ${input.marketPrice.toFixed(3)} > Max: ${rules.maxPrice.toFixed(3)})`;
        pushStep("Plage de cotes", reason, "reject");
        return rejectSimulation(rules, steps, "COTE_TROP_ELEVEE", reason);
    }

    pushStep(
        "Filtres préalables",
        `Cote ${input.marketPrice.toFixed(2)} OK (${rules.minPrice.toFixed(2)}–${rules.maxPrice.toFixed(2)}), mise baleine $${input.whaleTradeUsdc.toFixed(2)} OK`,
        "pass"
    );

    // 4. Budget disponible & réserve
    if (effectiveBalance <= minReserve) {
        const reason = `SOLDE_INSUFFISANT (Cash utilisable: ${effectiveBalance.toFixed(2)} USDC <= Réserve min: ${minReserve.toFixed(2)} USDC)`;
        pushStep("Budget & réserve", reason, "reject");
        return rejectSimulation(rules, steps, "SOLDE_INSUFFISANT", reason);
    }
    pushStep(
        "Budget utilisable",
        `$${effectiveBalance.toFixed(2)} disponibles (réserve min $${minReserve.toFixed(2)})`,
        "pass"
    );

    // 5. Expositions restantes marché & baleine
    const maxMarketExp = Math.max(0, Number(config.maxExposurePerMarketUsdc ?? 150.0));
    if (maxMarketExp > 0 && currentMarketExposure >= maxMarketExp) {
        const reason = `EXPOSITION_MAX_MARCHE_ATTEINTE (Déjà investi: ${currentMarketExposure.toFixed(2)} USDC >= Plafond: ${maxMarketExp.toFixed(2)} USDC)`;
        pushStep("Plafond marché", reason, "reject");
        return rejectSimulation(rules, steps, "EXPOSITION_MAX_MARCHE_ATTEINTE", reason);
    }

    const maxTargetExp = Math.max(0, rules.maxExposurePerTargetUsdc);
    if (maxTargetExp > 0 && currentTargetExposure >= maxTargetExp) {
        const reason = `EXPOSITION_MAX_BALEINE_ATTEINTE (Déjà alloué: ${currentTargetExposure.toFixed(2)} USDC >= Plafond: ${maxTargetExp.toFixed(2)} USDC)`;
        pushStep("Plafond baleine", reason, "reject");
        return rejectSimulation(rules, steps, "EXPOSITION_MAX_BALEINE_ATTEINTE", reason);
    }

    // 6. Calcul brut & règle plancher minimum
    const { raw, formulaLabel } = computeRawSizing(
        config,
        rules,
        effectiveBalance,
        input.whaleTradeUsdc,
        {
            consecutiveWins: input.consecutiveWins,
            consecutiveLosses: input.consecutiveLosses,
        }
    );
    pushStep("Calcul brut", formulaLabel, "pass");

    const minTradeSize = Math.max(0, rules.minTradeSizeUsdc);
    const minBehavior: MinTradeBehavior = rules.minTradeBehavior;
    let afterMinFloor = raw;
    let limitingFactor: OrderLimitingFactor = "NONE";

    if (minTradeSize > 0 && raw < minTradeSize) {
        if (minBehavior === "SKIP") {
            const reason = `TAILLE_SOUS_MINIMUM (Calculé: ${raw.toFixed(2)} USDC < Plancher: ${minTradeSize.toFixed(2)} USDC — mode Ignorer)`;
            pushStep("Plancher minimum", reason, "reject");
            return rejectSimulation(rules, steps, "TAILLE_SOUS_MINIMUM", reason, raw, raw);
        }
        if (effectiveBalance >= minTradeSize) {
            afterMinFloor = minTradeSize;
            limitingFactor = "MIN_FLOOR";
            pushStep(
                "Plancher minimum",
                `Calcul ($${raw.toFixed(2)}) remonté au plancher de $${minTradeSize.toFixed(2)}`,
                "cap"
            );
        }
    }

    // 7. Application des plafonds stricts
    let capped = afterMinFloor;
    const globalMaxCap = Math.max(0, Number(config.maxCapPerTradeUsdc ?? 50.0));
    const targetOnlyCap =
        input.target?.maxUsdcPerTrade && input.target.maxUsdcPerTrade > 0
            ? input.target.maxUsdcPerTrade
            : undefined;

    if (targetOnlyCap !== undefined && targetOnlyCap < capped && targetOnlyCap <= globalMaxCap) {
        capped = targetOnlyCap;
        limitingFactor = "TARGET_CAP";
    }
    if (globalMaxCap > 0 && globalMaxCap < capped) {
        capped = globalMaxCap;
        limitingFactor = "GLOBAL_CAP";
    }
    if (maxMarketExp > 0) {
        const remainingMarket = Math.max(0, maxMarketExp - currentMarketExposure);
        if (remainingMarket < capped) {
            capped = remainingMarket;
            limitingFactor = "MARKET_EXPOSURE";
        }
    }
    if (maxTargetExp > 0) {
        const remainingTarget = Math.max(0, maxTargetExp - currentTargetExposure);
        if (remainingTarget < capped) {
            capped = remainingTarget;
            limitingFactor = "TARGET_EXPOSURE";
        }
    }
    if (effectiveBalance < capped) {
        capped = effectiveBalance;
        limitingFactor = "AVAILABLE_CASH";
    }

    const finalOrderUsdc = Math.floor(capped * 100) / 100;
    if (finalOrderUsdc < 1.0) {
        let code = "TAILLE_SOUS_MINIMUM";
        let reason = `TAILLE_SOUS_MINIMUM (Taille calculée ${finalOrderUsdc.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;

        if (limitingFactor === "TARGET_EXPOSURE") {
            code = "EXPOSITION_MAX_BALEINE_ATTEINTE";
            reason = `EXPOSITION_MAX_BALEINE_ATTEINTE (Déjà alloué: ${currentTargetExposure.toFixed(2)} USDC / Plafond: ${maxTargetExp.toFixed(2)} USDC, restant: ${finalOrderUsdc.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        } else if (limitingFactor === "MARKET_EXPOSURE") {
            code = "EXPOSITION_MAX_MARCHE_ATTEINTE";
            reason = `EXPOSITION_MAX_MARCHE_ATTEINTE (Déjà investi: ${currentMarketExposure.toFixed(2)} USDC / Plafond: ${maxMarketExp.toFixed(2)} USDC, restant: ${finalOrderUsdc.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        } else if (limitingFactor === "TARGET_CAP") {
            code = "TAILLE_SOUS_MINIMUM";
            reason = `TAILLE_SOUS_MINIMUM (Plafond baleine ${(targetOnlyCap ?? finalOrderUsdc).toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        } else if (limitingFactor === "GLOBAL_CAP") {
            code = "TAILLE_SOUS_MINIMUM";
            reason = `TAILLE_SOUS_MINIMUM (Plafond global ${globalMaxCap.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        } else if (limitingFactor === "AVAILABLE_CASH") {
            code = "SOLDE_INSUFFISANT";
            reason = `SOLDE_INSUFFISANT (Cash disponible: ${effectiveBalance.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        }

        pushStep("Plafonds & minimum Polymarket", reason, "reject");
        return rejectSimulation(rules, steps, code, reason, raw, afterMinFloor);
    }

    if (limitingFactor !== "NONE" && limitingFactor !== "MIN_FLOOR") {
        pushStep(
            "Plafond appliqué",
            `Ajusté à $${finalOrderUsdc.toFixed(2)} (${limitingFactor})`,
            "cap"
        );
    } else {
        pushStep("Plafonds", `Aucun plafond atteint -> $${finalOrderUsdc.toFixed(2)}`, "pass");
    }

    const estimatedShares =
        input.marketPrice > 0 ? Math.floor((finalOrderUsdc / input.marketPrice) * 100) / 100 : 0;

    return {
        accepted: true,
        rawComputedUsdc: roundUsdc(raw),
        afterMinFloorUsdc: roundUsdc(afterMinFloor),
        finalOrderUsdc,
        estimatedShares,
        limitingFactor,
        effectiveRules: rules,
        steps,
    };
}

/**
 * Détecte les réglages contradictoires ou risqués avant la sauvegarde.
 */
export function validateRiskConfigCoherence(
    config: RiskConfig,
    context?: { availableCashUsdc?: number; initialCapitalUsdc?: number }
): ConfigCoherenceIssue[] {
    const issues: ConfigCoherenceIssue[] = [];

    if (config.minPrice >= config.maxPrice) {
        issues.push({
            level: "error",
            code: "INVALID_PRICE_RANGE",
            message: `La cote minimale ($${config.minPrice.toFixed(2)}) doit être strictement inférieure à la cote maximale ($${config.maxPrice.toFixed(2)}).`,
            fields: ["minPrice", "maxPrice"],
        });
    }

    if (config.maxCapPerTradeUsdc < 1.0) {
        issues.push({
            level: "error",
            code: "CAP_BELOW_POLYMARKET_MIN",
            message:
                "Le plafond max par ordre doit être d'au moins $1.00 (minimum exigé par Polymarket).",
            fields: ["maxCapPerTradeUsdc"],
        });
    }

    if (config.minTradeSizeUsdc > 0 && config.minTradeSizeUsdc < 1.0) {
        issues.push({
            level: "warning",
            code: "MIN_SIZE_BELOW_POLYMARKET_MIN",
            message:
                "Polymarket rejette les ordres inférieurs à $1.00. Réglez l'ordre minimum à $0 (désactivé) ou >= $1.00.",
            fields: ["minTradeSizeUsdc"],
        });
    }

    if (config.minTradeSizeUsdc > config.maxCapPerTradeUsdc) {
        issues.push({
            level: "warning",
            code: "MIN_EXCEEDS_MAX_CAP",
            message: `Votre ordre minimum ($${config.minTradeSizeUsdc.toFixed(2)}) dépasse votre max par ordre ($${config.maxCapPerTradeUsdc.toFixed(2)}) : le max par ordre plafonnera toujours l'opération.`,
            fields: ["minTradeSizeUsdc", "maxCapPerTradeUsdc"],
        });
    }

    if (
        config.sizingMode === "FIXED_USDC" &&
        config.fixedTradeAmountUsdc > config.maxCapPerTradeUsdc
    ) {
        issues.push({
            level: "warning",
            code: "FIXED_EXCEEDS_MAX_CAP",
            message: `Votre montant fixe ($${config.fixedTradeAmountUsdc.toFixed(2)}) dépasse le max par ordre ($${config.maxCapPerTradeUsdc.toFixed(2)}) : chaque ordre sera réduit à $${config.maxCapPerTradeUsdc.toFixed(2)}.`,
            fields: ["fixedTradeAmountUsdc", "maxCapPerTradeUsdc"],
        });
    }

    if (
        config.maxExposurePerMarketUsdc > 0 &&
        config.maxCapPerTradeUsdc > config.maxExposurePerMarketUsdc
    ) {
        issues.push({
            level: "warning",
            code: "CAP_EXCEEDS_MARKET_EXPOSURE",
            message: `Le max par ordre ($${config.maxCapPerTradeUsdc.toFixed(2)}) est supérieur au max par marché ($${config.maxExposurePerMarketUsdc.toFixed(2)}) : un seul ordre sera réduit à $${config.maxExposurePerMarketUsdc.toFixed(2)}.`,
            fields: ["maxCapPerTradeUsdc", "maxExposurePerMarketUsdc"],
        });
    }

    if (
        config.maxExposurePerMarketUsdc > 0 &&
        config.maxExposurePerTargetUsdc > 0 &&
        config.maxExposurePerMarketUsdc > config.maxExposurePerTargetUsdc
    ) {
        issues.push({
            level: "warning",
            code: "MARKET_EXCEEDS_TARGET_EXPOSURE",
            message: `Le max par marché ($${config.maxExposurePerMarketUsdc.toFixed(2)}) dépasse le max par baleine ($${config.maxExposurePerTargetUsdc.toFixed(2)}).`,
            fields: ["maxExposurePerMarketUsdc", "maxExposurePerTargetUsdc"],
        });
    }

    if (
        config.maxAllocatedCapitalUsdc > 0 &&
        config.maxAllocatedCapitalUsdc <= config.minCashReserveUsdc
    ) {
        issues.push({
            level: "warning",
            code: "ALLOCATED_BELOW_RESERVE",
            message: `Votre capital alloué ($${config.maxAllocatedCapitalUsdc.toFixed(2)}) est inférieur ou égal à votre réserve cash minimum ($${config.minCashReserveUsdc.toFixed(2)}) : aucun nouvel achat ne pourra démarrer.`,
            fields: ["maxAllocatedCapitalUsdc", "minCashReserveUsdc"],
        });
    }

    if (
        context?.availableCashUsdc !== undefined &&
        context.availableCashUsdc > 0 &&
        config.minCashReserveUsdc >= context.availableCashUsdc
    ) {
        issues.push({
            level: "warning",
            code: "RESERVE_BLOCKS_CURRENT_CASH",
            message: `Votre réserve minimum ($${config.minCashReserveUsdc.toFixed(2)}) est supérieure ou égale au cash portefeuille actuel ($${context.availableCashUsdc.toFixed(2)}) : les nouveaux achats seront bloqués.`,
            fields: ["minCashReserveUsdc"],
        });
    }

    if (!config.autoRedeemEnabled && !config.dryRun) {
        issues.push({
            level: "warning",
            code: "AUTO_REDEEM_DISABLED_LIVE",
            message:
                "En mode Live, désactiver l'Auto-Redeem signifie que vos gains gagnants devront être réclamés manuellement sur Polymarket.",
            fields: ["autoRedeemEnabled"],
        });
    }

    if (config.adaptiveMinPercent > config.adaptiveMaxPercent) {
        issues.push({
            level: "error",
            code: "INVALID_ADAPTIVE_BOUNDS",
            message: `Le minimum adaptatif (${config.adaptiveMinPercent.toFixed(1)}%) ne peut pas dépasser le maximum (${config.adaptiveMaxPercent.toFixed(1)}%).`,
            fields: ["adaptiveMinPercent", "adaptiveMaxPercent"],
        });
    }

    if (hasOverlappingSizeTiers(config.sizeTiers)) {
        issues.push({
            level: "error",
            code: "OVERLAPPING_SIZE_TIERS",
            message: "Les paliers de sizing (sizeTiers) se chevauchent.",
            fields: ["sizeTiers"],
        });
    }

    return issues;
}

const CAPITAL_BALANCE_CODES = ["SOLDE_INSUFFISANT", "PERTE_MAX_JOURNALIERE_ATTEINTE"] as const;
const SLIPPAGE_CODES = [
    "SLIPPAGE_EXCESSIF",
    "SLIPPAGE_VENTE_EXCESSIF",
    "SLIPPAGE_EXCESSIF_NEGATIF",
    "SPREAD_EXCESSIF",
    "SPREAD_TROP_LARGE",
    "LIQUIDITE_INSUFFISANTE_SOUS_SLIPPAGE",
    "PRIX_CARNET_INDISPONIBLE",
] as const;
const RISK_LIMIT_CODES = [
    "EXPOSITION_MAX_MARCHE_ATTEINTE",
    "EXPOSITION_MAX_BALEINE_ATTEINTE",
    "MAX_POSITIONS_OUVERTES_ATTEINT",
    "ACCUMULATION_MARCHE_DESACTIVEE",
    "TAILLE_SOUS_MINIMUM",
    "TRADE_BALEINE_TROP_PETIT",
    "CLOB_REJECTION",
    "CLOB_ERROR",
    "HORIZON_TROP_LOINTAIN",
    "LIQUIDITE_CARNET_INSUFFISANTE",
    "CIRCUIT_BREAKER_BALEINE",
] as const;
const COOLDOWN_PRICE_CODES = [
    "COOLDOWN_ANTI_RAFALE",
    "COTE_TROP_FAIBLE",
    "COTE_TROP_ELEVEE",
    "BORNES_COTES_INVALIDES",
    "BOT_EN_PAUSE",
    "COMBO_PARLAY_NON_SUPPORTE",
    "CONDITION_ID_INVALIDE",
    "SIGNAL_TROP_ANCIEN",
] as const;

/**
 * Regroupe un motif brut de rejet en famille analytique pour les filtres du tableau de bord.
 */
export function classifyRejectionCategory(reason?: string | null): RejectionCategory {
    const normalized = (reason ?? "").trim().toUpperCase();
    if (!normalized) return "OTHER";
    if (CAPITAL_BALANCE_CODES.some((code) => normalized.includes(code))) {
        return "CAPITAL_BALANCE";
    }
    if (SLIPPAGE_CODES.some((code) => normalized.includes(code))) {
        return "SLIPPAGE";
    }
    if (RISK_LIMIT_CODES.some((code) => normalized.includes(code))) {
        return "RISK_LIMITS";
    }
    if (COOLDOWN_PRICE_CODES.some((code) => normalized.includes(code))) {
        return "COOLDOWN_PRICE";
    }
    return "OTHER";
}

export interface IntendedOrderEstimateInput {
    readonly config: RiskConfig;
    readonly target?: Partial<TargetTrader> | null;
    readonly effectiveBalanceUsdc: number;
    readonly referenceCapitalUsdc?: number;
    readonly whaleTradeUsdc: number;
    readonly intendedPrice: number;
}

export interface IntendedOrderEstimateResult {
    readonly intendedOrderUsdc: number;
    readonly intendedShares: number;
}

/**
 * Estime la mise théorique qu'aurait engagée le bot sans blocage (solde nul, risque, slippage, pause).
 * Utilisé pour mesurer fidèlement les gains manqués et pertes évitées sur les rejets.
 */
export function estimateIntendedOrderUsdc(
    input: IntendedOrderEstimateInput
): IntendedOrderEstimateResult {
    const { config } = input;
    const rules = resolveEffectiveTargetRules(config, input.target);
    const minReserve = Math.max(0, Number(config.minCashReserveUsdc ?? 5.0));
    const effectiveBalance = Math.max(0, Number(input.effectiveBalanceUsdc || 0));
    const fallbackRef =
        Number(config.maxAllocatedCapitalUsdc || 0) > 0
            ? Number(config.maxAllocatedCapitalUsdc)
            : Number(config.simulatedBalanceUsdc ?? 0);
    const referenceCapital =
        input.referenceCapitalUsdc !== undefined && input.referenceCapitalUsdc > 0
            ? Math.max(0, Number(input.referenceCapitalUsdc))
            : Math.max(0, fallbackRef);

    const sizingBalance =
        effectiveBalance > minReserve
            ? effectiveBalance
            : Math.max(effectiveBalance, referenceCapital);

    const { raw } = computeRawSizing(config, rules, sizingBalance, input.whaleTradeUsdc);
    const minTradeSize = Math.max(0, rules.minTradeSizeUsdc);
    let sized = raw;
    if (minTradeSize > 0 && sized < minTradeSize && rules.minTradeBehavior !== "SKIP") {
        sized = minTradeSize;
    }

    const globalMaxCap = Math.max(0, Number(config.maxCapPerTradeUsdc ?? 50.0));
    const targetOnlyCap =
        input.target?.maxUsdcPerTrade && input.target.maxUsdcPerTrade > 0
            ? input.target.maxUsdcPerTrade
            : undefined;

    if (targetOnlyCap !== undefined && targetOnlyCap < sized) {
        sized = targetOnlyCap;
    }
    if (globalMaxCap > 0 && globalMaxCap < sized) {
        sized = globalMaxCap;
    }

    const intendedOrderUsdc = Math.round(Math.max(0, sized) * 100) / 100;
    const safePrice =
        Number.isFinite(input.intendedPrice) && input.intendedPrice > 0 && input.intendedPrice < 1
            ? input.intendedPrice
            : 0.5;
    const intendedShares =
        intendedOrderUsdc > 0 ? Math.floor((intendedOrderUsdc / safePrice) * 100) / 100 : 0;

    return {
        intendedOrderUsdc,
        intendedShares,
    };
}
