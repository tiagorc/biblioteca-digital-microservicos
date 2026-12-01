const express = require("express");
const { Pool } = require("pg");
const amqp = require("amqplib");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
let channel;

function requireLibrarian(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    if (payload.role !== "librarian") return res.status(403).json({ error: "Librarian role required" });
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

app.get("/health", (_, res) => res.json({ status: "ok", service: "catalog" }));

app.get("/books", async (req, res) => {
  const search = req.query.search;
  const result = search
    ? await pool.query("SELECT * FROM books WHERE title ILIKE $1 OR author ILIKE $1 OR category ILIKE $1 ORDER BY title", [`%${search}%`])
    : await pool.query("SELECT * FROM books ORDER BY title");
  res.json(result.rows);
});

app.get("/books/:id", async (req, res) => {
  const result = await pool.query("SELECT * FROM books WHERE id = $1", [req.params.id]);
  if (!result.rows[0]) return res.status(404).json({ error: "Book not found" });
  res.json(result.rows[0]);
});

app.post("/books", requireLibrarian, async (req, res) => {
  const { title, author, category, synopsis, digital_file } = req.body;
  if (!title || !author || !category) return res.status(400).json({ error: "title, author and category are required" });
  const result = await pool.query(
    "INSERT INTO books (title, author, category, synopsis, digital_file) VALUES ($1,$2,$3,$4,$5) RETURNING *",
    [title, author, category, synopsis, digital_file]
  );
  publish("catalog.book.registered", result.rows[0]);
  res.status(201).json(result.rows[0]);
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Catalog listening on ${process.env.PORT || 3000}`)
);
