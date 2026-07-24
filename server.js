import app from "./src/app.js";
import dotenv from "dotenv";
import connectDB from "./src/config/db.js";
import User from "./src/models/user.model.js";
dotenv.config();
connectDB();

let systemUser = await User.findOne({ systemUser: true }).select("+systemUser");

if (!systemUser) {
    systemUser = await User.create({
        name: "System",
        email: "system@bank.com",
        password: hashedPassword,
        systemUser: true
    });

    await Account.create({
        user: systemUser._id
    });
}


app.listen(3000,()=>{
    console.log("Server is running on port 3000");
})