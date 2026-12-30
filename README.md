# CampusFix AI
### Smart Campus Issue Reporting and Management System
**Tagline:** *Turning Campus Problems into Smart Solutions.*

An AI-powered web app where students report campus problems (broken lights, leaks, potholes, dirty washrooms...). The AI classifies each complaint, predicts its priority, summarises it and detects duplicates. Admins then assign it to a maintenance department and track it until it is resolved.

---

## 1. Features

**Student**
- Register / log in (JWT)
- Report an issue: title, description (English or **Hinglish**), urgency, photos (up to 3), campus location on a **map**
- **Live AI analysis while typing**: category plus confidence, priority, summary, and the words that influenced the prediction
- **Duplicate warning** with a **"Me too"** button, so students back an existing issue instead of filing it again
- Tracking ID (e.g. `CFX-2026-0007`), status stepper, full timeline and history
- In-app notifications (bell + page)
- Before/after photos, **5-star rating** after resolution
- Campus Issues feed, sorted by the number of "Me too" votes

**Administrator**
- Overview dashboard: KPIs, monthly trend, status, category and priority charts, hotspots, urgent list
- Complaint table with filters (status, category, priority, department, search, SLA overdue, possible duplicates)
- Complaint detail: verify or correct the AI category and priority, assign a department, update status, add remarks, upload an "after" photo, **merge duplicates**
- **SLA deadlines** (Critical 24 h, High 3 days, Medium 7 days, Low 14 days) with overdue alerts
- Interactive campus map (Leaflet + OpenStreetMap) with **hotspot circles**
- Department-wise analytics, monthly reports, **PDF and CSV download**
- AI Model page: cross-validated accuracy, training data, **retrain with admin-verified data**, AI playground
- Printable **QR codes** for each campus location (scanning one opens the form with the location filled in)
- Dark / light mode

**AI (runs 100% offline, no paid API key)**
| Feature | Method |
|---|---|
| Classification | TF-IDF (word 1–2 grams + character 3–5 grams) → Logistic Regression, with probability and keyword explanation |
| Priority | Hybrid: ML severity estimate (50%) + transparent rule score (category risk, safety keywords, student urgency) (50%) |
| Duplicates | TF-IDF cosine similarity + same-location and same-category bonus |
| Summary | Extractive TF-IDF sentence ranking (uses only the student's own sentences, so it can't invent facts) |

AI predictions are stored **separately** (`ai_category`, `ai_priority`...) from admin-verified values and are labelled **AI** or **Verified** in the UI.

---

## 2. Architecture

```
┌──────────────────────────┐      HTTP/JSON (JWT)       ┌───────────────────────────────┐
│  React + Vite + Tailwind │  ───────────────────────▶  │  FastAPI (Python)             │
│  React Router, Recharts, │   /api/*   /uploads/*      │  ├─ routers (auth, complaints,│
│  Leaflet map, Lucide     │  ◀───────────────────────  │  │   admin, ai, notifications)│
│  (port 5173)             │                            │  ├─ AI engine (scikit-learn)  │
└──────────────────────────┘                            │  ├─ services / analytics      │
                                                        │  └─ SQLAlchemy ORM            │
                                                        └──────────────┬────────────────┘
                                                                       │
                                                         SQLite (campusfix.db)  + uploads/
                                                         (PostgreSQL-ready models)
```
In development, Vite forwards `/api` and `/uploads` to the backend on port 8000, so no CORS setup is needed.

## 3. Folder structure

