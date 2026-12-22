import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import dataRouter from './routes/data.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api', dataRouter);

app.use((req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.path}` }));

app.listen(PORT, () => {
  console.log(`SupplyTrace API listening on http://localhost:${PORT}`);
});
