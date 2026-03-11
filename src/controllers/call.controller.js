import { endpoint, generateClientToken } from "../config/signalr.config.js";
import { Call } from "../models/Call.model.js";
import {
  initiateCall,
  acceptCall,
  rejectCall,
  cancelCall,
  endCall,
  markCallAsMissed,
  getCallHistory,
  getCallDetails,
} from "../services/call.service.js";

// Initiate a call
export const initiateCallController = async (req, res) => {
  try {
    const { callerId, receiverId, callType } = req.body;

    if (!callerId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: "callerId and receiverId are required",
      });
    }

    if (callerId === receiverId) {
      return res.status(400).json({
        success: false,
        message: "Cannot call yourself",
      });
    }

    const result = await initiateCall(callerId, receiverId, callType);

    res.status(200).json(result);
  } catch (error) {
    if (error.code === 11000) {
      console.error(
        "DUPLICATE KEY ERROR DETAILS:",
        JSON.stringify(error.keyValue)
      );
    }
    if (error.code === 11000) {
    console.log("❌ Duplicate Field:", Object.keys(error.keyPattern));
    console.log("❌ Duplicate Value:", error.keyValue);
  }
    console.error("Error in initiateCallController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to initiate call",
    });
  }
};

// Accept a call
export const acceptCallController = async (req, res) => {
  try {
    const { callId, receiverId } = req.body;

    if (!callId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: "callId and receiverId are required",
      });
    }

    const result = await acceptCall(callId, receiverId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in acceptCallController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to accept call",
    });
  }
};

// Reject a call
export const rejectCallController = async (req, res) => {
  try {
    const { callId, receiverId } = req.body;

    if (!callId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: "callId and receiverId are required",
      });
    }

    const result = await rejectCall(callId, receiverId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in rejectCallController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to reject call",
    });
  }
};

// Cancel a call
export const cancelCallController = async (req, res) => {
  try {
    const { callId, callerId } = req.body;

    if (!callId || !callerId) {
      return res.status(400).json({
        success: false,
        message: "callId and callerId are required",
      });
    }

    const result = await cancelCall(callId, callerId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in cancelCallController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to cancel call",
    });
  }
};

// End a call
export const endCallController = async (req, res) => {
  try {
    const { callId, userId } = req.body;

    if (!callId || !userId) {
      return res.status(400).json({
        success: false,
        message: "callId and userId are required",
      });
    }

    const result = await endCall(callId, userId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in endCallController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to end call",
    });
  }
};

// Mark call as missed
export const markCallAsMissedController = async (req, res) => {
  try {
    const { callId } = req.body;

    if (!callId) {
      return res.status(400).json({
        success: false,
        message: "callId is required",
      });
    }

    const result = await markCallAsMissed(callId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in markCallAsMissedController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to mark call as missed",
    });
  }
};

// Get call history
export const getCallHistoryController = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "userId is required",
      });
    }

    const result = await getCallHistory(
      userId,
      parseInt(page),
      parseInt(limit)
    );

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in getCallHistoryController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to get call history",
    });
  }
};

// Get call details
export const getCallDetailsController = async (req, res) => {
  try {
    const { callId } = req.params;

    if (!callId) {
      return res.status(400).json({
        success: false,
        message: "callId is required",
      });
    }

    const result = await getCallDetails(callId);

    res.status(200).json(result);
  } catch (error) {
    console.error("Error in getCallDetailsController:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to get call details",
    });
  }
};

// Get SignalR connection token
export const getSignalRTokenController = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "userId is required",
      });
    }

    const token = generateClientToken(userId);

    res.status(200).json({
      success: true,
      url: endpoint,
      accessToken: token,
    });
  } catch (error) {
    console.error("Error generating SignalR token:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate SignalR token",
    });
  }
};

// Admin: Get call statistics
export const getCallStats = async (req, res) => {
  try {
    // 1. Total Calls (Instant count)
    const totalCalls = await Call.estimatedDocumentCount();

    // 2. Calls Today (Filtered count)
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const callsToday = await Call.countDocuments({
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    res.status(200).json({
      totalCalls,
      callsToday,
    });
  } catch (error) {
    console.error("Error in getCallStats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch call stats",
    });
  }
};

export const getUserCallCount = async (req, res) => {
  try {
    const { userId } = req.params;

    const count = await Call.countDocuments({ callerId: userId });

    console.log(
      "Count of calls of this user:",
      userId,
      "and count is: ",
      count
    );

    return res.status(200).json({
      userId,
      totalCalls: count,
    });
  } catch (error) {
    console.error(
      `❌ Error fetching call count for user ${req.params.userId}:`,
      error
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch user call stats",
    });
  }
};
