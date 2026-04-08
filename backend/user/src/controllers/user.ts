import { generateToken } from "../config/GenerateToken.js";
import { publishToQueue } from "../config/rabbitmq.js";
import TryCatch from "../config/TryCatch.js";
import { redisClient } from "../index.js";
import type { AuthenticatedTRequest } from "../middleware/isAuth.js";
import { User } from "../Model/User.js";

export const loginUser = TryCatch(async (req, res) => {
  const { email } = req.body;
  const rateLimitKey = `otp:ratelimit:${email}`; // Fixed typo: "opt" -> "otp"

  // Check if rate limit exists
  const rateLimitExists = await redisClient.get(rateLimitKey);

  // FIXED CONDITION: Check if rateLimitExists is truthy, not rateLimitKey
  if (rateLimitExists) {
    res.status(429).json({
      message: "Too many requests. Please wait before requesting new OTP",
    });
    return;
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpKey = `otp:${email}`;

  // Store OTP with 5 minute expiry
  await redisClient.set(otpKey, otp, {
    EX: 300, // 5 minutes in seconds
  });

  // Store rate limit with 1 minute expiry
  await redisClient.set(rateLimitKey, "true", {
    EX: 60, // 1 minute in seconds
  });

  const message = {
    to: email,
    subject: "Your OTP Code",
    body: `Your OTP is ${otp}. It is valid for 5 minutes`,
  };

  await publishToQueue("send-otp", message);

  res.status(200).json({
    message: "OTP sent to your email",
  });
});

export const verifyUser = TryCatch(async (req, res) => {
  const { email, otp: enteredOpt } = req.body;
  if (!email || !enteredOpt) {
    res.status(400).json({
      message: "Email and OTP are Required",
    });
    return;
  }
  const otpKey = `otp:${email}`;
  const storedOtp = await redisClient.get(otpKey);
  if (!storedOtp || storedOtp !== enteredOpt) {
    res.status(400).json({
      message: "Invalid or Expired Otp",
    });
    return;
  }
  await redisClient.del(otpKey);
  let user = await User.findOne({ email });
  if (!user) {
    const name = email.slice(0, 8);
    user = await User.create({
      name,
      email,
    });
  }

  const token = generateToken(user);

  res.json({
    message: "User Verfied",
    user,
    token,
  });
});

export const isProfile = TryCatch(async (req: AuthenticatedTRequest, res) => {
  const user = req.user;

  res.json(user);
});

export const updateName = TryCatch(async (req: AuthenticatedTRequest, res) => {
  const user = await User.findById(req.user?._id);
  if (!user) {
    res.status(404).json({
      message: "Please Login First",
    });
    return;
  }

  // FIXED: Extract name from req.body
  const { name } = req.body;
  
  // Validate that name is provided
  if (!name) {
    res.status(400).json({
      message: "Name is required",
    });
    return;
  }
  
  user.name = name; // Assign the string value, not the whole object
  await user.save();

  const token = generateToken(user);

  res.json({
    message: "User Updated",
    user,
    token,
  });
});

export const getAllUsers = TryCatch(async (req: AuthenticatedTRequest, res) => {
  const users = await User.find();
  res.json(users);
});

export const getAUser = TryCatch(async (req, res) => {
  const user = await User.findById(req.params.id);
  res.json(user);
});
