// index.ts
import "reflect-metadata";
import { config } from "dotenv";
config();

// Get server services
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

// Create server handler
const app = express();
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Define CORS whitelist
import { whiteset } from "@/utils/cors";
app.use(
  cors({
    origin: (origin, cb) =>
      !origin || whiteset.has(origin)
        ? cb(null, true)
        : cb(new Error(`${origin} not allowed by CORS`)),
    credentials: true,
  })
);

/** Start HTTP first (Cloud Run needs PORT) **/
const port = Number(process.env.PORT || 8080);

/** Swagger **/
const swaggerDefinition = {
  openapi: "3.1.0",
  info: {
    title: "Viszy API with Swagger",
    version: "1.0.0",
    description: "A sample API",
    contact: {
      name: "Viszy",
      url: "https://shopssmart.life/",
      email: "info@email.com",
    },
  },
  servers: [
    { url: `http://localhost:${port}` },
    { url: `https://viszy-api-799145221113.us-central1.run.app` },
    ...(process.env.PUBLIC_API_URL
      ? [{ url: process.env.PUBLIC_API_URL }]
      : []),
  ],
};

// Initialize swagger-jsdoc -> returns validated swagger spec in json format
const options = {
  definition: swaggerDefinition,
  apis: ["index.ts", "./routes/*.ts", "./database/entities/*.ts"],
};

// Create Swagger specification
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
const swaggerSpec = swaggerJsdoc(options);

// Sets up documentation route
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Get Postgres client
import { client } from "@/database/postgres";

// Initialize event processing system
import { eventProcessor } from "@/services/event-processor";

// Check the health of the database
app.get("/health", async (_req, res) => {
  try {
    const r = await client.query("select now()");
    res.json({ ok: true, now: r[0].now });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// Sets up these routes on a base '/' route
import routes from "./routes";
app.use("/", routes);

/**
 * Default response
 * @swagger
 * /:
 *   get:
 *     description: Returns the homepage
 *     responses:
 *       200:
 *         description: OK
 */
app.get("/", async (req, res) => {
  res.send("OK");
});

// (Optional) Whether or not to launch Next.js in dev mode.
const dev = process.env.NODE_ENV !== "production";

// If you later use secure cookies behind HTTPS, uncomment the next line:
// app.set('trust proxy', 1);
app.listen(port, async () => {
  const mode = dev ? "development" : process.env.NODE_ENV || "production";
  console.log(`HTTP server listening on ${port} (${mode})`);

  // Initialize event processing system
  try {
    await eventProcessor.initialize();
    eventProcessor.startProcessing(1000); // Process events every second
    console.log("[Server] Event processing system started");
  } catch (error) {
    console.error("[Server] Failed to start event processing system:", error);
  }
});

export { app };
