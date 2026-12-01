const express = require("express");
const axios = require("axios");
const redis = require("redis");
const amqp = require("amqplib");

const app = express();
const client = redis.createClient({ url: process.env.REDIS_URL });
const scores = new Map();

client.connect().catch((error) => console.error("Redis unavailable:", error.message));

async function consumeEvents() {
  const connection = await amqp.connect(process.env.RABBITMQ_URL);
  const channel = await connection.createChannel();
  await channel.assertExchange("library.events", "topic", { durable: true });
  const queue = await channel.assertQueue("recommendation.events", { durable: true });
  await channel.bindQueue(queue.queue, "library.events", "engagement.book.rated");
  await channel.bindQueue(queue.queue, "library.events", "lending.loan.created");

  channel.consume(queue.queue, (message) => {
    if (!message) return;
    const event = JSON.parse(message.content.toString());
    if (event.book_id) {
      const key = String(event.book_id);
      scores.set(key, (scores.get(key) || 0) + (event.score || 1));
    }
    channel.ack(message);
  });
}
consumeEvents().catch((error) => console.error("RabbitMQ unavailable:", error.message));

app.get("/health", (_, res) => res.json({ status: "ok", service: "recommendation" }));

app.get("/users/:userId", async (req, res) => {
  const cacheKey = `recommendations:user:${req.params.userId}`;
  const cached = await client.get(cacheKey).catch(() => null);
  if (cached) return res.json(JSON.parse(cached));

  const response = await axios.get(`${process.env.CATALOG_URL}/books`);
  const ranked = response.data
    .map((book) => ({ ...book, recommendation_score: scores.get(String(book.id)) || 0 }))
    .sort((a, b) => b.recommendation_score - a.recommendation_score)
    .slice(0, 5);

  await client.set(cacheKey, JSON.stringify(ranked), { EX: 300 }).catch(() => null);
  res.json(ranked);
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Recommendation listening on ${process.env.PORT || 3000}`)
);
