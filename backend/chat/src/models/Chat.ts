import mongoose, { Document, Schema } from "mongoose";

export interface IChat extends Document {
  users: string[];
  latestMessage: {
    text: string;
    sender: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const schema: Schema<IChat> = new Schema(
  {
    users: [
      {
        type: String, // ✅ Must be capital String
        required: true,
      },
    ],
    latestMessage: {
      text: {
        type: String,
      },
      sender: {
        type: String,
      },
    },
  },
  { timestamps: true }, // ✅ for createdAt & updatedAt
);

export const Chat = mongoose.model<IChat>("Chat", schema);
