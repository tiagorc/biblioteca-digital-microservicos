const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
app.use(express.json());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const secret = process.env.JWT_SECRET || "development-secret";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, encodedPassword) {
  const [algorithm, salt, expectedHash] = (encodedPassword || "").split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHash) return false;
  const actualHash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actualHash, "hex"), Buffer.from(expectedHash, "hex"));
}

app.get("/health", (_, res) => res.json({ status: "ok", service: "identity" }));

app.post("/register", async (req, res) => {
  try {
    const { name, email, password, role = "reader" } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "name, email and password are required" });
    if (password.length < 6) return res.status(400).json({ error: "Password must have at least 6 characters" });
    if (!["reader", "librarian"].includes(role)) return res.status(400).json({ error: "Invalid role" });
    const result = await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role",
      [name, email.toLowerCase(), hashPassword(password), role]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Email already registered" });
    res.status(500).json({ error: "Could not register user" });
  }
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const result = await pool.query("SELECT * FROM users WHERE email = $1", [email?.toLowerCase()]);
  const user = result.rows[0];
  if (!user || !verifyPassword(password || "", user.password_hash))
    return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: "2h" });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Identity listening on ${process.env.PORT || 3000}`)
);
