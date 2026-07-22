import User from "../models/user.model.js";
import jwt from "jsonwebtoken";

async function register(req, res) {
    const { email, password, name } = req.body;

    const isExistingUser = await User.findOne({ email });

    if (isExistingUser) {
        return res.status(400).json({
            status: "fail",
            message: "User already exists"
        });
    }

    const user = await User.create({
        email,
        password,
        name
    });

    const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "3d" }
    );

    res.cookie("token", token);

    return res.status(201).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    });
}

async function login(req, res) {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");

    if (!user) {
        return res.status(400).json({
            status: "fail",
            message: "User not found"
        });
    }

    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
        return res.status(400).json({
            status: "fail",
            message: "Incorrect password"
        });
    }

    const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "3d" }
    );

    res.cookie("token", token);

    return res.status(200).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    });
}

// async function logout(req, res) {
//     const token = req.cookies.token;

//     if (!token) {
//         return res.status(400).json({
//             message: "No token found"
//         });
//     }

//     res.clearCookie("token");

//     return res.status(200).json({
//         message: "Logged out successfully"
//     });
// }

export { register, login  };