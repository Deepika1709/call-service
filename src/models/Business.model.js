import mongoose from "mongoose";

const BusinessSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, required: true, index: true },

    businessName: { type: String, required: true },
    username: { type: String, required: true, index: true },
    phone: { type: String, required: true },
    workEmail: { type: String },

    firstName: { type: String, default: "" },
    lastName: { type: String, default: "" },
    profilePicUrl: { type: String, default: null },
    category: String,

    acsUserId: { type: String, default: null },

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Business = mongoose.model("Business", BusinessSchema);
