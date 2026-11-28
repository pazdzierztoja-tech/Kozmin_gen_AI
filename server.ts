import "dotenv/config";
import express from "express";
import path from "path";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const PORT = 3000;
const HOST = "0.0.0.0";
const VALID_WEATHERS = ["rain", "sunny", "snow", "night", "cloudy"] as const;
type WeatherType = (typeof VALID_WEATHERS)[number];

interface WeatherDecision {
  weather: WeatherType;
  effectSummary: string;
  professorComment: string;
  reason: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw Object.assign(
      new Error("Brak klucza GEMINI_API_KEY po stronie serwera. Skonfiguruj go w panelu Settings > Secrets."),
      { status: 503 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post("/api/gemini/weather", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const {
        ects = 0,
        zone = "Patio ALK",
        elapsedSeconds = 0,
        previousWeather = "cloudy",
        trigger = "manual",
      } = req.body ?? {};

      const nowHour = new Date().getHours();
      const prompt = [
        `Kontekst rozgrywki na kampusie Akademii Leona Koźmińskiego (ALK, Warszawa):`,
        `- Aktualne punkty ECTS studenta: ${Number(ects) || 0} / 30`,
        `- Aktualna strefa kampusu: ${String(zone)}`,
        `- Czas trwania ucieczki: ${Math.round(Number(elapsedSeconds) || 0)} s`,
        `- Poprzednia pogoda: ${String(previousWeather)}`,
        `- Powód wywołania: ${String(trigger)}`,
        `- Godzina lokalna: ${nowHour}:00`,
        ``,
        `Wybierz jedną pogodę spośród: rain, sunny, snow, night, cloudy.`,
        trigger === "manual" || trigger === "milestone"
          ? `Aby rozgrywka była dynamiczna, preferuj inną pogodę niż "${String(previousWeather)}".`
          : `Dobierz pogodę, która najlepiej podkręci klimat sesji na kampusie ALK.`,
      ].join("\n");

      let response;
      const maxAttempts = 3;
      let lastErr: unknown;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: prompt,
            config: {
              systemInstruction: [
                "Jesteś reżyserem pogody i atmosfery w grze 2D 'Kozminski Escape' osadzonej na kampusie Akademii Leona Koźmińskiego w Warszawie.",
                "Zwracasz wyłącznie obiekt JSON zgodny ze schematem.",
                "Dozwolone wartości pola weather: 'rain' (Deszcz), 'sunny' (Słońce), 'snow' (Śnieg), 'night' (Noc), 'cloudy' (Zachmurzenie).",
                "Pola tekstowe pisz po polsku, zwięźle i z humorem akademickim (ECTS, Patio ALK, Budynek D, Biblioteka, sesja).",
                "effectSummary: maksymalnie 6 słów opisujących efekt aury.",
                "professorComment: jedno krótkie zdanie wypowiedzi surowego Egzaminatora ujęte w polskie cudzysłowy „...”.",
                "reason: jedno krótkie zdanie uzasadniające decyzję Gemini.",
              ].join(" "),
              responseMimeType: "application/json",
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  weather: {
                    type: Type.STRING,
                    enum: [...VALID_WEATHERS],
                    description: "Chosen campus weather state.",
                  },
                  effectSummary: {
                    type: Type.STRING,
                    description: "Short Polish label of the active weather effect (max 6 words).",
                  },
                  professorComment: {
                    type: Type.STRING,
                    description: "Short in-character Polish quote from the professor reacting to the weather.",
                  },
                  reason: {
                    type: Type.STRING,
                    description: "Short 1-sentence Polish rationale for choosing this weather.",
                  },
                },
                required: ["weather", "effectSummary", "professorComment", "reason"],
              },
            },
          });
          lastErr = undefined;
          break;
        } catch (err: unknown) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          const isTransient = status === 503 || status === 500;
          if (!isTransient || attempt === maxAttempts) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        }
      }

      if (!response) {
        throw lastErr ?? new Error("Brak odpowiedzi z Gemini API.");
      }

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini zwróciło pustą odpowiedź." });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<WeatherDecision>;
      const weather = VALID_WEATHERS.includes(parsed.weather as WeatherType)
        ? (parsed.weather as WeatherType)
        : null;

      if (!weather) {
        res.status(502).json({ error: "Gemini zwróciło nieprawidłowy typ pogody." });
        return;
      }

      res.json({
        weather,
        effectSummary: String(parsed.effectSummary || "").trim(),
        professorComment: String(parsed.professorComment || "").trim(),
        reason: String(parsed.reason || "").trim(),
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === "number" && errorObj.status >= 400 ? errorObj.status : 500;
      let message = errorObj?.message || "Nie udało się pobrać decyzji pogodowej z Gemini API.";
      try {
        const nested = JSON.parse(message) as { error?: { message?: string } };
        if (nested?.error?.message) {
          message = nested.error.message;
        }
      } catch {
        // Keep plain text message as-is
      }
      if (status === 401 || status === 403) {
        message = `${message} (Sprawdź klucz GEMINI_API_KEY w Settings > Secrets lub w lokalnym .env.)`;
      }
      console.error("[Gemini Weather API Error]", status, message);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Kozminski Escape server running on http://${HOST}:${PORT}`);
  });
}

startServer();
