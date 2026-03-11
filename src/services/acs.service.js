import { CommunicationIdentityClient } from "@azure/communication-identity";
import { v4 as uuidv4 } from "uuid";
import dotenv from "dotenv";

dotenv.config();

const connectionString = process.env.ACS_CONNECTION_STRING;

if (!connectionString) {
  throw new Error("ACS_CONNECTION_STRING is not defined in environment variables");
}

const identityClient = new CommunicationIdentityClient(connectionString);

// Create ACS user and get token
export const createAcsUserAndToken = async () => {
  try {
    const user = await identityClient.createUser();
    const tokenResponse = await identityClient.getToken(user, ["voip"]);
    
    return {
      userId: user.communicationUserId,
      token: tokenResponse.token,
      expiresOn: tokenResponse.expiresOn,
    };
  } catch (error) {
    console.error("Error creating ACS user:", error);
    throw new Error("Failed to create ACS user and token");
  }
};

// Get token for existing ACS user
export const getTokenForUser = async (acsUserId) => {
  try {
    const user = { communicationUserId: acsUserId };
    const tokenResponse = await identityClient.getToken(user, ["voip"]);
    
    return {
      token: tokenResponse.token,
      expiresOn: tokenResponse.expiresOn,
    };
  } catch (error) {
    console.error("Error getting token for user:", error);
    throw new Error("Failed to get token for ACS user");
  }
};

// Delete ACS user
export const deleteAcsUser = async (acsUserId) => {
  try {
    const user = { communicationUserId: acsUserId };
    await identityClient.deleteUser(user);
    return true;
  } catch (error) {
    console.error("Error deleting ACS user:", error);
    return false;
  }
};

// Generate unique call ID
export const generateCallId = () => {
  return `call_${uuidv4()}`;
};

// Generate group call ID for ACS
export const generateGroupCallId = () => {
  return uuidv4();
};