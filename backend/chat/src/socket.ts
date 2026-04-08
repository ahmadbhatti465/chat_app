import { Server } from "socket.io";
import { createServer } from "http";
import { Messages } from "./models/Messages.js";

let io: Server;

// Maintain mapping of chat rooms and users (optional)
const onlineUsers = new Map<string, Set<string>>();

export const initSocket = (server: any) => {
  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    socket.on("setup", (userId: string) => {
      socket.join(userId);
      if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
      onlineUsers.get(userId)!.add(socket.id);
    });

    socket.on("join chat", (chatId: string) => {
      socket.join(chatId);
    });

    socket.on("typing", (chatId: string) => {
      socket.to(chatId).emit("typing");
    });

    socket.on("stop typing", (chatId: string) => {
      socket.to(chatId).emit("stop typing");
    });

    socket.on("new message", (newMessage: any) => {
      const chatId = newMessage.chatId;
      // broadcast to everyone in this chat room except sender
      socket.to(chatId).emit("message received", newMessage);
    });

    socket.on("message seen", async ({ chatId, messageId, userId }: any) => {
      try {
        await Messages.findByIdAndUpdate(messageId, {
          seen: true,
          seenAt: new Date(),
        });
        socket.to(chatId).emit("message seen", { messageId, userId });
      } catch (err) {
        console.error("Failed to mark message seen", err);
      }
    });

    socket.on("disconnect", () => {
      // remove socket from onlineUsers map
      for (const [userId, sockets] of onlineUsers.entries()) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          if (sockets.size === 0) onlineUsers.delete(userId);
          break;
        }
      }
      console.log("Socket disconnected", socket.id);
    });
  });
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};
