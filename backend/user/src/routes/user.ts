import express from "express";
import { getAllUsers, getAUser, isProfile, loginUser, updateName, verifyUser } from "../controllers/user.js";
import { isAuth } from "../middleware/isAuth.js";

const router = express.Router();

router.post("/login", loginUser);
router.post("/verify", verifyUser);
router.get("/me", isAuth, isProfile);
router.get("/user/all", isAuth, getAllUsers);
router.get("/user/:id",  getAUser);
router.post("/update/user", isAuth, updateName)


export default router;
