import { Router, Request, Response } from "express";
import multer from "multer";
import cloudinary from "../config/cloudinary";
import prisma from "../db";
import { uploadLimiter } from "../middleware/rateLimiter";
import { attachUserIfPresent } from "../middleware/auth";
import { readGuestToken } from "../utils/guestToken";

const router = Router();

// Helper function to generate public URL
const generatePublicUrl = (publicId: string) => {
  return cloudinary.url(publicId, {
    secure: true,
  });
};

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB max per file
    files: 10, // Max 10 files per request
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/heic"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG, and HEIC allowed."));
    }
  },
});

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
        Object.values(condition).some((value) => value !== undefined),
      ),
    },
  });

  return !!participant;
};

// Upload photos to album (supports multiple files)
router.post(
  "/albums/:albumId/photos",
  uploadLimiter,
  attachUserIfPresent,
  upload.array("photos", 10),
  async (req: Request, res: Response) => {
    try {
      const albumId = req.params.albumId as string;
      const { uploadedBy } = req.body;
      const userId = req.user?.userId;
      const guestPayload = readGuestToken(req, albumId);

      if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
        return res.status(400).json({ error: "No photos provided" });
      }

      const files = req.files as Express.Multer.File[];

      // Check if album exists and is not expired
      const album = await prisma.album.findUnique({
        where: { id: albumId },
      });

      if (!album) {
        return res.status(404).json({ error: "Album not found" });
      }

      if (new Date() > album.expiresAt) {
        return res.status(410).json({ error: "Album has expired" });
      }

      const isParticipant = await isAlbumParticipant(
        albumId,
        userId,
        guestPayload?.displayName,
      );

      if (!isParticipant) {
        return res
          .status(403)
          .json({ error: "Access denied. Not a participant of this album." });
      }

      const uploadedPhotos = [];

      // Upload each file to Cloudinary with authenticated type
      for (const file of files) {
        try {
          const uploadResult = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
              {
                folder: `afterwards/${albumId}`,
                resource_type: "image",
              },
              (error, result) => {
                if (error) reject(error);
                else resolve(result);
              },
            );
            uploadStream.end(file.buffer);
          });

          const cloudinaryResult = uploadResult as any;

          // Save photo metadata to database (store public_id for generating signed URLs later)
          const photo = await prisma.photo.create({
            data: {
              albumId,
              filename: file.originalname,
              filePath: cloudinaryResult.public_id, // Store public_id instead of URL
              uploadedBy:
                uploadedBy || guestPayload?.displayName || "Anonymous",
            },
          });

          uploadedPhotos.push({
            photoId: photo.id,
            filename: photo.filename,
            url: generatePublicUrl(cloudinaryResult.public_id),
            uploadedBy: photo.uploadedBy,
            uploadedAt: photo.uploadedAt,
          });
        } catch (error) {
          console.error(`Error uploading ${file.originalname}:`, error);
        }
      }

      res.status(201).json({
        message: `Successfully uploaded ${uploadedPhotos.length} of ${files.length} photos`,
        photos: uploadedPhotos,
      });
    } catch (error) {
      console.error("Error uploading photos:", error);
      res.status(500).json({ error: "Failed to upload photos" });
    }
  },
);

export default router;
