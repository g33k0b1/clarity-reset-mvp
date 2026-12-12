"use client";

import React, { useEffect, useState } from "react";

const FREE_LIMIT = 3;
const STORAGE_KEY = "clarityreset_mvp_state_v1";

interface StoredState {
  date: string;
  count: number;
  plan: "free" | "pro";
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ClarityResetPage() {
  const [rawInput, setRawInput] = useState(
    "14h30 : 3 relances clients, un slide à finir pour 16h et un collègue qui attend mon retour sur un brief."
  );
  const [energyLevel, setEnergyLevel] = useState<"low" | "medium">("low");
  const [timeWindowMin, setTimeWindowMin] = useState<number>(20);
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [dailyCount, setDailyCount] = useState<number>(0);

  const [resultText, setResultText] = useState<string>("");
  const [limitReached, setLimitReached] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const checkoutUrl =
    process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL ||
    "https://example.com/clarityreset-pro";
  const referralUrl =
    process.env.NEXT_PUBLIC_REFERRAL_URL ||
    "https://example.com/clarityreset-invite";

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      const today = getTodayKey();
      if (savedRaw) {
        const parsed: StoredState = JSON.parse(savedRaw);
        setPlan(parsed.plan === "pro" ? "pro" : "free");
        setDailyCount(parsed.date === today ? parsed.count || 0 : 0);
      }
    } catch {
      // Ignorer les erreurs de stockage local
    }
  }, []);

  function persistState(nextCount: number, nextPlan: "free" | "pro") {
    try {
      const payload: StoredState = {
        date: getTodayKey(),
        count: nextCount,
        plan: nextPlan,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignorer les erreurs de stockage local
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (plan === "free" && dailyCount >= FREE_LIMIT) {
      setLimitReached(true);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawInput,
          energyLevel,
          timeWindowMin,
          plan,
          dailyResetCount: dailyCount,
        }),
      });

      const data = await res.json();

      if (res.status === 429 || data.limitReached) {
        setLimitReached(true);
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors du reset.");
        return;
      }

      const updatedCount = dailyCount + 1;
      setDailyCount(updatedCount);
      setResultText(data.outputText || "");
      setLimitReached(false);
      persistState(updatedCount, plan);
    } catch {
      setErrorMsg("Erreur réseau pendant l'appel à ClarityReset.");
    } finally {
      setLoading(false);
    }
  }

  function toggleDemoPlan() {
    const nextPlan: "free" | "pro" = plan === "free" ? "pro" : "free";
    setPlan(nextPlan);
    setLimitReached(false);
    persistState(dailyCount, nextPlan);
  }

  const remainingFree = Math.max(0, FREE_LIMIT - dailyCount);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <header className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
              ClarityReset MVP
            </p>
            <h1 className="text-2xl font-bold mt-1">
              Filtre anti-brouillard mental en 30s
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              1 action claire maintenant, 1 option légère, le reste posé sans culpabilité.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDemoPlan}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            title="Basculer entre mode Gratuit (3/j) et Pro (illimité)"
          >
            Mode : {plan === "pro" ? "PRO (Illimité)" : `Gratuit (${remainingFree}/${FREE_LIMIT} restants)`}
          </button>
        </header>

        <form
          onSubmit={handleReset}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
        >
          <div>
            <label
              htmlFor="rawInput"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Ce qui te bloque ou tourne en boucle maintenant
            </label>
            <textarea
              id="rawInput"
              rows={3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Ex. 14h30 : 4 messages en attente, un livrable à avancer, tête lourde..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="energyLevel"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Énergie du moment
              </label>
              <select
                id="energyLevel"
                value={energyLevel}
                onChange={(e) =>
                  setEnergyLevel(e.target.value === "medium" ? "medium" : "low")
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              >
                <option value="low">Basse (ralentissement mental)</option>
                <option value="medium">Moyenne</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="timeWindow"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Temps disponible
              </label>
              <select
                id="timeWindow"
                value={timeWindowMin}
                onChange={(e) => setTimeWindowMin(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? "Reset en cours..." : "Lancer mon ClarityReset"}
          </button>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
            {errorMsg}
          </div>
        )}

        {limitReached && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-950/30 p-5 space-y-3">
            <p className="text-sm font-semibold text-amber-200">
              Quota gratuit du jour atteint (3/3 resets)
            </p>
            <p className="text-sm text-slate-300">
              Passe à <strong>ClarityReset Pro</strong> pour débloquer les resets illimités, les notes vocales et le bilan du soir.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                Activer ClarityReset Pro
              </a>
              <button
                type="button"
                onClick={toggleDemoPlan}
                className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
              >
                Simuler passage Pro (test local)
              </button>
            </div>
          </div>
        )}

        {resultText && (
          <section className="rounded-2xl border border-emerald-500/30 bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-emerald-400">
                Ta sortie ClarityReset
              </h2>
              <span className="text-xs text-slate-400">
                Reset #{dailyCount} aujourd&apos;hui
              </span>
            </div>
            <div className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
              {resultText}
            </div>
            <div className="pt-2 border-t border-slate-800 text-xs text-slate-400">
              Un collègue ou freelance qui bloque à 14h30 ?{" "}
              <a
                href={referralUrl}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 underline"
              >
                Partager l&apos;accès gratuit
              </a>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
