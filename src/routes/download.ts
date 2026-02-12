import { Router, Request, Response } from "express";
import archiver from "archiver";
import cloudinary from "../config/cloudinary";
import prisma from "../db";
import axios from "axios";
import { attachUserIfPresent } from "../middleware/auth";
import { readGuestToken } from "../utils/guestToken";

const router = Router();

// Helper function to generate Cloudinary public URL
const getCloudinaryUrl = (publicId: string): string => {
  return cloudinary.url(publicId, {
    secure: true,
  });
};

// Helper to check if user is a participant of the album
const isAlbumParticipant = async (
  albumId: string,
  userId: string | undefined,
  displayName: string | undefined,
) => {
  if (!userId && !displayName) {
    return false;
  }

  const participant = await prisma.participant.findFirst({
    where: {
      albumId,
      OR: [
        { userId: userId || undefined },
        { displayName: displayName || undefined },
      ].filter((condition) =>
        Object.values(condition).some((v) => v !== undefined),
      ),
    },
  });
  return !!participant;
};

// Download all photos from an album as ZIP
router.get(
  "/albums/:id/download",
  attachUserIfPresent,
  async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const userId = req.user?.userId;
      const displayName = req.query.displayName as string | undefined; // From query params
      const guestPayload = readGuestToken(req, id);
      const resolvedDisplayName = displayName || guestPayload?.displayName;

      // Fetch album with photos and participants
      const album = await prisma.album.findUnique({
        where: { id },
        include: {
          photos: true,
          participants: true,
        },
      });

      if (!album) {
        return res.status(404).json({ error: "Album not found" });
      }

      if (new Date() > album.expiresAt) {
        return res.status(410).json({ error: "Album has expired" });
      }

      // Verify user is a participant
      const isParticipant = await isAlbumParticipant(
        id,
        userId,
        resolvedDisplayName,
      );
      if (!isParticipant) {
        return res
          .status(403)
          .json({ error: "Access denied. Not a participant of this album." });
      }

      if (album.photos.length === 0) {
        return res.status(400).json({ error: "No photos in this album" });
      }

      // Set response headers for ZIP download
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${album.name ? album.name.replace(/[^a-z0-9]/gi, "_") : "album"}.zip"`,
      );

      // Create ZIP archive
      const archive = archiver("zip", {
        zlib: { level: 9 }, // Maximum compression
      });

      // Pipe archive to response
      archive.pipe(res);

      // Download and add each photo to the archive
      for (const photo of album.photos) {
        try {
          const imageUrl = getCloudinaryUrl(photo.filePath);
          const response = await axios.get(imageUrl, {
            responseType: "arraybuffer",
          });
          archive.append(Buffer.from(response.data), {
            name: photo.filename,
          });
        } catch (error) {
          console.error(`Error downloading photo ${photo.id}:`, error);
        }
      }

      // Finalize the archive
      await archive.finalize();
    } catch (error) {
      console.error("Error creating ZIP:", error);
      res.status(500).json({ error: "Failed to create ZIP file" });
    }
  },
);

// Download single photo
router.get(
  "/photos/:id/download",
  attachUserIfPresent,
  async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const userId = req.user?.userId;
      const displayName = req.query.displayName as string | undefined; // From query params

      const photo = await prisma.photo.findUnique({
        where: { id },
        include: {
          album: {
            include: {
              participants: true,
            },
          },
        },
      });

      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Check if album is expired
      if (new Date() > photo.album.expiresAt) {
        return res.status(410).json({ error: "Album has expired" });
      }

      // Verify user is a participant
      const guestPayload = readGuestToken(req, photo.album.id);
      const resolvedDisplayName = displayName || guestPayload?.displayName;
      const isParticipant = await isAlbumParticipant(
        photo.album.id,
        userId,
        resolvedDisplayName,
      );
      if (!isParticipant) {
        return res
          .status(403)
          .json({ error: "Access denied. Not a participant of this album." });
      }

      // Generate signed URL and fetch the image from Cloudinary
      const imageUrl = getCloudinaryUrl(photo.filePath);
      const response = await axios.get(imageUrl, {
        responseType: "arraybuffer",
      });

      // Set proper headers for download with original filename
      res.setHeader(
        "Content-Type",
        response.headers["content-type"] || "image/jpeg",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${photo.filename}"`,
      );
      res.send(Buffer.from(response.data));
    } catch (error) {
      console.error("Error downloading photo:", error);
      res.status(500).json({ error: "Failed to download photo" });
    }
  },
);

export default router;
