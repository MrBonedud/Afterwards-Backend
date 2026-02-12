import type { Request, Response } from "express";
import jwt from "jsonwebtoken";

const GUEST_COOKIE_PREFIX = "guest_album_";

export interface GuestTokenPayload {
  albumId: string;
  displayName: string;
  type: "guest";
}

export const getGuestCookieName = (albumId: string) => {
  return `${GUEST_COOKIE_PREFIX}${albumId}`;
};

export const createGuestToken = (
  albumId: string,
  displayName: string,
  expiresAt: Date,
) => {
  const secondsUntilExpiry = Math.max(
    1,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  );

  return jwt.sign(
    { albumId, displayName, type: "guest" },
    process.env.JWT_SECRET!,
    { expiresIn: secondsUntilExpiry },
  );
};

export const readGuestToken = (req: Request, albumId: string) => {
  const token = req.cookies?.[getGuestCookieName(albumId)];
  if (!token) return null;

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET!,
    ) as GuestTokenPayload;

    if (payload.albumId !== albumId || payload.type !== "guest") {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
};

export const setGuestCookie = (
  res: Response,
  albumId: string,
  token: string,
  expiresAt: Date,
) => {
  res.cookie(getGuestCookieName(albumId), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
};

export const clearGuestCookie = (res: Response, albumId: string) => {
  res.clearCookie(getGuestCookieName(albumId), { path: "/" });
};
