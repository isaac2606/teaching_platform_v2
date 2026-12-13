import { Request, Response } from "express";
import Announcement from "../models/Announcement";
import Hub from "../models/Hub";
import { z } from "zod";


export const pinAnnouncementSchema = z.object({
  isPinned: z.boolean(),
}).strict();

const addAnnouncement = async (req: Request, res: Response) => {
    try {
        if (!req.user?.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const hubIds = Array.isArray(req.body.hubIds) ? req.body.hubIds : [req.body.hubIds];
        const imagePath = req.file ? req.file.path : "";

        let targetClasses = [];
        if (req.body.targetClasses) {
            try {
                targetClasses = JSON.parse(req.body.targetClasses);
            } catch (e) {
                targetClasses = Array.isArray(req.body.targetClasses) ? req.body.targetClasses : [req.body.targetClasses];
            }
        }

        const announcement = new Announcement({
            title: req.body.title,
            description: req.body.description,
            teacher: req.user.userId,
            imageUrl: imagePath,
            hubs: hubIds,
            targetClasses: targetClasses
        });

        const savedAnnouncement = await announcement.save();
        
        await Hub.updateMany(
            { _id: { $in: hubIds } },
            { $push: { announcements: savedAnnouncement._id } }
        );

        res.status(200).json({
            message: "announcement added succesfully",
            announcement: savedAnnouncement
        });
    } catch (err) {
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json("An unknown error occurred");
    }
  }
};

const getAllAnnouncements = async (req: Request, res: Response) => {
    try {
        const anounc = await Announcement.find({});
        res.status(200).json(anounc);
    } catch (err) {
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json("An unknown error occurred");
    }
  }
};

const getHubFeed = async (req: Request, res: Response) => {
    try {
        const params :any = {};
        if(req.params.hubId){
            params.hubId = req.params.hubId;
        }
        const feed = await Announcement.find({ hubs : params.hubId})
            .populate("teacher", "email");
            
        const hub = await Hub.findById(req.params.hubId);
        if (!hub) {
            return res.status(404).json({ message: "Hub not found" });
        }
        
        res.status(200).json(feed);
    } catch (err) {
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json("An unknown error occurred");
    }
  }
};


const pinAnnouncement = async (req: Request, res: Response) => {
    try {
        const result = pinAnnouncementSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                message: "Validation failed",
                errors: result.error.flatten().fieldErrors,
            });
        }

        const { isPinned } = result.data;
        const announcement = await Announcement.findByIdAndUpdate(
            req.params.id,
            { isPinned },
            { new: true }
        );

        if (!announcement) {
            return res.status(404).json({ message: "Announcement not found" });
        }

        return res.status(200).json({
            message: `Announcement ${isPinned ? "pinned" : "unpinned"} successfully`,
            announcement,
        });
    } catch (err) {
        return res.status(500).json({
            message: "Server error",
            error: err instanceof Error ? err.message : "Unknown error",
        });
    }
};

export {
    addAnnouncement,
    getAllAnnouncements,
    getHubFeed,
    pinAnnouncement,
};
