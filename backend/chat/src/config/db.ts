import mongoose from "mongoose";

const connectDb = async()=>{
    const url = process.env.MONGO_URI;

    if(!url){
        throw new Error("MONGO_URI is not defined in environment variable");
    }

    try {
        await mongoose.connect(url, {
            dbName:"chatapp"
        })
        console.log("Connected to mongoDB")
    } catch (error) {
        console.error("Failed to connet to DB ", error);
        process.exit(1);
    }
}

export default connectDb;