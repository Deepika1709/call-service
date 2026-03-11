import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true },

    phone: {
      type: String,
      required: true,
      validate: {
        validator: (phone) => /^\+[1-9]\d{1,14}$/.test(phone),
        message: "Phone number must be in E.164 format",
      },
    },

    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },

    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/.+@.+\..+/, "Please enter a valid email address"],
    },

    profilePicUrl: { type: String, default: null },
    about: { type: String, default: "" },

    profileStatus: {
      type: String,
      enum: [
        "Active",
        "Away",
        "Busy",
        "Do not Disturb",
        "Opt-Out",
        "Suspended",
        "Banned",
        "Deleted",
      ],
      default: "Active",
    },

    blockedUsers: [{ type: String }],
    isVerified: { type: Boolean, default: false },
    lastLogin: { type: Date, default: Date.now },
    banExpiresAt: { type: Date, default: null },

    deletedAt: {
      type: Date,
      default: null,
    },

    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    acsUserId: { type: String },
  },
  { timestamps: true }
);

userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);
userSchema.index(
  { username: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);

// userSchema.index({ deletedAt: 1 }, { expireAfterSeconds: 2592000 });
userSchema.index({ deletedAt: 1 }, { expireAfterSeconds: 30 });

export const User = mongoose.model("User", userSchema);
