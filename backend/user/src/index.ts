import express from 'express';
import dotenv from 'dotenv';
import connectDb from './config/db.js';
import { createClient } from 'redis';
import userRoutes from './routes/user.js';
import { connectRabbitMQ } from './config/rabbitmq.js';
import cors from 'cors'

dotenv.config();

connectDb();
connectRabbitMQ();

// Create Redis Client
if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL is not defined in .env");
}

export const redisClient = createClient({
  url: process.env.REDIS_URL,
});

// Redis Error Handling
redisClient.on("error", (err) => {
  console.error("Redis Error:", err);
});

// Connect Redis
await redisClient.connect();
console.log("Redis Connected Successfully");

const app = express();

// IMPORTANT: Add this middleware to parse JSON requests
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Optional: for form data
app.use(cors());

// Fix the route mounting - add a leading slash
app.use("/api/v1", userRoutes);  // Changed from "api/v1" to "/api/v1"

const port = process.env.PORT || 3000; // Add a default port

app.listen(port, () => {
    console.log(`Server is listening on port ${port}`);
});