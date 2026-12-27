import Joi from "joi";

/** The body of an upload. */
export const photo = Joi.object({
  image: Joi.string()
    .base64()
    .required()
    .label("Photo")
    .messages({ "any.required": "Choose a photo", "string.empty": "Choose a photo", "string.base64": "The photo could not be read" }),
});

export const sendPhoto = (req, res, { data, photoId }) => {
  // The address with the current photoId only ever shows this photo.
  if (req.query.v === photoId) res.set("Cache-Control", "private, max-age=604800, immutable");
  res.type("image/jpeg").send(data);
};
