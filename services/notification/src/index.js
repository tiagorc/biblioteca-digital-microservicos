const amqp = require("amqplib");

async function start() {
  const connection = await amqp.connect(process.env.RABBITMQ_URL);
  const channel = await connection.createChannel();
  await channel.assertExchange("library.events", "topic", { durable: true });
  const queue = await channel.assertQueue("notification.events", { durable: true });
  await channel.bindQueue(queue.queue, "library.events", "lending.loan.created");
  await channel.bindQueue(queue.queue, "library.events", "lending.loan.returned");

  channel.consume(queue.queue, (message) => {
    if (!message) return;
    const event = JSON.parse(message.content.toString());
    const action = event.status === "returned" ? "devolucao registrada" : "emprestimo criado";
    console.log(`[NOTIFICATION] ${action}: livro ${event.book_id}, usuario ${event.user_id}`);
    channel.ack(message);
  });
  console.log("Notification worker listening");
}

start().catch((error) => {
  console.error("Notification worker could not start:", error.message);
  setTimeout(start, 5000);
});
