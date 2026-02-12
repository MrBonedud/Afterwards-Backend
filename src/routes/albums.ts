import { Router, Request, Response } from "express";
import prisma from "../db";
import cloudinary from "../config/cloudinary";
import { attachUserIfPresent, authenticateToken } from "../middleware/auth";
import {
  clearGuestCookie,
  createGuestToken,
  readGuestToken,
  setGuestCookie,
} from "../utils/guestToken";

const router = Router();

const deleteAlbumMedia = async (albumId: string) => {
  try {
    await cloudinary.api.delete_resources_by_prefix(`afterwards/${albumId}`);
    await cloudinary.api.delete_folder(`afterwards/${albumId}`);
  } catch (error: any) {
    if (error?.error?.http_code !== 404) {
      throw error;
    }
  }
};

const validateGuestName = (displayName: string) => {
  const trimmedName = displayName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 40) {
    return "Display name must be between 2 and 40 characters";
  }

  const blockedTerms = ["fuck", "shit", "bitch", "cunt", "asshole"];
  const lowerName = trimmedName.toLowerCase();
  if (blockedTerms.some((term) => lowerName.includes(term))) {
    return "Display name contains blocked words";
  }

  return null;
};

// Create album - NOW REQUIRES AUTH
router.post("/", authenticateToken, async (req: Request, res: Response) => {
  try {
    const { displayName, expiryHours = 24, name } = req.body;
    const userId = req.user!.userId; // Get from JWT

    if (!displayName) {
      return res.status(400).json({ error: "Display name is required" });
    }

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + expiryHours);

    const album = await prisma.album.create({
      data: {
        name,
        expiresAt,
        userId, // Link to user
        participants: {
          create: {
            displayName,
            userId,
          },
        },
      },
      include: {
        participants: true,
      },
    });

    res.status(201).json({
      albumId: album.id,
      name: album.name,
      shareLink: `${req.protocol}://${req.get("host")}/albums/${album.id}`,
      expiresAt: album.expiresAt,
      creator: displayName,
    });
  } catch (error) {
    console.error("Error creating album:", error);
    res.status(500).json({ error: "Failed to create album" });
  }
});

// Get all albums for logged-in user (created or participated)
router.get(
  "/my-albums",
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const userId = req.user!.userId;

      const albums = await prisma.album.findMany({
        where: {
          OR: [
            { userId }, // Albums created by user
            { participants: { some: { userId } } }, // Albums where user is a participant
          ],
        },
        include: {
          photos: {
            select: {
              id: true,
            },
          },
          participants: {
            select: {
              displayName: true,
              userId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({
        albums: albums.map((album) => ({
          id: album.id,
          name: album.name,
          createdAt: album.createdAt,
          expiresAt: album.expiresAt,
          photoCount: album.photos.length,
          participantCount: album.participants.length,
          isCreator: album.userId === userId,
        })),
      });
    } catch (error) {
      console.error("Error fetching user albums:", error);
      res.status(500).json({ error: "Failed to fetch albums" });
    }
  },
);

// Get guest session for album (if cookie exists)
router.get("/:id/guest-session", async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const guestPayload = readGuestToken(req, id);

    if (!guestPayload) {
      return res.status(204).send();
    }

    const album = await prisma.album.findUnique({
      where: { id },
    });

    if (!album) {
      clearGuestCookie(res, id);
      return res.status(404).json({ error: "Album not found" });
    }

    if (new Date() > album.expiresAt) {
      clearGuestCookie(res, id);
      return res.status(410).json({ error: "Album has expired" });
    }

    const existingParticipant = await prisma.participant.findFirst({
      where: {
        albumId: id,
        userId: null,
        displayName: guestPayload.displayName,
      },
    });

    if (!existingParticipant) {
      await prisma.participant.create({
        data: {
          albumId: id,
          displayName: guestPayload.displayName,
        },
      });
    }

    return res.json({ displayName: guestPayload.displayName });
  } catch (error) {
    console.error("Error fetching guest session:", error);
    return res.status(500).json({ error: "Failed to fetch guest session" });
  }
});

// Update album (creator only)
router.put("/:id", authenticateToken, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { name, expiryHours } = req.body;
    const userId = req.user!.userId;

    const album = await prisma.album.findUnique({
      where: { id },
    });

    if (!album) {
      return res.status(404).json({ error: "Album not found" });
    }

    if (album.userId !== userId) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const updates: { name?: string | null; expiresAt?: Date } = {};

    if (typeof name === "string") {
      const trimmedName = name.trim();
      updates.name = trimmedName.length > 0 ? trimmedName : null;
    }

    if (typeof expiryHours === "number" && Number.isFinite(expiryHours)) {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + expiryHours);
      updates.expiresAt = expiresAt;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No updates provided" });
    }

    const updatedAlbum = await prisma.album.update({
      where: { id },
      data: updates,
    });

    return res.json({
      id: updatedAlbum.id,
      name: updatedAlbum.name,
      expiresAt: updatedAlbum.expiresAt,
    });
  } catch (error) {
    console.error("Error updating album:", error);
    return res.status(500).json({ error: "Failed to update album" });
  }
});

