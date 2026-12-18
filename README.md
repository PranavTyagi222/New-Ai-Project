# FinWise AI — AI-Powered Financial Decision & Health Companion

**Team Synapse | KIET University | MSE-2 Project**

FinWise AI helps students and young professionals make smarter purchase decisions by simulating different payment scenarios before spending money.

---

## Features

✅ **Purchase Simulator** — Compare upfront, EMI, and delayed purchase scenarios  
✅ **Real-Time Financial Calculations** — Accurate EMI math using Python Decimal  
✅ **AI Financial Insights** — Powered by Groq API with offline fallback  
✅ **Savings Goal Tracking** — Understand how purchases delay your goals  
✅ **Decision History** — Review past decisions and build better habits  
✅ **Professional Fintech UI** — Modern dark theme with Tailwind CSS  
✅ **Persistent Storage** — SQLite database with full profile management  

---

## Tech Stack

### Frontend
- **React 18** with Vite
- **Tailwind CSS** for styling
- **React Router** for navigation
- **Lucide React** for icons

### Backend
- **Python 3.11+** (tested on Python 3.14)
- **FastAPI** with Pydantic v2 validation
- **SQLAlchemy 2.0** with SQLite
- **Groq API** for AI explanations (optional)
- **bcrypt** for password hashing
- **JWT** for authentication

---

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── core/          # Config, security
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── routers/       # API endpoints
│   │   ├── services/      # Calculator + AI
│   │   └── main.py        # FastAPI app
│   ├── tests/             # Pytest suite
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI
│   │   ├── contexts/      # AuthContext
│   │   ├── pages/         # Route pages
│   │   ├── services/      # API client
│   │   └── main.jsx
│   └── package.json
└── README.md
```

---

## Installation & Setup

### Prerequisites

- **Python 3.11+** ([Download](https://www.python.org/downloads/))
- **Node.js 18+** ([Download](https://nodejs.org/))
- **npm** (comes with Node.js)

### 1. Clone or Extract Project

```powershell
cd "C:\Users\prana\OneDrive\Desktop\New Ai Project"
```

### 2. Backend Setup

```powershell
cd backend

# Install Python dependencies
py -m pip install -r requirements.txt

# Create .env file (copy from .env.example)
Copy-Item .env.example .env

# Optional: Add your Groq API key to .env
# GROQ_API_KEY=your_groq_api_key_here
```

### 3. Frontend Setup

```powershell
cd ../frontend

# Install npm dependencies
npm install
```

---

## Running the Application

### Option A: Using Startup Scripts (Recommended)

**Terminal 1 — Start Backend:**
```powershell
.\start_backend.ps1
```

Backend runs on: **http://localhost:8000**  
API Docs: **http://localhost:8000/docs**

**Terminal 2 — Start Frontend:**
```powershell
.\start_frontend.ps1
```

Frontend runs on: **http://localhost:5173**

### Option B: Manual Commands

**Backend:**
```powershell
cd backend
py -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend:**
```powershell
cd frontend
npm run dev
```

---

## Testing

### Backend Tests

```powershell
cd backend
py -m pytest tests/ -v
```

**Test Coverage:**
- ✅ 22 passing tests
- ✅ Financial calculator tests (EMI, surplus, risk assessment)
- ✅ API endpoint tests (auth, baseline, simulator, decisions)
- ✅ Full user journey integration tests

All tests run against an in-memory SQLite database and clean up automatically.

---

## API Documentation

Visit **http://localhost:8000/docs** when the backend is running to see the full interactive Swagger API documentation.

### Key Endpoints

**Authentication:**
- `POST /api/v1/auth/register` — Create account
- `POST /api/v1/auth/login` — Login
- `GET /api/v1/auth/me` — Get current user

**Financial Profile:**
- `GET /api/v1/baseline` — Get profile
- `POST /api/v1/baseline` — Save profile

**Purchase Simulator:**
- `POST /api/v1/decisions/simulate` — Run simulation
- `POST /api/v1/decisions/log` — Save decision
- `GET /api/v1/decisions/log` — Get decision history

---

## Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
# Optional: Add your Groq API key for AI-powered explanations
GROQ_API_KEY=your_groq_api_key_here

# AI model (default works fine)
AI_MODEL_NAME=llama3-8b-8192

# Change this in production
SECRET_KEY=change_this_to_a_long_random_secret_key

