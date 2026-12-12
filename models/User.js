// ========================================
// CIVICSOS - USER MODEL (MongoDB)
// Supports both frontend login flows:
//   1. Civilian: email + password (or name + password)
//   2. Authority: department (BBMP, BESCOM, BWSSB, Fire Department) + email/authorityId
// ========================================

const mongoose = require("mongoose");
const crypto = require("crypto");

const DEPARTMENTS = ["bbmp", "bwssb", "fire", "bescom"];

const ID_PREFIX = {
    bbmp: "BBMP",
    bwssb: "BWSSB",
    fire: "KFD",
    bescom: "BESCOM"
};

const userSchema = new mongoose.Schema({
    role: { type: String, enum: ["civilian", "authority"], required: true },

    // Civilian & Authority profile fields
    name: { type: String, default: "", maxlength: 100 },
    email: { type: String, default: "", lowercase: true, trim: true, maxlength: 200, index: true },
    phone: { type: String, default: "", maxlength: 20 },
    passwordHash: { type: String, default: "" },
    passwordSalt: { type: String, default: "" },

    // Authority fields
    department: { type: String, enum: [...DEPARTMENTS, ""], default: "" },
    authorityId: { type: String, default: undefined, unique: true, sparse: true },

    // Session token hash
    tokenHash: { type: String, default: "", index: true }

}, { timestamps: true });

userSchema.methods.setPassword = function (password) {
    this.passwordSalt = crypto.randomBytes(16).toString("hex");
    this.passwordHash = crypto.scryptSync(password, this.passwordSalt, 64).toString("hex");
};

userSchema.methods.checkPassword = function (password) {
    if (!this.passwordHash) return false;
    const hash = crypto.scryptSync(password, this.passwordSalt, 64);
    return crypto.timingSafeEqual(hash, Buffer.from(this.passwordHash, "hex"));
};

userSchema.methods.issueToken = function () {
    const token = crypto.randomBytes(32).toString("hex");
    this.tokenHash = User.hashToken(token);
    return token;
};

userSchema.statics.hashToken = function (token) {
    return crypto.createHash("sha256").update(String(token)).digest("hex");
};

userSchema.methods.toPublic = function () {
    return {
        id: this._id,
        role: this.role,
        name: this.name,
        email: this.email || undefined,
        phone: this.phone || undefined,
        department: this.department || undefined,
        authorityId: this.authorityId || undefined
    };
};

const User = mongoose.model("User", userSchema);

module.exports = { User, DEPARTMENTS, ID_PREFIX };
