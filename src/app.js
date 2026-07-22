import express from "express";
import authRoutes from "./routes/auth.routes.js";
import cookieParser from "cookie-parser"; // Import cookie-parser

const app = express();
app.use(express.json());    
app.use(cookieParser()); // Add this line to use cookie-parser middleware

app.use("/api/auth", authRoutes);

export default app;