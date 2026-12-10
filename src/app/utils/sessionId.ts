import { randomBytes } from "crypto";

export const generateSessionId = () => randomBytes(16).toString("hex");

export const getRequestSessionId = (cookies: Record<string, unknown>) => {
  return cookies.session_id as string | undefined;
};
