import { Request, Response, NextFunction } from "express";

const GLOBAL_ROLES = ["student" , "teacher" , "admin"] as const;
type GlobalRole =(typeof GLOBAL_ROLES)[number]
const permit = (...roles:GlobalRole[])=>{
    return async (req:Request , res:Response, next:NextFunction)=>{
            if(!req.user?.role || !roles.includes(req.user.role)){
                return res.status(403).json({message:"forbidden"})

            }
            next()
            
        }
    }
    
    
export default  permit;