import express from "express";
import {
  endpoint,
  generateClientToken,
  HUB_NAME,
} from "../config/signalr.config.js";

const router = express.Router();

// Get SignalR connection info and token for a user
router.post("/negotiate", (req, res) => {
 
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "userId is required",
      });
    }

    const token = generateClientToken(userId);
    // const { endpoint } = require("../config/signalr.config.js");

    res.json({
      success: true,
      url: `${endpoint}/client/?hub=${HUB_NAME}`,
      accessToken: token,
    });
  } catch (error) {
    console.error("Error generating SignalR token:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate SignalR token",
    });
  }
});

export default router;
