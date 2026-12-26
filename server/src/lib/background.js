import { waitUntil } from "@vercel/functions";

/**
 * Work the person should not wait for, such as sending an email. Vercel pauses
 * a function once it has answered, so it has to be told to stay awake.
 */
export const inBackground = (promise) => {
  const handled = promise.catch((error) => console.error("Background task failed:", error.message));
  if (process.env.VERCEL) waitUntil(handled);
};
