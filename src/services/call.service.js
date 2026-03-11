import { Call } from "../models/Call.model.js";
import { User } from "../models/User.model.js";
import {
  createAcsUserAndToken,
  getTokenForUser,
  generateCallId,
  generateGroupCallId,
} from "./acs.service.js";

import {
  sendIncomingCall,
  sendCallAccepted,
  sendCallRejected,
  sendCallCancelled,
  sendCallEnded,
  sendCallMissed,
} from "./signalr.service.js";

// Initiate a call
// export const initiateCall = async (callerId, receiverId, callType) => {
//   try {
//     const [caller, receiver] = await Promise.all([
//       User.findOne({ userId: callerId }),
//       User.findOne({ userId: receiverId }),
//     ]);

//     if (!caller) {
//       throw new Error("Caller not found");
//     }
//     if (!receiver) {
//       throw new Error("Receiver not found");
//     }

//     // Generate call ID and group call ID
//     const callId = generateCallId();
//     const acsGroupCallId = generateGroupCallId();

//     let callerAcsToken, receiverAcsToken;

//     if (caller.acsUserId) {
//       const tokenData = await getTokenForUser(caller.acsUserId);
//       callerAcsToken = tokenData.token;
//     } else {
//       const acsData = await createAcsUserAndToken();
//       callerAcsToken = acsData.token;
//       caller.acsUserId = acsData.userId;
//       await caller.save();
//     }

//     if (receiver.acsUserId) {
//       const tokenData = await getTokenForUser(receiver.acsUserId);
//       receiverAcsToken = tokenData.token;
//     } else {
//       const acsData = await createAcsUserAndToken();
//       receiverAcsToken = acsData.token;
//       receiver.acsUserId = acsData.userId;
//       await receiver.save();
//     }

//     // Create call record
//     const call = await Call.create({
//       callId,
//       callerId,
//       receiverId,
//       callType,
//       callStatus: "initiated",
//       acsGroupCallId,
//       callerAcsToken,
//       receiverAcsToken,
//       initiatedAt: new Date(),
//     });

//     // Emit call initiated event to receiver
//     await sendIncomingCall(receiverId, {
//       callId: call.callId,
//       callerId: caller.userId,
//       callerName: `${caller.firstName} ${caller.lastName}`,
//       callerProfilePic: caller.profilePicUrl,
//       callType: call.callType,
//       acsGroupCallId: call.acsGroupCallId,
//       acsToken: receiverAcsToken,
//     });

//     call.callStatus = "ringing";
//     call.ringingAt = new Date();
//     await call.save();

//     return {
//       success: true,
//       callId: call.callId,
//       acsGroupCallId: call.acsGroupCallId,
//       acsToken: callerAcsToken,

//       receiver: {
//         userId: receiver.userId,
//         name: `${receiver.firstName} ${receiver.lastName}`,
//         profilePic: receiver.profilePicUrl,
//       },
//     };
//   } catch (error) {
//     console.error("Error initiating call:", error);
//     throw error;
//   }
// };

