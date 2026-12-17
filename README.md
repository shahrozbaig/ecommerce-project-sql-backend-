# E-Commerce Product Management System

Full-stack E-Commerce Management System powered by **FastAPI**, **Oracle AI Database 26ai Free (`FREEPDB1`)**, **Swagger UI**, and a **React + Vite Admin Dashboard**.

## Architecture & Project Structure

```text
Ecommerce_Project/
├── backend/
│   ├── main.py                  # FastAPI entry point, lifespan pool, CORS, error handlers
│   ├── routes.py                # Consolidated REST API routes (Products, Customers, Orders, Reports)
│   ├── database.py              # python-oracledb connection pool & transaction context
│   ├── models/                  # Dataclass entities mapped to Oracle tables
│   ├── schemas/                 # Pydantic v2 request/response models & OpenAPI examples
│   ├── services/                # Parameterized Oracle SQL & row-locking business logic
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/          # Sidebar, Modal, Toast notifications
│   │   ├── pages/               # Overview, Products, Customers, Orders, Sales, Low-Stock
│   │   ├── services/            # Live REST API client
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── .env.example
└── .gitignore
```

## Quick Start

### 1. Backend (FastAPI + Oracle 26ai)

1. Copy `backend/.env.example` to `backend/.env` and configure your Oracle credentials.
2. Install dependencies (if needed):
   ```powershell
   cd backend
   pip install -r requirements.txt
   ```
3. Start the API server:
   ```powershell
   cd backend
   python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```
4. Open Swagger UI at: http://127.0.0.1:8000/docs

### 2. Frontend (React Admin Dashboard)

1. Install packages and start the Vite development server:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
2. Open the dashboard at: http://127.0.0.1:5173
