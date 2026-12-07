require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const redis = require('redis');
const authRoutes = require('./routes/auth');

const app = express();
const prisma = new PrismaClient();
const redisClient = redis.createClient({ url: 'redis://127.0.0.1:6379' });

redisClient.connect().catch(console.error);

app.use(express.json());

// Simple health check
app.get('/health', (req, res) => res.status(200).json({ status: 'OK' }));

// Auth routes
app.use('/api/v1/auth', authRoutes);

// Placeholder API routes
app.get('/api/v1/tasks', async (req, res) => {
  const tasks = await prisma.task.findMany();
  res.json(tasks);
});

const PORT = 4000;
app.listen(PORT, () => console.log(`Backend running on http://127.0.0.1:${PORT}`));
