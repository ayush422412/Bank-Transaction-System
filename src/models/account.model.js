import mongoose from "mongoose";
import User from "./user.model.js";

const accountSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Account must belong to a user"],
      index: true
    },

    status: {
      type: String,
      enum: {
        values: ["ACTIVE", "INACTIVE", "FROZEN"],
        message: "{VALUE} is not a valid account status",
      },
      default: "ACTIVE",
    },

    currency: {
      type: String,
      required: [true, "Currency is required"],
      default: "INR",
    },
  },
  {
    timestamps: true,
  }
);

accountSchema.createIndex({user:1, status:1});

const accountModel = mongoose.model("Account", accountSchema);

export default accountModel;