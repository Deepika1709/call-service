import mongoose from "mongoose";

const callSchema = new mongoose.Schema(
  {
    callId: {
      type: String,
      required: true,
      // unique: true,
      index: true,
    },
    callerId: {
      type: String,
      required: true,
      ref: "User",
      index: true,
    },
    receiverId: {
      type: String,
      required: true,
      ref: "User",
      index: true,
    },
    callType: {
      type: String,
      enum: ["audio", "video"],
      default: "audio",
    },
    callStatus: {
      type: String,
      enum: [
        "initiated",
        "ringing",
        "accepted",
        "rejected",
        "missed",
        "cancelled",
        "ended",
        "failed",
      ],
      default: "initiated",
      index: true,
    },
    initiatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    ringingAt: {
      type: Date,
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number, // in seconds
      default: 0,
    },
    cancelledBy: {
      type: String,
      enum: ["caller", "receiver", null],
      default: null,
    },
    endedBy: {
      type: String,
      enum: ["caller", "receiver", "system", null],
      default: null,
    },
    acsGroupCallId: {
      type: String,
      default: null,
    },
    callerAcsToken: {
      type: String,
      default: null,
    },
    receiverAcsToken: {
      type: String,
      default: null,
    },
    failureReason: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
      // index: true,
    },
  },
  {
    timestamps: true,
  }
);

callSchema.index({ callerId: 1, createdAt: -1 });
callSchema.index({ receiverId: 1, createdAt: -1 });
callSchema.index({ callStatus: 1, createdAt: -1 });

callSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// --- Pre-save Hook for NEW Calls ---
callSchema.pre("save", function (next) {
  if (!this.expiresAt) {
    const days = global.currentRetentionDays || 30;
    const ms = days * 24 * 60 * 60 * 1000;
    this.expiresAt = new Date(Date.now() + ms);
  }
  next();
});

export const Call = mongoose.model("Call", callSchema);
