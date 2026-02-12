import rateLimit from "express-rate-limit";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests, please try again later.",
});

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20, // stricter for uploads
  message: "Too many uploads, please try again later.",
});
