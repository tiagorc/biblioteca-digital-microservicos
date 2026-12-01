const express = require("express");
const { Pool } = require("pg");
const amqp = require("amqplib");

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function consumeEvents() {
  const connection = await amqp.connect(process.env.RABBITMQ_URL);
  const channel = await connection.createChannel();
  await channel.assertExchange("library.events", "topic", { durable: true });
  const queue = await channel.assertQueue("reporting.events", { durable: true });
  await channel.bindQueue(queue.queue, "library.events", "#");

  channel.consume(queue.queue, async (message) => {
    if (!message) return;
    const fields = message.fields;
    let payload = {};
    try {
      payload = JSON.parse(message.content.toString());
    } catch {
      payload = { raw: message.content.toString() };
    }
    await pool.query(
      "INSERT INTO metrics (event_type, payload) VALUES ($1,$2)",
      [fields.routingKey, payload]
    );
    channel.ack(message);
  });
}
consumeEvents().catch((error) => console.error("RabbitMQ unavailable:", error.message));

app.get("/health", (_, res) => res.json({ status: "ok", service: "reporting" }));

app.get("/summary", async (_, res) => {
  const result = await pool.query(
    `SELECT event_type, COUNT(*)::int AS total
     FROM metrics
     GROUP BY event_type
     ORDER BY total DESC`
  );
  res.json({
    total_events: result.rows.reduce((sum, row) => sum + row.total, 0),
    by_event: result.rows
  });
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Reporting listening on ${process.env.PORT || 3000}`)
);
