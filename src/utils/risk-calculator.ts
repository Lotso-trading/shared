import { DEFAULT_TARGET_NOTIFICATION_CONFIG } from "../schemas/target.schema.ts";
import type { MinTradeBehavior, RiskConfig, SellExitStrategy, SizingMode } from "../types/risk.ts";
import type { TargetNotificationConfig, TargetTrader } from "../types/target.ts";
import type { RejectionCategory } from "../types/trade.ts";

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

function computeRawSizing(
    rules: EffectiveTargetRules,
    effectiveBalanceUsdc: number,
    whaleTradeUsdc: number
): { raw: number; formulaLabel: string } {
    if (rules.sizingMode === "FIXED_USDC") {
        const raw = rules.fixedTradeAmountUsdc * rules.weightMultiplier;
        return {
            raw,
            formulaLabel: `Montant fixe $${rules.fixedTradeAmountUsdc.toFixed(2)} × ${rules.weightMultiplier.toFixed(2)}x = $${raw.toFixed(2)}`,
        };
    }

    if (rules.sizingMode === "PROPORTIONAL_TO_WHALE") {
        const rate = rules.whaleProportionPercent / 100;
        const raw = Math.max(0, whaleTradeUsdc) * rate * rules.weightMultiplier;
        return {
            raw,
            formulaLabel: `${rules.whaleProportionPercent.toFixed(1)}% de $${whaleTradeUsdc.toFixed(2)} × ${rules.weightMultiplier.toFixed(2)}x = $${raw.toFixed(2)}`,
        };
    }

    const raw =
        Math.max(0, effectiveBalanceUsdc) * rules.balancePercentPerTrade * rules.weightMultiplier;
    return {
        raw,
        formulaLabel: `${(rules.balancePercentPerTrade * 100).toFixed(1)}% de $${effectiveBalanceUsdc.toFixed(2)} × ${rules.weightMultiplier.toFixed(2)}x = $${raw.toFixed(2)}`,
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
        steps.push({ label: "1. État du bot", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "BOT_EN_PAUSE", reason);
    }

    if (dailyLossLimit > 0 && dailyRealizedPnl <= -dailyLossLimit) {
        const reason = `PERTE_MAX_JOURNALIERE_ATTEINTE (PnL du jour: ${dailyRealizedPnl.toFixed(2)} USDC <= -${dailyLossLimit.toFixed(2)} USDC)`;
        steps.push({ label: "1. Perte max du jour", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "PERTE_MAX_JOURNALIERE_ATTEINTE", reason);
    }

    if (
        config.maxOpenPositions > 0 &&
        !hasExistingMarket &&
        openPositionsCount >= config.maxOpenPositions
    ) {
        const reason = `MAX_POSITIONS_OUVERTES_ATTEINT (${openPositionsCount} / ${config.maxOpenPositions} positions max)`;
        steps.push({ label: "1. Positions max", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "MAX_POSITIONS_OUVERTES_ATTEINT", reason);
    }

    if (rules.allowMarketAccumulation === false && hasExistingMarket) {
        const reason =
            "ACCUMULATION_MARCHE_DESACTIVEE (Une position est déjà ouverte sur ce marché)";
        steps.push({ label: "1. Accumulation marché", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "ACCUMULATION_MARCHE_DESACTIVEE", reason);
    }

    // 2. Filtre taille min de la baleine & cooldown
    if (rules.minWhaleTradeUsdc > 0 && input.whaleTradeUsdc < rules.minWhaleTradeUsdc) {
        const reason = `TRADE_BALEINE_TROP_PETIT (Mise baleine: ${input.whaleTradeUsdc.toFixed(2)} USDC < Min: ${rules.minWhaleTradeUsdc.toFixed(2)} USDC)`;
        steps.push({ label: "2. Filtre mise baleine", detail: reason, status: "reject" });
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
        steps.push({ label: "2. Cooldown marché", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "COOLDOWN_ANTI_RAFALE", reason);
    }

    // 3. Cotes min / max
    if (rules.isPriceRangeInvalid) {
        const reason = `BORNES_COTES_INVALIDES (Min ${rules.minPrice.toFixed(2)} >= Max ${rules.maxPrice.toFixed(2)})`;
        steps.push({ label: "3. Plage de cotes", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "BORNES_COTES_INVALIDES", reason);
    }

    if (input.marketPrice < rules.minPrice) {
        const reason = `COTE_TROP_FAIBLE (Cote: ${input.marketPrice.toFixed(3)} < Min: ${rules.minPrice.toFixed(3)})`;
        steps.push({ label: "3. Plage de cotes", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "COTE_TROP_FAIBLE", reason);
    }

    if (input.marketPrice > rules.maxPrice) {
        const reason = `COTE_TROP_ELEVEE (Cote: ${input.marketPrice.toFixed(3)} > Max: ${rules.maxPrice.toFixed(3)})`;
        steps.push({ label: "3. Plage de cotes", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "COTE_TROP_ELEVEE", reason);
    }

    steps.push({
        label: "1. Filtres préalables",
        detail: `Cote ${input.marketPrice.toFixed(2)} OK (${rules.minPrice.toFixed(2)}–${rules.maxPrice.toFixed(2)}), mise baleine $${input.whaleTradeUsdc.toFixed(2)} OK`,
        status: "pass",
    });

    // 4. Budget disponible & réserve
    if (effectiveBalance <= minReserve) {
        const reason = `SOLDE_INSUFFISANT (Cash utilisable: ${effectiveBalance.toFixed(2)} USDC <= Réserve min: ${minReserve.toFixed(2)} USDC)`;
        steps.push({ label: "2. Budget & réserve", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "SOLDE_INSUFFISANT", reason);
    }
    steps.push({
        label: "2. Budget utilisable",
        detail: `$${effectiveBalance.toFixed(2)} disponibles (réserve min $${minReserve.toFixed(2)})`,
        status: "pass",
    });

    // 5. Expositions restantes marché & baleine
    const maxMarketExp = Math.max(0, Number(config.maxExposurePerMarketUsdc ?? 150.0));
    if (maxMarketExp > 0 && currentMarketExposure >= maxMarketExp) {
        const reason = `EXPOSITION_MAX_MARCHE_ATTEINTE (Déjà investi: ${currentMarketExposure.toFixed(2)} USDC >= Plafond: ${maxMarketExp.toFixed(2)} USDC)`;
        steps.push({ label: "3. Plafond marché", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "EXPOSITION_MAX_MARCHE_ATTEINTE", reason);
    }

    const maxTargetExp = Math.max(0, rules.maxExposurePerTargetUsdc);
    if (maxTargetExp > 0 && currentTargetExposure >= maxTargetExp) {
        const reason = `EXPOSITION_MAX_BALEINE_ATTEINTE (Déjà alloué: ${currentTargetExposure.toFixed(2)} USDC >= Plafond: ${maxTargetExp.toFixed(2)} USDC)`;
        steps.push({ label: "3. Plafond baleine", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "EXPOSITION_MAX_BALEINE_ATTEINTE", reason);
    }

    // 6. Calcul brut & règle plancher minimum
    const { raw, formulaLabel } = computeRawSizing(rules, effectiveBalance, input.whaleTradeUsdc);
    steps.push({
        label: "3. Calcul brut",
        detail: formulaLabel,
        status: "pass",
    });

    const minTradeSize = Math.max(0, rules.minTradeSizeUsdc);
    const minBehavior: MinTradeBehavior = rules.minTradeBehavior;
    let afterMinFloor = raw;
    let limitingFactor: OrderLimitingFactor = "NONE";

    if (minTradeSize > 0 && raw < minTradeSize) {
        if (minBehavior === "SKIP") {
            const reason = `TAILLE_SOUS_MINIMUM (Calculé: ${raw.toFixed(2)} USDC < Plancher: ${minTradeSize.toFixed(2)} USDC — mode Ignorer)`;
            steps.push({ label: "4. Plancher minimum", detail: reason, status: "reject" });
            return rejectSimulation(rules, steps, "TAILLE_SOUS_MINIMUM", reason, raw, raw);
        }
        if (effectiveBalance >= minTradeSize) {
            afterMinFloor = minTradeSize;
            limitingFactor = "MIN_FLOOR";
            steps.push({
                label: "4. Plancher minimum",
                detail: `Calcul ($${raw.toFixed(2)}) remonté au plancher de $${minTradeSize.toFixed(2)}`,
                status: "cap",
            });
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
        const reason = `SOLDE_INSUFFISANT (Taille calculée ${finalOrderUsdc.toFixed(2)} USDC < 1.00 USDC minimum Polymarket)`;
        steps.push({ label: "5. Plafonds & minimum Polymarket", detail: reason, status: "reject" });
        return rejectSimulation(rules, steps, "SOLDE_INSUFFISANT", reason, raw, afterMinFloor);
    }

    if (limitingFactor !== "NONE" && limitingFactor !== "MIN_FLOOR") {
        steps.push({
            label: "5. Plafond appliqué",
            detail: `Ajusté à $${finalOrderUsdc.toFixed(2)} (${limitingFactor})`,
            status: "cap",
        });
    } else {
        steps.push({
            label: "5. Plafonds",
            detail: `Aucun plafond atteint -> $${finalOrderUsdc.toFixed(2)}`,
            status: "pass",
        });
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

    return issues;
}

const CAPITAL_BALANCE_CODES = ["SOLDE_INSUFFISANT", "PERTE_MAX_JOURNALIERE_ATTEINTE"] as const;
const SLIPPAGE_CODES = [
    "SLIPPAGE_EXCESSIF",
    "SLIPPAGE_VENTE_EXCESSIF",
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
] as const;
const COOLDOWN_PRICE_CODES = [
    "COOLDOWN_ANTI_RAFALE",
    "COTE_TROP_FAIBLE",
    "COTE_TROP_ELEVEE",
    "BORNES_COTES_INVALIDES",
    "BOT_EN_PAUSE",
    "COMBO_PARLAY_NON_SUPPORTE",
    "CONDITION_ID_INVALIDE",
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

    const { raw } = computeRawSizing(rules, sizingBalance, input.whaleTradeUsdc);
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