```
campusfix-ai/
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── .env.example
│   ├── seed.py                    # create / reset demo data
│   ├── uploads/                   # uploaded images (random safe names)
│   └── app/
│       ├── main.py                # FastAPI app, startup (tables, seed, AI training)
│       ├── config.py              # settings from .env
│       ├── database.py            # engine + session
│       ├── models.py              # SQLAlchemy tables
│       ├── schemas.py             # request validation (Pydantic)
│       ├── security.py            # bcrypt, JWT, role guards
│       ├── constants.py           # categories, statuses, SLA, departments, locations
│       ├── services.py            # notifications, history, uploads, serialisation
│       ├── analytics.py           # dashboard + report statistics
│       ├── reports.py             # PDF / CSV export
│       ├── seed_data.py           # demo users + complaints
│       ├── ai/
│       │   ├── training_data.py   # labelled seed dataset (English + Hinglish)
│       │   ├── classifier.py      # category model
│       │   ├── priority.py        # hybrid priority model
│       │   ├── duplicates.py      # similarity search
│       │   ├── summarizer.py      # extractive summary
│       │   └── engine.py          # one object that runs everything
│       └── routers/
│           ├── auth.py  meta.py  ai.py  complaints.py  notifications.py  admin.py
└── frontend/
    ├── package.json  vite.config.js  tailwind.config.js  postcss.config.js  index.html
    └── src/
        ├── main.jsx  App.jsx  index.css
        ├── api/client.js
        ├── context/  (Auth, Theme, Toast, Meta)
        ├── utils/format.js
        ├── components/ (Layout, ui, Charts, CampusMap, AIInsights, StatusTimeline, ...)
        └── pages/
            ├── Landing, Login, Register, NotificationsPage, NotFound
            ├── student/ (Dashboard, NewComplaint, MyComplaints, ComplaintDetail, CampusFeed)
            └── admin/   (Overview, Complaints, ComplaintDetail, Map, Analytics, Departments, AI, QR)
```

## 4. Database schema

| Table | Key columns |
|---|---|
| **users** | id, name, email (unique), password_hash, role (student/admin), student_id, created_at |
| **departments** | id, name, description, head_name, contact_email, categories |
| **complaints** | id, tracking_id, title, description, location_name, latitude, longitude, urgency, category, priority, status, category_verified, priority_verified, ai_category, ai_confidence, ai_priority, ai_priority_score, ai_summary, ai_details (JSON), admin_remarks, department_id → departments, reporter_id → users, duplicate_of_id → complaints, rating, feedback, due_at, resolved_at, created_at, updated_at |
| **complaint_images** | id, complaint_id, file_name, original_name, kind (evidence/resolution), uploaded_by, created_at |
| **complaint_assignments** | id, complaint_id, department_id, assigned_by, note, assigned_at |
| **status_history** | id, complaint_id, old_status, new_status, changed_by, note, created_at |
| **notifications** | id, user_id, complaint_id, title, message, type, is_read, created_at |
| **complaint_upvotes** | id, complaint_id, user_id (unique pair), created_at |

Relationships: a user has many complaints and notifications; a complaint has many images, assignments, history rows and upvotes, belongs to one department, and may point to an original complaint (duplicate).

---

## 5. Setup: step by step (Windows, macOS, Linux)

### 5.1 Install the required software (one time)
1. **Python 3.11, 3.12 or 3.13**: https://www.python.org/downloads/
   - On Windows, **tick "Add python.exe to PATH"** on the first installer screen.
2. **Node.js LTS (v20 or v22)**: https://nodejs.org/
3. **VS Code**: https://code.visualstudio.com/

Check in a new terminal:
```bash
python --version      # macOS/Linux may need: python3 --version
node --version
npm --version
```

