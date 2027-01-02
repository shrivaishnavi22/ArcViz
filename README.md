# 🏛️ ArcViz — AI-Powered Architectural Design Platform

An interactive architectural design platform that brings floor-plan visualization, 3D modeling, project management, and AI-assisted design together in one place.

ArcViz aims to simplify the architectural design workflow by transforming project ideas and floor plans into interactive digital spaces.

<p align="center">
  <strong>Design • Visualize • Customize • Explore</strong>
</p>

---

## ✨ Features

- **Project Management** — Create, organize, and manage architectural projects.
- **Interactive 3D Visualization** — Explore architectural designs in an immersive 3D environment.
- **Floor Plan Processing** — Upload and process architectural floor plans.
- **AI Design Assistant** — Get AI-assisted design guidance and recommendations.
- **Material Customization** — Customize design materials and visual elements.
- **Furniture Customization** — Add and configure furniture in architectural spaces.
- **Budget Management** — Track project budgets and expenses.
- **Design History** — Maintain project versions and restore previous designs.
- **Project Sharing** — Share architectural projects through dedicated links.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| 3D Visualization | Three.js, React Three Fiber, Drei |
| Backend | Next.js API Routes |
| Database | PostgreSQL, Neon |
| ORM | Drizzle ORM |
| Development | Node.js, npm, Git |

## 🏗️ Architecture

```text
ArcViz
│
├── Frontend
│   ├── Landing Page
│   ├── Dashboard
│   ├── Project Creation
│   ├── Design Studio
│   └── Interactive 3D Viewer
│
├── API Layer
│   ├── Project APIs
│   ├── Floor Plan APIs
│   ├── AI Assistant APIs
│   ├── Budget APIs
│   ├── Customization APIs
│   └── Sharing & Version APIs
│
└── Database
    └── PostgreSQL (Neon)
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- PostgreSQL database (local or Neon)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/shrivaishnavi22/ArcViz.git
cd ArcViz
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root:

```env
DATABASE_URL="YOUR_POSTGRESQL_CONNECTION_STRING"
```

Replace the placeholder with your own PostgreSQL connection string.

**Never commit `.env.local` or expose database credentials.**

### 4. Set up the database

```bash
npx drizzle-kit push
```

### 5. Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 6. Build for production

```bash
npm run build
```

## 📁 Project Structure

```text
ArcViz/
├── public/
├── src/
│   ├── app/
│   │   ├── api/
│   │   ├── dashboard/
│   │   ├── projects/
│   │   └── share/
│   ├── components/
│   ├── db/
│   └── ...
├── drizzle.config.ts
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## 🌐 Deployment

ArcViz is designed to be deployed using:

- **Frontend & API:** Vercel
- **Database:** Neon PostgreSQL

Configure `DATABASE_URL` in your hosting provider's environment variables before deployment.

## 🔮 Future Improvements

- Enhanced AI-driven architectural recommendations.
- More realistic 3D rendering and lighting.
- Advanced floor-plan interpretation.
- Expanded material and furniture libraries.
- Improved collaborative design workflows.

## 👩‍💻 Author

**Shrivaisnavi A**

B.E. Computer Science and Engineering  
Aspiring AI/ML Engineer | Full-Stack Developer

- GitHub: [@shrivaishnavi22](https://github.com/shrivaishnavi22)

---

<p align="center">
  ⭐ If you find ArcViz interesting, consider giving this repository a star!
</p>

<p align="center">
  Built with curiosity, creativity, and code.
</p>
