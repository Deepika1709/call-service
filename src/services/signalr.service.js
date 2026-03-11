import axios from "axios";
import jwt from "jsonwebtoken";
import { parseConnectionString, HUB_NAME } from "../config/signalr.config.js";

const { endpoint, accesskey } = parseConnectionString();

// Generate REST API token for server-to-SignalR communication
function generateRestApiToken(audience) {
  const now = Math.floor(Date.now() / 1000);
  return jwt.sign(
    {
      aud: audience,
      iat: now,
      exp: now + 60, // short-lived token
    },
    accesskey,
    { algorithm: "HS256" }
  );
}

/**
 * Send call event to specific user
 * @param {string} userId - Target user ID
 * @param {string} targetEvent - Event name (e.g., "incoming_call", "call_accepted")
 * @param {object} eventData - Event payload
 */
export async function sendCallEventToUser(userId, targetEvent, eventData) {
  try {
    const url = `${endpoint}/api/v1/hubs/${HUB_NAME}/users/${userId}`;
    const token = generateRestApiToken(url);

    const payload = {
      target: targetEvent,
      arguments: [eventData],
    };

    console.log(`📤 Sending ${targetEvent} to user ${userId}`);

    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    console.log(`✅ ${targetEvent} sent successfully to ${userId}`);
    return response.data;
  } catch (err) {
    console.error(`❌ Error sending ${targetEvent} to ${userId}:`, err?.response?.data || err.message);
    throw err;
  }
}

/**
 * Send incoming call notification
 */
export async function sendIncomingCall(userId, callData) {
  return sendCallEventToUser(userId, "incoming_call", callData);
}

/**
 * Send call accepted notification
 */
export async function sendCallAccepted(userId, callData) {
  return sendCallEventToUser(userId, "call_accepted", callData);
}

/**
 * Send call rejected notification
 */
export async function sendCallRejected(userId, callData) {
  return sendCallEventToUser(userId, "call_rejected", callData);
}
 

/**
 * Send call cancelled notification
 */
export async function sendCallCancelled(userId, callData) {
  return sendCallEventToUser(userId, "call_cancelled", callData);
}

/**
 * Send call ended notification
 */
export async function sendCallEnded(userId, callData) {
  return sendCallEventToUser(userId, "call_ended", callData);
}

/**
 * Send call missed notification
 */
export async function sendCallMissed(userId, callData) {
  return sendCallEventToUser(userId, "call_missed", callData);
}

/**
 * Broadcast to all connected users (optional, for future use)
 */
export async function broadcastToAll(targetEvent, eventData) {
  try {
    const url = `${endpoint}/api/v1/hubs/${HUB_NAME}`;
    const token = generateRestApiToken(url);

    const payload = {
      target: targetEvent,
      arguments: [eventData],
    };

    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    console.log(`✅ Broadcasted ${targetEvent} to all users`);
    return response.data;
  } catch (err) {
    console.error(`❌ Error broadcasting ${targetEvent}:`, err?.response?.data || err.message);
    throw err;
  }
}