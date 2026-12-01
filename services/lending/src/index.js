const express = require("express");
const { Pool } = require("pg");
const amqp = require("amqplib");
const axios = require("axios");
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
}
connectBroker().catch((error) => console.error("RabbitMQ unavailable:", error.message));

function publish(routingKey, payload) {
  if (channel) channel.publish("library.events", routingKey, Buffer.from(JSON.stringify(payload)), { persistent: true });
}

app.get("/health", (_, res) => res.json({ status: "ok", service: "lending" }));

app.post("/loans", requireReader, async (req, res) => {
  const { user_id, book_id, days = 14 } = req.body;
  if (!user_id || !book_id) return res.status(400).json({ error: "user_id and book_id are required" });
  if (!Number.isInteger(Number(days)) || Number(days) < 1 || Number(days) > 90)
    return res.status(400).json({ error: "days must be between 1 and 90" });

  try {
    await axios.get(`${process.env.CATALOG_URL}/books/${book_id}`);
  } catch (error) {
    if (error.response?.status === 404) return res.status(404).json({ error: "Book not found" });
    return res.status(503).json({ error: "Catalog service unavailable" });
  }

  const active = await pool.query(
    "SELECT id FROM loans WHERE user_id = $1 AND book_id = $2 AND status = 'active'",
    [user_id, book_id]
  );
  if (active.rows[0]) return res.status(409).json({ error: "This book already has an active loan" });

  const dueAt = new Date(Date.now() + Number(days) * 86400000);
  const result = await pool.query(
    "INSERT INTO loans (user_id, book_id, due_at) VALUES ($1,$2,$3) RETURNING *",
    [user_id, book_id, dueAt]
  );
  publish("lending.loan.created", result.rows[0]);
  res.status(201).json(result.rows[0]);
});

app.get("/loans", requireReader, async (req, res) => {
  const result = req.query.user_id
    ? await pool.query("SELECT * FROM loans WHERE user_id = $1 ORDER BY borrowed_at DESC", [req.query.user_id])
    : await pool.query("SELECT * FROM loans ORDER BY borrowed_at DESC");
  res.json(result.rows);
});

app.post("/loans/:id/return", requireReader, async (req, res) => {
  const result = await pool.query(
    "UPDATE loans SET status = 'returned', returned_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'active' RETURNING *",
    [req.params.id]
  );
  if (!result.rows[0]) return res.status(404).json({ error: "Active loan not found" });
  publish("lending.loan.returned", result.rows[0]);
  res.json(result.rows[0]);
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Lending listening on ${process.env.PORT || 3000}`)
);
