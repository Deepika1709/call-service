import { User } from "../models/User.model.js";

export const checkCallServiceStatus = async (req, res, next) => {
  try {
    const userId = req.body.callerId || req.body.receiverId;

    console.log("Req ---->", req.body);
    

    console.log("User id getting from the middlware", userId);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message:
          "User identification missing (callerId or receiverId required).",
      });
    }

    const user = await User.findOne({ userId });

    if (!user) {
      return res
        .status(404)
        .json({ message: "User record not found in Call Service." });
    }

    const now = new Date();

    // Permanent Ban check
    if (user.profileStatus === "Banned") {
      console.log("User is banned!");

      return res.status(403).json({
        success: false,
        message:
          "Your account is permanently banned from using calling services.",
        status: "Banned",
      });
    }

    if (user.profileStatus === "Suspended") {
      console.log("User is suspended!");
      if (user.banExpiresAt && now < user.banExpiresAt) {
        return res.status(403).json({
          success: false,
          message: `Your calling features are suspended until ${user.banExpiresAt.toLocaleString()}.`,
          status: "Suspended",
          banExpiresAt: user.banExpiresAt,
        });
      }
    }

    // Deleted status check
    if (user.profileStatus === "Deleted") {
      console.log("User account is deleted!");
      return res
        .status(403)
        .json({ message: "This account has been scheduled for deletion." });
    }

    next();
  } catch (error) {
    console.error("❌ Status Check Error:", error);
    res
      .status(500)
      .json({ message: "Internal server error during status validation." });
  }
};