// Delete album (creator only)
router.delete(
  "/:id",
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const userId = req.user!.userId;

      const album = await prisma.album.findUnique({
        where: { id },
        include: { photos: true },
      });

      if (!album) {
        return res.status(404).json({ error: "Album not found" });
      }

      if (album.userId !== userId) {
        return res.status(403).json({ error: "Not authorized" });
      }

      if (album.photos.length > 0) {
        await deleteAlbumMedia(id);
      }

      await prisma.album.delete({
        where: { id },
      });

      return res.json({ message: "Album deleted" });
    } catch (error) {
      console.error("Error deleting album:", error);
      return res.status(500).json({ error: "Failed to delete album" });
    }
  },
);

// Get album by ID
router.get("/:id", attachUserIfPresent, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;

    const album = await prisma.album.findUnique({
      where: { id },
      include: {
        participants: true,
        photos: true,
      },
    });

    if (!album) {
      return res.status(404).json({ error: "Album not found" });
    }

    if (new Date() > album.expiresAt) {
      return res.status(410).json({
        error: "Album has expired",
        expiredAt: album.expiresAt,
      });
    }

    // Generate public URLs for all photos
    const photosWithUrls = album.photos.map((p) => {
      const url = cloudinary.url(p.filePath, {
        secure: true,
      });

      return {
        id: p.id,
        filename: p.filename,
        url: url,
        uploadedBy: p.uploadedBy,
        uploadedAt: p.uploadedAt,
      };
    });

    res.json({
      albumId: album.id,
      name: album.name,
      createdAt: album.createdAt,
      expiresAt: album.expiresAt,
      isCreator: req.user ? album.userId === req.user.userId : false,
      participants: album.participants.map((p) => ({
        displayName: p.displayName,
        joinedAt: p.joinedAt,
      })),
      photos: photosWithUrls,
    });
  } catch (error) {
    console.error("Error fetching album:", error);
    res.status(500).json({ error: "Failed to fetch album" });
  }
});

// Join album (add participant)
router.post(
  "/:id/join",
  attachUserIfPresent,
  async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const { displayName } = req.body;
      const userId = req.user?.userId;
      const guestPayload = readGuestToken(req, id);

      // Check if album exists and is not expired
      const album = await prisma.album.findUnique({
        where: { id },
      });

      if (!album) {
        return res.status(404).json({ error: "Album not found" });
      }

      if (new Date() > album.expiresAt) {
        return res.status(410).json({
          error: "Album has expired",
          expiredAt: album.expiresAt,
        });
      }

      const resolvedDisplayName =
        typeof displayName === "string" && displayName.trim().length > 0
          ? displayName.trim()
          : guestPayload?.displayName;

      if (!resolvedDisplayName && !userId) {
        return res.status(400).json({ error: "Display name is required" });
      }

      if (!userId && resolvedDisplayName) {
        const validationError = validateGuestName(resolvedDisplayName);
        if (validationError) {
          return res.status(400).json({ error: validationError });
        }
      }

      let participant = null;
      let created = false;

      if (userId) {
        participant = await prisma.participant.findFirst({
          where: {
            albumId: id,
            OR: [
              { userId },
              {
                userId: null,
                displayName: resolvedDisplayName || undefined,
              },
            ],
          },
        });

        if (!participant) {
          participant = await prisma.participant.create({
            data: {
              albumId: id,
              displayName: resolvedDisplayName || "Guest",
              userId,
            },
          });
          created = true;
        } else if (participant.userId !== userId) {
          participant = await prisma.participant.update({
            where: { id: participant.id },
            data: {
              userId,
              displayName: resolvedDisplayName || participant.displayName,
            },
          });
        } else if (
          resolvedDisplayName &&
          participant.displayName !== resolvedDisplayName
        ) {
          participant = await prisma.participant.update({
            where: { id: participant.id },
            data: { displayName: resolvedDisplayName },
          });
        }
      } else {
        if (guestPayload) {
          participant = await prisma.participant.findFirst({
            where: {
              albumId: id,
              userId: null,
              displayName: guestPayload.displayName,
            },
          });
        }

        if (!participant) {
          participant = await prisma.participant.create({
            data: {
              albumId: id,
              displayName: resolvedDisplayName || "Guest",
            },
          });
          created = true;
        } else if (
          resolvedDisplayName &&
          participant.displayName !== resolvedDisplayName
        ) {
          participant = await prisma.participant.update({
            where: { id: participant.id },
            data: { displayName: resolvedDisplayName },
          });
        }

        if (resolvedDisplayName) {
          const token = createGuestToken(
            id,
            resolvedDisplayName,
            album.expiresAt,
          );
          setGuestCookie(res, id, token, album.expiresAt);
        }
      }

      res.status(created ? 201 : 200).json({
        participantId: participant!.id,
        displayName: participant!.displayName,
        joinedAt: participant!.joinedAt,
        message: `${participant!.displayName} joined the album`,
      });
    } catch (error) {
      console.error("Error joining album:", error);
      res.status(500).json({ error: "Failed to join album" });
    }
  },
);

export default router;
