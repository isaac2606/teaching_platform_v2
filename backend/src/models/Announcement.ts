import mongoose, { Document, Schema } from "mongoose";
export interface IAnnouncement extends Document {
  title: string;
  description?: string;
  teacher: mongoose.Types.ObjectId;
  hubs: mongoose.Types.ObjectId[];
  targetClasses?: mongoose.Types.ObjectId[];
  imageUrl?: string;
  isPinned?:boolean;
  createdAt?: Date;
  
  updatedAt?: Date;
}


const AnnouncementSchema = new mongoose.Schema({
    
    title:{
        type:String,
        required:true
    },
    description:{
        type:String,
    },
    teacher:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    hubs:[{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Hub",
        required:true
    }],
    targetClasses: [{
        type:mongoose.Schema.Types.ObjectId,
        ref: "Class"
    }],
    imageUrl:{
        type:String,
        default:""
    },
    isPinned: {          
    type: Boolean,
    default: false,
  },

     
  },

    { timestamps:true })


export default mongoose.model<IAnnouncement>("Announcement",AnnouncementSchema );