export const initiateCall = async (callerId, receiverId, callType) => {
  try {
    // Fetch both users in parallel
    const [caller, receiver] = await Promise.all([
      User.findOne({ userId: callerId }),
      User.findOne({ userId: receiverId }),
    ]);

    if (!caller) throw new Error("Caller not found");
    if (!receiver) throw new Error("Receiver not found");

    // ---------------------------------------------------------
    // 🛡️ SECURITY & BLOCKING CHECKS
    // ---------------------------------------------------------

    // 1️⃣ Permanent Ban Check
    if (caller.profileStatus === "Banned") {
      throw new Error("Your account has been permanently banned.");
    }

    // 2️⃣ Temporary Suspension Check
    if (caller.profileStatus === "Suspended") {
      const now = new Date();
      if (caller.banExpiresAt && now < new Date(caller.banExpiresAt)) {
        throw new Error(
          `Account suspended until ${new Date(caller.banExpiresAt).toLocaleString()}`,
        );
      }
    }

    // 3️⃣ Caller has blocked receiver
    if (caller.blockedUsers?.includes(receiverId)) {
      throw new Error("You have blocked this user. Unblock them to call.");
    }

    // 4️⃣ Receiver has blocked caller
    if (receiver.blockedUsers?.includes(callerId)) {
      throw new Error("You cannot call this user.");
    }

    // ---------------------------------------------------------
    // 📞 GENERATE CALL IDENTIFIERS
    // ---------------------------------------------------------
    const callId = generateCallId();
    const acsGroupCallId = generateGroupCallId();

    // ---------------------------------------------------------
    // 🔐 ACS TOKEN GENERATION / REUSE
    // ---------------------------------------------------------
    let callerAcsToken, receiverAcsToken;

    // Caller ACS setup
    if (caller.acsUserId) {
      const tokenData = await getTokenForUser(caller.acsUserId);
      callerAcsToken = tokenData.token;
    } else {
      const acsData = await createAcsUserAndToken();
      callerAcsToken = acsData.token;
      caller.acsUserId = acsData.userId;
      await caller.save();
    }

    // Receiver ACS setup
    if (receiver.acsUserId) {
      const tokenData = await getTokenForUser(receiver.acsUserId);
      receiverAcsToken = tokenData.token;
    } else {
      const acsData = await createAcsUserAndToken();
      receiverAcsToken = acsData.token;
      receiver.acsUserId = acsData.userId;
      await receiver.save();
    }

    // ---------------------------------------------------------
    // 🗂️ CREATE CALL RECORD
    // ---------------------------------------------------------
    const call = await Call.create({
      callId,
      callerId,
      receiverId,
      callType,
      callStatus: "initiated",
      acsGroupCallId,
      callerAcsToken, // Now has a value
      receiverAcsToken, // Now has a value
      initiatedAt: new Date(),
    });

    // ---------------------------------------------------------
    // 📡 NOTIFY RECEIVER (INCOMING CALL EVENT)
    // ---------------------------------------------------------
    await sendIncomingCall(receiverId, {
      callId: call.callId,
      callerId: caller.userId,
      callerName: `${caller.firstName} ${caller.lastName}`,
      callerProfilePic: caller.profilePicUrl,
      callType: call.callType,
      acsGroupCallId: call.acsGroupCallId,
      acsToken: receiverAcsToken, // Send token to receiver
    });

    // Update call to ringing
    call.callStatus = "ringing";
    call.ringingAt = new Date();
    await call.save();

    // ---------------------------------------------------------
    // ✅ RESPONSE TO CALLER
    // ---------------------------------------------------------
    return {
      success: true,
      callId: call.callId,
      acsGroupCallId: call.acsGroupCallId,
      acsToken: callerAcsToken, // Send token to caller
      receiver: {
        userId: receiver.userId,
        name: `${receiver.firstName} ${receiver.lastName}`,
        profilePic: receiver.profilePicUrl,
      },
    };
  } catch (error) {
    console.error("❌ Error initiating call:", error);

    // Helpful Mongo duplicate key debug
    if (error.code === 11000) {
      console.log("❌ Duplicate Field:", Object.keys(error.keyPattern));
      console.log("❌ Duplicate Value:", error.keyValue);
    }

    throw error;
  }
};

// Accept call
// export const acceptCall = async (callId, receiverId) => {
//   try {
//     const call = await Call.findOne({ callId, receiverId });

//     if (!call) {
//       throw new Error("Call not found");
//     }

//     if (call.callStatus !== "ringing" && call.callStatus !== "initiated") {
//       throw new Error(`Cannot accept call with status: ${call.callStatus}`);
//     }

//     // Update call status
//     call.callStatus = "accepted";
//     call.acceptedAt = new Date();
//     await call.save();

//     // Notify caller that call was accepted
//     await sendCallAccepted(call.callerId, {
//       callId: call.callId,
//       receiverId: call.receiverId,
//       acceptedAt: call.acceptedAt,
//     });

//     return {
//       success: true,
//       callId: call.callId,
//       acsGroupCallId: call.acsGroupCallId,
//       acsToken: call.receiverAcsToken,
//     };
//   } catch (error) {
//     console.error("Error accepting call:", error);
//     throw error;
//   }
// };


export const acceptCall = async (callId, receiverId) => {
  try {
    const [call, receiver] = await Promise.all([
      Call.findOne({ callId, receiverId }),
      User.findOne({ userId: receiverId }, { blockedUsers: 1 }),
    ]);

    if (!call) throw new Error("Call not found");
    if (!receiver) throw new Error("Receiver not found");

    // 🛡️ Double Check: Did the receiver block the caller during the ringing?
    if (receiver.blockedUsers && receiver.blockedUsers.includes(call.callerId)) {
      call.callStatus = "rejected";
      await call.save();
      throw new Error("Cannot accept call from a blocked user.");
    }

    if (call.callStatus !== "ringing" && call.callStatus !== "initiated") {
      throw new Error(`Cannot accept call with status: ${call.callStatus}`);
    }

    call.callStatus = "accepted";
    call.acceptedAt = new Date();
    await call.save();

    await sendCallAccepted(call.callerId, {
      callId: call.callId,
      receiverId: call.receiverId,
      acceptedAt: call.acceptedAt,
    });

    return {
      success: true,
      callId: call.callId,
      acsGroupCallId: call.acsGroupCallId,
      acsToken: call.receiverAcsToken, // This token was saved during initiateCall
    };
  } catch (error) {
    console.error("Error accepting call:", error);
    throw error;
  }
};

