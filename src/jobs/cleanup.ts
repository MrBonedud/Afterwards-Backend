import cron from "node-cron";
import prisma from "../db";
import cloudinary from "../config/cloudinary";

export const startCleanupJob = () => {
  // Run every hour
  cron.schedule("0 * * * *", async () => {
    console.log("Running cleanup job...");

    try {
      // Find all expired albums
      const expiredAlbums = await prisma.album.findMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
        include: {
          photos: true,
        },
      });

      if (expiredAlbums.length === 0) {
        console.log("No expired albums to clean up");
        return;
      }

      console.log(`Found ${expiredAlbums.length} expired album(s)`);

      // Delete photos from Cloudinary and database
      for (const album of expiredAlbums) {
        // Only attempt Cloudinary deletion if album has photos
        if (album.photos.length > 0) {
          try {
            await cloudinary.api.delete_resources_by_prefix(
              `afterwards/${album.id}`,
            );
            await cloudinary.api.delete_folder(`afterwards/${album.id}`);
            console.log(`✓ Deleted Cloudinary folder for album ${album.id}`);
          } catch (error: any) {
            // Ignore 404 errors (folder doesn't exist)
            if (error?.error?.http_code !== 404) {
              console.error(
                `✗ Error deleting Cloudinary folder for album ${album.id}:`,
                error?.error?.message,
              );
            }
          }
        }

        // Delete album from database
        await prisma.album.delete({
          where: { id: album.id },
        });

        console.log(`✓ Deleted album ${album.id} from database`);
      }

      console.log("✓ Cleanup job completed");
    } catch (error) {
      console.error("✗ Error in cleanup job:", error);
    }
  });

  console.log("Cleanup job scheduled (runs every hour)");
};
