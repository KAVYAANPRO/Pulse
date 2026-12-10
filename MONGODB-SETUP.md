# Connecting MongoDB to PULSE (Step-by-Step Guide)

> **Important for IAIB 2026 FitStreak Screening**:
> The official FitStreak screening rules require a **live no-login app tested in Incognito** where F1–F6 work with zero accounts or external servers. PULSE already works 100% locally via IndexedDB (`Dexie`). Use this MongoDB guide if you want optional cloud sync for your own personal deployment **after** or **separate from** the no-login screening flow.

---

## Step 1: Create a Free MongoDB Atlas Cluster

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and sign up / sign in.
2. Click **Create** -> choose **M0 Free** shared cluster.
3. Pick a cloud provider & region closest to you, name the cluster `pulse-cluster`, and click **Create Deployment**.
4. In **Database Access**, create a database user (e.g., `pulse_admin`) with a strong password.
5. In **Network Access**, add your IP address (or `0.0.0.0/0` for cloud hosting like Render/Railway).
6. Click **Connect** -> **Drivers** -> copy your connection string:
   ```text
   mongodb+srv://pulse_admin:<PASSWORD>@pulse-cluster.xxxxx.mongodb.net/pulse?retryWrites=true&w=majority
   ```

---

## Step 2: Create a Minimal Node.js + Express + Mongoose API

Create a separate folder `pulse-server/` outside the static frontend:

```bash
mkdir pulse-server
cd pulse-server
npm init -y
npm install express mongoose cors bcryptjs jsonwebtoken dotenv
```

Create `pulse-server/.env`:

```env
PORT=4000
MONGODB_URI=mongodb+srv://pulse_admin:<PASSWORD>@pulse-cluster.xxxxx.mongodb.net/pulse?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
```

Create `pulse-server/server.js`:

```js
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json());

await mongoose.connect(process.env.MONGODB_URI);

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
});

const activitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  id: { type: String, required: true },
  date: { type: String, required: true },
  typeId: { type: String, required: true },
  durationSeconds: { type: Number, required: true },
  energy: { type: Number, required: true, min: 1, max: 5 },
  note: String,
  source: String,
  createdAt: Number,
  updatedAt: Number,
});

const User = mongoose.model('User', userSchema);
const Activity = mongoose.model('Activity', activitySchema);

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password || password.length < 8) {
    return res.status(400).json({ message: 'Valid email and 8+ char password required.' });
  }
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ message: 'Email already registered.' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ email, passwordHash });
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

app.listen(process.env.PORT || 4000, () => {
  console.log(`PULSE MongoDB API running on port ${process.env.PORT || 4000}`);
});
```

---

## Step 3: Connect the PULSE Frontend

In `e:\Pulse\.env.local`, add:

```env
VITE_API_URL=http://localhost:4000
```

Restart `npm run dev` — the **Sign in** page in `src/features/auth/LoginView.tsx` will automatically send requests to your MongoDB API!
