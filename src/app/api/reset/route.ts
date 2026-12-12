import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { CLARITY_RESET_SYSTEM_PROMPT, countWords } from "@/lib/clarityPrompt";

const FREE_DAILY_LIMIT = 3;

interface ResetRequestBody {
  rawInput?: string;
  energyLevel?: "low" | "medium";
  timeWindowMin?: number;
  plan?: "free" | "pro";
  dailyResetCount?: number;
}

export async function POST(req: NextRequest) {
  try {
    const body: ResetRequestBody = await req.json();
    const rawInput = (body.rawInput || "").trim();
    const energyLevel = body.energyLevel === "low" ? "low" : "medium";
    const timeWindowMin =
      typeof body.timeWindowMin === "number" && body.timeWindowMin > 0
        ? body.timeWindowMin
        : 20;
    const plan = body.plan === "pro" ? "pro" : "free";
    const dailyResetCount =
      typeof body.dailyResetCount === "number" && body.dailyResetCount >= 0
        ? body.dailyResetCount
        : 0;

    if (!rawInput) {
      return NextResponse.json(
        { error: "Décris brièvement ce qui te bloque en ce moment." },
        { status: 400 }
      );
    }

    if (plan === "free" && dailyResetCount >= FREE_DAILY_LIMIT) {
      return NextResponse.json(
        {
          limitReached: true,
          message:
            "Tu as utilisé tes 3 resets gratuits aujourd'hui. Passe à ClarityReset Pro pour des resets illimités, les notes vocales directes et le bilan du soir.",
          checkoutUrl:
            process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL ||
            "https://example.com/clarityreset-pro",
        },
        { status: 429 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Clé API manquante côté serveur (GEMINI_API_KEY)." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const userPrompt = `Situation utilisateur : "${rawInput}"
Niveau d'énergie : ${energyLevel === "low" ? "basse (ralentissement mental / fatigue)" : "moyenne"}
Fenêtre de temps disponible : ${timeWindowMin} minutes

Rappelle-toi : 120 mots maximum au total, zéro culpabilité, zéro usine à gaz, et respecte exactement les 3 puces obligatoires.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: CLARITY_RESET_SYSTEM_PROMPT,
        temperature: 0.4,
      },
    });

    const outputText = (response.text || "").trim();

    return NextResponse.json({
      limitReached: false,
      outputText,
      wordCount: countWords(outputText),
      nextResetCount: plan === "pro" ? dailyResetCount + 1 : dailyResetCount + 1,
    });
  } catch (err) {
    console.error("ClarityReset /api/reset error:", err);
    return NextResponse.json(
      { error: "Impossible de traiter le reset pour le moment." },
      { status: 500 }
    );
  }
}
