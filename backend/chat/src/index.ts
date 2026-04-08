import express from "express";
import dotenv from "dotenv";
import connectDb from "./config/db.js";
import ChatRoutes from "./routes/Chat.js";
import cors from 'cors';

dotenv.config();

connectDb();

const app = express();

app.use(express.json());
app.use(cors());

app.use("/api/v1", ChatRoutes);

const port = process.env.PORT || 5002;

// create HTTP server and attach socket.io
import http from "http";
import { initSocket } from "./socket.js";

const server = http.createServer(app);
initSocket(server);

server.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
