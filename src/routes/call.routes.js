import express from "express";
import {
  initiateCallController,
  acceptCallController,
  rejectCallController,
  cancelCallController,
  endCallController,
  markCallAsMissedController,
  getCallHistoryController,
  getCallDetailsController,
  getSignalRTokenController,
  getCallStats,
  getUserCallCount,
} from "../controllers/call.controller.js";
import { checkCallServiceStatus } from "../middleware/statusCheck.middleware.js";

const router = express.Router();

// Initiate a call
router.post("/initiate", checkCallServiceStatus, initiateCallController);

// Accept a call
router.post("/accept", checkCallServiceStatus, acceptCallController);

// Reject a call
router.post("/reject", rejectCallController);

// Cancel a call
router.post("/cancel", cancelCallController);

// End a call
router.post("/end", endCallController);

// Mark call as missed
router.post("/missed", markCallAsMissedController);

// Get call history for a user
router.get("/history/:userId", getCallHistoryController);

// Get call details
router.get("/details/:callId", getCallDetailsController);

router.post("/signalr/negotiate", getSignalRTokenController);

// admin
// get all call stats
router.get("/stats/total-calls", getCallStats);

// specific user call stats
router.get("/stats/user/:userId", getUserCallCount);

export default router;