### 5.2 Open the project
1. Unzip `campusfix-ai.zip` (right-click → **Extract All**).
2. VS Code → **File → Open Folder** → select the `campusfix-ai` folder.
3. Open a terminal: **Terminal → New Terminal** (or press <kbd>Ctrl</kbd> + <kbd>`</kbd>).

### 5.3 Backend (Terminal 1)
```bash
cd backend
```
Create and activate a virtual environment:

| Windows (PowerShell) | macOS / Linux |
|---|---|
| `python -m venv venv` | `python3 -m venv venv` |
| `venv\Scripts\activate` | `source venv/bin/activate` |

You should now see `(venv)` at the start of the line.

Install the packages and create your settings file:
```bash
pip install -r requirements.txt
```
| Windows | macOS / Linux |
|---|---|
| `copy .env.example .env` | `cp .env.example .env` |

Start the server:
```bash
uvicorn app.main:app --reload
```
On the **first start** it automatically creates the database, adds demo data and trains the AI. You should see:
```
INFO: Demo data created (admin@campusfix.edu / student@campusfix.edu)
INFO: AI models trained on 200 samples (cross-validated accuracy: 67%)
INFO: Uvicorn running on http://127.0.0.1:8000
```
Open http://localhost:8000/docs to see every API endpoint (Swagger UI). **Keep this terminal running.**

### 5.4 Frontend (Terminal 2)
Click the **+** in the terminal panel to open a second terminal, then:
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

### 5.5 Demo logins
| Role | Email | Password |
|---|---|---|
| Administrator | `admin@campusfix.edu` | `Admin@123` |
| Student | `student@campusfix.edu` | `Student@123` |
| Students | `priya@`, `rahul@`, `sneha@campusfix.edu` | `Student@123` |

The login page has **Student** and **Admin** quick-fill buttons.

### 5.6 Every time after that
- Terminal 1: `cd backend` → activate venv → `uvicorn app.main:app --reload`
- Terminal 2: `cd frontend` → `npm run dev`

### 5.7 Reset the demo data (before the exhibition)
Stop the backend (<kbd>Ctrl</kbd>+<kbd>C</kbd>), then in `backend/` with the venv active:
```bash
python seed.py --reset
```

### 5.8 Use your own campus on the map
Open `backend/.env` and set `CAMPUS_LAT`, `CAMPUS_LNG` and `CAMPUS_NAME` (Google Maps → right-click your college → copy the coordinates). Restart the backend. All campus locations move with the centre.

### 5.9 QR codes on phones (optional)
Run `npm run dev -- --host`. The terminal shows a **Network** address like `http://192.168.1.5:5173`. Open the app using that address on your laptop, then print the QR codes. Phones on the same Wi-Fi can scan them.

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| `python` is not recognised | Reinstall Python and tick **Add to PATH**, or use `py` instead of `python` on Windows. |
| `venv\Scripts\activate` cannot be loaded (PowerShell) | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, answer **Y**, and try again. Or switch the terminal to **Command Prompt**. |
| `uvicorn` is not recognised | The venv is not active. Activate it (step 5.3), or run `python -m uvicorn app.main:app --reload`. |
| `ModuleNotFoundError: No module named 'app'` | Run uvicorn from inside the `backend` folder. |
| `pip install` fails on scikit-learn / numpy | Use Python 3.11–3.13 and upgrade pip: `python -m pip install --upgrade pip`. |
| Red banner "Cannot reach the backend server" | Terminal 1 must be running on port 8000. |
| Port 8000 already in use | `uvicorn app.main:app --reload --port 8001` and change both `8000` entries in `frontend/vite.config.js` to `8001`. |
| `npm` is not recognised | Install Node.js LTS and reopen VS Code. |
| `npm install` errors | Delete `frontend/node_modules` and `package-lock.json`, then run `npm install` again. |
| Map is grey / no tiles | The map tiles load from OpenStreetMap, so you need internet. Everything else works offline. |
| Login fails with correct demo password | Reset the data: `python seed.py --reset`. |
| Want a fresh start | Stop the backend, delete `backend/campusfix.db`, start again. |

---

## 7. Security notes
- Passwords hashed with **bcrypt**; JWT (HS256) with expiry; role guards on every admin route.
- Uploads: size limit, real image check with Pillow, JPG/PNG/WEBP only, random file names.
- The secret key comes from `.env` (never commit `.env`). Change `SECRET_KEY` for any real deployment.
- Reporter identity is visible only to the reporter and admins.

## 8. Moving to PostgreSQL
`pip install psycopg2-binary`, then set `DATABASE_URL=postgresql+psycopg2://user:pass@localhost:5432/campusfix` in `.env`. The models use only portable column types.
