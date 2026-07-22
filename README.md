<div align="center">

# NEXORA

### Multi-Tenant AI-Powered CRM & Admission Management Platform

A modern SaaS CRM built for educational institutions to manage admissions, leads, counselors, follow-ups, documents, notifications, and AI-ready workflows.

<!-- Replace with your logo -->
<!-- ![NEXORA Logo](./frontend/public/favicon.svg) -->

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

---

# Overview

NEXORA is a modern multi-tenant CRM platform designed primarily for educational institutions.

It centralizes admission workflows, lead management, counselor assignments, follow-ups, document handling, notifications, and organization management while maintaining strict tenant isolation and role-based access control.

The architecture is designed to be scalable, secure, and AI-ready for future automation features.

---

# Features

## Multi-Tenant Architecture

- Organization isolation
- Tenant-aware data access
- Platform Super Admin
- Organization Admin
- Counselor
- Viewer

---

## Lead Management

- Lead creation
- Lead assignment
- Lead pipeline
- Status tracking
- Admission stages
- Search & filtering
- Pagination

---

## Follow-up Management

- Schedule follow-ups
- Due reminders
- Overdue tracking
- Counselor follow-up workflow

---

## Document Management

- Upload documents
- View documents
- Download documents
- Lead-specific storage

---

## Notification System

- Real-time notification badge
- Read / unread tracking
- Follow-up reminders
- Activity notifications

---

## User Management

- Organization users
- Role management
- Access control

---

## Security

- JWT Authentication
- Refresh Tokens
- Password hashing (bcrypt)
- Role-Based Access Control (RBAC)
- Tenant isolation
- Request validation using Zod

---

# Tech Stack

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- React Query
- React Router
- Zustand
- Axios
- React Hook Form
- Zod

---

## Backend

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL
- JWT
- bcrypt

---

## Database

- PostgreSQL
- Neon Database

---

## Deployment

### Frontend

- Vercel

### Backend

- Render

### Database

- Neon

---

# Project Structure

```
nexora/
│
├── backend/
│   ├── prisma/
│   ├── src/
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
│
└── README.md
```

---

# Screenshots

> Add screenshots after deployment.

- Dashboard
- Leads
- Lead Details
- Follow-ups
- Notifications
- Documents
- Organizations

---

# Installation

## Clone

```bash
git clone https://github.com/YOUR_USERNAME/nexora.git
cd nexora
```

---

## Backend

```bash
cd backend
npm install
```

Create:

```
.env
```

Run

```bash
npm run dev
```

---

## Frontend

```bash
cd frontend
npm install
```

Create

```
.env
```

Run

```bash
npm run dev
```

---

# Environment Variables

Backend

```
DATABASE_URL=

JWT_SECRET=

JWT_REFRESH_SECRET=

PORT=
```

Frontend

```
VITE_API_URL=
```

---

# Architecture

```
React Frontend
        │
        ▼
Express REST API
        │
        ▼
Prisma ORM
        │
        ▼
PostgreSQL (Neon)
```

---

# Roadmap

- AI-powered lead recommendations
- WhatsApp integration
- Email automation
- Analytics dashboard
- Workflow automation
- AI chatbot
- Voice calling
- Reporting
- Calendar integration

---

# Current Status

**Actively Developed**

Features and architecture continue to evolve.

---

# Author

**Amit Shah**

GitHub:
https://github.com/amitshahworks

LinkedIn:
(Add your LinkedIn URL)

---

# License

MIT License