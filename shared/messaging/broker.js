const amqp = require('amqplib');

const EXCHANGES = {
  ORDERS:   'orders.topic',
  PRODUCTS: 'products.topic',
};

const QUEUES = {
  ORDER_CREATED:    'order.created',
  ORDER_COMPLETED:  'order.completed',
  ORDER_FAILED:     'order.failed',
  INVENTORY_UPDATE: 'inventory.update',
};

class MessageBroker {
  constructor() {
    this.connection = null;
    this.channel    = null;
  }

  async connect(retries = 15) {
    const url = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
    for (let i = 0; i < retries; i++) {
      try {
        this.connection = await amqp.connect(url);
        this.channel    = await this.connection.createChannel();
        this.channel.prefetch(10);

        for (const ex of Object.values(EXCHANGES)) {
          await this.channel.assertExchange(ex, 'topic', { durable: true });
        }
        for (const q of Object.values(QUEUES)) {
          await this.channel.assertQueue(q, { durable: true });
        }

        await this.channel.bindQueue(QUEUES.ORDER_CREATED,    EXCHANGES.ORDERS,   'order.created');
        await this.channel.bindQueue(QUEUES.ORDER_COMPLETED,  EXCHANGES.ORDERS,   'order.completed');
        await this.channel.bindQueue(QUEUES.ORDER_FAILED,     EXCHANGES.ORDERS,   'order.failed');
        await this.channel.bindQueue(QUEUES.INVENTORY_UPDATE, EXCHANGES.PRODUCTS, 'inventory.update');

        console.log('[broker] Connected and topology declared');
        this.connection.on('error', (err) => console.error('[broker] Connection error:', err.message));
        this.connection.on('close', ()    => console.warn('[broker] Connection closed'));
        return;
      } catch (err) {
        console.warn(`[broker] Connect attempt ${i + 1}/${retries} failed: ${err.message}`);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    throw new Error('[broker] Could not connect to RabbitMQ after maximum retries');
  }

  async publish(exchange, routingKey, payload) {
    if (!this.channel) throw new Error('[broker] Not connected');
    const buf = Buffer.from(JSON.stringify(payload));
    this.channel.publish(exchange, routingKey, buf, {
      persistent:  true,
      contentType: 'application/json',
    });
  }

  async subscribe(queue, handler) {
    if (!this.channel) throw new Error('[broker] Not connected');
    await this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const payload = JSON.parse(msg.content.toString());
        await handler(payload);
        this.channel.ack(msg);
      } catch (err) {
        console.error(`[broker] Handler error on queue "${queue}":`, err.message);
        this.channel.nack(msg, false, false);
      }
    });
  }

  async close() {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch (_) {}
  }
}

module.exports = { MessageBroker, EXCHANGES, QUEUES };
