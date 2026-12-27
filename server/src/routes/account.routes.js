import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { optionalPhone, optionalText } from "../lib/fields.js";
import { photo, sendPhoto } from "../lib/photo.js";
import { validateBody } from "../middleware/validate.js";
import { getUserPhoto, removeUserPhoto, saveCard, saveUserPhoto } from "../services/profile.service.js";

export const schemas = {
  photo,
  card: Joi.object({
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    idNumber: optionalText("Number", 40),
  }).min(1),
};

const router = Router();

/** The caller's own picture and card, whichever portal they use. */
router.get("/photo", async (req, res) => sendPhoto(req, res, await getUserPhoto(req.user.id)));

router.put("/photo", validateBody(schemas.photo), async (req, res) => {
  const data = await saveUserPhoto(req.user, req.body.image);
  await logActivity(req.user.id, "profile.updated");
  res.json({ success: true, message: "Photo saved.", data });
});

router.delete("/photo", async (req, res) => {
  await removeUserPhoto(req.user);
  await logActivity(req.user.id, "profile.updated");
  res.json({ success: true, message: "Photo removed." });
});

router.patch("/card", validateBody(schemas.card), async (req, res) => {
  const data = await saveCard(req.user, req.body);
  await logActivity(req.user.id, "profile.updated");
  res.json({ success: true, message: "Card saved.", data });
});

export default router;