# Database (SQLite by default)
DATABASE_URL=sqlite:///./finwise.db
```

**Note:** The app works perfectly without a Groq API key — it will use deterministic Python-based financial explanations instead.

---

## Usage Guide

### 1. Register / Login

Create an account or sign in.

### 2. Set Up Financial Profile

Go to **Profile** and enter:
- Monthly income
- Fixed expenses
- Current savings
- Minimum safety buffer
- Recurring commitments (EMIs, subscriptions)
- Savings goals

### 3. Run Purchase Simulator

Go to **Simulator** and enter:
- Item name
- Purchase amount
- Payment type (Upfront, EMI, or Subscription)
- EMI tenure and interest rate (if applicable)

### 4. Review Scenarios

Compare:
- **Status Quo** — Don't buy anything
- **Upfront Purchase** — Pay full amount now
- **EMI Plan** — Pay in monthly installments
- **Delayed Purchase** — Wait 2 months, then buy

### 5. Get AI Analysis

Read the financial explanation covering:
- Affordability
- Risks
- Liquidity impact
- Advantages and disadvantages
- Recommendations

### 6. Record Your Decision

Choose: **Proceed**, **Modify**, **Delay**, or **Skip**

### 7. Review History

Go to **History** to see all past decisions.

---

## Key Features Explained

### Financial Calculation Engine

All monetary calculations are done using **Python's Decimal** class for precision.

**EMI Formula (Reducing Balance):**
```
EMI = P × r × (1+r)^n / ((1+r)^n − 1)
```

Where:
- P = Principal
- r = Monthly interest rate
- n = Tenure (months)

**Surplus Calculation:**
```
Monthly Surplus = Income − Fixed Expenses − Commitments
```

**Risk Assessment:**
- **Low:** Surplus > 20% of income AND buffer above minimum
- **Medium:** Surplus > 10% of income OR buffer safe
- **High:** Surplus > 0 but tight
- **Very High:** Negative surplus OR buffer below minimum

### AI Integration

If a Groq API key is configured:
- Sends pre-calculated financial metrics to Groq's LLM
- Receives a natural language explanation
- **The AI never performs calculations** — it only explains the Python results

If no API key:
- Generates a deterministic rule-based explanation
- Fully functional without any AI service

---

## Troubleshooting

### Backend won't start

**Error:** `ModuleNotFoundError`

**Solution:**
```powershell
cd backend
py -m pip install -r requirements.txt
```

### Frontend won't start

**Error:** `ENOENT` or missing modules

**Solution:**
```powershell
cd frontend
npm install
```

### Database issues

Delete and recreate:
```powershell
Remove-Item backend\finwise.db
```

The database will auto-initialize on next backend startup.

### Port conflicts

If port 8000 or 5173 is in use:

**Backend:** Change `--port 8000` in `start_backend.ps1`  
**Frontend:** Change `server.port` in `frontend/vite.config.js`

---

## Production Deployment

### Backend

1. Set production environment variables
2. Use a real SECRET_KEY (generate with `openssl rand -hex 32`)
3. Consider PostgreSQL instead of SQLite
4. Use a WSGI server like Gunicorn

```bash
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker
```

### Frontend

```powershell
cd frontend
npm run build
```

Serve the `dist/` folder with Nginx or any static host.

---

## Known Limitations

- SQLite is single-user — use PostgreSQL for multi-user production
- No email verification (add if deploying publicly)
- No password reset flow (implement if needed)
- AI API has rate limits (handle gracefully or upgrade plan)

---

## Contributing

This is an MSE-2 project for KIET University. If you're a team member:

1. Pull latest changes before starting work
2. Test your changes locally
3. Run `pytest` before committing
4. Commit with clear messages

---

## License

Educational project — KIET University, Team Synapse.  
Not for commercial use.

---

## Team

**Team Synapse**  
KIET University  
MSE-2 Project 2026

---

## Support

For issues or questions, reach out to the team or check:
- Backend API Docs: http://localhost:8000/docs
- Frontend Dev Tools: Open browser console (F12)

---

## Disclaimer

**FinWise AI is for educational purposes only.**  
It provides financial education and scenario analysis, not professional financial advice.  
Always consult a qualified financial advisor before making significant financial decisions.

---

**Enjoy using FinWise AI! 🚀💰**
