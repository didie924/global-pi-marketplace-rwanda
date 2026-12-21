import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import healthRouter from "./health";
import marketplaceRouter from "./marketplace";

const router: IRouter = Router();

router.use(healthRouter);
router.use(marketplaceRouter);

router.post("/ai/chat", async (req, res) => {
  if (!getAuth(req).userId) return res.status(401).json({error:"Please sign in."});
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({error:"Gemini key unavailable."});
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message || message.length > 4000) return res.status(400).json({error:"Enter a message under 4000 characters."});
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
      method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({systemInstruction:{parts:[{text:"You are GPM Assistant for Global Pi Marketplace Rwanda. Help buyers and sellers in Kinyarwanda, English, Kiswahili and French. Be helpful and concise. Never claim payments or orders happened unless confirmed."}]},contents:[{role:"user",parts:[{text:message}]}],generationConfig:{maxOutputTokens:700}})
    });
    const d: any = await r.json();
    if (!r.ok) { console.error("Gemini error",d.error?.message); return res.status(502).json({error:"AI service unavailable. Try again."}); }
    const reply = d.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||"").join("") || "";
    return res.json({reply});
  } catch (e) { console.error("AI error",e); return res.status(502).json({error:"AI request failed."}); }
});

export default router;
