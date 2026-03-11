import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { connectDb } from "./config/db.config.js";
import { initializeSubscriber } from "./config/serviceBusSubscriber.js";
import callRoutes from "./routes/call.routes.js";
import signalrRoutes from "./routes/signalr.routes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4009;

app.use(cors({ origin: "*", methods: "*", allowedHeaders: "*" }));
app.use(express.json());

app.get("/health-check", (req, res) => {
  console.log("CHLAAAAAAA JII !!!!");

  const uptimeSeconds = process.uptime();
  const days = Math.floor(uptimeSeconds / (3600 * 24));
  const hours = Math.floor((uptimeSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((uptimeSeconds % 3600) / 60);
  const seconds = Math.floor(uptimeSeconds % 60);

  const healthcheck = {
    service: "Call Service (merged)",
    message: "Call server is Healthy ✅",
    branchName: "main",

    timestamp: new Date().toLocaleString(),

    uptime: `${days}d ${hours}h ${minutes}m ${seconds}s`,
  };

  try {
    res.send(healthcheck);
  } catch (error) {
    healthcheck.message = error;
    res.status(503).send();
  }
});

// Routes
app.use("/api/calls", callRoutes);
app.use("/api/signalr", signalrRoutes);

const start = async () => {
  try {
    await connectDb();
    await initializeSubscriber();

    app.listen(PORT, () => {
      console.log(`🚀 Call service running on port: ${PORT}`);
      console.log(`📡 SignalR integration ready`);
    });
  } catch (error) {
    console.error("❌ Failed to start Call service:", error);
    process.exit(1);
  }
};

start();
