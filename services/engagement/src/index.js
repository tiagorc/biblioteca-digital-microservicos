const express = require("express");
const { Pool } = require("pg");
const amqp = require("amqplib");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
let channel;

function requireReader(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

async function connectBroker() {
  const connection = await amqp.connect(process.env.RABBITMQ_URL);
  channel = await connection.createChannel();
  await channel.assertExchange("library.events", "topic", { durable: true });
  await channel.assertExchange("library.events", "topic", { durable: true });
}
connectBroker().catch((error) => console.error("RabbitMQ unavailable:", error.message));

app.get("/health", (_, res) => res.json({ status: "ok", service: "engagement" }));

app.post("/ratings", requireReader, async (req, res) => {
  const { user_id, book_id, score, comment } = req.body;
  if (!user_id || !book_id || !Number.isInteger(score) || score < 1 || score > 5)
    return res.status(400).json({ error: "user_id, book_id and score from 1 to 5 are required" });
  const result = await pool.query(
    `INSERT INTO ratings (user_id, book_id, score, comment)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id, book_id) DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment
     RETURNING *`,
    [user_id, book_id, score, comment]
  );
  if (channel) channel.publish(
    "library.events",
    "engagement.book.rated",
    Buffer.from(JSON.stringify(result.rows[0]))
  );
  res.status(201).json(result.rows[0]);
});

app.get("/ratings", async (req, res) => {
  const result = req.query.book_id
    ? await pool.query("SELECT * FROM ratings WHERE book_id = $1 ORDER BY created_at DESC", [req.query.book_id])
    : await pool.query("SELECT * FROM ratings ORDER BY created_at DESC");
  res.json(result.rows);
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Engagement listening on ${process.env.PORT || 3000}`)
);
