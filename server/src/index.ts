import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { repoRoutes } from './routes/repos';
import { reviewRoutes } from './routes/reviews';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/repos', repoRoutes);
app.use('/api/reviews', reviewRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