// Reject call
export const rejectCall = async (callId, receiverId) => {
  try {
    const call = await Call.findOne({ callId, receiverId });

    if (!call) {
      throw new Error("Call not found");
    }

    if (call.callStatus === "ended" || call.callStatus === "rejected") {
      throw new Error(`Call already ${call.callStatus}`);
    }

    // Update call status
    call.callStatus = "rejected";
    call.endedAt = new Date();
    call.endedBy = "receiver";
    await call.save();

    // Notify caller that call was rejected
    await sendCallRejected(call.callerId, {
      callId: call.callId,
      receiverId: call.receiverId,
      rejectedAt: call.endedAt,
    });

    return {
      success: true,
      message: "Call rejected successfully",
    };
  } catch (error) {
    console.error("Error rejecting call:", error);
    throw error;
  }
};

// Cancel call (by caller)
export const cancelCall = async (callId, callerId) => {
  try {
    const call = await Call.findOne({ callId, callerId });

    if (!call) {
      throw new Error("Call not found");
    }

    if (call.callStatus === "ended") {
      throw new Error("Call already ended");
    }

    // Update call status
    call.callStatus = "cancelled";
    call.endedAt = new Date();
    call.cancelledBy = "caller";
    call.endedBy = "caller";
    await call.save();

    // Notify receiver that call was cancelled
    await sendCallCancelled(call.receiverId, {
      callId: call.callId,
      callerId: call.callerId,
      cancelledAt: call.endedAt,
    });

    return {
      success: true,
      message: "Call cancelled successfully",
    };
  } catch (error) {
    console.error("Error cancelling call:", error);
    throw error;
  }
};

// End call
export const endCall = async (callId, userId) => {
  try {
    const call = await Call.findOne({ callId });

    if (!call) {
      throw new Error("Call not found");
    }

    if (call.callStatus === "ended") {
      return {
        success: true,
        message: "Call already ended",
      };
    }

    // Calculate duration if call was accepted
    let duration = 0;
    if (call.acceptedAt) {
      duration = Math.floor((new Date() - call.acceptedAt) / 1000);
    }

    // Update call status
    call.callStatus = "ended";
    call.endedAt = new Date();
    call.duration = duration;
    call.endedBy = userId === call.callerId ? "caller" : "receiver";
    await call.save();

    // Notify the other user
    const otherUserId =
      userId === call.callerId ? call.receiverId : call.callerId;
    await sendCallEnded(otherUserId, {
      callId: call.callId,
      endedBy: call.endedBy,
      duration: call.duration,
      endedAt: call.endedAt,
    });

    return {
      success: true,
      message: "Call ended successfully",
      duration: call.duration,
    };
  } catch (error) {
    console.error("Error ending call:", error);
    throw error;
  }
};

// Mark call as missed
export const markCallAsMissed = async (callId) => {
  try {
    const call = await Call.findOne({ callId });

    if (!call) {
      throw new Error("Call not found");
    }

    if (call.callStatus !== "ringing" && call.callStatus !== "initiated") {
      return;
    }

    // Update call status
    call.callStatus = "missed";
    call.endedAt = new Date();
    await call.save();

    // Notify caller that call was missed
    await sendCallMissed(call.callerId, {
      callId: call.callId,
      receiverId: call.receiverId,
    });
    return {
      success: true,
      message: "Call marked as missed",
    };
  } catch (error) {
    console.error("Error marking call as missed:", error);
    throw error;
  }
};

// Get call history
export const getCallHistory = async (userId, page = 1, limit = 50) => {
  try {
    const skip = (page - 1) * limit;

    const calls = await Call.find({
      $or: [{ callerId: userId }, { receiverId: userId }],
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Call.countDocuments({
      $or: [{ callerId: userId }, { receiverId: userId }],
    });

    // Populate user details
    const populatedCalls = await Promise.all(
      calls.map(async (call) => {
        const isOutgoing = call.callerId === userId;
        const otherUserId = isOutgoing ? call.receiverId : call.callerId;
        const otherUser = await User.findOne({ userId: otherUserId }).lean();

        return {
          ...call,
          isOutgoing,
          otherUser: otherUser
            ? {
                userId: otherUser.userId,
                name: `${otherUser.firstName} ${otherUser.lastName}`,
                profilePic: otherUser.profilePicUrl,
              }
            : null,
        };
      }),
    );

    return {
      success: true,
      calls: populatedCalls,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    console.error("Error getting call history:", error);
    throw error;
  }
};

// Get call details
export const getCallDetails = async (callId) => {
  try {
    const call = await Call.findOne({ callId }).lean();

    if (!call) {
      throw new Error("Call not found");
    }

    // Populate user details
    const [caller, receiver] = await Promise.all([
      User.findOne({ userId: call.callerId }).lean(),
      User.findOne({ userId: call.receiverId }).lean(),
    ]);

    return {
      success: true,
      call: {
        ...call,
        caller: caller
          ? {
              userId: caller.userId,
              name: `${caller.firstName} ${caller.lastName}`,
              profilePic: caller.profilePicUrl,
            }
          : null,
        receiver: receiver
          ? {
              userId: receiver.userId,
              name: `${receiver.firstName} ${receiver.lastName}`,
              profilePic: receiver.profilePicUrl,
            }
          : null,
      },
    };
  } catch (error) {
    console.error("Error getting call details:", error);
    throw error;
  }
};
