import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini Client
let aiClient: any = null;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("WARNING: GEMINI_API_KEY is not configured or uses placeholder. Running in fallback simulation mode.");
    return null;
  }
  
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
  }
  return aiClient;
}

// 1. Diagnostics endpoint
app.post("/api/gemini/diagnostic", async (req, res) => {
  const { symptom, category, currentSelection } = req.body;
  
  if (!symptom) {
    return res.status(400).json({ error: "Symptom is required" });
  }

  const client = getGeminiClient();
  const prompt = `Analiza detalladamente este síntoma técnico para un cliente de INGESAM S.A.C.:
Categoría técnica: ${category || 'Área Técnica General'}
Síntoma/Falla detectada: "${symptom}"
Detalles adicionales de la selección: ${currentSelection ? JSON.stringify(currentSelection) : 'Ninguno'}

Por favor brinda un reporte estructurado en formato JSON con la siguiente información en español peruano profesional:
1. Explicación del riesgo latente de este fallo (por ejemplo, riesgos de incendios eléctricos, fatiga de bomba, daños críticos).
2. Posibles causas principales.
3. Recomendaciones y acciones de seguridad inmediatas que el cliente debe tomar para resguardar la seguridad del personal y los equipos.
4. Tipo de servicio especializado de INGESAM que se debe cotizar.

Nota: Formula el texto de manera que genere urgencia sin causar pánico, promoviendo de manera sincera la contratación técnica preventiva o correctiva por sobre remiendos caseros.`;

  if (!client) {
    // Elegant fallback simulation if API key is not set
    return res.json({
      fallback: true,
      text: JSON.stringify({
        riesgo: "Riesgos de sobrecarga severa, posibles cortocircuitos por fatiga de materiales o fallas de aislamiento.",
        causas: "Falta de mantenimiento preventivo, bornes aflojados por vibraciones mecánicas o dimensionamiento incorrecto del equipamiento.",
        recomendaciones: [
          "No intente restablecer llaves térmicas ni activar motores sin verificar el estado de las fases.",
          "Desenergice los equipos sospechosos si hay ruidos extraños o sobrecalentamiento visible.",
          "Agende una visita de termografía infrarroja y evaluación de pozo a tierra a la brevedad."
        ],
        servicioSugerido: "Servicio de Diagnóstico Preventivo de Termografía y Resistencia de Aislamiento INGESAM S.A.C."
      })
    });
  }

  try {
    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Eres un consultor de ingeniería y seguridad industrial experto para INGESAM S.A.C., una empresa peruana especializada en electricidad, electrónica y mecánica comercial/industrial bajo normas CNE, NFPA 70E y NFPA 72. Debes responder con lenguaje técnico pero fácil de comprender, estructurado como objeto JSON.",
        responseMimeType: "application/json"
      }
    });

    res.json({ success: true, text: response.text });
  } catch (error: any) {
    console.error("Gemini diagnostics error:", error);
    res.status(500).json({ 
      error: "Error processing diagnosis with AI",
      message: error.message,
      fallback: true,
      text: JSON.stringify({
        riesgo: "Riesgo de falla de tensión o desgaste por desajustes mecánicos e hidráulicos.",
        causas: "Vibraciones no balanceadas, sulfatación en tableros de control o falta de reactivación química del pozo a tierra.",
        recomendaciones: [
          "Evite maniobrar con herramientas no aisladas.",
          "Reserve una inspección técnica formal para medir ohmiaje y tensiones reales."
        ],
        servicioSugerido: "Servicio de Evaluación Técnica de Emergencia INGESAM S.A.C."
      })
    });
  }
});

// 2. Chat Advisory Assistant endpoint
app.post("/api/gemini/chat", async (req, res) => {
  const { messages } = req.body; // Array of { role: 'user'|'model', text: string }

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required" });
  }

  const client = getGeminiClient();
  
  if (!client) {
    // Simulation fallback responses
    const lastUserMessage = messages[messages.length - 1]?.text || "";
    return res.json({
      fallback: true,
      text: `¡Hola! Soy el Asistente Experto de INGESAM S.A.C. (Modo Demostración). En respuesta a tu consulta sobre "${lastUserMessage}", te recomiendo que no arriesgues la operatividad de tu negocio. Una falla no resuelta a tiempo puede causar cuantiosas pérdidas comerciales.

Estaremos encantados de enviar un especialista para evaluar tus Tableros Eléctricos, Pozos a Tierra, Cámaras CCTV o Sistemas de Bombeo de manera presencial. Por favor, indícanos tus datos de contacto o inicia nuestro formulario de diagnóstico interactivo para asignarte una cotización personalizada.`
    });
  }

  try {
    // Limit to last 12 messages for performance & token efficiency
    const chatHistory = messages.slice(-12).map(msg => ({
      role: msg.role === "assistant" ? "model" as const : "user" as const,
      parts: [{ text: msg.text }]
    }));

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: chatHistory,
      config: {
        systemInstruction: "Eres un asesor técnico especializado súper servicial en INGESAM SERVICIOS GENERALES S.A.C. Orientas a empresas, industrias, comercios y condominios en todo el Perú (especialmente Lima) sobre mantenimiento de pozos a tierra, tableros eléctricos, cortocircuitos, variadores de frecuencia, sistemas domésticos e industriales, videovigilancia CCTV y problemas con electrobombas y pozos elevados. Siempre sé cortés, demuestra alta experiencia técnica utilizando normas peruanas (CNE) y promueve que contraten la inspección profesional de INGESAM S.A.C. indicándoles que la prevención ahorra dinero."
      }
    });

    res.json({ success: true, text: response.text });
  } catch (error: any) {
    console.error("Gemini chat error:", error);
    res.status(500).json({ error: "Error en la consulta de inteligencia artificial" });
  }
});

// Start server
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`INGESAM server running on http://0.0.0.0:${PORT} under NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer();
