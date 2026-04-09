import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import multer from "multer";
import sharp from "sharp";
import fs from "fs";
import cors from "cors";

import { GoogleGenAI } from "@google/genai";

const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Multer setup for image uploads
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadDir = "uploads";
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir);
      }
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      cb(null, Date.now() + "-" + file.originalname);
    },
  });

  const upload = multer({ storage });

  // API Route for image upload and optimization
  app.post("/api/upload", upload.single("image"), async (req: any, res: any) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      const inputPath = req.file.path;
      const outputPath = `uploads/optimized-${req.file.filename}.webp`;

      // Optimize image with sharp
      await sharp(inputPath)
        .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(outputPath);

      const optimizedBuffer = fs.readFileSync(outputPath);
      const base64Image = optimizedBuffer.toString("base64");
      const dataUrl = `data:image/webp;base64,${base64Image}`;

      // Cleanup local files
      fs.unlinkSync(inputPath);
      fs.unlinkSync(outputPath);

      res.json({ url: dataUrl });
    } catch (error) {
      console.error("Optimization error:", error);
      res.status(500).json({ error: "Failed to optimize image" });
    }
  });

  app.post("/api/ocr", async (req: any, res: any) => {
    const { image } = req.body;
    if (!image) return res.status(400).json({ error: "No image provided" });

    try {
      const response = await genAI.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [
          {
            role: "user",
            parts: [
              { text: "이 이미지에 있는 손글씨나 텍스트를 추출해서 텍스트만 반환해줘. 다른 설명은 하지 마." },
              { inlineData: { data: image, mimeType: "image/jpeg" } }
            ]
          }
        ]
      });
      const text = response.text;
      res.json({ text });
    } catch (error) {
      console.error("OCR error:", error);
      res.status(500).json({ error: "Failed to perform OCR" });
    }
  });

  // Vite middleware for development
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
