import { ServiceBusClient } from "@azure/service-bus";
import { User } from "../models/User.model.js";
import dotenv from "dotenv";
import { Business } from "../models/Business.model.js";
import { Call } from "../models/Call.model.js";

dotenv.config();

const connectionString = process.env.AZURE_SERVICE_BUS_CONNECTION_STRING;
const topicName = "user-sync-topic";

const subscriptionName = process.env.SERVICE_BUS_SUBSCRIPTION_NAME;

let sbClient;
let receiver;

export const initializeSubscriber = async () => {
  if (!connectionString) {
    throw new Error("Azure Service Bus Connection String is missing");
  }

  sbClient = new ServiceBusClient(connectionString);
  receiver = sbClient.createReceiver(topicName, subscriptionName);

  receiver.subscribe({
    processMessage: async (args) => {
      const { subject, body } = args;

      console.log(
        `📨 [RAW MESSAGE RECEIVED] Subject: "${subject}" | UserId: ${body?.userId}`,
      );

      try {
        // 1. Handle Sync/Update 📞
        if (subject === "UserOfficialSynced" || subject === "UserUpdated") {
          console.log(`📞 Syncing User to Call Service: ${body.username}`);

          await User.findOneAndUpdate(
            { userId: body.userId },
            {
              $set: {
                phone: body.phone,
                firstName: body.firstName,
                lastName: body.lastName,
                username: body.username,
                email: body.email,
                profilePicUrl: body.profilePicUrl,
                about: body.about,
                profileStatus: body.profileStatus,
                isVerified: body.isVerified,
                lastLogin: body.lastLogin,
                acsUserId: body.acsUserId,

                // IMPORTANT: If user was previously deleted but is now syncing (re-registering?), ensure we reset deletedAt
                deletedAt: null,
              },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true },
          );
          console.log("✅ User synced to Call DB successfully");
        }

        if (subject === "UserPermanentDelete") {
          console.log(
            `🧨 HARD DELETE RECEIVED: Purging user ${body.userId} immediately.`,
          );

          try {
            await User.deleteOne({ userId: body.userId });
            console.log(
              `✅ User ${body.userId} successfully scrubbed from local DB.`,
            );
          } catch (err) {
            console.error(`❌ Failed to hard-delete user ${body.userId}:`, err);
          }
        }

        // 2. Handle BLOCK Event ⛔ (Already in your code, keeping it for completeness)
        if (subject === "UserBlocked") {
          console.log(
            `🚫 Call Service: User ${body.userId} blocked ${body.targetUserId}`,
          );
          await User.findOneAndUpdate(
            { userId: body.userId },
            { $addToSet: { blockedUsers: body.targetUserId } },
            { new: true },
          );
        }

        // 3. Handle UNBLOCK Event ✅ (Already in your code)
        if (subject === "UserUnblocked") {
          console.log(
            `🔓 Call Service: User ${body.userId} unblocked ${body.targetUserId}`,
          );
          await User.findOneAndUpdate(
            { userId: body.userId },
            { $pull: { blockedUsers: body.targetUserId } },
            { new: true },
          );
        }

        // 4. ✅ NEW: Handle Global Status Update (Banned/Suspended) 🔒
        // serviceBusSubscriber.js
        if (subject === "UserStatusUpdated") {
          console.log(
            `🛡️ Call Service: Syncing status for ${body.userId} -> ${body.profileStatus}`,
          );

          const result = await User.findOneAndUpdate(
            { userId: body.userId },
            {
              $set: {
                profileStatus: body.profileStatus,
                banExpiresAt: body.banExpiresAt || null,
              },
            },
            {
              new: true,
              runValidators: true,
            },
          );

          if (!result) {
            console.error(
              `❌ User ${body.userId} not found in Call Service DB during status update`,
            );
          } else {
            console.log(`✅ Update result: ${result.profileStatus}`);
          }
        }

        //  Handle DELETE Event 🗑️
        if (subject === "UserDeleted") {
          console.log("⚡ HIT THE DELETE BLOCK!");
          console.log(`🗑️ Call Service: Soft deleting user ${body.userId}`);

          await User.findOneAndUpdate(
            { userId: body.userId },
            {
              profileStatus: "Deleted",
              deletedAt: new Date(), // Starts the 30-day TTL timer
            },
            { new: true },
          );
          console.log("✅ User marked as deleted in Call DB");
        }

        //  Handle Business Creation Event 🏢
        if (subject === "BusinessCreated") {
          console.log(
            `🏢 Syncing Business to Call Service: ${body.businessName}`,
          );

          await Business.findOneAndUpdate(
            { businessId: body.businessId },
            {
              businessId: body.businessId,
              ownerId: body.ownerUserId,

              businessName: body.businessName,
              username: body.username,
              phone: body.phone,
              workEmail: body.workEmail,

              firstName: body.firstName || "",
              lastName: body.lastName || "",
              profilePicUrl: body.profilePicUrl || null,
              category: body.category || "",

              updatedAt: new Date(),
            },
            { upsert: true, new: true, setDefaultsOnInsert: true },
          );
          console.log("✅ Business synced to Call DB successfully");
        }

        //  Handle Business Update
        if (subject === "BusinessUpdated") {
          console.log(
            `🔄 Updating Business in Call Service: ${body.businessName}`,
          );

          await Business.findOneAndUpdate(
            { businessId: body.businessId },
            {
              $set: {
                username: body.username,
                businessName: body.businessName,
                firstName: body.firstName,
                lastName: body.lastName,
                profilePicUrl: body.profilePicUrl,
                category: body.category,
              },
            },
            { new: true },
          );
          console.log("✅ Business updated in Call DB");
        }

        // if (subject === "GlobalRetentionUpdated") {
        //   const { retentionDays } = body;

        //   console.log(
        //     "Retention days data coming from admin panel: ",
        //     retentionDays,
        //   );

        //   // 1. Update local cache for any NEW calls being saved from this moment on
        //   global.currentRetentionDays = retentionDays;

        //   // 2. Convert days to milliseconds
        //   const retentionMS = retentionDays * 24 * 60 * 60 * 1000;

        //   console.log(
        //     `🧨 GLOBAL RETENTION UPDATE: Re-calculating all calls for ${retentionDays} days.`,
        //   );

        //   try {
        //     // 3. RETROACTIVE SLIDING WINDOW CALCULATION
        //     // We update every call: expiresAt = createdAt + retentionPeriod
        //     await Call.updateMany({}, [
        //       {
        //         $set: {
        //           expiresAt: { $add: ["$createdAt", retentionMS] },
        //         },
        //       },
        //     ]);
        //     console.log(
        //       `✅ Success: All historical call logs synchronized to the ${retentionDays}-day policy.`,
        //     );
        //   } catch (err) {
        //     console.error("❌ Failed to update retroactive retention:", err);
        //   }
        // }

        if (subject === "GlobalRetentionUpdated") {
          try {
            const { retentionDays } = body;
            const days = parseFloat(retentionDays);
            const retentionMS = Math.round(days * 24 * 60 * 60 * 1000);

            global.currentRetentionDays = days;

            // Try to sync indexes, but catch the error if it still conflicts
            // This prevents the whole function from stopping
            await Call.syncIndexes().catch((err) =>
              console.warn(
                "⚠️ Index sync warning (index likely already exists):",
                err.message,
              ),
            );

            await Call.updateMany({}, [
              {
                $set: {
                  expiresAt: {
                    $add: ["$createdAt", retentionMS],
                  },
                },
              },
            ]);

            console.log(
              `✅ Success: All calls updated for ${retentionDays} days retention.`,
            );
          } catch (err) {
            console.error("❌ Subscriber Error:", err.message);
          }
        }
      } catch (err) {
        console.error(`❌ Error processing event ${subject}:`, err);
      }
    },
    processError: async (args) => {
      console.error(`❌ Service Bus Error:`, args.error);
    },
  });

  console.log(`🎧 Call Service Listening on: ${subscriptionName}`);
};

export const closeSubscriber = async () => {
  if (receiver) await receiver.close();
  if (sbClient) await sbClient.close();
};
